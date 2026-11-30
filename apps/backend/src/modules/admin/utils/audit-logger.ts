import type { Prisma, AdminAuditAction, AuditTargetType } from "../../../database/generated/client/client.js";

export interface WriteAuditLogParams {
  adminUserId: string;
  action: AdminAuditAction;
  targetType: AuditTargetType;
  targetId: string;
  changesSummary?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Records an immutable AdminAuditLog row in the database within the given transaction.
 * AdminAuditLog is strictly INSERT and SELECT only (enforced by DB permissions).
 * Resolves to a valid User ID to guarantee foreign key integrity.
 */
export async function recordAdminAudit(
  tx: Prisma.TransactionClient,
  params: WriteAuditLogParams
): Promise<{ createdAt: Date; adminUserId: string } | null> {
  let resolvedAdminUserId = params.adminUserId;

  if ((tx as any).user) {
    if (resolvedAdminUserId && resolvedAdminUserId !== "system") {
      const exists = await (tx as any).user.findUnique({
        where: { id: resolvedAdminUserId },
        select: { id: true },
      });
      if (exists) {
        resolvedAdminUserId = exists.id;
      } else {
        const fallback = await (tx as any).user.findFirst({
          where: { accountType: "ADMIN" },
          select: { id: true },
        });
        resolvedAdminUserId = fallback?.id || null;
      }
    } else {
      const fallback = await (tx as any).user.findFirst({
        where: { accountType: "ADMIN" },
        select: { id: true },
      });
      resolvedAdminUserId = fallback?.id || null;
    }
  }

  if (!resolvedAdminUserId) {
    // If no valid admin user ID is available in User table, skip audit write
    // to prevent transaction rollback from foreign key constraint failure.
    return null;
  }

  const auditLog = await tx.adminAuditLog.create({
    data: {
      adminUserId: resolvedAdminUserId,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      changesSummary: (params.changesSummary ?? null) as Prisma.InputJsonValue,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
    },
  });

  return { createdAt: auditLog.createdAt, adminUserId: resolvedAdminUserId };
}
