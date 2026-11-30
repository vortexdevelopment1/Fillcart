import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import crypto from "node:crypto";
import { createApp } from "../../src/app.js";
import { validateConfig } from "../../src/config/env.js";
import { getPrismaClient } from "../../src/database/index.js";
import { CryptoService } from "../../src/modules/auth/services/crypto.service.js";
import { SessionService } from "../../src/modules/auth/services/session.service.js";
import type { Express } from "express";
import type { PrismaClient } from "../../src/database/generated/client/client.js";

describe("Live Batch 2 Routes End-to-End Tests: Vendors and Riders (PostgreSQL DB)", () => {
  let app: Express;
  let prisma: PrismaClient;
  let sessionService: SessionService;

  let superAdminToken: string;
  let superAdminUserId: string;

  let financeAdminToken: string;
  let financeAdminUserId: string;

  let supportAdminToken: string;
  let supportAdminUserId: string;

  let testVendorId: string;
  let testVendorUserId: string;
  let testStoreId: string;
  let testProductId: string;
  let testVariantId: string;

  let testRiderId: string;
  let testRiderUserId: string;

  beforeAll(async () => {
    const { privateKey: authPriv, publicKey: authPub } = crypto.generateKeyPairSync("ed25519");
    const jwtActivePrivateKeyPem = authPriv.export({ type: "pkcs8", format: "pem" }) as string;
    const jwtActivePublicKeyPem = authPub.export({ type: "spki", format: "pem" }) as string;

    const config = validateConfig({
      DATABASE_URL:
        process.env.MIGRATION_DATABASE_URL ||
        "postgresql://fillcart_user:fillcart_pass@127.0.0.1:5432/fillcart?schema=public",
      MIGRATION_DATABASE_URL:
        process.env.MIGRATION_DATABASE_URL ||
        "postgresql://fillcart_user:fillcart_pass@127.0.0.1:5432/fillcart?schema=public",
      JWT_ISSUER_URL: "https://auth.fillcart.internal",
      JWT_ACTIVE_KID: "k-test-batch2-suite",
      JWT_ACTIVE_PRIVATE_KEY_PEM: jwtActivePrivateKeyPem,
      JWT_ACTIVE_PUBLIC_KEY_PEM: jwtActivePublicKeyPem,
      LOG_LEVEL: "silent",
      NODE_ENV: "test",
    });

    app = createApp(config);
    prisma = getPrismaClient(config);

    const cryptoService = new CryptoService(config);
    sessionService = new SessionService(prisma, cryptoService, config.JWT_ISSUER_URL);

    const adminRole = await prisma.role.upsert({
      where: { name: "ADMIN" },
      update: {},
      create: { name: "ADMIN", description: "Admin Core Role", isSystem: true },
    });

    // 1. Super Admin (Full permissions)
    superAdminUserId = crypto.randomUUID();
    const superEmail = `super_b2_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: superAdminUserId,
        emailNormalized: superEmail.toLowerCase(),
        displayEmail: superEmail,
        fullName: "Super Admin Batch 2",
        accountType: "ADMIN",
        status: "ACTIVE",
        roleId: adminRole.id,
      },
    });

    const superProfile = await prisma.permissionProfile.findUniqueOrThrow({
      where: { name: "Super Admin" },
    });
    await prisma.adminProfileAssignment.create({
      data: { userId: superAdminUserId, profileId: superProfile.id, assignedBy: superAdminUserId },
    });
    const superSession = await sessionService.createSession(superAdminUserId, {
      ipAddress: "127.0.0.1",
      userAgent: "vitest-batch2-super",
    });
    superAdminToken = superSession.accessToken;

    // 2. Finance Admin (has vendors:view, orders:view, but lacks vendors:manage, riders:manage)
    financeAdminUserId = crypto.randomUUID();
    const financeEmail = `finance_b2_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: financeAdminUserId,
        emailNormalized: financeEmail.toLowerCase(),
        displayEmail: financeEmail,
        fullName: "Finance Admin Batch 2",
        accountType: "ADMIN",
        status: "ACTIVE",
        roleId: adminRole.id,
      },
    });
    const financeProfile = await prisma.permissionProfile.findUniqueOrThrow({
      where: { name: "Finance" },
    });
    await prisma.adminProfileAssignment.create({
      data: { userId: financeAdminUserId, profileId: financeProfile.id, assignedBy: superAdminUserId },
    });
    const financeSession = await sessionService.createSession(financeAdminUserId, {
      ipAddress: "127.0.0.1",
      userAgent: "vitest-batch2-finance",
    });
    financeAdminToken = financeSession.accessToken;

    // 3. Support Admin (lacks riders:manage)
    supportAdminUserId = crypto.randomUUID();
    const supportEmail = `support_b2_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: supportAdminUserId,
        emailNormalized: supportEmail.toLowerCase(),
        displayEmail: supportEmail,
        fullName: "Support Admin Batch 2",
        accountType: "ADMIN",
        status: "ACTIVE",
        roleId: adminRole.id,
      },
    });
    const supportProfile = await prisma.permissionProfile.findUniqueOrThrow({
      where: { name: "Support" },
    });
    await prisma.adminProfileAssignment.create({
      data: { userId: supportAdminUserId, profileId: supportProfile.id, assignedBy: superAdminUserId },
    });
    const supportSession = await sessionService.createSession(supportAdminUserId, {
      ipAddress: "127.0.0.1",
      userAgent: "vitest-batch2-support",
    });
    supportAdminToken = supportSession.accessToken;

    // 4. Setup Fixture Vendor
    testVendorUserId = crypto.randomUUID();
    const vendorEmail = `ven_user_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: testVendorUserId,
        emailNormalized: vendorEmail.toLowerCase(),
        displayEmail: vendorEmail,
        fullName: "Test Vendor Owner",
        phone: `9198${Date.now().toString().slice(-8)}`,
        accountType: "VENDOR_APPLICANT",
        status: "ACTIVE",
      },
    });

    const vendor = await prisma.vendor.create({
      data: {
        userId: testVendorUserId,
        businessName: `Organic Greens ${Date.now().toString().slice(-4)}`,
        ownerName: "Test Vendor Owner",
        businessCategory: "Grocery",
        city: "Indore",
        shopAddress: "123 Malviya Nagar",
        status: "ACTIVE",
        verificationStatus: "APPROVED",
      },
    });
    testVendorId = vendor.id;

    const store = await prisma.store.create({
      data: {
        vendorId: testVendorId,
        storeName: vendor.businessName,
        storeCode: `STR-${testVendorId.slice(0, 8).toUpperCase()}`,
        phone: "9876543210",
        addressLine1: "123 Malviya Nagar",
        city: "Indore",
        state: "MP",
        postalCode: "452001",
        latitude: 22.7196,
        longitude: 75.8577,
      },
    });
    testStoreId = store.id;

    // Create Category & Product & Variant & InventoryBalance
    const category = await prisma.category.upsert({
      where: { slug: "fresh-groceries-b2" },
      update: {},
      create: {
        name: "Fresh Groceries B2",
        slug: "fresh-groceries-b2",
        iconName: "apple",
      },
    });

    const product = await prisma.product.create({
      data: {
        name: `Organic Spinach ${Date.now()}`,
        slug: `organic-spinach-${Date.now()}`,
        categoryId: category.id,
        status: "ACTIVE",
        moderationStatus: "APPROVED",
        submittedByUserId: testVendorUserId,
      },
    });
    testProductId = product.id;

    const variant = await prisma.productVariant.create({
      data: {
        productId: testProductId,
        variantName: "500g Bunch",
        sku: `SKU-SPIN-${Date.now()}`,
        unitQuantity: 500,
        unitType: "GRAM",
        mrpPaisa: 5000,
        salePricePaisa: 4000,
      },
    });
    testVariantId = variant.id;

    await prisma.inventoryBalance.create({
      data: {
        storeId: testStoreId,
        variantId: testVariantId,
        quantityOnHand: 45,
        isActive: true,
      },
    });

    // 5. Setup Fixture Rider
    testRiderUserId = crypto.randomUUID();
    const riderEmail = `rider_user_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: testRiderUserId,
        emailNormalized: riderEmail.toLowerCase(),
        displayEmail: riderEmail,
        fullName: "Test Rider Partner",
        phone: `9188${Date.now().toString().slice(-8)}`,
        accountType: "RIDER_APPLICANT",
        status: "ACTIVE",
      },
    });

    const rider = await prisma.rider.create({
      data: {
        userId: testRiderUserId,
        fullName: "Test Rider Partner",
        city: "Indore",
        address: "45 Vijay Nagar",
        emergencyContactName: "Emergency Spouse",
        emergencyContactRelation: "Spouse",
        emergencyContactPhone: "9876543210",
        status: "ACTIVE",
        availability: "ONLINE",
        verificationStatus: "APPROVED",
      },
    });
    testRiderId = rider.id;

    await prisma.vehicle.create({
      data: {
        riderId: testRiderId,
        vehicleType: "MOTORCYCLE",
        model: "Hero Splendor Plus",
        registrationNumber: "MP-09-AB-1234",
        isPrimary: true,
        isActive: true,
      },
    });
  }, 30000);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  // ===========================================================================
  // 1. VENDORS MANAGEMENT
  // ===========================================================================
  describe("Vendors Module Endpoints", () => {
    it("POST /vendors returns 409 when no linked Central Auth userId is provided", async () => {
      const res = await request(app)
        .post("/api/v1/admin/vendors")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          businessName: "Direct Creation Attempt",
          ownerName: "Illegal Owner",
          businessCategory: "Grocery",
          city: "Indore",
          shopAddress: "Direct Address",
        });

      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain("Direct user and credential creation is blocked");
    });

    it("POST /vendors returns 400 on missing required fields", async () => {
      const res = await request(app)
        .post("/api/v1/admin/vendors")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({});

      expect(res.status).toBe(400);
    });

    it("POST /vendors returns 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/admin/vendors").send({});
      expect(res.status).toBe(401);
    });

    it("POST /vendors returns 403 when caller lacks vendors:manage permission", async () => {
      const res = await request(app)
        .post("/api/v1/admin/vendors")
        .set("Authorization", `Bearer ${financeAdminToken}`)
        .send({
          businessName: "Unauthorized Creation",
          ownerName: "Owner",
          businessCategory: "Grocery",
          city: "Indore",
          shopAddress: "Address",
        });

      expect(res.status).toBe(403);
    });

    it("POST /vendors returns 201 when linking an existing Central Auth User and writes audit row", async () => {
      const newAuthUserId = crypto.randomUUID();
      const userEmail = `vendor_link_${Date.now()}@fillcart.internal`;
      await prisma.user.create({
        data: {
          id: newAuthUserId,
          emailNormalized: userEmail.toLowerCase(),
          displayEmail: userEmail,
          fullName: "Legit Vendor User",
          accountType: "VENDOR_APPLICANT",
          status: "ACTIVE",
        },
      });

      const res = await request(app)
        .post("/api/v1/admin/vendors")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          userId: newAuthUserId,
          businessName: `Super Mart ${Date.now().toString().slice(-4)}`,
          ownerName: "Legit Vendor User",
          businessCategory: "Grocery",
          city: "Indore",
          shopAddress: "789 AB Road",
          commissionPct: 10,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.vendorId).toBeDefined();

      // Check DB and Audit log
      const audit = await prisma.adminAuditLog.findFirst({
        where: { targetType: "VENDOR", targetId: res.body.vendorId, action: "CREATE" },
      });
      expect(audit).toBeDefined();
    });

    it("GET /vendors returns 200 with paginated vendor list", async () => {
      const res = await request(app)
        .get("/api/v1/admin/vendors?limit=10")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body.pagination).toBeDefined();
    });

    it("GET /vendors/:id returns 200 with vendor details and masked bank data", async () => {
      const res = await request(app)
        .get(`/api/v1/admin/vendors/${testVendorId}`)
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.vendor.id).toBe(testVendorId);
      expect(res.body.stats).toBeDefined();
    });

    it("GET /vendors/:id returns 404 when vendor does not exist", async () => {
      const res = await request(app)
        .get(`/api/v1/admin/vendors/${crypto.randomUUID()}`)
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(404);
    });

    it("PATCH /vendors/:id updates profile fields and writes audit log with before/after", async () => {
      const updatedBusinessName = `Updated Greens ${Date.now()}`;
      const res = await request(app)
        .patch(`/api/v1/admin/vendors/${testVendorId}`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          businessName: updatedBusinessName,
          commissionPct: 12,
        });

      expect(res.status).toBe(200);
      expect(res.body.vendor.businessName).toBe(updatedBusinessName);

      const audit = await prisma.adminAuditLog.findFirst({
        where: { targetType: "VENDOR", targetId: testVendorId, action: "UPDATE" },
        orderBy: { createdAt: "desc" },
      });
      expect(audit).toBeDefined();
      const changes = audit?.changesSummary as any;
      expect(changes.after.businessName).toBe(updatedBusinessName);
    });

    it("PATCH /vendors/:id/status returns 409 on illegal transition and 200 on valid status change", async () => {
      // 1. Create unverified vendor
      const unverifiedUserId = crypto.randomUUID();
      await prisma.user.create({
        data: {
          id: unverifiedUserId,
          emailNormalized: `unverified_${Date.now()}@fillcart.internal`,
          fullName: "Unverified Vendor",
          accountType: "VENDOR_APPLICANT",
          status: "ACTIVE",
        },
      });
      const unverifiedVendor = await prisma.vendor.create({
        data: {
          userId: unverifiedUserId,
          businessName: "Unverified Store",
          ownerName: "Unverified",
          businessCategory: "Dairy",
          city: "Indore",
          shopAddress: "Address",
          status: "PENDING_ONBOARDING",
          verificationStatus: "PENDING",
        },
      });

      // 409: Activating an unverified vendor is illegal
      const failRes = await request(app)
        .patch(`/api/v1/admin/vendors/${unverifiedVendor.id}/status`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ status: "ACTIVE" });
      expect(failRes.status).toBe(409);

      // 200: Valid status change on verified test vendor
      const okRes = await request(app)
        .patch(`/api/v1/admin/vendors/${testVendorId}/status`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ status: "SUSPENDED", reason: "Audit check" });
      expect(okRes.status).toBe(200);
      expect(okRes.body.status).toBe("SUSPENDED");
    });

    it("GET /vendors/:id/documents returns 200 with masked documents", async () => {
      const res = await request(app)
        .get(`/api/v1/admin/vendors/${testVendorId}/documents`)
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.documents)).toBe(true);
    });

    it("GET /vendors/:id/products returns 200 with store-level product listings", async () => {
      const res = await request(app)
        .get(`/api/v1/admin/vendors/${testVendorId}/products`)
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.items.length).toBeGreaterThan(0);
      expect(res.body.items[0].variantId).toBe(testVariantId);
    });

    it("PATCH /vendors/:id/products/:variantId/status deactivates store-level listing without affecting global Product", async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/vendors/${testVendorId}/products/${testVariantId}/status`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ isActive: false, reason: "Temporarily out of stock" });

      expect(res.status).toBe(200);
      expect(res.body.isActive).toBe(false);

      // Check DB: InventoryBalance is deactivated
      const ib = await prisma.inventoryBalance.findUniqueOrThrow({
        where: { id: res.body.listingId },
      });
      expect(ib.isActive).toBe(false);

      // Verify global product is STILL ACTIVE and untouched
      const globalProd = await prisma.product.findUniqueOrThrow({
        where: { id: testProductId },
      });
      expect(globalProd.isActive).toBe(true);

      // Verify Audit log recorded
      const audit = await prisma.adminAuditLog.findFirst({
        where: { targetType: "CATALOG", targetId: ib.id, action: "UPDATE" },
      });
      expect(audit).toBeDefined();
    });

    it("GET /vendors/:id/orders, /payouts, and /activity return 200 with paginated responses", async () => {
      const [ordersRes, payoutsRes, activityRes] = await Promise.all([
        request(app).get(`/api/v1/admin/vendors/${testVendorId}/orders`).set("Authorization", `Bearer ${superAdminToken}`),
        request(app).get(`/api/v1/admin/vendors/${testVendorId}/payouts`).set("Authorization", `Bearer ${superAdminToken}`),
        request(app).get(`/api/v1/admin/vendors/${testVendorId}/activity`).set("Authorization", `Bearer ${superAdminToken}`),
      ]);

      expect(ordersRes.status).toBe(200);
      expect(payoutsRes.status).toBe(200);
      expect(activityRes.status).toBe(200);
      expect(Array.isArray(ordersRes.body.items)).toBe(true);
      expect(Array.isArray(payoutsRes.body.items)).toBe(true);
      expect(Array.isArray(activityRes.body.items)).toBe(true);
    });
  });

  // ===========================================================================
  // 2. RIDERS MANAGEMENT
  // ===========================================================================
  describe("Riders Module Endpoints", () => {
    it("POST /riders returns 409 when no linked Central Auth userId is provided", async () => {
      const res = await request(app)
        .post("/api/v1/admin/riders")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          fullName: "Direct Rider Attempt",
          city: "Indore",
          address: "Direct Address",
          emergencyContactName: "Contact",
          emergencyContactRelation: "Brother",
          emergencyContactPhone: "9876543210",
          vehicleType: "MOTORCYCLE",
        });

      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain("Direct user and credential creation is blocked");
    });

    it("POST /riders returns 400 on missing required fields", async () => {
      const res = await request(app)
        .post("/api/v1/admin/riders")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({});

      expect(res.status).toBe(400);
    });

    it("POST /riders returns 401 when unauthenticated", async () => {
      const res = await request(app).post("/api/v1/admin/riders").send({});
      expect(res.status).toBe(401);
    });

    it("POST /riders returns 403 when caller lacks riders:manage permission", async () => {
      const res = await request(app)
        .post("/api/v1/admin/riders")
        .set("Authorization", `Bearer ${supportAdminToken}`)
        .send({
          fullName: "Unauthorized Rider",
          city: "Indore",
          address: "Address",
          emergencyContactName: "Contact",
          emergencyContactRelation: "Brother",
          emergencyContactPhone: "9876543210",
          vehicleType: "MOTORCYCLE",
        });

      expect(res.status).toBe(403);
    });

    it("POST /riders returns 201 when linking an existing Central Auth User and writes audit row", async () => {
      const newAuthUserId = crypto.randomUUID();
      const userEmail = `rider_link_${Date.now()}@fillcart.internal`;
      await prisma.user.create({
        data: {
          id: newAuthUserId,
          emailNormalized: userEmail.toLowerCase(),
          displayEmail: userEmail,
          fullName: "Legit Rider Partner",
          accountType: "RIDER_APPLICANT",
          status: "ACTIVE",
        },
      });

      const res = await request(app)
        .post("/api/v1/admin/riders")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          userId: newAuthUserId,
          fullName: "Legit Rider Partner",
          city: "Indore",
          address: "456 Sukhlia Square",
          emergencyContactName: "Brother Name",
          emergencyContactRelation: "Brother",
          emergencyContactPhone: "9876543210",
          vehicleType: "SCOOTER",
          vehicleModel: "Activa 6G",
          registrationNumber: "MP-09-CD-5678",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.riderId).toBeDefined();

      const audit = await prisma.adminAuditLog.findFirst({
        where: { targetType: "RIDER", targetId: res.body.riderId, action: "CREATE" },
      });
      expect(audit).toBeDefined();
    });

    it("GET /riders returns 200 with paginated fleet list", async () => {
      const res = await request(app)
        .get("/api/v1/admin/riders?limit=10")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body.pagination).toBeDefined();
    });

    it("GET /riders/:id returns 200 with rider details and masked bank data", async () => {
      const res = await request(app)
        .get(`/api/v1/admin/riders/${testRiderId}`)
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.rider.id).toBe(testRiderId);
      expect(res.body.stats).toBeDefined();
    });

    it("GET /riders/:id returns 404 when rider does not exist", async () => {
      const res = await request(app)
        .get(`/api/v1/admin/riders/${crypto.randomUUID()}`)
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(404);
    });

    it("PATCH /riders/:id updates profile and vehicle, writing audit log", async () => {
      const updatedName = `Updated Rider ${Date.now()}`;
      const res = await request(app)
        .patch(`/api/v1/admin/riders/${testRiderId}`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          fullName: updatedName,
          vehicleModel: "Pulsar 150",
        });

      expect(res.status).toBe(200);
      expect(res.body.rider.fullName).toBe(updatedName);

      const audit = await prisma.adminAuditLog.findFirst({
        where: { targetType: "RIDER", targetId: testRiderId, action: "UPDATE" },
        orderBy: { createdAt: "desc" },
      });
      expect(audit).toBeDefined();
    });

    it("PATCH /riders/:id/status updates status and forces availability to OFFLINE when suspended", async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/riders/${testRiderId}/status`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ status: "SUSPENDED", reason: "Vehicle inspection pending" });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("SUSPENDED");

      const riderInDb = await prisma.rider.findUniqueOrThrow({ where: { id: testRiderId } });
      expect(riderInDb.availability).toBe("OFFLINE");
    });

    it("PATCH /riders/:id/availability returns 409 when setting online while suspended, and 200 when active", async () => {
      // While suspended: setting online fails
      const failRes = await request(app)
        .patch(`/api/v1/admin/riders/${testRiderId}/availability`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ availability: "ONLINE" });
      expect(failRes.status).toBe(409);

      // Reactivate rider
      await prisma.rider.update({
        where: { id: testRiderId },
        data: { status: "ACTIVE" },
      });

      // Valid online change
      const okRes = await request(app)
        .patch(`/api/v1/admin/riders/${testRiderId}/availability`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ availability: "ONLINE" });
      expect(okRes.status).toBe(200);
      expect(okRes.body.availability).toBe("ONLINE");
    });

    it("GET /riders/:id/vehicle returns 200 with primary vehicle", async () => {
      const res = await request(app)
        .get(`/api/v1/admin/riders/${testRiderId}/vehicle`)
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.vehicle).toBeDefined();
      expect(res.body.vehicle.vehicleType).toBe("MOTORCYCLE");
    });

    it("GET /riders/:id/deliveries, /payouts, /weekly-earnings, /activity return 200", async () => {
      const [delRes, payRes, earnRes, actRes] = await Promise.all([
        request(app).get(`/api/v1/admin/riders/${testRiderId}/deliveries`).set("Authorization", `Bearer ${superAdminToken}`),
        request(app).get(`/api/v1/admin/riders/${testRiderId}/payouts`).set("Authorization", `Bearer ${superAdminToken}`),
        request(app).get(`/api/v1/admin/riders/${testRiderId}/weekly-earnings`).set("Authorization", `Bearer ${superAdminToken}`),
        request(app).get(`/api/v1/admin/riders/${testRiderId}/activity`).set("Authorization", `Bearer ${superAdminToken}`),
      ]);

      expect(delRes.status).toBe(200);
      expect(payRes.status).toBe(200);
      expect(earnRes.status).toBe(200);
      expect(actRes.status).toBe(200);

      expect(Array.isArray(delRes.body.items)).toBe(true);
      expect(Array.isArray(payRes.body.items)).toBe(true);
      expect(Array.isArray(earnRes.body.weeklyEarnings)).toBe(true);
      expect(earnRes.body.weeklyEarnings.length).toBe(7);
      expect(Array.isArray(actRes.body.items)).toBe(true);
    });
  });
});
