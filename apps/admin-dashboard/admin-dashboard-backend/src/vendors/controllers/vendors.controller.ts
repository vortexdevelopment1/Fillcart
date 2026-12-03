import type { Response, NextFunction } from "express";
import type { AdminAuthRequest } from "../../middleware/admin-auth.middleware.js";
import type { VendorsService } from "../services/vendors.service.js";
import type {
  GetVendorsQuery,
  UpdateVendorStatusRequest,
  UpdateVendorCommissionRequest,
  CreateVendorRequest,
  UpdateVendorRequest,
  UpdateVendorProductListingStatusRequest,
  GetVendorProductsQuery,
  GetVendorOrdersQuery,
  GetVendorPayoutsQuery,
  GetEntityActivityQuery,
} from "../../shared/validations/index.js";

export class VendorsController {
  constructor(private vendorsService: VendorsService) {}

  public getVendors = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const query = req.query as unknown as GetVendorsQuery;
      const result = await this.vendorsService.getVendors(query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getVendorOptions = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const search = req.query.search as string | undefined;
      const status = req.query.status as string | undefined;
      const result = await this.vendorsService.getVendorOptions({ search, status });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getVendorDetails = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const result = await this.vendorsService.getVendorDetails(id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public createVendor = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const adminUserId = req.adminUser?.id || "system";
      const payload = req.body as CreateVendorRequest;
      const result = await this.vendorsService.createVendor(adminUserId, payload);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateVendor = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const adminUserId = req.adminUser?.id || "system";
      const payload = req.body as UpdateVendorRequest;
      const result = await this.vendorsService.updateVendor(id, adminUserId, payload);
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
      const payload = req.body as UpdateVendorStatusRequest;
      const result = await this.vendorsService.updateStatus(id, adminUserId, payload);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateCommission = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const adminUserId = req.adminUser?.id || "system";
      const payload = req.body as UpdateVendorCommissionRequest;
      const result = await this.vendorsService.updateCommission(id, adminUserId, payload);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getVendorDocuments = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const result = await this.vendorsService.getVendorDocuments(id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getVendorProducts = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const query = req.query as unknown as GetVendorProductsQuery;
      const result = await this.vendorsService.getVendorProducts(id, query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateProductListingStatus = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const variantId = req.params.variantId as string;
      const adminUserId = req.adminUser?.id || "system";
      const payload = req.body as UpdateVendorProductListingStatusRequest;
      const result = await this.vendorsService.updateProductListingStatus(
        id,
        variantId,
        adminUserId,
        payload
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getVendorOrders = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const query = req.query as unknown as GetVendorOrdersQuery;
      const result = await this.vendorsService.getVendorOrders(id, query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getVendorPayouts = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const query = req.query as unknown as GetVendorPayoutsQuery;
      const result = await this.vendorsService.getVendorPayouts(id, query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getVendorActivity = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const query = req.query as unknown as GetEntityActivityQuery;
      const result = await this.vendorsService.getVendorActivity(id, query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
