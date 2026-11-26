import { Router } from "express";
import type { RequestHandler } from "express";
import type { AdminAuthController } from "../controllers/admin-auth.controller.js";
import type { StaffController } from "../controllers/staff.controller.js";
import type { CategoriesController } from "../catalogue/controllers/categories.controller.js";
import type { BrandsController } from "../catalogue/controllers/brands.controller.js";
import type { ProductsController } from "../catalogue/controllers/products.controller.js";
import type { InventoryController } from "../catalogue/controllers/inventory.controller.js";
import type { SettingsController } from "../settings/controllers/settings.controller.js";
import type { AuditLogsController } from "../audit-logs/controllers/audit-logs.controller.js";
import type { NotificationsController } from "../notifications/controllers/notifications.controller.js";
import type { SupportController } from "../support/controllers/support.controller.js";
import type { DashboardController } from "../dashboard/controllers/dashboard.controller.js";
import type { VerificationController } from "../verification/controllers/verification.controller.js";
import type { VendorsController } from "../vendors/controllers/vendors.controller.js";
import type { RidersController } from "../riders/controllers/riders.controller.js";
import type { OrdersController } from "../orders/controllers/orders.controller.js";
import type { FinanceController } from "../finance/controllers/finance.controller.js";
import type { ReportsController } from "../reports/controllers/reports.controller.js";
import { createCatalogueRouter } from "../catalogue/routes/catalogue.routes.js";
import { createSettingsRouter } from "../settings/routes/settings.routes.js";
import { createAuditLogsRouter } from "../audit-logs/routes/audit-logs.routes.js";
import { createNotificationsRouter } from "../notifications/routes/notifications.routes.js";
import { createSupportRouter } from "../support/routes/support.routes.js";
import { createDashboardRouter } from "../dashboard/routes/dashboard.routes.js";
import { createVerificationRouter } from "../verification/routes/verification.routes.js";
import { createVendorsRouter } from "../vendors/routes/vendors.routes.js";
import { createRidersRouter } from "../riders/routes/riders.routes.js";
import { createOrdersRouter } from "../orders/routes/orders.routes.js";
import { createFinanceRouter } from "../finance/routes/finance.routes.js";
import { createReportsRouter } from "../reports/routes/reports.routes.js";
import { validateRequest } from "../../../middleware/validate-request.js";
import { requirePermission } from "../middleware/admin-auth.middleware.js";
import {
  verifySettingsAccessSchema,
  getStaffQuerySchema,
  inviteStaffSchema,
  updateStaffStatusSchema,
  updateAdminProfileSchema,
  globalSearchQuerySchema,
} from "@fillcart/validations";

export interface AdminRouterDependencies {
  adminAuthMiddleware: RequestHandler;
  adminAuthController: AdminAuthController;
  staffController: StaffController;
  categoriesController: CategoriesController;
  brandsController: BrandsController;
  productsController: ProductsController;
  inventoryController: InventoryController;
  settingsController: SettingsController;
  auditLogsController: AuditLogsController;
  notificationsController: NotificationsController;
  supportController: SupportController;
  dashboardController: DashboardController;
  verificationController: VerificationController;
  vendorsController: VendorsController;
  ridersController: RidersController;
  ordersController: OrdersController;
  financeController: FinanceController;
  reportsController: ReportsController;
  requireSettingsAccessMiddleware: RequestHandler;
}

