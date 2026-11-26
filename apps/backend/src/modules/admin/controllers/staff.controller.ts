import type { Response, NextFunction } from "express";
import type { AdminAuthRequest } from "../middleware/admin-auth.middleware.js";
import type { StaffService } from "../services/staff.service.js";
import { UnauthorizedError } from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import type {
  GetStaffQuery,
  InviteStaffRequest,
  UpdateStaffStatusRequest,
  UpdateAdminProfileRequest,
} from "@fillcart/validations";

export class StaffController {
  constructor(private staffService: StaffService) {}

  public getRoles = async (
    _req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.staffService.getRoles();
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getStaff = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const query = req.query as unknown as GetStaffQuery;
      const result = await this.staffService.getStaff(query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public inviteStaff = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.adminUser) {
        throw new UnauthorizedError("Admin authentication required", ERROR_CODES.UNAUTHORIZED);
      }

      const body = req.body as InviteStaffRequest;
      const result = await this.staffService.inviteStaff(body, req.adminUser.id);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateStaffStatus = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.adminUser) {
        throw new UnauthorizedError("Admin authentication required", ERROR_CODES.UNAUTHORIZED);
      }

      const id = req.params.id as string;
      const body = req.body as UpdateStaffStatusRequest;
      const result = await this.staffService.updateStaffStatus(id, body, req.adminUser.id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getMe = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.adminUser) {
        throw new UnauthorizedError("Admin authentication required", ERROR_CODES.UNAUTHORIZED);
      }

      const result = await this.staffService.getMe(req.adminUser.id);
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  };

  public updateMe = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.adminUser) {
        throw new UnauthorizedError("Admin authentication required", ERROR_CODES.UNAUTHORIZED);
      }

      const body = req.body as UpdateAdminProfileRequest;
      const result = await this.staffService.updateMe(
        req.adminUser.id,
        body,
        req.ip,
        req.headers["user-agent"]
      );
      res.status(200).json({ success: true, user: result });
    } catch (err) {
      next(err);
    }
  };
}
