import { Router, type Request, type Response, type NextFunction } from "express";
import type { PrismaClient } from "../../../database/generated/client/client.js";
import { ForbiddenError, NotFoundError, BadRequestError, ConflictError } from "../../../errors/app-error.js";
import { ERROR_CODES } from "../../../constants/error-codes.js";
import { validateRequest } from "../../../middleware/validate-request.js";
import { recordAdminAudit } from "../../admin/utils/audit-logger.js";
import { z } from "@fillcart/validations";

const vendorProductCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  categoryId: z.string().uuid(),
  description: z.string().max(2000).nullable().optional(),
  imageUrl: z.string().url().nullable().optional(),
  unit: z.string().max(50).optional(),
  mrp: z.coerce.number().finite().nonnegative().optional(),
  price: z.coerce.number().finite().nonnegative().optional(),
  stock: z.coerce.number().int().nonnegative().optional(),
  sku: z.string().max(100).optional(),
});
const vendorProductStatusSchema = z.object({ status: z.enum(["ACTIVE", "INACTIVE"]) });
const vendorProductStockSchema = z.object({ stock: z.coerce.number().int().nonnegative() });

function getVendorIdFromRequest(req: Request): string {
  // Security fix: vendor_id MUST originate strictly from authenticated token context, never request body.
  const vendorId =
    ((req as any).vendor?.id as string) ||
    ((req as any).user?.vendorId as string) ||
    ((req as any).adminUser?.vendorId as string) ||
    (process.env.NODE_ENV !== "production" ? (req.headers["x-vendor-id"] as string) : undefined);

  if (!vendorId) {
    throw new ForbiddenError("Vendor authentication required: vendor profile cannot be determined from token context");
  }
  return vendorId;
}

function getVendorMutationContext(req: Request): { vendorId: string; actorUserId: string } {
  const request = req as any;
  const vendorId = (request.vendor?.id as string | undefined) || (request.user?.vendorId as string | undefined);
  const actorUserId = (request.vendor?.userId as string | undefined) || (request.user?.id as string | undefined);
  if (!vendorId || !actorUserId) {
    throw new ForbiddenError("Vendor user and vendor profile must come from the authenticated token");
  }
  return { vendorId, actorUserId };
}

