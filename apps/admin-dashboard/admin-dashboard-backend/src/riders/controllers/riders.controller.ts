import type { Response, NextFunction } from "express";
import type { AdminAuthRequest } from "../../middleware/admin-auth.middleware.js";
import type { RidersService } from "../services/riders.service.js";
import type {
  GetRidersQuery,
  UpdateRiderStatusRequest,
  UpdateRiderAvailabilityRequest,
  CreateRiderRequest,
  UpdateRiderRequest,
  GetRiderDeliveriesQuery,
  GetRiderPayoutsQuery,
  GetEntityActivityQuery,
} from "../../shared/validations/index.js";

export class RidersController {
  constructor(private ridersService: RidersService) {}

  public getRiders = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const query = req.query as unknown as GetRidersQuery;
      const result = await this.ridersService.getRiders(query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getRiderDetails = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const result = await this.ridersService.getRiderDetails(id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public createRider = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const adminUserId = req.adminUser?.id || "system";
      const payload = req.body as CreateRiderRequest;
      const result = await this.ridersService.createRider(adminUserId, payload);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateRider = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const adminUserId = req.adminUser?.id || "system";
      const payload = req.body as UpdateRiderRequest;
      const result = await this.ridersService.updateRider(id, adminUserId, payload);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateStatus = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const adminUserId = req.adminUser?.id || "system";
      const payload = req.body as UpdateRiderStatusRequest;
      const result = await this.ridersService.updateStatus(id, adminUserId, payload);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateAvailability = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const adminUserId = req.adminUser?.id || "system";
      const payload = req.body as UpdateRiderAvailabilityRequest;
      const result = await this.ridersService.updateAvailability(id, adminUserId, payload);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getRiderVehicle = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const result = await this.ridersService.getRiderVehicle(id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getRiderDocuments = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const result = await this.ridersService.getRiderDocuments(id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getRiderDeliveries = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const query = req.query as unknown as GetRiderDeliveriesQuery;
      const result = await this.ridersService.getRiderDeliveries(id, query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getRiderPayouts = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const query = req.query as unknown as GetRiderPayoutsQuery;
      const result = await this.ridersService.getRiderPayouts(id, query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getRiderWeeklyEarnings = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const result = await this.ridersService.getRiderWeeklyEarnings(id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getRiderActivity = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const query = req.query as unknown as GetEntityActivityQuery;
      const result = await this.ridersService.getRiderActivity(id, query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
