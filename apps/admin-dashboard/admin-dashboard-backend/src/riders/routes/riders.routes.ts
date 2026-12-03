import { Router } from "express";
import { validateRequest } from "../../middleware/validate-request.js";
import { requirePermission } from "../../middleware/admin-auth.middleware.js";
import type { RidersController } from "../controllers/riders.controller.js";
import {
  getRidersQuerySchema,
  createRiderSchema,
  updateRiderSchema,
  updateRiderStatusSchema,
  updateRiderAvailabilitySchema,
  getRiderDeliveriesQuerySchema,
  getRiderPayoutsQuerySchema,
  getEntityActivityQuerySchema,
} from "../../shared/validations/index.js";

export interface RidersRouterDependencies {
  ridersController: RidersController;
}

export function createRidersRouter(deps: RidersRouterDependencies): Router {
  const router = Router();

  // GET /api/v1/admin/riders
  router.get(
    "/",
    requirePermission("riders", "view"),
    validateRequest({ query: getRidersQuerySchema }),
    deps.ridersController.getRiders
  );

  // POST /api/v1/admin/riders
  router.post(
    "/",
    requirePermission("riders", "manage"),
    validateRequest({ body: createRiderSchema }),
    deps.ridersController.createRider
  );

  // GET /api/v1/admin/riders/:id
  router.get(
    "/:id",
    requirePermission("riders", "view"),
    deps.ridersController.getRiderDetails
  );

  // PATCH /api/v1/admin/riders/:id
  router.patch(
    "/:id",
    requirePermission("riders", "manage"),
    validateRequest({ body: updateRiderSchema }),
    deps.ridersController.updateRider
  );

  // PATCH /api/v1/admin/riders/:id/status
  router.patch(
    "/:id/status",
    requirePermission("riders", "manage"),
    validateRequest({ body: updateRiderStatusSchema }),
    deps.ridersController.updateStatus
  );

  // PATCH /api/v1/admin/riders/:id/availability
  router.patch(
    "/:id/availability",
    requirePermission("riders", "manage"),
    validateRequest({ body: updateRiderAvailabilitySchema }),
    deps.ridersController.updateAvailability
  );

  // GET /api/v1/admin/riders/:id/vehicle
  router.get(
    "/:id/vehicle",
    requirePermission("riders", "view"),
    deps.ridersController.getRiderVehicle
  );

  // GET /api/v1/admin/riders/:id/documents
  router.get(
    "/:id/documents",
    requirePermission("riders", "view"),
    deps.ridersController.getRiderDocuments
  );

  // GET /api/v1/admin/riders/:id/deliveries
  router.get(
    "/:id/deliveries",
    requirePermission("riders", "view"),
    validateRequest({ query: getRiderDeliveriesQuerySchema }),
    deps.ridersController.getRiderDeliveries
  );

  // GET /api/v1/admin/riders/:id/payouts
  router.get(
    "/:id/payouts",
    requirePermission("riders", "view"),
    validateRequest({ query: getRiderPayoutsQuerySchema }),
    deps.ridersController.getRiderPayouts
  );

  // GET /api/v1/admin/riders/:id/weekly-earnings
  router.get(
    "/:id/weekly-earnings",
    requirePermission("riders", "view"),
    deps.ridersController.getRiderWeeklyEarnings
  );

  // GET /api/v1/admin/riders/:id/activity
  router.get(
    "/:id/activity",
    requirePermission("riders", "view"),
    validateRequest({ query: getEntityActivityQuerySchema }),
    deps.ridersController.getRiderActivity
  );

  return router;
}
