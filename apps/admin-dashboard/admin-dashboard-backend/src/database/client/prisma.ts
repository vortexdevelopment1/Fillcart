import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/client/client.js";
import { getLogger } from "../../utils/logger.js";
import type { AdminAppConfig } from "../../config/env.js";

let prismaInstance: PrismaClient | null = null;

export function getAdminPrismaClient(config: AdminAppConfig): PrismaClient {
  if (prismaInstance) {
    return prismaInstance;
  }

  const logger = getLogger();

  const adapter = new PrismaPg({
    connectionString: config.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 15000,
    keepAlive: true,
  });

  prismaInstance = new PrismaClient({
    adapter,
  });

  return prismaInstance;
}

export function resetAdminPrismaClient(): void {
  prismaInstance = null;
}
