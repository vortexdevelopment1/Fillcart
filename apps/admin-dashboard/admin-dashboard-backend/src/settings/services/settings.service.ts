import type { PrismaClient, Prisma } from "../../database/generated/client/client.js";
import { recordAdminAudit } from "../../utils/audit-logger.js";
import { BadRequestError } from "../../errors/app-error.js";
import { ERROR_CODES } from "../../constants/error-codes.js";
import {
  type SettingsTabId,
  type UpdateOpsPolicyRequest,
  KNOWN_OPS_POLICY_KEYS,
  validateOpsPolicyConfig,
} from "../../shared/validations/index.js";

const SENSITIVE_KEY_REGEX = /api[_-]?key|secret|token|password|webhook|credential|private[_-]?key/i;
const MASKED_PLACEHOLDER = "â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢";

export class SettingsService {
  constructor(private prisma: PrismaClient) {}

  public async getSettingsByGroup(group: SettingsTabId): Promise<{
    group: SettingsTabId;
    settings: Record<string, unknown>;
  }> {
    const records = await this.prisma.systemSetting.findMany({
      where: { tabId: group },
      orderBy: { key: "asc" },
    });

    const settingsObj: Record<string, unknown> = {};
    for (const r of records) {
      let val = r.value;
      if (r.isEncrypted || SENSITIVE_KEY_REGEX.test(r.key)) {
        val = MASKED_PLACEHOLDER;
      }
      settingsObj[r.key] = val;
    }

    return {
      group,
      settings: settingsObj,
    };
  }

