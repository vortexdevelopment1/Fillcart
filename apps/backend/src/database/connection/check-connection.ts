import type { PrismaClient } from "../generated/client/client.js";

export interface ReadinessResult {
  ok: boolean;
  latencyMs: number;
  errorCode?: string;
  description?: string;
}

const SAFE_DATABASE_ERROR_MESSAGES: Record<string, string> = {
  P1000: "Database authentication failed",
  P1001: "Cannot reach the database server",
  P1002: "Database connection timed out",
  P1003: "Database does not exist",
  "28P01": "Database authentication failed",
  "3D000": "Database does not exist",
  ECONNREFUSED: "Connection refused by the database server",
  ETIMEDOUT: "Database connection timed out",
  ENOTFOUND: "Database hostname could not be resolved",
};

export function getSafeDatabaseError(error: unknown): { errorCode: string; description: string } {
  const pending: unknown[] = [error];
  const seen = new Set<unknown>();
  while (pending.length > 0 && seen.size < 12) {
    const current = pending.shift();
    if (!current || typeof current !== "object" || seen.has(current)) continue;
    seen.add(current);
    const candidate = current as { code?: unknown; message?: unknown; cause?: unknown };
    const code = typeof candidate.code === "string" ? candidate.code : "";
    const message = typeof candidate.message === "string" ? candidate.message : "";
    const messageCode = message.match(/\b(P\d{4}|28P01|3D000|ECONNREFUSED|ETIMEDOUT|ENOTFOUND)\b/)?.[1]
      ?? (/connection refused|connect failed/i.test(message) ? "ECONNREFUSED" : undefined)
      ?? (/can't reach database server|cannot reach database server/i.test(message) ? "P1001" : undefined);
    const errorCode = SAFE_DATABASE_ERROR_MESSAGES[code]
      ? code
      : messageCode && SAFE_DATABASE_ERROR_MESSAGES[messageCode]
        ? messageCode
        : undefined;
    const description = errorCode ? SAFE_DATABASE_ERROR_MESSAGES[errorCode] : undefined;
    if (errorCode && description) {
      return { errorCode, description };
    }
    pending.push(candidate.cause);
    const errors = (current as { errors?: unknown }).errors;
    if (Array.isArray(errors)) pending.push(...errors.slice(0, 8));
  }
  return { errorCode: "DATABASE_ERROR_UNSPECIFIED", description: "Database connection failed" };
}

/**
 * Executes a lightweight verification query ($queryRaw`SELECT 1`)
 * to determine live database connectivity.
 */
export async function checkDatabaseReadiness(
  prisma: PrismaClient
): Promise<ReadinessResult> {
  const start = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      ok: true,
      latencyMs: Date.now() - start,
    };
  } catch (error) {
    const diagnostic = getSafeDatabaseError(error);
    return {
      ok: false,
      latencyMs: Date.now() - start,
      ...diagnostic,
    };
  }
}
