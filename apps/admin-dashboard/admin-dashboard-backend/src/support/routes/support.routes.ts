import { Router } from "express";
import { validateRequest } from "../../middleware/validate-request.js";
import { requirePermission } from "../../middleware/admin-auth.middleware.js";
import {
  createSupportTicketSchema,
  getSupportTicketsQuerySchema,
} from "../../shared/validations/index.js";
import type { SupportController } from "../controllers/support.controller.js";

export interface SupportRouterDependencies {
  supportController: SupportController;
}

export function createSupportRouter(deps: SupportRouterDependencies): Router {
  const router = Router();

  router.get(
    "/info",
    requirePermission("support", "view"),
    deps.supportController.getSupportInfo
  );

  router.get(
    "/tickets",
    requirePermission("support", "view"),
    validateRequest({ query: getSupportTicketsQuerySchema }),
    deps.supportController.getTickets
  );

  router.post(
    "/tickets",
    requirePermission("support", "manage"),
    validateRequest({ body: createSupportTicketSchema }),
    deps.supportController.createTicket
  );

  return router;
}
