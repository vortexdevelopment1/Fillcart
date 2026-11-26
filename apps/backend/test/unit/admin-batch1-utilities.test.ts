/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { StaffService } from "../../src/modules/admin/services/staff.service.js";
import { DashboardService } from "../../src/modules/admin/dashboard/services/dashboard.service.js";
import { SupportService } from "../../src/modules/admin/support/services/support.service.js";
import { NotificationsService } from "../../src/modules/admin/notifications/services/notifications.service.js";
import { SettingsService } from "../../src/modules/admin/settings/services/settings.service.js";
import { NotFoundError, ConflictError, BadRequestError } from "../../src/errors/app-error.js";

describe("Admin Batch 1 Utilities Unit Tests", () => {
  let mockPrisma: any;
  let mockCryptoService: any;
  const adminId = "admin-uuid-batch1";

  beforeEach(() => {
    mockPrisma = {
      $transaction: vi.fn((callback) => callback(mockPrisma)),
      user: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
      },
      order: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        aggregate: vi.fn().mockResolvedValue({ _sum: { totalAmountPaisa: 0n } }),
      },
      vendor: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
      rider: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
      product: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
      category: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      document: {
        count: vi.fn().mockResolvedValue(0),
      },
      supportTicket: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        create: vi.fn(),
      },
      adminNotificationRead: {
        findMany: vi.fn().mockResolvedValue([]),
        upsert: vi.fn().mockResolvedValue({ id: "read-1" }),
      },
      opsPolicy: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn(),
        upsert: vi.fn(),
      },
      adminAuditLog: {
        create: vi.fn().mockResolvedValue({ id: "audit-1" }),
      },
      authAuditLog: {
        create: vi.fn().mockResolvedValue({ id: "auth-audit-1" }),
      },
    };

    mockCryptoService = {};
  });

  // ---------------------------------------------------------------------------
  // 1. StaffService: getMe & updateMe
  // ---------------------------------------------------------------------------
  describe("StaffService: getMe and updateMe", () => {
    it("getMe returns authenticated admin profile details with permissions", async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: adminId,
        fullName: "Super Admin User",
        emailNormalized: "superadmin@fillcart.internal",
        displayEmail: "SuperAdmin@fillcart.internal",
        phone: "+919876543210",
        status: "ACTIVE",
        adminProfileAssignments: [
          {
            profileId: "prof-super",
            profile: {
              name: "Super Admin",
              permissions: [
                { permission: { action: "view", resource: "dashboard" } },
                { permission: { action: "manage", resource: "staff" } },
              ],
            },
          },
        ],
        staffDirectPermissions: [
          { permission: { action: "view", resource: "orders" } },
        ],
      });

      const staffService = new StaffService(mockPrisma, mockCryptoService);
      const res = await staffService.getMe(adminId);

      expect(res.id).toBe(adminId);
      expect(res.fullName).toBe("Super Admin User");
      expect(res.email).toBe("SuperAdmin@fillcart.internal");
      expect(res.roleName).toBe("Super Admin");
      expect(res.permissions).toEqual(
        expect.arrayContaining(["view:dashboard", "manage:staff", "view:orders"])
      );
    });

    it("getMe throws NotFoundError if admin user is not found in database", async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      const staffService = new StaffService(mockPrisma, mockCryptoService);
      await expect(staffService.getMe("unknown-id")).rejects.toThrow(NotFoundError);
    });

    it("updateMe throws ConflictError explaining fullName is in Central Auth and phone is immutable", async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: adminId,
        fullName: "Existing Name",
        displayEmail: "admin@fillcart.internal",
      });

      const staffService = new StaffService(mockPrisma, mockCryptoService);
      await expect(
        staffService.updateMe(
          adminId,
          { fullName: "New Name" },
          "127.0.0.1",
          "TestAgent"
        )
      ).rejects.toThrow(ConflictError);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it("updateMe throws NotFoundError if admin user does not exist", async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      const staffService = new StaffService(mockPrisma, mockCryptoService);
      await expect(
        staffService.updateMe(
          "non-existent-admin",
          { fullName: "New Name" },
          "127.0.0.1",
          "TestAgent"
        )
      ).rejects.toThrow(NotFoundError);
    });
  });

  // ---------------------------------------------------------------------------
  // 2. DashboardService: globalSearch
  // ---------------------------------------------------------------------------
  describe("DashboardService: globalSearch", () => {
    it("searches across vendors, riders, orders, products, and staff in parallel", async () => {
      mockPrisma.order.findMany.mockResolvedValue([
        { id: "ord-1", orderNumber: "ORD-2026-0001", status: "CONFIRMED", totalAmountPaisa: 50000n },
      ]);
      mockPrisma.vendor.findMany.mockResolvedValue([
        { id: "ven-1", businessName: "Fresh Organics", status: "ACTIVE", ownerName: "John" },
      ]);
      mockPrisma.rider.findMany.mockResolvedValue([
        { id: "rid-1", fullName: "Swift Rider", emergencyContactPhone: "+919876543210", status: "ACTIVE" },
      ]);
      mockPrisma.product.findMany.mockResolvedValue([
        { id: "prd-1", name: "Organic Apples", status: "ACTIVE" },
      ]);
      mockPrisma.user.findMany.mockResolvedValue([
        { id: "usr-1", fullName: "Admin Staff", emailNormalized: "staff@fillcart.internal", displayEmail: null },
      ]);

      const dashboardService = new DashboardService(mockPrisma);
      const results = await dashboardService.globalSearch("org", 5);

      expect(results.length).toBe(5);
      expect(results.some((r) => r.category === "Order")).toBe(true);
      expect(results.some((r) => r.category === "Vendor")).toBe(true);
      expect(results.some((r) => r.category === "Rider")).toBe(true);
      expect(results.some((r) => r.category === "Product")).toBe(true);
      expect(results.some((r) => r.category === "Staff")).toBe(true);
    });

    it("returns empty results for empty or blank query", async () => {
      const dashboardService = new DashboardService(mockPrisma);
      const results = await dashboardService.globalSearch("   ", 5);
      expect(results).toEqual([]);
    });

    it("restricts search queries to allowedEntities based on caller permissions", async () => {
      mockPrisma.product.findMany.mockResolvedValue([
        { id: "prd-1", name: "Organic Apples", status: "ACTIVE" },
      ]);
      mockPrisma.user.findMany.mockResolvedValue([
        { id: "usr-1", fullName: "Admin Staff", emailNormalized: "staff@fillcart.internal", displayEmail: null },
      ]);

      const dashboardService = new DashboardService(mockPrisma);
      // Caller has only products:view permission
      const results = await dashboardService.globalSearch("org", 5, {
        products: true,
        orders: false,
        vendors: false,
        riders: false,
        staff: false,
      });

      expect(results.length).toBe(1);
      expect(results[0]?.category).toBe("Product");
      // Staff, Orders, Vendors, Riders should NOT have been queried
      expect(mockPrisma.user.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.order.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.vendor.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.rider.findMany).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // 3. SupportService: persistent tickets
  // ---------------------------------------------------------------------------
  describe("SupportService: SupportTicket persistence", () => {
    it("createTicket persists ticket in SupportTicket table and records AdminAuditLog", async () => {
      const createdTicket = {
        id: "tkt-123",
        ticketNumber: "TKT-TEST-001",
        adminUserId: adminId,
        subject: "Payment Gateway Failure",
        category: "PAYMENT_GATEWAY",
        priority: "CRITICAL",
        description: "Razorpay webhook timeout",
        status: "OPEN",
        createdAt: new Date(),
      };
      mockPrisma.supportTicket.create.mockResolvedValue(createdTicket);

      const supportService = new SupportService(mockPrisma);
      const res = await supportService.createTicket(
        adminId,
        "Super Admin",
        {
          subject: "Payment Gateway Failure",
          category: "PAYMENT_GATEWAY",
          priority: "CRITICAL",
          description: "Razorpay webhook timeout",
        },
        "127.0.0.1",
        "TestAgent"
      );

      expect(res.id).toBe("tkt-123");
      expect(res.status).toBe("OPEN");
      expect(mockPrisma.supportTicket.create).toHaveBeenCalled();
      expect(mockPrisma.authAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          actorId: adminId,
          action: "SUPPORT_TICKET_CREATED",
          targetType: "SupportTicket",
          targetId: "tkt-123",
        }),
      });
    });

    it("getTickets queries SupportTicket table with pagination and filters", async () => {
      mockPrisma.supportTicket.findMany.mockResolvedValue([
        { id: "tkt-1", subject: "Bug 1", status: "OPEN" },
      ]);
      mockPrisma.supportTicket.count.mockResolvedValue(1);

      const supportService = new SupportService(mockPrisma);
      const res = await supportService.getTickets({
        page: 1,
        limit: 10,
        status: "OPEN",
      });

      expect(res.items.length).toBe(1);
      expect(res.pagination.total).toBe(1);
    });
  });

  // ---------------------------------------------------------------------------
  // 4. NotificationsService: persistent read tracking
  // ---------------------------------------------------------------------------
  describe("NotificationsService: AdminNotificationRead persistence", () => {
    it("markRead upserts into AdminNotificationRead and writes AdminAuditLog", async () => {
      const notifService = new NotificationsService(mockPrisma);
      const res = await notifService.markRead(adminId, "notif-1", "127.0.0.1", "TestAgent");

      expect(res.success).toBe(true);
      expect(mockPrisma.adminNotificationRead.upsert).toHaveBeenCalledWith({
        where: {
          adminUserId_notificationId: {
            adminUserId: adminId,
            notificationId: "notif-1",
          },
        },
        create: expect.objectContaining({
          adminUserId: adminId,
          notificationId: "notif-1",
        }),
        update: expect.any(Object),
      });
      expect(mockPrisma.adminAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          adminUserId: adminId,
          action: "UPDATE",
          targetType: "STAFF",
        }),
      });
    });

    it("getNotifications reflects persistent read receipts", async () => {
      mockPrisma.adminNotificationRead.findMany.mockResolvedValue([
        { notificationId: "notif-dispatch-fleet" },
      ]);

      const notifService = new NotificationsService(mockPrisma);
      const res = await notifService.getNotifications(adminId);

      const fleetNotif = res.notifications.find((n) => n.id === "notif-dispatch-fleet");
      expect(fleetNotif?.isRead).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // 5. SettingsService: OpsPolicy
  // ---------------------------------------------------------------------------
  describe("SettingsService: OpsPolicy management", () => {
    it("getOpsPolicies lists policies from OpsPolicy table", async () => {
      mockPrisma.opsPolicy.findMany.mockResolvedValue([
        {
          id: "pol-1",
          policyKey: "surge_pricing",
          policyName: "Surge Pricing",
          config: { multiplier: 1.5 },
          effectiveFrom: new Date(),
          effectiveTo: null,
          updatedByUser: {
            id: adminId,
            fullName: "Admin",
            emailNormalized: "admin@fillcart.internal",
            displayEmail: null,
          },
          updatedAt: new Date(),
        },
      ]);

      const settingsService = new SettingsService(mockPrisma);
      const res = await settingsService.getOpsPolicies();

      expect(res.policies.length).toBe(1);
      expect((res.policies[0] as any).policyKey).toBe("surge_pricing");
    });

    it("updateOpsPolicy upserts policy in OpsPolicy table and writes AdminAuditLog", async () => {
      mockPrisma.opsPolicy.findUnique.mockResolvedValue(null);
      mockPrisma.opsPolicy.upsert.mockResolvedValue({
        id: "pol-new",
        policyKey: "surge_pricing",
        policyName: "Surge Pricing",
        config: { baseMultiplier: 1.25, maxMultiplier: 2.5 },
        effectiveFrom: new Date(),
        effectiveTo: null,
        updatedByUser: {
          id: adminId,
          fullName: "Admin",
          emailNormalized: "admin@fillcart.internal",
          displayEmail: null,
        },
        updatedAt: new Date(),
      });

      const settingsService = new SettingsService(mockPrisma);
      const res = await settingsService.updateOpsPolicy(
        "surge_pricing",
        { policyName: "Surge Pricing", config: { baseMultiplier: 1.25, maxMultiplier: 2.5 } },
        adminId,
        "127.0.0.1",
        "TestAgent"
      );

      expect(res.policyKey).toBe("surge_pricing");
      expect(mockPrisma.opsPolicy.upsert).toHaveBeenCalled();
      expect(mockPrisma.adminAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          adminUserId: adminId,
          action: "CREATE",
          targetType: "SETTING",
          targetId: "pol-new",
        }),
      });
    });

    it("updateOpsPolicy throws BadRequestError on unknown policy key", async () => {
      const settingsService = new SettingsService(mockPrisma);
      await expect(
        settingsService.updateOpsPolicy(
          "unregistered_unknown_key",
          { config: { value: 1 } },
          adminId,
          "127.0.0.1",
          "TestAgent"
        )
      ).rejects.toThrow(BadRequestError);
    });

    it("updateOpsPolicy throws BadRequestError when config fails key-specific schema validation", async () => {
      const settingsService = new SettingsService(mockPrisma);
      await expect(
        settingsService.updateOpsPolicy(
          "surge_pricing",
          { config: { multiplier: -1 } }, // invalid: multiplier must be >= 1
          adminId,
          "127.0.0.1",
          "TestAgent"
        )
      ).rejects.toThrow(BadRequestError);
    });
  });
});
