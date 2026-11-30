import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import crypto from "node:crypto";
import { createApp } from "../../src/app.js";
import { validateConfig } from "../../src/config/env.js";
import { getPrismaClient } from "../../src/database/index.js";
import { CryptoService } from "../../src/modules/auth/services/crypto.service.js";
import { SessionService } from "../../src/modules/auth/services/session.service.js";
import { seedAdminModulesPermissions } from "../../prisma/seeds/admin-modules.seed.js";
import type { Express } from "express";
import type { PrismaClient } from "../../src/database/generated/client/client.js";

describe("Live Batch 1 Routes End-to-End Tests (PostgreSQL DB)", () => {
  let app: Express;
  let prisma: PrismaClient;
  let cryptoService: CryptoService;
  let sessionService: SessionService;

  let superAdminToken: string;
  let superAdminUserId: string;

  let supportAdminToken: string;
  let supportAdminUserId: string;

  let operationsAdminToken: string;
  let operationsAdminUserId: string;

  let financeAdminToken: string;
  let financeAdminUserId: string;

  let adminRole: { id: string; name: string };

  let validSettingsGrant: string;

  beforeAll(async () => {
    const { privateKey: authPriv, publicKey: authPub } = crypto.generateKeyPairSync("ed25519");
    const jwtActivePrivateKeyPem = authPriv.export({ type: "pkcs8", format: "pem" }) as string;
    const jwtActivePublicKeyPem = authPub.export({ type: "spki", format: "pem" }) as string;

    const config = validateConfig({
      DATABASE_URL:
        process.env.MIGRATION_DATABASE_URL ||
        "postgresql://fillcart_user:fillcart_pass@127.0.0.1:5432/fillcart?schema=public",
      MIGRATION_DATABASE_URL:
        "postgresql://fillcart_user:fillcart_pass@127.0.0.1:5432/fillcart?schema=public",
      JWT_ISSUER_URL: "https://auth.fillcart.internal",
      JWT_ACTIVE_KID: "k-test-batch1-suite",
      JWT_ACTIVE_PRIVATE_KEY_PEM: jwtActivePrivateKeyPem,
      JWT_ACTIVE_PUBLIC_KEY_PEM: jwtActivePublicKeyPem,
      LOG_LEVEL: "silent",
      NODE_ENV: "test",
    });

    app = createApp(config);
    prisma = getPrismaClient(config);

    cryptoService = new CryptoService(config);
    sessionService = new SessionService(prisma, cryptoService, config.JWT_ISSUER_URL);

    // Run permissions seed
    await seedAdminModulesPermissions(prisma);

    const adminRoleRecord = await prisma.role.upsert({
      where: { name: "ADMIN" },
      update: {},
      create: {
        name: "ADMIN",
        description: "Admin Core Role",
        isSystem: true,
      },
    });
    adminRole = { id: adminRoleRecord.id, name: adminRoleRecord.name };

    // 1. Setup Super Admin
    superAdminUserId = crypto.randomUUID();
    const superEmail = `super_b1_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: superAdminUserId,
        emailNormalized: superEmail.toLowerCase(),
        displayEmail: superEmail,
        fullName: "Super Admin Batch 1",
        accountType: "ADMIN",
        status: "ACTIVE",
        roleId: adminRole.id,
      },
    });

    const superProfile = await prisma.permissionProfile.findUniqueOrThrow({
      where: { name: "Super Admin" },
    });
    await prisma.adminProfileAssignment.create({
      data: {
        userId: superAdminUserId,
        profileId: superProfile.id,
        assignedBy: superAdminUserId,
      },
    });

    const superSession = await sessionService.createSession(superAdminUserId, {
      ipAddress: "127.0.0.1",
      userAgent: "vitest-batch1-super",
    });
    superAdminToken = superSession.accessToken;

    // 2. Setup Support Admin (Restricted Profile)
    supportAdminUserId = crypto.randomUUID();
    const supportEmail = `support_b1_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: supportAdminUserId,
        emailNormalized: supportEmail.toLowerCase(),
        displayEmail: supportEmail,
        fullName: "Support Admin Batch 1",
        accountType: "ADMIN",
        status: "ACTIVE",
        roleId: adminRole.id,
      },
    });

    const supportProfile = await prisma.permissionProfile.findUniqueOrThrow({
      where: { name: "Support" },
    });
    await prisma.adminProfileAssignment.create({
      data: {
        userId: supportAdminUserId,
        profileId: supportProfile.id,
        assignedBy: superAdminUserId,
      },
    });

    const supportSession = await sessionService.createSession(supportAdminUserId, {
      ipAddress: "127.0.0.1",
      userAgent: "vitest-batch1-support",
    });
    supportAdminToken = supportSession.accessToken;

    // 3. Setup Operations Admin
    operationsAdminUserId = crypto.randomUUID();
    const opsEmail = `ops_b1_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: operationsAdminUserId,
        emailNormalized: opsEmail.toLowerCase(),
        displayEmail: opsEmail,
        fullName: "Operations Admin Batch 1",
        accountType: "ADMIN",
        status: "ACTIVE",
        roleId: adminRole.id,
      },
    });

    const opsProfile = await prisma.permissionProfile.findUniqueOrThrow({
      where: { name: "Operations" },
    });
    await prisma.adminProfileAssignment.create({
      data: {
        userId: operationsAdminUserId,
        profileId: opsProfile.id,
        assignedBy: superAdminUserId,
      },
    });

    const opsSession = await sessionService.createSession(operationsAdminUserId, {
      ipAddress: "127.0.0.1",
      userAgent: "vitest-batch1-ops",
    });
    operationsAdminToken = opsSession.accessToken;

    // 4. Setup Finance Admin
    financeAdminUserId = crypto.randomUUID();
    const financeEmail = `finance_b1_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: financeAdminUserId,
        emailNormalized: financeEmail.toLowerCase(),
        displayEmail: financeEmail,
        fullName: "Finance Admin Batch 1",
        accountType: "ADMIN",
        status: "ACTIVE",
        roleId: adminRole.id,
      },
    });

    const financeProfile = await prisma.permissionProfile.findUniqueOrThrow({
      where: { name: "Finance" },
    });
    await prisma.adminProfileAssignment.create({
      data: {
        userId: financeAdminUserId,
        profileId: financeProfile.id,
        assignedBy: superAdminUserId,
      },
    });

    const financeSession = await sessionService.createSession(financeAdminUserId, {
      ipAddress: "127.0.0.1",
      userAgent: "vitest-batch1-finance",
    });
    financeAdminToken = financeSession.accessToken;

    // 5. Settings grant token for Super Admin
    validSettingsGrant = cryptoService.signJwt({
      userId: superAdminUserId,
      scope: "settings",
      sub: superAdminUserId,
      aud: "admin-backend",
      exp: Math.floor(Date.now() / 1000) + 900,
    });
  }, 30000);

  // ---------------------------------------------------------------------------
  // A. GET /api/v1/admin/me
  // ---------------------------------------------------------------------------
  describe("GET /api/v1/admin/me", () => {
    it("GET /me returns 200 with authenticated Super Admin profile details", async () => {
      const res = await request(app)
        .get("/api/v1/admin/me")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(superAdminUserId);
      expect(res.body.data.fullName).toBe("Super Admin Batch 1");
      expect(res.body.data.roleName).toBe("Super Admin");
      expect(Array.isArray(res.body.data.permissions)).toBe(true);
    });

    it("GET /me returns 200 for Operations admin without requiring staff permissions", async () => {
      const res = await request(app)
        .get("/api/v1/admin/me")
        .set("Authorization", `Bearer ${operationsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(operationsAdminUserId);
      expect(res.body.data.roleName).toBe("Operations");
    });

    it("GET /me returns 200 for Finance admin without requiring staff permissions", async () => {
      const res = await request(app)
        .get("/api/v1/admin/me")
        .set("Authorization", `Bearer ${financeAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(financeAdminUserId);
      expect(res.body.data.roleName).toBe("Finance");
    });

    it("GET /me returns 200 for Support admin without requiring staff permissions", async () => {
      const res = await request(app)
        .get("/api/v1/admin/me")
        .set("Authorization", `Bearer ${supportAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(supportAdminUserId);
      expect(res.body.data.roleName).toBe("Support");
    });

    it("GET /me returns 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/admin/me");
      expect(res.status).toBe(401);
    });

    it("PATCH /staff/:id/status returns 404 when target staff user does not exist", async () => {
      const nonExistentId = crypto.randomUUID();
      const res = await request(app)
        .patch(`/api/v1/admin/staff/${nonExistentId}/status`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          status: "SUSPENDED",
          reason: "Test non-existent user",
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe("NOT_FOUND");
    });
  });

  // ---------------------------------------------------------------------------
  // B. GET /api/v1/admin/search
  // ---------------------------------------------------------------------------
  describe("GET /api/v1/admin/search", () => {
    it("returns 200 with unified search results across entities", async () => {
      const res = await request(app)
        .get("/api/v1/admin/search?q=Super&limit=5")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.results)).toBe(true);
    });

    it("scopes search results by permissions: Support admin gets no staff results", async () => {
      // 1. Create a staff user with a unique name to match search query
      const uniqueStaffName = `ScopedStaff_${Date.now()}`;
      const staffSearchUser = await prisma.user.create({
        data: {
          id: crypto.randomUUID(),
          emailNormalized: `scoped_staff_${Date.now()}@fillcart.internal`,
          displayEmail: `ScopedStaff_${Date.now()}@fillcart.internal`,
          fullName: uniqueStaffName,
          accountType: "ADMIN",
          status: "ACTIVE",
          roleId: adminRole.id,
        },
      });

      // Super Admin has staff:view permission -> returns the staff user
      const superRes = await request(app)
        .get(`/api/v1/admin/search?q=${uniqueStaffName}`)
        .set("Authorization", `Bearer ${superAdminToken}`);
      expect(superRes.status).toBe(200);
      expect(superRes.body.results.some((r: any) => r.category === "Staff" && r.id === staffSearchUser.id)).toBe(true);

      // Support Admin lacks staff:view permission -> returns zero staff results
      const supportRes = await request(app)
        .get(`/api/v1/admin/search?q=${uniqueStaffName}`)
        .set("Authorization", `Bearer ${supportAdminToken}`);
      expect(supportRes.status).toBe(200);
      const staffResults = supportRes.body.results.filter((r: any) => r.category === "Staff");
      expect(staffResults.length).toBe(0);
    });

    it("returns 400 when query string 'q' is missing", async () => {
      const res = await request(app)
        .get("/api/v1/admin/search")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(400);
    });

    it("returns 401 when unauthenticated", async () => {
      const res = await request(app).get("/api/v1/admin/search?q=test");
      expect(res.status).toBe(401);
    });
  });

  // ---------------------------------------------------------------------------
  // C. Support Tickets: GET & POST /api/v1/admin/support/tickets
  // ---------------------------------------------------------------------------
  describe("GET & POST /api/v1/admin/support/tickets", () => {
    let createdTicketId: string;

    it("POST /tickets returns 201, creates SupportTicket in DB and writes audit row", async () => {
      const res = await request(app)
        .post("/api/v1/admin/support/tickets")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          subject: "Test Logistics Incident",
          category: "DISPATCH_SYSTEM",
          priority: "HIGH",
          description: "Rider dispatch timeout in North Sector",
        });

      expect(res.status).toBe(201);
      expect(res.body.ticketNumber).toBeDefined();
      expect(res.body.status).toBe("OPEN");
      createdTicketId = res.body.id;

      // Verify row exists in DB
      const dbTicket = await prisma.supportTicket.findUnique({
        where: { id: createdTicketId },
      });
      expect(dbTicket).not.toBeNull();
      expect(dbTicket?.subject).toBe("Test Logistics Incident");

      // Verify audit log (AdminAuditLog with targetType: SUPPORT_TICKET)
      const audit = await prisma.adminAuditLog.findFirst({
        where: { targetId: createdTicketId, action: "CREATE", targetType: "SUPPORT_TICKET" },
      });
      expect(audit).not.toBeNull();
    });

    it("GET /tickets returns 200 with paginated tickets from SupportTicket table", async () => {
      const res = await request(app)
        .get("/api/v1/admin/support/tickets?page=1&limit=10")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body.pagination).toBeDefined();
      expect(res.body.pagination.total).toBeGreaterThanOrEqual(1);
    });

    it("POST /tickets returns 400 on invalid category", async () => {
      const res = await request(app)
        .post("/api/v1/admin/support/tickets")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          subject: "Invalid Category Test",
          category: "INVALID_CAT",
          description: "Testing validation failure",
        });

      expect(res.status).toBe(400);
    });

    it("POST /tickets returns 401 when unauthenticated", async () => {
      const res = await request(app)
        .post("/api/v1/admin/support/tickets")
        .send({
          subject: "No auth",
          category: "OTHER",
          description: "No auth test",
        });

      expect(res.status).toBe(401);
    });
  });

  // ---------------------------------------------------------------------------
  // D. Persistent Notifications: GET, PATCH /read, POST /mark-all-read
  // ---------------------------------------------------------------------------
  describe("Notifications Read Persistence", () => {
    it("GET /notifications returns 200 with notifications and unreadCount", async () => {
      const res = await request(app)
        .get("/api/v1/admin/notifications")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.notifications)).toBe(true);
      expect(typeof res.body.unreadCount).toBe("number");
    });

    it("PATCH /notifications/:id/read returns 200, persists read receipt in DB and writes audit row", async () => {
      const notifId = "notif-dispatch-fleet";
      const res = await request(app)
        .patch(`/api/v1/admin/notifications/${notifId}/read`)
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify row exists in AdminNotificationRead table
      const readRow = await prisma.adminNotificationRead.findUnique({
        where: {
          adminUserId_notificationId: {
            adminUserId: superAdminUserId,
            notificationId: notifId,
          },
        },
      });
      expect(readRow).not.toBeNull();

      // Verify audit row
      const audit = await prisma.adminAuditLog.findFirst({
        where: {
          adminUserId: superAdminUserId,
          targetId: notifId,
          action: "UPDATE",
        },
      });
      expect(audit).not.toBeNull();
    });

    it("POST /notifications/mark-all-read returns 200 and marks remaining notifications read in DB", async () => {
      const res = await request(app)
        .post("/api/v1/admin/notifications/mark-all-read")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify notifications now have unreadCount = 0
      const checkRes = await request(app)
        .get("/api/v1/admin/notifications")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(checkRes.body.unreadCount).toBe(0);
    });

    it("PATCH /notifications/:id/read returns 401 when unauthenticated", async () => {
      const res = await request(app).patch("/api/v1/admin/notifications/notif-1/read");
      expect(res.status).toBe(401);
    });
  });

  // ---------------------------------------------------------------------------
  // E. Settings: OpsPolicy GET & PUT behind x-settings-grant
  // ---------------------------------------------------------------------------
  describe("Settings OpsPolicy GET & PUT behind x-settings-grant", () => {
    it("GET /settings/ops-policies returns 403 when x-settings-grant header is missing", async () => {
      const res = await request(app)
        .get("/api/v1/admin/settings/ops-policies")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(403);
    });

    it("GET /settings/ops-policies returns 200 when valid x-settings-grant is provided", async () => {
      const res = await request(app)
        .get("/api/v1/admin/settings/ops-policies")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .set("x-settings-grant", validSettingsGrant);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.policies)).toBe(true);
    });

    it("PUT /settings/ops-policies/:key returns 200, upserts OpsPolicy in DB and writes audit row", async () => {
      const policyKey = "surge_pricing";
      const res = await request(app)
        .put(`/api/v1/admin/settings/ops-policies/${policyKey}`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .set("x-settings-grant", validSettingsGrant)
        .send({
          policyName: "Surge Multiplier Policy",
          config: { baseMultiplier: 1.25, maxMultiplier: 2.5 },
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.policy.policyKey).toBe(policyKey);

      // Verify row exists in DB
      const dbPolicy = await prisma.opsPolicy.findUnique({
        where: { policyKey },
      });
      expect(dbPolicy).not.toBeNull();
      expect(dbPolicy?.policyName).toBe("Surge Multiplier Policy");

      // Verify audit row
      const audit = await prisma.adminAuditLog.findFirst({
        where: { targetId: dbPolicy!.id, action: "CREATE" },
      });
      expect(audit).not.toBeNull();
    });

    it("PUT /settings/ops-policies/:key returns 400 when policy key is unknown", async () => {
      const res = await request(app)
        .put("/api/v1/admin/settings/ops-policies/unregistered_custom_key")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .set("x-settings-grant", validSettingsGrant)
        .send({
          config: { some: "value" },
        });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toContain("Unknown policy key");
    });

    it("PUT /settings/ops-policies/:key returns 400 on invalid config failing schema validation", async () => {
      const res = await request(app)
        .put("/api/v1/admin/settings/ops-policies/surge_pricing")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .set("x-settings-grant", validSettingsGrant)
        .send({
          config: { baseMultiplier: -5 }, // invalid: baseMultiplier must be >= 1
        });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toContain("Validation failed for policy 'surge_pricing'");
    });

    it("PUT /settings/ops-policies/:key returns 403 when user lacks admin:manage", async () => {
      // Create settings grant for Support Admin
      const supportSettingsGrant = cryptoService.signJwt({
        userId: supportAdminUserId,
        scope: "settings",
        sub: supportAdminUserId,
        aud: "admin-backend",
        exp: Math.floor(Date.now() / 1000) + 900,
      });

      // Support profile lacks admin:manage
      const res = await request(app)
        .put("/api/v1/admin/settings/ops-policies/surge_pricing")
        .set("Authorization", `Bearer ${supportAdminToken}`)
        .set("x-settings-grant", supportSettingsGrant)
        .send({
          config: { baseMultiplier: 1.5, maxMultiplier: 2.0 },
        });

      expect(res.status).toBe(403);
    });
  });

  // ---------------------------------------------------------------------------
  // F. Settings Lockout: POST /api/v1/admin/auth/verify-settings-access
  // ---------------------------------------------------------------------------
  describe("Settings Re-Authentication Lockout: POST /api/v1/admin/auth/verify-settings-access", () => {
    it("returns 403 with code SETTINGS_ACCESS_LOCKED when 5 failed verification attempts occur", async () => {
      const rateLimitKey = `settings-attempt:${superAdminUserId}`;
      for (let i = 0; i < 5; i++) {
        await prisma.rateLimitRecord.create({
          data: {
            id: crypto.randomUUID(),
            key: rateLimitKey,
            timestamp: new Date(),
          },
        });
      }

      const res = await request(app)
        .post("/api/v1/admin/auth/verify-settings-access")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          password: "any-dummy-password",
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("SETTINGS_ACCESS_LOCKED");

      // Clean up rate limit records
      await prisma.rateLimitRecord.deleteMany({
        where: { key: rateLimitKey },
      });
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });
});