export function createAdminRouter(deps: AdminRouterDependencies): Router {
  const router = Router();

  // 1. Apply ONE adminAuth middleware across all admin routes
  router.use(deps.adminAuthMiddleware);

  // Authenticated Admin Profile (/me)
  // GET /api/v1/admin/me
  router.get(
    "/me",
    requirePermission("staff", "view"),
    deps.staffController.getMe
  );

  // PATCH /api/v1/admin/me
  router.patch(
    "/me",
    requirePermission("staff", "manage"),
    validateRequest({ body: updateAdminProfileSchema }),
    deps.staffController.updateMe
  );

  // Global Unified Search (/search)
  // GET /api/v1/admin/search
  router.get(
    "/search",
    requirePermission("dashboard", "view"),
    validateRequest({ query: globalSearchQuerySchema }),
    deps.dashboardController.globalSearch
  );

  // 2. Sensitive Settings Re-Authentication
  // POST /api/v1/admin/auth/verify-settings-access
  router.post(
    "/auth/verify-settings-access",
    requirePermission("settings", "access"),
    validateRequest({ body: verifySettingsAccessSchema }),
    deps.adminAuthController.verifySettingsAccess
  );

  // 3. Admin Roles & Permission Profiles Matrix (Read-Only)
  // GET /api/v1/admin/roles
  router.get(
    "/roles",
    requirePermission("staff", "view"),
    deps.staffController.getRoles
  );

  // 4. Admin Staff Directory (Paginated & Filterable)
  // GET /api/v1/admin/staff
  router.get(
    "/staff",
    requirePermission("staff", "view"),
    validateRequest({ query: getStaffQuerySchema }),
    deps.staffController.getStaff
  );

  // 5. Invite New Admin Staff Member
  // POST /api/v1/admin/staff/invite
  router.post(
    "/staff/invite",
    requirePermission("staff", "manage"),
    validateRequest({ body: inviteStaffSchema }),
    deps.staffController.inviteStaff
  );

  // 6. Update Admin Staff Status (Activate / Deactivate / Suspend)
  // PATCH /api/v1/admin/staff/:id/status
  router.patch(
    "/staff/:id/status",
    requirePermission("staff", "manage"),
    validateRequest({ body: updateStaffStatusSchema }),
    deps.staffController.updateStaffStatus
  );

  // 7. Mount Catalogue Sub-Module (Categories, Brands, Products, Inventory)
  const catalogueRouter = createCatalogueRouter({
    categoriesController: deps.categoriesController,
    brandsController: deps.brandsController,
    productsController: deps.productsController,
    inventoryController: deps.inventoryController,
  });
  router.use(catalogueRouter);

  // 8. Mount Settings Sub-Module
  // /api/v1/admin/settings/:group
  const settingsRouter = createSettingsRouter({
    settingsController: deps.settingsController,
    requireSettingsAccessMiddleware: deps.requireSettingsAccessMiddleware,
  });
  router.use("/settings", settingsRouter);

  // 9. Mount Audit Logs Sub-Module
  // /api/v1/admin/audit-logs
  const auditLogsRouter = createAuditLogsRouter({
    auditLogsController: deps.auditLogsController,
  });
  router.use(auditLogsRouter);

  // 10. Mount Notifications Sub-Module
  // /api/v1/admin/notifications
  const notificationsRouter = createNotificationsRouter({
    notificationsController: deps.notificationsController,
  });
  router.use("/notifications", notificationsRouter);

  // 11. Mount Support Ops Desk Sub-Module
  // /api/v1/admin/support
  const supportRouter = createSupportRouter({
    supportController: deps.supportController,
  });
  router.use("/support", supportRouter);

  // 12. Mount Dashboard Sub-Module
  // /api/v1/admin/dashboard
  const dashboardRouter = createDashboardRouter({
    dashboardController: deps.dashboardController,
  });
  router.use("/dashboard", dashboardRouter);

  // 13. Mount Verification (KYC) Sub-Module
  // /api/v1/admin/verification
  const verificationRouter = createVerificationRouter({
    verificationController: deps.verificationController,
  });
  router.use("/verification", verificationRouter);

  // 14. Mount Vendors Sub-Module
  // /api/v1/admin/vendors
  const vendorsRouter = createVendorsRouter({
    vendorsController: deps.vendorsController,
  });
  router.use("/vendors", vendorsRouter);

  // 15. Mount Riders Sub-Module
  // /api/v1/admin/riders
  const ridersRouter = createRidersRouter({
    ridersController: deps.ridersController,
  });
  router.use("/riders", ridersRouter);

  // 16. Mount Orders Sub-Module
  // /api/v1/admin/orders
  const ordersRouter = createOrdersRouter({
    ordersController: deps.ordersController,
  });
  router.use("/orders", ordersRouter);

  // 17. Mount Finance Sub-Module
  // /api/v1/admin/finance
  const financeRouter = createFinanceRouter({
    financeController: deps.financeController,
  });
  router.use("/finance", financeRouter);

  // 18. Mount Reports Sub-Module
  // /api/v1/admin/reports
  const reportsRouter = createReportsRouter({
    reportsController: deps.reportsController,
  });
  router.use("/reports", reportsRouter);

  return router;
}
