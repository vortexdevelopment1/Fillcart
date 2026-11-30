import { Prisma, type PrismaClient } from "../../../../database/generated/client/client.js";
import { NotFoundError, BadRequestError, handlePrismaTableErrors } from "../../../../errors/app-error.js";
import { ERROR_CODES } from "../../../../constants/error-codes.js";
import { recordAdminAudit } from "../../utils/audit-logger.js";
import type {
  GetProductsQuery,
  CreateProductRequest,
  UpdateProductRequest,
  ProductStatus,
  ModerateProductRequest,
  BulkUpdateProductStatusRequest,
} from "@fillcart/validations";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toSafeBigInt(val: unknown, fallback: bigint = 0n): bigint {
  if (val === undefined || val === null || val === "") return fallback;
  try {
    if (typeof val === "bigint") return val;
    if (typeof val === "number") {
      if (Number.isNaN(val) || !Number.isFinite(val)) return fallback;
      return BigInt(Math.round(val));
    }
    const str = String(val).trim();
    if (!str || str === "NaN") return fallback;
    const clean = str.split(".")[0];
    if (!clean) return fallback;
    return BigInt(clean);
  } catch {
    return fallback;
  }
}

function serializeVariant(v: Record<string, unknown>) {
  return {
    ...v,
    unitQuantity: v.unitQuantity != null ? v.unitQuantity.toString() : "0",
    mrpPaisa: v.mrpPaisa != null ? v.mrpPaisa.toString() : "0",
    salePricePaisa: v.salePricePaisa != null ? v.salePricePaisa.toString() : "0",
  };
}

function serializeProduct(p: Record<string, unknown>): Record<string, unknown> {
  const variants = Array.isArray(p.variants)
    ? p.variants.map((v) => serializeVariant(v as Record<string, unknown>))
    : [];

  // Derive statutory Indian GST percentage based on category tax slab or category/HSN rules
  let gstPercentage = 5;
  const cat = p.category as Record<string, unknown> | undefined;
  const catName = typeof cat?.name === "string" ? cat.name.toLowerCase() : "";
  const hsn = (p.hsnCode as string) || "";

  if (
    catName.includes("fresh") ||
    catName.includes("fruit") ||
    catName.includes("vegetable") ||
    catName.includes("produce") ||
    hsn.startsWith("07") ||
    hsn.startsWith("08")
  ) {
    gstPercentage = 0;
  } else if (
    catName.includes("dairy") ||
    catName.includes("milk") ||
    catName.includes("staple") ||
    catName.includes("grain") ||
    catName.includes("grocer") ||
    catName.includes("atta") ||
    catName.includes("rice") ||
    catName.includes("oil") ||
    catName.includes("spice") ||
    catName.includes("bakery") ||
    catName.includes("bread") ||
    hsn.startsWith("10") ||
    hsn.startsWith("04") ||
    hsn.startsWith("15")
  ) {
    gstPercentage = 5;
  } else if (
    catName.includes("instant") ||
    catName.includes("processed") ||
    catName.includes("juice") ||
    catName.includes("pharmacy") ||
    catName.includes("wellness") ||
    hsn.startsWith("21") ||
    hsn.startsWith("20") ||
    hsn.startsWith("30")
  ) {
    gstPercentage = 12;
  } else if (
    catName.includes("clean") ||
    catName.includes("detergent") ||
    catName.includes("floor") ||
    catName.includes("personal") ||
    catName.includes("cosmetic") ||
    catName.includes("snack") ||
    catName.includes("biscuit") ||
    catName.includes("confectionery") ||
    hsn.startsWith("33") ||
    hsn.startsWith("34") ||
    hsn.startsWith("19")
  ) {
    gstPercentage = 18;
  } else if (
    catName.includes("aerated") ||
    catName.includes("carbonated") ||
    hsn.startsWith("2202")
  ) {
    gstPercentage = 28;
  }

  return {
    ...p,
    mrpPaisa: p.mrpPaisa != null ? p.mrpPaisa.toString() : null,
    salePricePaisa: p.salePricePaisa != null ? p.salePricePaisa.toString() : null,
    hsnCode: p.hsnCode || (hsn || "1006"),
    gstPercentage,
    variants,
  };
}

export class ProductsService {
  constructor(private prisma: PrismaClient) {}

  private async resolveAdminUserId(tx: any, candidateId?: string): Promise<string | null> {
    if (!tx?.user) return candidateId || null;
    if (candidateId && candidateId !== "system") {
      const exists = await tx.user.findUnique({
        where: { id: candidateId },
        select: { id: true },
      });
      if (exists) return exists.id;
    }
    const fallback = await tx.user.findFirst({
      where: { accountType: "ADMIN" },
      select: { id: true },
    });
    if (fallback) return fallback.id;
    const anyUser = await tx.user.findFirst({ select: { id: true } });
    return anyUser?.id || null;
  }

