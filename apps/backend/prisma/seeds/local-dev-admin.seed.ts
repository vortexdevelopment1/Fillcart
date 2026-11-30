import type { PrismaClient } from "../../src/database/generated/client/client.js";

/**
 * Validates whether a database connection string points strictly to a local instance
 * (localhost or 127.0.0.1 or ::1).
 */
export function isLocalhostDatabase(connectionString: string): boolean {
  try {
    const parsed = new URL(connectionString);
    const hostname = parsed.hostname.toLowerCase();
    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname === "[::1]"
    );
  } catch {
    return false;
  }
}

/**
 * Local-only dev seed for development admin profile assignment.
 * Strictly guarded against running on non-localhost hosts.
 */
export async function seedLocalDevAdmin(
  prisma: PrismaClient,
  connectionString: string
): Promise<{ success: boolean; message: string; user?: string }> {
  // 1. HARD LOCALHOST GUARD
  if (!isLocalhostDatabase(connectionString)) {
    let hostname = "unknown";
    try {
      hostname = new URL(connectionString).hostname;
    } catch {
      // ignore parse error
    }
    const msg = `[LocalDevAdminSeed] REFUSED: local-dev-admin seed can ONLY run against localhost or 127.0.0.1. Current host: "${hostname}". Refusing to run against non-localhost database.`;
    console.error(msg);
    throw new Error(msg);
  }

  // 2. Ensure the canonical Super Admin profile exists
  let superAdminProfile = await prisma.permissionProfile.findUnique({
    where: { name: "Super Admin" },
  });

  if (!superAdminProfile) {
    superAdminProfile = await prisma.permissionProfile.create({
      data: {
        name: "Super Admin",
        description: "Standard Super Admin profile with full bypass",
        isSystem: true,
      },
    });
  }

  // 3. Find dev admin user (admin@fillcart.internal)
  const devAdmin = await prisma.user.findFirst({
    where: {
      accountType: "ADMIN",
      emailNormalized: "admin@fillcart.internal",
    },
  });

  if (!devAdmin) {
    const msg = "[LocalDevAdminSeed] No dev admin user found with email admin@fillcart.internal. Skipping assignment.";
    console.log(msg);
    return { success: false, message: msg };
  }

  // 4. Idempotently assign Super Admin profile
  const existingAssignment = await prisma.adminProfileAssignment.findFirst({
    where: {
      userId: devAdmin.id,
      profileId: superAdminProfile.id,
      revokedAt: null,
    },
  });

  if (!existingAssignment) {
    await prisma.adminProfileAssignment.create({
      data: {
        userId: devAdmin.id,
        profileId: superAdminProfile.id,
        assignedBy: devAdmin.id,
      },
    });
    const msg = `[LocalDevAdminSeed] Assigned "Super Admin" profile to ${devAdmin.emailNormalized}`;
    console.log(msg);
    return { success: true, message: msg, user: devAdmin.emailNormalized };
  }

  const msg = `[LocalDevAdminSeed] Dev admin ${devAdmin.emailNormalized} already has active "Super Admin" profile.`;
  console.log(msg);
  return { success: true, message: msg, user: devAdmin.emailNormalized };
}

// Standalone runner for local development execution only
async function runStandalone(): Promise<void> {
  const { loadEnv, validateConfig } = await import("../../src/config/env.js");
  const { getPrismaClient } = await import("../../src/database/client/prisma.js");

  loadEnv();
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error("Missing DATABASE_URL");
  }

  if (!isLocalhostDatabase(dbUrl)) {
    throw new Error(
      `[LocalDevAdminSeed] REFUSED: Target database is not localhost. Cannot run local dev admin seed on remote host.`
    );
  }

  const config = validateConfig({ ...process.env, DATABASE_URL: dbUrl });
  const prisma = getPrismaClient(config);

  try {
    await seedLocalDevAdmin(prisma, dbUrl);
  } finally {
    await prisma.$disconnect();
  }
}

const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith("local-dev-admin.seed.ts") ||
    process.argv[1].endsWith("local-dev-admin.seed.js"));

if (isDirectRun) {
  runStandalone().catch((err) => {
    console.error(err.message || err);
    process.exit(1);
  });
}