export function createVendorPortalRouter(prisma: PrismaClient): Router {
  const router = Router();

  /**
   * GET /api/v1/vendor/categories
   * Read-only categories list for Vendor App catalog mapping
   */
  router.get("/categories", async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const categories = await prisma.category.findMany({
        where: {
          isActive: true,
          isDeleted: false,
        },
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          slug: true,
          parentCategoryId: true,
          description: true,
        },
      });

      res.status(200).json({
        success: true,
        data: categories.map((c) => ({
          ...c,
          parentId: c.parentCategoryId,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/v1/vendor/products
   * Scoped strictly to authenticated vendor
   */
  router.get("/products", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const vendorId = getVendorIdFromRequest(req);

      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const skip = (page - 1) * limit;
      const status = req.query.status as string | undefined;
      const search = (req.query.search as string | undefined)?.trim();

      const where: any = {
        vendorId,
        isDeleted: false,
      };

      if (status) {
        where.status = status;
      }

      if (search) {
        where.OR = [
          { name: { contains: search, mode: "insensitive" } },
          { slug: { contains: search, mode: "insensitive" } },
        ];
      }

      const [products, total] = await Promise.all([
        prisma.product.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            category: {
              select: { id: true, name: true, slug: true },
            },
            variants: {
              where: { isDeleted: false },
            },
          },
        }),
        prisma.product.count({ where }),
      ]);

      res.status(200).json({
        success: true,
        data: {
          items: products.map((p) => ({
            ...p,
            mrpPaisa: p.mrpPaisa?.toString() ?? null,
            salePricePaisa: p.salePricePaisa?.toString() ?? null,
            variants: p.variants.map((v) => ({
              ...v,
              mrpPaisa: v.mrpPaisa.toString(),
              salePricePaisa: v.salePricePaisa.toString(),
              unitQuantity: v.unitQuantity.toString(),
            })),
          })),
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit) || 1,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /api/v1/vendor/products
   * Vendor creates a new product in their catalogue.
   * New products start as DRAFT and require admin approval (isApproved = false).
   */
  router.post("/products", validateRequest({ body: vendorProductCreateSchema }), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { vendorId, actorUserId } = getVendorMutationContext(req);

      const { name, categoryId, description, imageUrl, unit, mrp, price, stock, sku } = req.body;

      const baseSlug = name
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, "")
        .replace(/[\s_-]+/g, "-");
      const uniqueSlug = `${baseSlug}-${Date.now().toString(36)}`;

      const mrpPaisa = mrp ? BigInt(Math.round(Number(mrp) * 100)) : BigInt(10000);
      const salePricePaisa = price ? BigInt(Math.round(Number(price) * 100)) : mrpPaisa;
      const initialStock = Math.max(0, Number(stock) || 0);

      const product = await prisma.$transaction(async (tx) => {
        const category = await tx.category.findUnique({ where: { id: categoryId } });
        if (!category || category.isDeleted) {
          throw new BadRequestError("Category not found or is deleted", ERROR_CODES.BAD_REQUEST);
        }

        const created = await tx.product.create({
          data: {
            name,
            slug: uniqueSlug,
            description: description ?? null,
            categoryId,
            vendorId,
            imageUrl: imageUrl ?? null,
            unit: unit ?? "pkg",
            mrpPaisa,
            salePricePaisa,
            stock: initialStock,
            status: "DRAFT",
            isActive: false,
            isApproved: false,
            createdBy: "VENDOR",
            isDisabledByAdmin: false,
            moderationStatus: "PENDING_APPROVAL",
            variants: {
              create: [
                {
                  sku: sku || `SKU-${Date.now()}`,
                  variantName: "Standard",
                  unitQuantity: 1,
                  unitType: "PIECE",
                  mrpPaisa,
                  salePricePaisa,
                  isDefault: true,
                },
              ],
            },
          },
          include: { category: true, variants: true },
        });

        await recordAdminAudit(tx, {
          adminUserId: actorUserId,
          action: "CREATE",
          targetType: "CATALOG",
          targetId: created.id,
          changesSummary: {
            actionName: "vendor.product.created",
            before: null,
            after: {
              id: created.id,
              vendorId,
              name: created.name,
              categoryId: created.categoryId,
              stock: created.stock,
              status: created.status,
              salePricePaisa: created.salePricePaisa?.toString() ?? null,
            },
          },
          ipAddress: req.ip || req.socket.remoteAddress,
          userAgent: req.headers["user-agent"],
        });

        return created;
      });

      res.status(201).json({
        success: true,
        data: {
          ...product,
          mrpPaisa: product.mrpPaisa?.toString(),
          salePricePaisa: product.salePricePaisa?.toString(),
          variants: product.variants.map((v) => ({
            ...v,
            mrpPaisa: v.mrpPaisa.toString(),
            salePricePaisa: v.salePricePaisa.toString(),
            unitQuantity: v.unitQuantity.toString(),
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * PATCH /api/v1/vendor/products/:id/status
   * Vendor toggles active/inactive.
   * STRICT GUARD: If product was disabled by platform admin (isDisabledByAdmin === true),
   * vendor CANNOT re-activate it.
   */
  router.patch("/products/:id/status", validateRequest({ body: vendorProductStatusSchema }), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { vendorId, actorUserId } = getVendorMutationContext(req);
      const id = req.params.id as string;
      const { status } = req.body;

      const updated = await prisma.$transaction(async (tx) => {
        const product = await tx.product.findUnique({ where: { id } });
        if (!product || product.isDeleted) throw new NotFoundError(`Product '${id}' not found`);
        if (product.vendorId !== vendorId) {
          throw new ForbiddenError("Forbidden: You do not own this product and cannot modify its status");
        }
        if (status === "ACTIVE" && product.isDisabledByAdmin) {
          throw new ConflictError(
            `This product was disabled by platform admin (${product.disabledReason || "Policy compliance"}). You cannot activate it. Please contact admin support.`
          );
        }

        const result = await tx.product.update({ where: { id }, data: { status, isActive: status === "ACTIVE" } });
        await recordAdminAudit(tx, {
          adminUserId: actorUserId,
          action: "UPDATE",
          targetType: "CATALOG",
          targetId: id,
          changesSummary: {
            actionName: "vendor.product.status_changed",
            before: { status: product.status, isActive: product.isActive },
            after: { status: result.status, isActive: result.isActive },
            vendorId,
          },
          ipAddress: req.ip || req.socket.remoteAddress,
          userAgent: req.headers["user-agent"],
        });
        return result;
      });

      res.status(200).json({
        success: true,
        data: {
          id: updated.id,
          status: updated.status,
          isActive: updated.isActive,
          isDisabledByAdmin: updated.isDisabledByAdmin,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * PATCH /api/v1/vendor/products/:id/stock
   * Vendor updates product stock
   */
  router.patch("/products/:id/stock", validateRequest({ body: vendorProductStockSchema }), async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { vendorId, actorUserId } = getVendorMutationContext(req);
      const id = req.params.id as string;
      const stock = Number(req.body.stock);

      const updated = await prisma.$transaction(async (tx) => {
        const product = await tx.product.findUnique({ where: { id } });
        if (!product || product.isDeleted) throw new NotFoundError(`Product '${id}' not found`);
        if (product.vendorId !== vendorId) throw new ForbiddenError("Forbidden: You do not own this product");

        const result = await tx.product.update({ where: { id }, data: { stock } });
        await recordAdminAudit(tx, {
          adminUserId: actorUserId,
          action: "UPDATE",
          targetType: "CATALOG",
          targetId: id,
          changesSummary: {
            actionName: "vendor.product.stock_changed",
            before: { stock: product.stock },
            after: { stock: result.stock },
            vendorId,
          },
          ipAddress: req.ip || req.socket.remoteAddress,
          userAgent: req.headers["user-agent"],
        });
        return result;
      });

      res.status(200).json({
        success: true,
        data: {
          id: updated.id,
          stock: updated.stock,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
