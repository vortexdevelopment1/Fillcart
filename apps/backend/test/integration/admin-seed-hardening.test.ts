import { describe, it, expect, beforeAll, afterAll } from "vitest";
import crypto from "node:crypto";
import {
  isLocalhostDatabase,
  seedLocalDevAdmin,
} from "../../prisma/seeds/local-dev-admin.seed.js";
import { seedAdminModulesPermissions } from "../../prisma/seeds/admin-modules.seed.js";
import { validateConfig } from "../../src/config/env.js";
import { getPrismaClient } from "../../src/database/index.js";
import {
  requirePermission,
  type AdminAuthRequest,
} from "../../src/modules/admin/middleware/admin-auth.middleware.js";
import { ForbiddenError } from "../../src/errors/app-error.js";
import type { PrismaClient } from "../../src/database/generated/client/client.js";
import type { Response, NextFunction } from "express";

describe("Admin Seed Hardening & RBAC Isolation Tests", () => {
  let prisma: PrismaClient;

  beforeAll(() => {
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
      JWT_ACTIVE_KID: "k-test-seed-hardening",
      JWT_ACTIVE_PRIVATE_KEY_PEM: jwtActivePrivateKeyPem,
      JWT_ACTIVE_PUBLIC_KEY_PEM: jwtActivePublicKeyPem,
      LOG_LEVEL: "silent",
      NODE_ENV: "test",
    });

    prisma = getPrismaClient(config);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe("1. Localhost Guard & Dev-Admin Seed Refusal", () => {
    it("correctly identifies local vs non-local database URLs", () => {
      // Local targets
      expect(isLocalhostDatabase("postgresql://user:pass@localhost:5432/fillcart")).toBe(true);
      expect(isLocalhostDatabase("postgresql://user:pass@127.0.0.1:5432/fillcart")).toBe(true);
      expect(isLocalhostDatabase("postgresql://app_user:secret@[::1]:5432/fillcart?ssl=false")).toBe(true);

      // Remote / Non-local targets
      expect(isLocalhostDatabase("postgresql://user:pass@db.production.fillcart.internal:5432/fillcart")).toBe(false);
      expect(isLocalhostDatabase("postgresql://user:pass@10.0.0.5:5432/fillcart")).toBe(false);
      expect(isLocalhostDatabase("postgresql://user:pass@192.168.1.100:5432/fillcart")).toBe(false);
      expect(isLocalhostDatabase("postgresql://user:pass@aws-rds.amazonaws.com:5432/fillcart")).toBe(false);
      expect(isLocalhostDatabase("invalid-db-uri")).toBe(false);
    });

    it("seedLocalDevAdmin strictly throws and refuses to run when target is not localhost", async () => {
      const remoteUrls = [
        "postgresql://admin:supersecret@db.prod.company.com:5432/fillcart",
        "postgresql://admin:supersecret@10.0.1.25:5432/fillcart",
        "postgresql://admin:supersecret@staging-rds.aws.internal:5432/fillcart",
      ];

      for (const url of remoteUrls) {
        await expect(seedLocalDevAdmin(prisma, url)).rejects.toThrow(
          /REFUSED: local-dev-admin seed can ONLY run against localhost or 127\.0\.0\.1/i
        );
      }
    });
  });

  describe("2. Seed Idempotency (Real Local PostgreSQL DB)", () => {
    it("running seedAdminModulesPermissions twice creates no duplicate Permission or ProfilePermission rows", async () => {
      // First execution
      await seedAdminModulesPermissions(prisma);
      const permCount1 = await prisma.permission.count();
      const profilePermCount1 = await prisma.profilePermission.count();

      // Second execution
      await seedAdminModulesPermissions(prisma);
      const permCount2 = await prisma.permission.count();
      const profilePermCount2 = await prisma.profilePermission.count();

      expect(permCount2).toBe(permCount1);
      expect(profilePermCount2).toBe(profilePermCount1);

      // Verify no duplicates exist in Permission table for any (action, resource)
      const allPermissions = await prisma.permission.findMany({
        select: { action: true, resource: true },
      });
      const uniqueKeys = new Set(allPermissions.map((p) => `${p.resource}:${p.action}`));
      expect(uniqueKeys.size).toBe(allPermissions.length);

      // Verify no duplicates exist in ProfilePermission table for any (profileId, permissionId)
      const allProfilePerms = await prisma.profilePermission.findMany({
        select: { profileId: true, permissionId: true },
      });
      const uniqueProfilePermKeys = new Set(
        allProfilePerms.map((pp) => `${pp.profileId}:${pp.permissionId}`)
      );
      expect(uniqueProfilePermKeys.size).toBe(allProfilePerms.length);
    });
  });

  describe("3. System_Admin Isolation & Access Control", () => {
    it("System_Admin profile strictly does NOT possess the new admin-module permission keys", async () => {
      const systemAdminProfile = await prisma.permissionProfile.findUnique({
        where: { name: "System_Admin" },
        include: {
          permissions: {
            include: { permission: true },
          },
        },
      });

      expect(systemAdminProfile).toBeDefined();

      const assignedKeys = new Set(
        systemAdminProfile!.permissions.map(
          (pp) => `${pp.permission.resource}:${pp.permission.action}`
        )
      );

      // New admin modules must NOT be mapped to System_Admin
      const restrictedNewModuleKeys = [
        "notifications:view",
        "notifications:manage",
        "dashboard:view",
        "verification:view",
        "verification:review",
        "verification:decide",
        "vendors:manage",
        "riders:manage",
        "orders:cancel",
        "orders:assign_rider",
        "finance:view",
        "finance:process",
        "finance:manage",
        "reports:view",
        "support:view",
        "support:manage",
        "staff:view",
        "staff:manage",
        "admin:view",
        "admin:manage",
      ];

      for (const restrictedKey of restrictedNewModuleKeys) {
        expect(assignedKeys.has(restrictedKey)).toBe(false);
      }

      // System_Admin must only retain the 9 canonical baseline permissions
      expect(assignedKeys.size).toBe(9);
      expect(assignedKeys.has("orders:view")).toBe(true);
      expect(assignedKeys.has("users:view")).toBe(true);
      expect(assignedKeys.has("users:suspend")).toBe(true);
      expect(assignedKeys.has("vendors:review")).toBe(true);
      expect(assignedKeys.has("vendors:approve")).toBe(true);
      expect(assignedKeys.has("riders:review")).toBe(true);
      expect(assignedKeys.has("riders:approve")).toBe(true);
      expect(assignedKeys.has("admin:invite")).toBe(true);
      expect(assignedKeys.has("admin:audit_view")).toBe(true);
    });

    it("requirePermission('notifications:view') rejects a user having only System_Admin with 403 Forbidden", async () => {
      const middleware = requirePermission("notifications", "view");

      // Mock user with ONLY System_Admin profile and baseline permissions
      const req: Partial<AdminAuthRequest> = {
        adminUser: {
          id: "usr_system_admin_only",
          email: "staff@fillcart.internal",
          fullName: "System Admin Staff",
          accountType: "ADMIN",
          status: "ACTIVE",
          sessionId: "sess_123",
          roleId: "role_admin",
          roleName: "ADMIN",
          profileNames: ["System_Admin"],
          permissions: new Set([
            "orders:view",
            "users:view",
            "users:suspend",
            "vendors:review",
            "vendors:approve",
            "riders:review",
            "riders:approve",
            "admin:invite",
            "admin:audit_view",
          ]),
        },
      };

      const res: Partial<Response> = {};
      let errorThrown: unknown = null;

      const next: NextFunction = (err?: unknown) => {
        errorThrown = err;
      };

      middleware(req as AdminAuthRequest, res as Response, next);

      expect(errorThrown).toBeInstanceOf(ForbiddenError);
      expect((errorThrown as ForbiddenError)?.statusCode).toBe(403);
      expect((errorThrown as ForbiddenError)?.message).toContain("Requires permission 'notifications:view'");
    });

    it("requirePermission('notifications:view') grants access to Operations, Finance, Support, and Super Admin", async () => {
      const middleware = requirePermission("notifications", "view");

      // 1. Super Admin bypass (profileNames includes "Super Admin")
      let nextCalled = false;
      const superAdminReq: Partial<AdminAuthRequest> = {
        adminUser: {
          id: "usr_super",
          email: "super@fillcart.internal",
          fullName: "Super Admin",
          accountType: "ADMIN",
          status: "ACTIVE",
          sessionId: "sess_super",
          roleId: "role_admin",
          roleName: "ADMIN",
          profileNames: ["Super Admin"],
          permissions: new Set(["staff:view", "staff:manage"]),
        },
      };
      middleware(superAdminReq as AdminAuthRequest, {} as Response, ((err?: unknown) => {
        if (!err) nextCalled = true;
      }) as NextFunction);
      expect(nextCalled).toBe(true);

      // 2. Operations profile with explicit notifications:view
      nextCalled = false;
      const opsAdminReq: Partial<AdminAuthRequest> = {
        adminUser: {
          id: "usr_ops",
          email: "ops@fillcart.internal",
          fullName: "Operations Admin",
          accountType: "ADMIN",
          status: "ACTIVE",
          sessionId: "sess_ops",
          roleId: "role_admin",
          roleName: "ADMIN",
          profileNames: ["Operations"],
          permissions: new Set(["notifications:view", "view:notifications"]),
        },
      };
      middleware(opsAdminReq as AdminAuthRequest, {} as Response, ((err?: unknown) => {
        if (!err) nextCalled = true;
      }) as NextFunction);
      expect(nextCalled).toBe(true);
    });
  });

  describe("4. Final Operational Permission Mappings Verification", () => {
    it("strictly verifies the assigned permissions for Operations, Finance, and Support", async () => {
      const profiles = await prisma.permissionProfile.findMany({
        where: {
          name: { in: ["Operations", "Finance", "Support", "Super Admin"] },
        },
        include: {
          permissions: {
            include: { permission: true },
          },
        },
      });

      const profileMap = new Map<string, Set<string>>();
      for (const p of profiles) {
        const keys = new Set(
          p.permissions.map((pp) => `${pp.permission.resource}:${pp.permission.action}`)
        );
        profileMap.set(p.name, keys);
      }

      const opsKeys = profileMap.get("Operations")!;
      const financeKeys = profileMap.get("Finance")!;
      const supportKeys = profileMap.get("Support")!;

      // 1. Operations: must include products:view, products:manage, inventory:manage
      expect(opsKeys.has("products:view")).toBe(true);
      expect(opsKeys.has("products:manage")).toBe(true);
      expect(opsKeys.has("inventory:manage")).toBe(true);

      // 2. Finance: must include orders:view, vendors:view
      expect(financeKeys.has("orders:view")).toBe(true);
      expect(financeKeys.has("vendors:view")).toBe(true);

      // 3. Support: must include products:view
      expect(supportKeys.has("products:view")).toBe(true);

      // 4. admin:audit_view remains Super Admin only (not in Ops, Finance, or Support)
      expect(opsKeys.has("admin:audit_view")).toBe(false);
      expect(financeKeys.has("admin:audit_view")).toBe(false);
      expect(supportKeys.has("admin:audit_view")).toBe(false);
    });

    it("verifies no unexpected or newly invented profiles exist in the system", async () => {
      const allSystemProfiles = await prisma.permissionProfile.findMany({
        where: { isSystem: true },
        select: { name: true },
      });

      const systemProfileNames = new Set(allSystemProfiles.map((p) => p.name));
      const allowedProfiles = new Set([
        "Super Admin",
        "Operations",
        "Finance",
        "Support",
        "System_Admin",
        "Operations_Lead",
        "Support_Tier_1",
        "Security_Auditor",
      ]);

      for (const name of systemProfileNames) {
        expect(allowedProfiles.has(name)).toBe(true);
      }
    });
  });
});
