import { Router, type Request, type Response, type NextFunction } from "express";
import type { PrismaClient } from "../../../database/generated/client/client.js";

export function createCatalogRouter(prisma: PrismaClient): Router {
  const router = Router();

  /**
   * GET /api/v1/catalog/categories
   * Public endpoint for User App / Website: Returns active categories and subcategories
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
          displayOrder: true,
        },
      });

      // Construct parent-child tree
      const rootCategories = categories.filter((c) => !c.parentCategoryId);
      const subCategoryMap = new Map<string, typeof categories>();
      categories.forEach((c) => {
        if (c.parentCategoryId) {
          const list = subCategoryMap.get(c.parentCategoryId) || [];
          list.push(c);
          subCategoryMap.set(c.parentCategoryId, list);
        }
      });

      const tree = rootCategories.map((root) => ({
        ...root,
        parentId: root.parentCategoryId,
        subCategories: (subCategoryMap.get(root.id) || []).map((sub) => ({
          ...sub,
          parentId: sub.parentCategoryId,
        })),
      }));

      res.status(200).json({
        success: true,
        data: tree,
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /api/v1/catalog/products
   * Public endpoint for User App / Website:
   * Returns active, approved, in-stock products with DERIVED VISIBILITY:
   * - Product status === ACTIVE & isActive === true
   * - Not disabled by admin (!isDisabledByAdmin)
   * - Category is active and not deleted
   * - Vendor is active (if vendor-owned)
   * - Stock > 0
   */
  router.get("/products", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const skip = (page - 1) * limit;

      const categoryId = req.query.categoryId as string | undefined;
      const vendorId = req.query.vendorId as string | undefined;
      const search = (req.query.search as string | undefined)?.trim();

      const where: any = {
        isDeleted: false,
        isActive: true,
        status: "ACTIVE",
        isApproved: true,
        isDisabledByAdmin: false,
        stock: {
          gt: 0,
        },
        category: {
          isActive: true,
          isDeleted: false,
        },
        OR: [
          { vendorId: null },
          {
            vendor: {
              status: "ACTIVE",
            },
          },
        ],
      };

      if (categoryId) {
        where.categoryId = categoryId;
      }

      if (vendorId) {
        where.vendorId = vendorId;
      }

      if (search) {
        where.AND = [
          {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          },
        ];
      }

      const [products, total] = await Promise.all([
        prisma.product.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            imageUrl: true,
            unit: true,
            mrpPaisa: true,
            salePricePaisa: true,
            stock: true,
            category: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
            vendor: {
              select: {
                id: true,
                businessName: true,
                city: true,
              },
            },
            variants: {
              where: { isDeleted: false },
              select: {
                id: true,
                sku: true,
                variantName: true,
                mrpPaisa: true,
                salePricePaisa: true,
                unitQuantity: true,
                unitType: true,
                isDefault: true,
              },
            },
          },
        }),
        prisma.product.count({ where }),
      ]);

      const items = products.map((p) => ({
        ...p,
        mrpPaisa: p.mrpPaisa?.toString() || (p.variants[0]?.mrpPaisa?.toString() ?? "0"),
        salePricePaisa: p.salePricePaisa?.toString() || (p.variants[0]?.salePricePaisa?.toString() ?? "0"),
        mrp: Number(p.mrpPaisa || p.variants[0]?.mrpPaisa || 0) / 100,
        price: Number(p.salePricePaisa || p.variants[0]?.salePricePaisa || 0) / 100,
        variants: p.variants.map((v) => ({
          ...v,
          mrpPaisa: v.mrpPaisa.toString(),
          salePricePaisa: v.salePricePaisa.toString(),
          unitQuantity: v.unitQuantity.toString(),
        })),
      }));

      res.status(200).json({
        success: true,
        data: {
          items,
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

  return router;
}
