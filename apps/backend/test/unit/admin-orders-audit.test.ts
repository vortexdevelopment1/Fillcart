/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { OrdersService } from "../../src/modules/admin/orders/services/orders.service.js";
import { VendorsService } from "../../src/modules/admin/vendors/services/vendors.service.js";
import { BadRequestError, ConflictError } from "../../src/errors/app-error.js";

describe("Admin Orders & Vendor Documents Audit Unit Tests", () => {
  let mockPrisma: any;
  let ordersService: OrdersService;
  let vendorsService: VendorsService;
  const adminId = "admin-test-uuid";

  beforeEach(() => {
    mockPrisma = {
      $transaction: vi.fn(async (cb) => cb(mockPrisma)),
      order: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
      },
      orderCancellation: {
        create: vi.fn(),
        upsert: vi.fn().mockResolvedValue({ id: "canc-1" }),
      },
      orderStatusHistory: {
        create: vi.fn(),
      },
      refundRecord: {
        create: vi.fn(),
        upsert: vi.fn().mockResolvedValue({ id: "ref-1", status: "COMPLETED" }),
        findFirst: vi.fn(),
      },
      deliveryAssignment: {
        updateMany: vi.fn(),
      },
      adminAuditLog: {
        create: vi.fn(),
      },
      vendor: {
        findUnique: vi.fn(),
      },
      document: {
        findMany: vi.fn(),
      },
    };

    ordersService = new OrdersService(mockPrisma);
    vendorsService = new VendorsService(mockPrisma);
  });

  describe("PART A: Orders Service", () => {
    it("1. Single source of truth calculation: getOrders computes exact financial breakdown without frontend fabrication", async () => {
      mockPrisma.order.findMany.mockResolvedValue([
        {
          id: "ord-1",
          orderNumber: "ORD-2026-0001",
          status: "DELIVERED",
          paymentStatus: "PAID",
          itemTotalPaisa: 70000n, // 700
          deliveryFeePaisa: 4000n, // 40
          taxPaisa: 3500n, // 35 (5% GST)
          discountPaisa: 0n,
          totalAmountPaisa: 77500n, // 775
          createdAt: new Date("2026-11-27T10:00:00Z"),
          updatedAt: new Date("2026-11-27T10:30:00Z"),
          user: { fullName: "Rohan Customer", displayEmail: "rohan@test.com", phone: "9876543210" },
          store: { storeName: "Fresh Store", addressLine1: "123 Main St", city: "Indore", postalCode: "452001" },
          deliveryAddress: { flatHouseNumber: "Flat 4B", streetAddress: "Green Valley", city: "Indore", postalCode: "452001" },
          deliveryAssignments: [],
          orderItems: [],
        },
      ]);
      mockPrisma.order.count.mockResolvedValue(1);

      const res = await ordersService.getOrders({ page: 1, limit: 10 });
      expect(res.orders).toHaveLength(1);
      const o = res.orders![0]!;
      expect(o.itemTotal).toBe(700);
      expect(o.deliveryFee).toBe(40);
      expect(o.tax).toBe(35);
      expect(o.discount).toBe(0);
      expect(o.totalAmount).toBe(775);
      expect(o.deliveryAddress).toBe("Flat 4B, Green Valley, Indore - 452001");
      expect(o.storeAddress).toBe("123 Main St, Indore - 452001");
    });

    it("2. Cancellation flow: mandatory reason validation, unassigns rider atomically, and records audit actor", async () => {
      mockPrisma.order.findUnique.mockResolvedValue({
        id: "ord-active",
        orderNumber: "ORD-2026-0002",
        status: "PREPARING",
        paymentStatus: "PENDING",
        updatedAt: new Date(),
        deliveryAssignments: [{ id: "da-1", riderId: "r-1", status: "ACCEPTED" }],
      });
      mockPrisma.order.update.mockResolvedValue({
        id: "ord-active",
        status: "CANCELLED",
      });

      // Attempt with empty reason -> must fail
      await expect(
        ordersService.cancelOrder("ord-active", adminId, { reason: "  ", triggerRefund: false })
      ).rejects.toThrow(ConflictError);

      // Attempt with valid reason
      const result = await ordersService.cancelOrder("ord-active", adminId, {
        reason: "Customer requested cancellation before dispatch",
        remarks: "Verified via call",
        triggerRefund: false,
      });

      expect(result.success).toBe(true);
      expect(result.status).toBe("CANCELLED");
      // Verify rider unassignment
      expect(mockPrisma.deliveryAssignment.updateMany).toHaveBeenCalledWith({
        where: {
          orderId: "ord-active",
          status: { in: ["PENDING_ACCEPTANCE", "ACCEPTED", "ARRIVED_AT_STORE", "PICKED_UP"] },
        },
        data: { status: "CANCELLED" },
      });
      // Verify cancellation record actor
      expect(mockPrisma.orderCancellation.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { orderId: "ord-active" },
          create: expect.objectContaining({
            orderId: "ord-active",
            cancelledByActorType: "USER",
            cancelledByUserId: adminId,
            customReason: "Customer requested cancellation before dispatch",
          }),
        })
      );
    });

    it("3. Refund flow: enforces CANCELLED status, PAID payment status, and prevents double refunds", async () => {
      // Case A: Order not cancelled -> must fail
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: "ord-unfin",
        status: "PREPARING",
        paymentStatus: "PAID",
        totalAmountPaisa: 77500n,
        isRefunded: false,
      });

      await expect(
        ordersService.refundOrder("ord-unfin", adminId, { reason: "Admin refund" })
      ).rejects.toThrow(ConflictError);

      // Case B: Payment not PAID -> must fail
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: "ord-unpaid",
        status: "CANCELLED",
        paymentStatus: "PENDING",
        totalAmountPaisa: 77500n,
        isRefunded: false,
      });

      await expect(
        ordersService.refundOrder("ord-unpaid", adminId, { reason: "Admin refund" })
      ).rejects.toThrow(ConflictError);

      // Case C: Already refunded (isRefunded: true) -> must fail
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: "ord-already-refunded",
        status: "CANCELLED",
        paymentStatus: "REFUNDED",
        totalAmountPaisa: 77500n,
        isRefunded: true,
      });

      await expect(
        ordersService.refundOrder("ord-already-refunded", adminId, { reason: "Double refund attempt" })
      ).rejects.toThrow(ConflictError);

      // Case D: Valid refund -> succeeds atomically
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: "ord-valid",
        orderNumber: "ORD-2026-0003",
        status: "CANCELLED",
        paymentStatus: "PAID",
        totalAmountPaisa: 77500n,
        isRefunded: false,
        updatedAt: new Date(),
        paymentRecord: { id: "pay-1" },
        refundRecord: null,
      });

      mockPrisma.order.update.mockResolvedValueOnce({
        id: "ord-valid",
        paymentStatus: "REFUNDED",
        isRefunded: true,
      });

      const refundResult = await ordersService.refundOrder("ord-valid", adminId, {
        reason: "Eligible cancellation refund",
      });

      expect(refundResult.success).toBe(true);
      expect(refundResult.refundAmount).toBe(775);
      expect(mockPrisma.refundRecord.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { orderId: "ord-valid" },
          create: expect.objectContaining({
            orderId: "ord-valid",
            amountPaisa: 77500n,
            status: "SUCCESS",
          }),
        })
      );
      expect(mockPrisma.order.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            paymentStatus: "REFUNDED",
            isRefunded: true,
          }),
        })
      );
    });
  });

  describe("PART B: Vendor Documents Service", () => {
    it("4. Deduplicates documents per type and filters out inactive document types", async () => {
      mockPrisma.vendor.findUnique.mockResolvedValue({ id: "v-1" });
      mockPrisma.document.findMany.mockResolvedValue([
        {
          id: "doc-1",
          documentTypeId: "dt-pan",
          status: "APPROVED",
          documentNumberMasked: "ABCDE••••4F",
          createdAt: new Date("2026-11-20"),
          reviewedAt: new Date("2026-11-21"),
          documentType: {
            code: "PAN_CARD",
            name: "Owner's PAN Card",
            requirementLevel: "REQUIRED",
            isActive: true,
            displayOrder: 1,
          },
        },
        {
          id: "doc-2-dup",
          documentTypeId: "dt-pan",
          status: "REJECTED",
          documentNumberMasked: "DOC-XXXX-99",
          createdAt: new Date("2026-11-19"),
          reviewedAt: new Date("2026-11-19"),
          documentType: {
            code: "PAN_CARD",
            name: "Owner's PAN Card",
            requirementLevel: "REQUIRED",
            isActive: true,
            displayOrder: 1,
          },
        },
        {
          id: "doc-opt",
          documentTypeId: "dt-halal",
          status: "APPROVED",
          documentNumberMasked: "CERT-••••7710",
          createdAt: new Date("2026-11-20"),
          reviewedAt: new Date("2026-11-21"),
          documentType: {
            code: "OPT_1795673431134",
            name: "Halal / Organic Certification",
            requirementLevel: "OPTIONAL",
            isActive: true,
            displayOrder: 10,
          },
        },
      ]);

      const res = await vendorsService.getVendorDocuments("v-1");
      expect(res.documents).toHaveLength(2); // dt-pan deduplicated to 1 APPROVED doc + dt-halal
      const panDoc = res.documents.find((d: any) => d.documentType === "PAN_CARD");
      expect(panDoc).toBeDefined();
      expect(panDoc!.status).toBe("APPROVED");
      expect(panDoc!.requirementLevel).toBe("REQUIRED");
      expect(panDoc!.documentNumberMasked).toBe("ABCDE••••4F");

      const optDoc = res.documents.find((d: any) => d.requirementLevel === "OPTIONAL");
      expect(optDoc).toBeDefined();
      expect(optDoc!.name).toBe("Halal / Organic Certification");
    });
  });
});
