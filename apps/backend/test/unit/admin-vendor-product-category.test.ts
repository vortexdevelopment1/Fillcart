/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { VendorsService } from "../../src/modules/admin/vendors/services/vendors.service.js";
import { ProductsService } from "../../src/modules/admin/catalogue/services/products.service.js";

describe("Vendor - Product - Category Data Flow & Governance Unit Tests", () => {
  let mockPrisma: any;
  let vendorsService: VendorsService;
  let productsService: ProductsService;
  const adminUserId = "admin-uuid-123";
  const vendorId = "vendor-uuid-456";
  const productId = "product-uuid-789";

  beforeEach(() => {
    mockPrisma = {
      $transaction: vi.fn(async (cb) => cb(mockPrisma)),
      vendor: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
      },
      product: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        create: vi.fn(),
      },
      category: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
      },
      brand: {
        findUnique: vi.fn(),
      },
      adminAuditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit-1", createdAt: new Date() }),
        findMany: vi.fn().mockResolvedValue([]),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue({ id: adminUserId, fullName: "Dev Super Admin" }),
      },
    };

    vendorsService = new VendorsService(mockPrisma);
    productsService = new ProductsService(mockPrisma);
  });

  describe("PART 2: Vendor Options Dropdown", () => {
    it("should return registered vendors with verification and capability badges", async () => {
      mockPrisma.vendor.findMany.mockResolvedValue([
        {
          id: vendorId,
          businessName: "Fresh Mart Hub",
          ownerName: "Rajesh Sharma",
          status: "ACTIVE",
          verificationStatus: "APPROVED",
          businessCategory: "Grocery",
          city: "Delhi",
        },
        {
          id: "vendor-pending-999",
          businessName: "Unverified Kirana",
          ownerName: "Sunil Verma",
          status: "PENDING_ONBOARDING",
          verificationStatus: "PENDING",
          businessCategory: "FMCG",
          city: "Indore",
        },
      ]);

      const res = await vendorsService.getVendorOptions();

      expect(mockPrisma.vendor.findMany).toHaveBeenCalled();
      expect(res?.success).toBe(true);
      expect(res?.options).toHaveLength(2);

      const approvedVendor = res?.options[0];
      expect(approvedVendor?.name).toBe("Fresh Mart Hub");
      expect(approvedVendor?.canAddProducts).toBe(true);
      expect(approvedVendor?.verificationStatus).toBe("APPROVED");

      const pendingVendor = res?.options[1];
      expect(pendingVendor?.canAddProducts).toBe(false);
      expect(pendingVendor?.verificationStatus).toBe("PENDING");
    });

    it("should support search query in options endpoint", async () => {
      mockPrisma.vendor.findMany.mockResolvedValue([]);

      await vendorsService.getVendorOptions({ search: "Royal" });

      expect(mockPrisma.vendor.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { businessName: { contains: "Royal", mode: "insensitive" } },
              { ownerName: { contains: "Royal", mode: "insensitive" } },
            ],
          }),
        })
      );
    });
  });

  describe("PART 3: Vendor Details Products Tab & Summary Stats", () => {
    it("should query products filtered by vendorId and compute active/inactive/out-of-stock counts", async () => {
      mockPrisma.vendor.findUnique.mockResolvedValue({
        id: vendorId,
        stores: [{ id: "store-1", storeName: "Fresh Mart Hub Delhi" }],
      });

      mockPrisma.product.findMany.mockResolvedValue([
        {
          id: productId,
          name: "Aashirvaad Atta 5kg",
          slug: "aashirvaad-atta-5kg",
          categoryId: "cat-1",
          vendorId,
          isActive: true,
          isDisabledByAdmin: false,
          stock: 45,
          mrpPaisa: BigInt(25000),
          salePricePaisa: BigInt(23500),
          unit: "5 kg",
          imageUrl: "https://res.cloudinary.com/demo/image.png",
          isApproved: true,
          disabledReason: null,
          category: { id: "cat-1", name: "Grocery & Staples", slug: "grocery-staples" },
          variants: [{ id: "var-1", sku: "AAS-5KG", inventoryBalances: [{ quantityOnHand: 45 }] }],
          updatedAt: new Date(),
        },
      ]);

      mockPrisma.product.count
        .mockResolvedValueOnce(1)  // total
        .mockResolvedValueOnce(1)  // activeCount
        .mockResolvedValueOnce(0)  // inactiveCount
        .mockResolvedValueOnce(0); // outOfStockCount

      mockPrisma.category.findMany.mockResolvedValue([
        { id: "cat-1", name: "Grocery & Staples", slug: "grocery-staples" },
      ]);

      const res = await vendorsService.getVendorProducts(vendorId, { page: 1, limit: 20, status: "ALL" });

      expect(res?.items).toHaveLength(1);
      expect(res?.items?.[0]?.productName).toBe("Aashirvaad Atta 5kg");
      expect(res?.items?.[0]?.price).toBe("₹235.00");
      expect(res?.items?.[0]?.mrp).toBe("₹250.00");
      expect(res?.items?.[0]?.status).toBe("Active");
      expect(res?.summary).toEqual({
        totalProducts: 1,
        activeCount: 1,
        inactiveCount: 0,
        outOfStockCount: 0,
      });
      expect(res?.categoriesUsed).toHaveLength(1);
    });
  });

  describe("PART 1 & 6: Master Product Status Toggle & Admin Governance", () => {
    it("should set isDisabledByAdmin = true and record reason when admin deactivates product", async () => {
      mockPrisma.product.findUnique.mockResolvedValue({
        id: productId,
        name: "Test Rice 1kg",
        status: "ACTIVE",
        isActive: true,
        isDisabledByAdmin: false,
        disabledReason: null,
        isDeleted: false,
        variants: [],
      });

      mockPrisma.product.update.mockResolvedValue({
        id: productId,
        status: "INACTIVE",
        isActive: false,
        isDisabledByAdmin: true,
        disabledReason: "Quality check policy violation",
        variants: [],
      });

      const updated = await productsService.updateStatus(
        productId,
        "INACTIVE",
        adminUserId,
        "Quality check policy violation"
      );

      expect(mockPrisma.product.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: productId },
          data: expect.objectContaining({
            status: "INACTIVE",
            isActive: false,
            isDisabledByAdmin: true,
            disabledReason: "Quality check policy violation",
          }),
        })
      );

      expect(mockPrisma.adminAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            adminUserId,
            action: "UPDATE",
            targetType: "CATALOG",
            targetId: productId,
          }),
        })
      );

      expect((updated as any).status).toBe("INACTIVE");
    });

    it("should reset isDisabledByAdmin = false when admin reactivates product", async () => {
      mockPrisma.product.findUnique.mockResolvedValue({
        id: productId,
        name: "Test Rice 1kg",
        status: "INACTIVE",
        isActive: false,
        isDisabledByAdmin: true,
        disabledReason: "Previous policy issue",
        isDeleted: false,
        variants: [],
      });

      mockPrisma.product.update.mockResolvedValue({
        id: productId,
        status: "ACTIVE",
        isActive: true,
        isDisabledByAdmin: false,
        disabledReason: null,
        variants: [],
      });

      await productsService.updateStatus(productId, "ACTIVE", adminUserId);

      expect(mockPrisma.product.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: productId },
          data: expect.objectContaining({
            status: "ACTIVE",
            isActive: true,
            isDisabledByAdmin: false,
            disabledReason: null,
          }),
        })
      );
    });

    it("should support bulk status update with reason and audit log", async () => {
      mockPrisma.product.updateMany.mockResolvedValue({ count: 3 });

      const res = await productsService.bulkUpdateStatus(
        {
          productIds: [productId, "prod-2", "prod-3"],
          status: "INACTIVE",
          reason: "Vendor temporary shutdown",
        },
        adminUserId
      );

      expect(mockPrisma.product.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: { in: [productId, "prod-2", "prod-3"] },
            isDeleted: false,
          },
          data: expect.objectContaining({
            status: "INACTIVE",
            isActive: false,
            isDisabledByAdmin: true,
            disabledReason: "Vendor temporary shutdown",
          }),
        })
      );

      expect(res.affectedCount).toBe(3);
    });
  });
});
