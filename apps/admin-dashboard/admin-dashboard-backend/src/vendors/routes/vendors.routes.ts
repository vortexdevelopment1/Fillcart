import { Router } from "express";
import { validateRequest } from "../../middleware/validate-request.js";
import { requirePermission } from "../../middleware/admin-auth.middleware.js";
import type { VendorsController } from "../controllers/vendors.controller.js";
import {
  getVendorsQuerySchema,
  createVendorSchema,
  updateVendorSchema,
  updateVendorStatusSchema,
  updateVendorCommissionSchema,
  getVendorProductsQuerySchema,
  updateVendorProductListingStatusSchema,
  getVendorOrdersQuerySchema,
  getVendorPayoutsQuerySchema,
  getEntityActivityQuerySchema,
} from "../../shared/validations/index.js";

export interface VendorsRouterDependencies {
  vendorsController: VendorsController;
}

export function createVendorsRouter(deps: VendorsRouterDependencies): Router {
  const router = Router();

  // GET /api/v1/admin/vendors
  router.get(
    "/",
    requirePermission("vendors", "view"),
    validateRequest({ query: getVendorsQuerySchema }),
    deps.vendorsController.getVendors
  );

  // POST /api/v1/admin/vendors
  router.post(
    "/",
    requirePermission("vendors", "manage"),
    validateRequest({ body: createVendorSchema }),
    deps.vendorsController.createVendor
  );

  // GET /api/v1/admin/vendors/options
  router.get(
    "/options",
    requirePermission("vendors", "view"),
    deps.vendorsController.getVendorOptions
  );

  // GET /api/v1/admin/vendors/:id
  router.get(
    "/:id",
    requirePermission("vendors", "view"),
    deps.vendorsController.getVendorDetails
  );

  // PATCH /api/v1/admin/vendors/:id
  router.patch(
    "/:id",
    requirePermission("vendors", "manage"),
    validateRequest({ body: updateVendorSchema }),
    deps.vendorsController.updateVendor
  );

  // PATCH /api/v1/admin/vendors/:id/status
  router.patch(
    "/:id/status",
    requirePermission("vendors", "manage"),
    validateRequest({ body: updateVendorStatusSchema }),
    deps.vendorsController.updateStatus
  );

  // PATCH /api/v1/admin/vendors/:id/commission
  router.patch(
    "/:id/commission",
    requirePermission("vendors", "manage"),
    validateRequest({ body: updateVendorCommissionSchema }),
    deps.vendorsController.updateCommission
  );

  // GET /api/v1/admin/vendors/:id/documents
  router.get(
    "/:id/documents",
    requirePermission("vendors", "view"),
    deps.vendorsController.getVendorDocuments
  );

  // GET /api/v1/admin/vendors/:id/products
  router.get(
    "/:id/products",
    requirePermission("vendors", "view"),
    validateRequest({ query: getVendorProductsQuerySchema }),
    deps.vendorsController.getVendorProducts
  );

  // PATCH /api/v1/admin/vendors/:id/products/:variantId/status
  router.patch(
    "/:id/products/:variantId/status",
    requirePermission("vendors", "manage"),
    validateRequest({ body: updateVendorProductListingStatusSchema }),
    deps.vendorsController.updateProductListingStatus
  );

  // GET /api/v1/admin/vendors/:id/orders
  router.get(
    "/:id/orders",
    requirePermission("vendors", "view"),
    validateRequest({ query: getVendorOrdersQuerySchema }),
    deps.vendorsController.getVendorOrders
  );

  // GET /api/v1/admin/vendors/:id/payouts
  router.get(
    "/:id/payouts",
    requirePermission("vendors", "view"),
    validateRequest({ query: getVendorPayoutsQuerySchema }),
    deps.vendorsController.getVendorPayouts
  );

  // GET /api/v1/admin/vendors/:id/activity
  router.get(
    "/:id/activity",
    requirePermission("vendors", "view"),
    validateRequest({ query: getEntityActivityQuerySchema }),
    deps.vendorsController.getVendorActivity
  );

  return router;
}
