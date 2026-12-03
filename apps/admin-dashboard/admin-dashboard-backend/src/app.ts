import express, { Router, type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import type { AdminAppConfig } from "./config/env.js";
import { getAdminPrismaClient } from "./database/client/prisma.js";
import { CryptoService } from "./auth/services/crypto.service.js";
import { errorHandler } from "./middleware/error-handler.js";
import { ForbiddenError } from "./errors/app-error.js";
import {
  createAdminAuthMiddleware,
  createRequireSettingsAccessMiddleware,
} from "./middleware/admin-auth.middleware.js";
import {
  AdminAuthService,
  StaffService,
} from "./services/index.js";
import {
  AdminAuthController,
  StaffController,
} from "./controllers/index.js";
import { createAdminRouter } from "./routes/index.js";
import { CategoriesService } from "./catalogue/services/categories.service.js";
import { BrandsService } from "./catalogue/services/brands.service.js";
import { ProductsService } from "./catalogue/services/products.service.js";
import { InventoryService } from "./catalogue/services/inventory.service.js";
import { CategoriesController } from "./catalogue/controllers/categories.controller.js";
import { BrandsController } from "./catalogue/controllers/brands.controller.js";
import { ProductsController } from "./catalogue/controllers/products.controller.js";
import { InventoryController } from "./catalogue/controllers/inventory.controller.js";
import { SettingsService } from "./settings/services/settings.service.js";
import { SettingsController } from "./settings/controllers/settings.controller.js";
import { AuditLogsService } from "./audit-logs/services/audit-logs.service.js";
import { AuditLogsController } from "./audit-logs/controllers/audit-logs.controller.js";
import { NotificationsService } from "./notifications/services/notifications.service.js";
import { NotificationsController } from "./notifications/controllers/notifications.controller.js";
import { SupportService } from "./support/services/support.service.js";
import { SupportController } from "./support/controllers/support.controller.js";
import { DashboardService } from "./dashboard/services/dashboard.service.js";
import { DashboardController } from "./dashboard/controllers/dashboard.controller.js";
import { VerificationService } from "./verification/services/verification.service.js";
import { VerificationController } from "./verification/controllers/verification.controller.js";
import { VendorsService } from "./vendors/services/vendors.service.js";
import { VendorsController } from "./vendors/controllers/vendors.controller.js";
import { RidersService } from "./riders/services/riders.service.js";
import { RidersController } from "./riders/controllers/riders.controller.js";
import { OrdersService } from "./orders/services/orders.service.js";
import { OrdersController } from "./orders/controllers/orders.controller.js";
import { FinanceService } from "./finance/services/finance.service.js";
import { FinanceController } from "./finance/controllers/finance.controller.js";
import { ReportsService } from "./reports/services/reports.service.js";
import { ReportsController } from "./reports/controllers/reports.controller.js";

export function createAdminApp(config: AdminAppConfig): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || config.CORS_ORIGINS.includes(origin)) return callback(null, true);
      return callback(new ForbiddenError("Origin is not allowed by CORS"));
    },
    credentials: true,
  }));
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));

  // Probes
  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "admin-backend" });
  });

  app.get("/health/ready", async (_req, res) => {
    try {
      const prisma = getAdminPrismaClient(config);
      await prisma.$queryRawUnsafe("SELECT 1");
      res.status(200).json({ status: "ready", database: "connected" });
    } catch {
      res.status(503).json({ status: "not_ready", database: "disconnected" });
    }
  });

  const prisma = getAdminPrismaClient(config);
  const cryptoService = new CryptoService(config);

  const adminAuthMiddleware = createAdminAuthMiddleware(prisma, cryptoService as any, config.ALLOW_DEV_ADMIN);
  const requireSettingsAccessMiddleware = createRequireSettingsAccessMiddleware(cryptoService as any);
  const adminAuthService = new AdminAuthService(prisma, cryptoService as any);
  const staffService = new StaffService(prisma, cryptoService as any);
  const adminAuthController = new AdminAuthController(adminAuthService);
  const staffController = new StaffController(staffService);

  const categoriesService = new CategoriesService(prisma);
  const brandsService = new BrandsService(prisma);
  const productsService = new ProductsService(prisma);
  const inventoryService = new InventoryService(prisma);
  const categoriesController = new CategoriesController(categoriesService);
  const brandsController = new BrandsController(brandsService);
  const productsController = new ProductsController(productsService);
  const inventoryController = new InventoryController(inventoryService);

  const settingsService = new SettingsService(prisma);
  const settingsController = new SettingsController(settingsService);

  const auditLogsService = new AuditLogsService(prisma);
  const auditLogsController = new AuditLogsController(auditLogsService);

  const notificationsService = new NotificationsService(prisma);
  const notificationsController = new NotificationsController(notificationsService);

  const supportService = new SupportService(prisma);
  const supportController = new SupportController(supportService);

  const dashboardService = new DashboardService(prisma);
  const dashboardController = new DashboardController(dashboardService);

  const verificationService = new VerificationService(prisma);
  const verificationController = new VerificationController(verificationService);

  const vendorsService = new VendorsService(prisma);
  const vendorsController = new VendorsController(vendorsService);

  const ridersService = new RidersService(prisma);
  const ridersController = new RidersController(ridersService);

  const ordersService = new OrdersService(prisma);
  const ordersController = new OrdersController(ordersService);

  const financeService = new FinanceService(prisma);
  const financeController = new FinanceController(financeService);

  const reportsService = new ReportsService(prisma);
  const reportsController = new ReportsController(reportsService);

  const adminRouter = createAdminRouter({
    adminAuthMiddleware,
    adminAuthController,
    staffController,
    categoriesController,
    brandsController,
    productsController,
    inventoryController,
    settingsController,
    auditLogsController,
    notificationsController,
    supportController,
    dashboardController,
    verificationController,
    vendorsController,
    ridersController,
    ordersController,
    financeController,
    reportsController,
    requireSettingsAccessMiddleware,
  });

  const v1Router = Router();
  v1Router.use("/admin", adminRouter);
  app.use("/api/v1", v1Router);

  app.use(errorHandler);

  return app;
}