  public async list(query: GetProductsQuery) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      isDeleted: false,
    };

    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }

    if (query.brandId) {
      where.brandId = query.brandId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.moderationStatus) {
      where.moderationStatus = query.moderationStatus;
    }

    if (query.search) {
      const s = query.search.trim().toLowerCase();
      where.OR = [
        { name: { contains: s, mode: "insensitive" } },
        { slug: { contains: s } },
        { description: { contains: s, mode: "insensitive" } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          category: {
            select: { id: true, name: true, slug: true },
          },
          brand: {
            select: { id: true, name: true, slug: true, logoUrl: true },
          },
          submittedBy: {
            select: { id: true, fullName: true, emailNormalized: true },
          },
          moderatedBy: {
            select: { id: true, fullName: true, emailNormalized: true },
          },
          variants: {
            where: { isDeleted: false },
            orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
          },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items: items.map((p) => serializeProduct(p as unknown as Record<string, unknown>)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  public async getById(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        brand: true,
        submittedBy: {
          select: { id: true, fullName: true, emailNormalized: true },
        },
        moderatedBy: {
          select: { id: true, fullName: true, emailNormalized: true },
        },
        variants: {
          where: { isDeleted: false },
          include: {
            inventoryBalances: {
              include: {
                store: {
                  select: { id: true, storeName: true, storeCode: true, city: true },
                },
              },
            },
          },
        },
      },
    });

    if (!product || product.isDeleted) {
      throw new NotFoundError(`Product with ID '${id}' not found`);
    }

    return serializeProduct(product as unknown as Record<string, unknown>);
  }

  public async create(
    data: CreateProductRequest,
    adminUserId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    try {
      let slug = data.slug || slugify(data.name);

      // Slug conflict check - ensure unique suffix if slug already exists
      const existing = await this.prisma.product.findUnique({
        where: { slug },
      });
      if (existing) {
        slug = `${slug}-${Date.now().toString().slice(-4)}`;
      }

      // Verify category
      const category = await this.prisma.category.findUnique({
        where: { id: data.categoryId },
      });
      if (!category || category.isDeleted) {
        throw new BadRequestError("Category not found or is deleted", ERROR_CODES.BAD_REQUEST);
      }

      // Verify brand if provided
      if (data.brandId) {
        const brand = await this.prisma.brand.findUnique({
          where: { id: data.brandId },
        });
        if (!brand || brand.isDeleted) {
          throw new BadRequestError("Brand not found or is deleted", ERROR_CODES.BAD_REQUEST);
        }
      }

      return await this.prisma.$transaction(async (tx) => {
        const actorAdminUserId = await this.resolveAdminUserId(tx, adminUserId);

        let validVendorId = (data as any).vendorId || null;
        if (validVendorId) {
          const vExists = await tx.vendor.findUnique({
            where: { id: validVendorId },
            select: { id: true },
          });
          if (!vExists) {
            validVendorId = null;
          }
        }

        const variantsToCreate = [];
        for (const [idx, v] of data.variants.entries()) {
          let sku = v.sku;
          const existingSku = await tx.productVariant.findUnique({
            where: { sku },
            select: { id: true },
          });
          if (existingSku) {
            sku = `${sku}-${Date.now().toString().slice(-4)}`;
          }

          variantsToCreate.push({
            sku,
            barcode: v.barcode ?? null,
            variantName: v.variantName,
            unitQuantity: new Prisma.Decimal(v.unitQuantity || 1),
            unitType: v.unitType,
            mrpPaisa: toSafeBigInt(v.mrpPaisa, 10000n),
            salePricePaisa: toSafeBigInt(v.salePricePaisa, 9000n),
            discountPct: v.discountPct ?? 0,
            isDefault: v.isDefault ?? idx === 0,
          });
        }

        let resolvedHsnCode = data.hsnCode ?? null;
        if (!resolvedHsnCode && data.categoryId) {
          const catTax = await tx.taxSlab.findFirst({
            where: { categoryId: data.categoryId, isActive: true },
            select: { hsnCode: true },
          });
          if (catTax?.hsnCode) {
            resolvedHsnCode = catTax.hsnCode;
          }
        }

        const created = await tx.product.create({
          data: {
            name: data.name,
            slug,
            description: data.description ?? null,
            categoryId: data.categoryId,
            brandId: data.brandId ?? null,
            vendorId: validVendorId,
            imageUrl: (data as any).imageUrl ?? null,
            unit: (data as any).unit ?? null,
            mrpPaisa: (data as any).mrpPaisa ? toSafeBigInt((data as any).mrpPaisa) : null,
            salePricePaisa: (data as any).salePricePaisa ? toSafeBigInt((data as any).salePricePaisa) : null,
            stock: (data as any).stock ? Number((data as any).stock) : 0,
            isApproved: (data as any).isApproved !== undefined ? Boolean((data as any).isApproved) : true,
            createdBy: (data as any).createdBy || "ADMIN",
            hsnCode: resolvedHsnCode,
            status: data.status ?? "DRAFT",
            moderationStatus: "PENDING_APPROVAL",
            submittedByUserId: actorAdminUserId,
            submittedAt: new Date(),
            isActive: (data.status ?? "DRAFT") === "ACTIVE",
            variants: {
              create: variantsToCreate,
            },
          },
          include: {
            variants: true,
            category: true,
            brand: true,
          },
        });

        await recordAdminAudit(tx, {
          adminUserId: actorAdminUserId || adminUserId,
          action: "CREATE",
          targetType: "CATALOG",
          targetId: created.id,
          changesSummary: {
            createdEntity: "Product",
            name: created.name,
            slug: created.slug,
            variantCount: created.variants.length,
          },
          ipAddress,
          userAgent,
        });

        return serializeProduct(created as unknown as Record<string, unknown>);
      });
    } catch (err) {
      handlePrismaTableErrors(err);
      throw err;
    }
  }

  public async update(
    id: string,
    data: UpdateProductRequest,
    adminUserId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      include: { variants: true },
    });
    if (!existing || existing.isDeleted) {
      throw new NotFoundError(`Product with ID '${id}' not found`);
    }

    const nextSlug = data.slug || (data.name ? slugify(data.name) : undefined);
    if (nextSlug && nextSlug !== existing.slug) {
      const duplicate = await this.prisma.product.findUnique({
        where: { slug: nextSlug },
      });
      if (duplicate && duplicate.id !== id) {
        throw new BadRequestError(`Product with slug '${nextSlug}' already exists`, ERROR_CODES.BAD_REQUEST);
      }
    }

    if (data.categoryId) {
      const cat = await this.prisma.category.findUnique({
        where: { id: data.categoryId },
      });
      if (!cat || cat.isDeleted) {
        throw new BadRequestError("Category not found or is deleted", ERROR_CODES.BAD_REQUEST);
      }
    }

    return await this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: {
          ...(data.name && { name: data.name }),
          ...(nextSlug && { slug: nextSlug }),
          ...(data.description !== undefined && { description: data.description }),
          ...(data.categoryId && { categoryId: data.categoryId }),
          ...(data.brandId !== undefined && { brandId: data.brandId }),
          ...(data.hsnCode !== undefined && { hsnCode: data.hsnCode }),
          ...(data.status && {
            status: data.status,
            isActive: data.status === "ACTIVE",
          }),
        },
        include: {
          variants: true,
          category: true,
          brand: true,
        },
      });

      await recordAdminAudit(tx, {
        adminUserId,
        action: "UPDATE",
        targetType: "CATALOG",
        targetId: updated.id,
        changesSummary: {
          updatedEntity: "Product",
          before: {
            name: existing.name,
            slug: existing.slug,
            status: existing.status,
          },
          after: {
            name: updated.name,
            slug: updated.slug,
            status: updated.status,
          },
        },
        ipAddress,
        userAgent,
      });

      return serializeProduct(updated as unknown as Record<string, unknown>);
    });
  }

  public async updateStatus(
    id: string,
    status: ProductStatus,
    adminUserId: string,
    reason?: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
    });
    if (!existing || existing.isDeleted) {
      throw new NotFoundError(`Product with ID '${id}' not found`);
    }

    const isDeactivating = status !== "ACTIVE";

    return await this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: {
          status,
          isActive: status === "ACTIVE",
          isDisabledByAdmin: isDeactivating,
          disabledReason: isDeactivating ? (reason ?? existing.disabledReason ?? "Disabled by admin") : null,
        },
      });

      const statusAudit = await recordAdminAudit(tx, {
        adminUserId,
        action: "UPDATE",
        targetType: "CATALOG",
        targetId: id,
        changesSummary: {
          updatedEntity: "Product",
          action: "STATUS_TOGGLE",
          reason: reason ?? null,
          before: { status: existing.status, isActive: existing.isActive, isDisabledByAdmin: existing.isDisabledByAdmin },
          after: { status: updated.status, isActive: updated.isActive, isDisabledByAdmin: updated.isDisabledByAdmin },
        },
        ipAddress,
        userAgent,
      });

      const actingAdmin = statusAudit
        ? await tx.user.findUnique({
            where: { id: statusAudit.adminUserId },
            select: { fullName: true },
          })
        : null;

      return {
        ...serializeProduct(updated as unknown as Record<string, unknown>),
        deactivatedAt: isDeactivating ? statusAudit?.createdAt.toISOString() ?? null : null,
        deactivatedBy: isDeactivating ? actingAdmin?.fullName ?? null : null,
      };
    });
  }

  public async moderate(
    id: string,
    data: ModerateProductRequest,
    adminUserId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
    });
    if (!existing || existing.isDeleted) {
      throw new NotFoundError(`Product with ID '${id}' not found`);
    }

    let nextModerationStatus: "APPROVED" | "REJECTED" | "CHANGES_REQUESTED";
    let nextStatus = existing.status;
    let nextIsActive = existing.isActive;
    let nextRejectReason = existing.rejectReason;

    if (data.action === "APPROVE") {
      nextModerationStatus = "APPROVED";
      nextStatus = "ACTIVE";
      nextIsActive = true;
      nextRejectReason = null;
    } else if (data.action === "REJECT") {
      nextModerationStatus = "REJECTED";
      nextStatus = "INACTIVE";
      nextIsActive = false;
      nextRejectReason = data.reason!;
    } else {
      nextModerationStatus = "CHANGES_REQUESTED";
      nextRejectReason = data.reason!;
    }

    return await this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: {
          moderationStatus: nextModerationStatus,
          status: nextStatus,
          isActive: nextIsActive,
          rejectReason: nextRejectReason,
          moderatedByUserId: adminUserId,
          moderatedAt: new Date(),
        },
        include: {
          category: true,
          brand: true,
          moderatedBy: {
            select: { id: true, fullName: true, emailNormalized: true },
          },
        },
      });

      const auditAction = data.action === "APPROVE" ? "APPROVE" : data.action === "REJECT" ? "REJECT" : "UPDATE";

      await recordAdminAudit(tx, {
        adminUserId,
        action: auditAction,
        targetType: "CATALOG",
        targetId: id,
        changesSummary: {
          action: "MODERATION",
          moderationAction: data.action,
          reason: data.reason ?? null,
          before: {
            moderationStatus: existing.moderationStatus,
            status: existing.status,
          },
          after: {
            moderationStatus: updated.moderationStatus,
            status: updated.status,
          },
        },
        ipAddress,
        userAgent,
      });

      return serializeProduct(updated as unknown as Record<string, unknown>);
    });
  }

  public async bulkUpdateStatus(
    data: BulkUpdateProductStatusRequest & { reason?: string },
    adminUserId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const isDeactivating = data.status !== "ACTIVE";
    return await this.prisma.$transaction(async (tx) => {
      const updateResult = await tx.product.updateMany({
        where: {
          id: { in: data.productIds },
          isDeleted: false,
        },
        data: {
          status: data.status,
          isActive: data.status === "ACTIVE",
          isDisabledByAdmin: isDeactivating,
          disabledReason: isDeactivating ? (data.reason ?? "Bulk disabled by admin") : null,
        },
      });

      await recordAdminAudit(tx, {
        adminUserId,
        action: "UPDATE",
        targetType: "CATALOG",
        targetId: "product-bulk-status",
        changesSummary: {
          action: "BULK_STATUS_UPDATE",
          productIds: data.productIds,
          nextStatus: data.status,
          reason: data.reason ?? null,
          affectedRows: updateResult.count,
        },
        ipAddress,
        userAgent,
      });

      return {
        affectedCount: updateResult.count,
        status: data.status,
      };
    });
  }

  public async delete(
    id: string,
    adminUserId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true, name: true, isDeleted: true },
    });

    if (!product || product.isDeleted) {
      throw new NotFoundError(`Product with ID '${id}' not found`);
    }

    return await this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: {
          isDeleted: true,
          isActive: false,
          status: "INACTIVE",
          deletedAt: new Date(),
        },
      });

      await recordAdminAudit(tx, {
        adminUserId,
        action: "DELETE_SOFT",
        targetType: "CATALOG",
        targetId: id,
        changesSummary: {
          deletedEntity: "Product",
          name: product.name,
        },
        ipAddress,
        userAgent,
      });

      return { id: updated.id, isDeleted: true, message: `Product "${product.name}" deleted successfully` };
    });
  }
}
