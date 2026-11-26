import type { PrismaClient } from "../../src/database/generated/client/client.js";

/**
 * Additive, idempotent local seed for new Admin Modules permissions and profile assignments.
 * Does not overwrite existing core baseline; safely upserts newly added operational keys.
 */
export async function seedAdminModulesPermissions(prisma: PrismaClient): Promise<void> {
  const newPermissions = [
    // Dashboard
    { action: "view", resource: "dashboard", description: "View dashboard operational metrics and summary" },

    // Verification / KYC
    { action: "view", resource: "verification", description: "View KYC documents and applicant profiles" },
    { action: "review", resource: "verification", description: "Review and approve/reject individual KYC documents" },
    { action: "decide", resource: "verification", description: "Make final onboarding approve/reject decisions" },

    // Vendors
    { action: "view", resource: "vendors", description: "View vendor directory and details" },
    { action: "manage", resource: "vendors", description: "Manage vendor operational status and commissions" },

    // Riders
    { action: "view", resource: "riders", description: "View rider fleet and profiles" },
    { action: "manage", resource: "riders", description: "Manage rider operational status and availability" },

    // Orders
    { action: "view", resource: "orders", description: "View customer order records and dispatch history" },
    { action: "cancel", resource: "orders", description: "Cancel customer orders with audit trail and refund trigger" },
    { action: "assign_rider", resource: "orders", description: "Manually assign or reassign delivery riders" },

    // Products & Catalogue
    { action: "view", resource: "products", description: "View products, categories, and brands" },
    { action: "manage", resource: "products", description: "Manage products, categories, brands, and moderation" },

    // Inventory
    { action: "manage", resource: "inventory", description: "Manage warehouse inventory and stock adjustments" },

    // Finance Hub
    { action: "view", resource: "finance", description: "View finance KPIs, revenue overview, settlements, commissions, coupons, and taxes" },
    { action: "process", resource: "finance", description: "Process and lock settlement payout batches" },
    { action: "manage", resource: "finance", description: "Create or update platform commissions and promotional coupons" },

    // Reports
    { action: "view", resource: "reports", description: "View sales, vendor, and rider performance reports" },

    // Notifications
    { action: "view", resource: "notifications", description: "View admin operational notifications" },
    { action: "manage", resource: "notifications", description: "Mark admin notifications as read" },

    // Support
    { action: "view", resource: "support", description: "View support desk contact information" },
    { action: "manage", resource: "support", description: "Submit internal support tickets" },

    // Reauth / Settings
    { action: "access", resource: "settings", description: "Re-authenticate admin for sensitive settings access" },

    // Staff Management (Super Admin only)
    { action: "view", resource: "staff", description: "View staff members and roles" },
    { action: "manage", resource: "staff", description: "Manage staff members and invitations" },

    // Admin Settings (Super Admin only)
    { action: "view", resource: "admin", description: "View administrative settings and configuration" },
    { action: "manage", resource: "admin", description: "Manage administrative settings and configuration" },
  ];

  // 1. Idempotently upsert each permission
  const permissionsMap = new Map<string, string>();
  for (const permDef of newPermissions) {
    const key = `${permDef.resource}:${permDef.action}`;
    const p = await prisma.permission.upsert({
      where: {
        action_resource: {
          action: permDef.action,
          resource: permDef.resource,
        },
      },
      update: { description: permDef.description },
      create: permDef,
    });
    permissionsMap.set(key, p.id);
  }

  // 2. Profile Definitions & Assigned Canonical Keys
  const profileMappings: Record<string, string[]> = {
    "Super Admin": [
      "staff:view",
      "staff:manage",
      "admin:view",
      "admin:manage",
    ],
    "Operations": [
      "dashboard:view",
      "verification:view",
      "verification:review",
      "verification:decide",
      "vendors:view",
      "vendors:manage",
      "riders:view",
      "riders:manage",
      "orders:view",
      "orders:cancel",
      "orders:assign_rider",
      "products:view",
      "products:manage",
      "inventory:manage",
      "reports:view",
      "notifications:view",
      "notifications:manage",
      "support:view",
      "support:manage",
    ],
    "Finance": [
      "dashboard:view",
      "orders:view",
      "vendors:view",
      "finance:view",
      "finance:process",
      "finance:manage",
      "reports:view",
      "notifications:view",
      "notifications:manage",
      "support:view",
      "support:manage",
    ],
    "Support": [
      "dashboard:view",
      "orders:view",
      "vendors:view",
      "riders:view",
      "products:view",
      "notifications:view",
      "notifications:manage",
      "support:view",
      "support:manage",
    ],
  };

  // 3. Upsert profiles and mappings
  for (const [profileName, keys] of Object.entries(profileMappings)) {
    const profile = await prisma.permissionProfile.upsert({
      where: { name: profileName },
      update: {},
      create: {
        name: profileName,
        description: `Standard ${profileName} profile`,
        isSystem: true,
      },
    });

    for (const key of keys) {
      const permissionId = permissionsMap.get(key);
      if (!permissionId) continue;

      await prisma.profilePermission.upsert({
        where: {
          profileId_permissionId: {
            profileId: profile.id,
            permissionId,
          },
        },
        update: {},
        create: {
          profileId: profile.id,
          permissionId,
        },
      });
    }
  }
}

// Standalone runner for safe shared/local execution (creates only system permissions/profiles, zero user assignments)
async function runStandalone(): Promise<void> {
  const { loadEnv, validateConfig } = await import("../../src/config/env.js");
  const { getPrismaClient } = await import("../../src/database/client/prisma.js");

  loadEnv();
  const dbUrl = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error("Missing DATABASE_URL / MIGRATION_DATABASE_URL");
  }

  const config = validateConfig({ ...process.env, DATABASE_URL: dbUrl });
  const prisma = getPrismaClient(config);

  try {
    await seedAdminModulesPermissions(prisma);
    console.log("[Seed] Admin modules permissions and profiles synced successfully.");
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith("admin-modules.seed.ts") ||
    process.argv[1].endsWith("admin-modules.seed.js"));

if (isDirectRun) {
  runStandalone().catch((err) => {
    console.error("[Seed] Error executing admin modules seed:", err);
    process.exit(1);
  });
}

