import type { Response, NextFunction } from "express";
import type { AdminAuthRequest } from "../../middleware/admin-auth.middleware.js";
import type { SettingsService } from "../services/settings.service.js";
import { UnauthorizedError, BadRequestError } from "../../errors/app-error.js";
import { ERROR_CODES } from "../../constants/error-codes.js";
import {
  settingsTabIdSchema,
  validateGroupSettingsPayload,
  KNOWN_OPS_POLICY_KEYS,
  validateOpsPolicyConfig,
  type SettingsTabId,
  type UpdateSettingsGroupRequest,
  type UpdateOpsPolicyRequest,
} from "../../shared/validations/index.js";

export class SettingsController {
  constructor(private settingsService: SettingsService) {}

  public getByGroup = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const groupParam = (req.params.group as string).toUpperCase();
      const parseResult = settingsTabIdSchema.safeParse(groupParam);
      if (!parseResult.success) {
        throw new BadRequestError(`Invalid settings group '${groupParam}'`, ERROR_CODES.BAD_REQUEST);
      }

      const result = await this.settingsService.getSettingsByGroup(parseResult.data as SettingsTabId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateByGroup = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.adminUser) {
        throw new UnauthorizedError("Admin authentication required", ERROR_CODES.UNAUTHORIZED);
      }

      const groupParam = (req.params.group as string).toUpperCase();
      const parseResult = settingsTabIdSchema.safeParse(groupParam);
      if (!parseResult.success) {
        throw new BadRequestError(`Invalid settings group '${groupParam}'`, ERROR_CODES.BAD_REQUEST);
      }

      const group = parseResult.data as SettingsTabId;
      const body = req.body as UpdateSettingsGroupRequest;

      let validatedSettings: Record<string, unknown>;
      try {
        validatedSettings = validateGroupSettingsPayload(group, body.settings);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        throw new BadRequestError(
          `Validation failed for settings group '${group}': ${message}`,
          ERROR_CODES.BAD_REQUEST
        );
      }

      const result = await this.settingsService.updateSettingsByGroup(
        group,
        validatedSettings,
        req.adminUser.id,
        req.ip,
        req.get("user-agent")
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getOpsPolicies = async (
    _req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.settingsService.getOpsPolicies();
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateOpsPolicy = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.adminUser) {
        throw new UnauthorizedError("Admin authentication required", ERROR_CODES.UNAUTHORIZED);
      }

      const policyKey = req.params.key as string;
      if (!policyKey) {
        throw new BadRequestError("Policy key is required", ERROR_CODES.BAD_REQUEST);
      }

      // 1. Accept only fixed list of known policy keys
      if (!KNOWN_OPS_POLICY_KEYS.includes(policyKey as any)) {
        throw new BadRequestError(
          `Unknown policy key '${policyKey}'. Allowed policy keys are: ${KNOWN_OPS_POLICY_KEYS.join(", ")}`,
          ERROR_CODES.BAD_REQUEST
        );
      }

      const body = req.body as UpdateOpsPolicyRequest;

      // 2. Validate value schema per key
      let validatedConfig: Record<string, unknown>;
      try {
        validatedConfig = validateOpsPolicyConfig(policyKey, body.config);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        throw new BadRequestError(
          `Validation failed for policy '${policyKey}': ${message}`,
          ERROR_CODES.BAD_REQUEST
        );
      }

      const result = await this.settingsService.updateOpsPolicy(
        policyKey,
        { ...body, config: validatedConfig },
        req.adminUser.id,
        req.ip,
        req.get("user-agent")
      );
      res.status(200).json({ success: true, policy: result });
    } catch (err) {
      next(err);
    }
  };
}