  public async updateSettingsByGroup(
    group: SettingsTabId,
    newSettings: Record<string, unknown>,
    adminUserId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{
    group: SettingsTabId;
    settings: Record<string, unknown>;
  }> {
    // 1. Fetch current settings for this group
    const currentRecords = await this.prisma.systemSetting.findMany({
      where: { tabId: group },
    });
    const currentMap = new Map<string, { value: unknown; isEncrypted: boolean }>();
    for (const r of currentRecords) {
      currentMap.set(r.key, { value: r.value, isEncrypted: r.isEncrypted });
    }

    const auditBefore: Record<string, unknown> = {};
    const auditAfter: Record<string, unknown> = {};
    const finalMaskedSettings: Record<string, unknown> = {};

    return await this.prisma.$transaction(async (tx) => {
      for (const [key, rawValue] of Object.entries(newSettings)) {
        const isSensitive = SENSITIVE_KEY_REGEX.test(key);
        const existing = currentMap.get(key);

        let finalValue = rawValue;
        let isEncrypted = isSensitive;

        // If client sent back the mask, preserve existing value in DB
        if (rawValue === MASKED_PLACEHOLDER && existing) {
          finalValue = existing.value;
          isEncrypted = existing.isEncrypted;
        }

        // Upsert setting row
        await tx.systemSetting.upsert({
          where: { key },
          create: {
            tabId: group,
            key,
            value: finalValue as Prisma.InputJsonValue,
            isEncrypted,
            updatedByUserId: adminUserId,
          },
          update: {
            tabId: group,
            value: finalValue as Prisma.InputJsonValue,
            isEncrypted,
            updatedByUserId: adminUserId,
          },
        });

        // Audit diff preparation (strictly never logging real secrets)
        if (isSensitive || isEncrypted) {
          auditBefore[key] = MASKED_PLACEHOLDER;
          auditAfter[key] = rawValue === MASKED_PLACEHOLDER ? MASKED_PLACEHOLDER : "[REDACTED_SECRET]";
          finalMaskedSettings[key] = MASKED_PLACEHOLDER;
        } else {
          auditBefore[key] = existing ? existing.value : null;
          auditAfter[key] = finalValue;
          finalMaskedSettings[key] = finalValue;
        }
      }

      await recordAdminAudit(tx, {
        adminUserId,
        action: "CONFIG_CHANGE",
        targetType: "SETTING",
        targetId: group,
        changesSummary: {
          group,
          before: auditBefore,
          after: auditAfter,
        },
        ipAddress,
        userAgent,
      });

      return {
        group,
        settings: finalMaskedSettings,
      };
    });
  }

  public async getOpsPolicies(): Promise<{ policies: unknown[] }> {
    const policies = await this.prisma.opsPolicy.findMany({
      orderBy: { policyKey: "asc" },
      include: {
        updatedByUser: {
          select: {
            id: true,
            fullName: true,
            emailNormalized: true,
            displayEmail: true,
          },
        },
      },
    });

    return {
      policies: policies.map((p) => ({
        id: p.id,
        policyKey: p.policyKey,
        policyName: p.policyName,
        config: p.config,
        effectiveFrom: p.effectiveFrom.toISOString(),
        effectiveTo: p.effectiveTo ? p.effectiveTo.toISOString() : null,
        updatedBy: {
          id: p.updatedByUser.id,
          name: p.updatedByUser.fullName,
          email: p.updatedByUser.displayEmail || p.updatedByUser.emailNormalized,
        },
        updatedAt: p.updatedAt.toISOString(),
      })),
    };
  }

  public async updateOpsPolicy(
    policyKey: string,
    data: UpdateOpsPolicyRequest,
    adminUserId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<Record<string, unknown>> {
    if (!KNOWN_OPS_POLICY_KEYS.includes(policyKey as any)) {
      throw new BadRequestError(
        `Unknown policy key '${policyKey}'. Allowed policy keys are: ${KNOWN_OPS_POLICY_KEYS.join(", ")}`,
        ERROR_CODES.BAD_REQUEST
      );
    }

    let validatedConfig: Record<string, unknown>;
    try {
      validatedConfig = validateOpsPolicyConfig(policyKey, data.config);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      throw new BadRequestError(
        `Validation failed for policy '${policyKey}': ${message}`,
        ERROR_CODES.BAD_REQUEST
      );
    }

    const existing = await this.prisma.opsPolicy.findUnique({
      where: { policyKey },
    });

    return await this.prisma.$transaction(async (tx) => {
      const policy = await tx.opsPolicy.upsert({
        where: { policyKey },
        create: {
          policyKey,
          policyName: data.policyName || policyKey,
          config: validatedConfig as Prisma.InputJsonValue,
          effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null,
          updatedByUserId: adminUserId,
        },
        update: {
          ...(data.policyName ? { policyName: data.policyName } : {}),
          config: validatedConfig as Prisma.InputJsonValue,
          ...(data.effectiveTo !== undefined
            ? { effectiveTo: data.effectiveTo ? new Date(data.effectiveTo) : null }
            : {}),
          updatedByUserId: adminUserId,
        },
        include: {
          updatedByUser: {
            select: {
              id: true,
              fullName: true,
              emailNormalized: true,
              displayEmail: true,
            },
          },
        },
      });

      await recordAdminAudit(tx, {
        adminUserId,
        action: existing ? "CONFIG_CHANGE" : "CREATE",
        targetType: "SETTING",
        targetId: policy.id,
        changesSummary: {
          policyKey,
          policyName: policy.policyName,
          before: existing?.config,
          after: policy.config,
        },
        ipAddress,
        userAgent,
      });

      return {
        id: policy.id,
        policyKey: policy.policyKey,
        policyName: policy.policyName,
        config: policy.config,
        effectiveFrom: policy.effectiveFrom.toISOString(),
        effectiveTo: policy.effectiveTo ? policy.effectiveTo.toISOString() : null,
        updatedBy: {
          id: policy.updatedByUser.id,
          name: policy.updatedByUser.fullName,
          email: policy.updatedByUser.displayEmail || policy.updatedByUser.emailNormalized,
        },
        updatedAt: policy.updatedAt.toISOString(),
      };
    });
  }
}
