import type { PrismaClient, VendorStatus } from "../../database/generated/client/client.js";
import { NotFoundError, ConflictError, handlePrismaTableErrors } from "../../errors/app-error.js";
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

export class VendorsService {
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
    return anyUser?.id || candidateId || null;
  }

  public async getVendors(query: GetVendorsQuery) {
    try {
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const where: Record<string, unknown> = { isDeleted: false };
      if (query.status && query.status !== "ALL") {
        where.status = query.status;
      }
      if (query.category) {
        where.businessCategory = query.category;
      }
      if (query.search) {
        where.OR = [
          { businessName: { contains: query.search, mode: "insensitive" } },
          { ownerName: { contains: query.search, mode: "insensitive" } },
          { user: { fullName: { contains: query.search, mode: "insensitive" } } },
          { stores: { some: { storeName: { contains: query.search, mode: "insensitive" } } } },
        ];
      }

      const [items, total] = await Promise.all([
        this.prisma.vendor.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            user: { select: { fullName: true, displayEmail: true, phone: true } },
            stores: { select: { id: true, storeName: true, city: true, state: true } },
            documents: { select: { id: true, status: true } },
            commissionRules: { where: { isActive: true, isDeleted: false }, take: 1 },
          },
        }),
        this.prisma.vendor.count({ where }),
      ]);

      const formatted = items.map((v) => ({
        id: v.id,
        name: v.ownerName || v.user?.fullName || "Vendor",
        ownerName: v.ownerName,
        businessName: v.businessName,
        email: v.user?.displayEmail || "",
        phone: v.user?.phone || "",
        storeName: v.stores[0]?.storeName || v.businessName,
        city: v.city || v.stores[0]?.city || "N/A",
        shopAddress: v.shopAddress,
        status: v.status,
        verificationStatus: v.verificationStatus,
        businessCategory: v.businessCategory,
        gstin: v.gstin || "N/A",
        commissionPct: v.commissionRules[0] ? Number(v.commissionRules[0].ratePct) : 8,
        documentsCount: v.documents.length,
        createdAt: v.createdAt.toISOString(),
      }));

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      };

      return {
        items: formatted,
        vendors: formatted,
        pagination,
        meta: pagination,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getVendorDetails(id: string) {
    try {
      const vendor = await this.prisma.vendor.findUnique({
        where: { id },
        include: {
          user: { select: { id: true, fullName: true, displayEmail: true, phone: true, createdAt: true } },
          stores: true,
          commissionRules: { where: { isActive: true, isDeleted: false }, take: 1 },
          bankAccounts: {
            select: {
              id: true,
              bankName: true,
              accountHolderName: true,
              accountNumberMasked: true,
              ifscCode: true,
              isPrimary: true,
              verificationStatus: true,
              createdAt: true,
            },
          },
          documents: {
            select: {
              id: true,
              entityType: true,
              documentTypeId: true,
              documentNumberMasked: true,
              status: true,
              rejectReason: true,
              rejectRemarks: true,
              reviewedAt: true,
              createdAt: true,
              documentType: true,
              fileAsset: true,
            },
          },
        },
      });

      if (!vendor) {
        throw new NotFoundError("Vendor not found");
      }

      const [productsCount, ordersCount] = await Promise.all([
        this.prisma.inventoryBalance?.count
          ? this.prisma.inventoryBalance.count({
              where: { storeId: { in: vendor.stores.map((s) => s.id) } },
            })
          : this.prisma.product?.count
          ? this.prisma.product.count()
          : 0,
        this.prisma.order?.count
          ? this.prisma.order.count({
              where: { storeId: { in: vendor.stores.map((s) => s.id) } },
            })
          : 0,
      ]);

      const commissionRules = (vendor as any).commissionRules;
      const commissionPct = commissionRules?.[0] ? Number(commissionRules[0].ratePct) : 8;

      return {
        vendor: {
          ...vendor,
          commissionPct,
        },
        stats: {
          productsCount,
          ordersCount,
        },
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async createVendor(adminUserId: string, payload: CreateVendorRequest) {
    let linkedUserId = payload.userId;
    if (!linkedUserId) {
      const { provisionCentralAuthUser } = await import("../../services/central-auth-client.js");
      const provisioned = await provisionCentralAuthUser({
        name: payload.ownerName || payload.businessName,
        phone: payload.phone,
        email: payload.email,
        accountType: "VENDOR",
      });
      linkedUserId = provisioned.userId;
    }

    return await this.prisma.$transaction(async (tx) => {
      const actorUserId = await this.resolveAdminUserId(tx, adminUserId);
      const existingUser = await tx.user.findUnique({
        where: { id: linkedUserId },
      });
      if (!existingUser) {
        throw new ConflictError(
          "Linked Central Auth User not found. Creation blocked until user account is provisioned."
        );
      }

      const existingVendor = await tx.vendor.findUnique({
        where: { userId: linkedUserId },
      });
      if (existingVendor) {
        throw new ConflictError("A vendor profile is already associated with this user.");
      }

      const vendor = await tx.vendor.create({
        data: {
          userId: linkedUserId,
          businessName: payload.businessName,
          ownerName: payload.ownerName,
          businessCategory: payload.businessCategory,
          city: payload.city,
          shopAddress: payload.shopAddress,
          gstin: payload.gstin || null,
          licenceNumber: payload.licenceNumber || null,
          status: "PENDING_ONBOARDING",
          verificationStatus: "PENDING",
        },
      });

      // Create primary Store
      const storeCode = `STR-${vendor.id.slice(0, 8).toUpperCase()}`;
      await tx.store.create({
        data: {
          vendorId: vendor.id,
          storeName: payload.businessName,
          storeCode,
          phone: existingUser.phone || "0000000000",
          email: existingUser.displayEmail || null,
          addressLine1: payload.shopAddress,
          city: payload.city,
          state: "MP",
          postalCode: "452001",
          latitude: 22.7196,
          longitude: 75.8577,
          isOpen: true,
          isActive: true,
        },
      });

      // Commission Rule
      if (payload.commissionPct !== undefined) {
        await tx.commissionRule.create({
          data: {
            id: `comm-vendor-${vendor.id}`,
            name: `Standard Rate - ${vendor.businessName}`,
            vendorId: vendor.id,
            ratePct: payload.commissionPct,
            effectiveFrom: new Date(),
            createdByUserId: actorUserId || adminUserId,
          },
        });
      }

      if (actorUserId) {
        await tx.adminAuditLog.create({
          data: {
            adminUserId: actorUserId,
            targetType: "VENDOR",
            targetId: vendor.id,
            action: "CREATE",
            changesSummary: {
              created: {
                vendorId: vendor.id,
                userId: linkedUserId,
                businessName: payload.businessName,
                ownerName: payload.ownerName,
              },
            },
          },
        });
      }

      return {
        success: true,
        vendorId: vendor.id,
        businessName: vendor.businessName,
        status: vendor.status,
      };
    });
  }

  public async updateVendor(
    id: string,
    adminUserId: string,
    payload: UpdateVendorRequest
  ) {
    return await this.prisma.$transaction(async (tx) => {
      const actorUserId = await this.resolveAdminUserId(tx, adminUserId);
      const vendor = await tx.vendor.findUnique({
        where: { id },
        include: { commissionRules: { where: { isActive: true, isDeleted: false }, take: 1 } },
      });
      if (!vendor) {
        throw new NotFoundError("Vendor not found");
      }

      const updateData: Record<string, unknown> = {};
      if (payload.businessName !== undefined) updateData.businessName = payload.businessName;
      if (payload.ownerName !== undefined) updateData.ownerName = payload.ownerName;
      if (payload.businessCategory !== undefined) updateData.businessCategory = payload.businessCategory;
      if (payload.city !== undefined) updateData.city = payload.city;
      if (payload.shopAddress !== undefined) updateData.shopAddress = payload.shopAddress;
      if (payload.gstin !== undefined) updateData.gstin = payload.gstin;
      if (payload.licenceNumber !== undefined) updateData.licenceNumber = payload.licenceNumber;

      const updated = await tx.vendor.update({
        where: { id, updatedAt: vendor.updatedAt },
        data: updateData,
      });

      // If commission changed
      if (payload.commissionPct !== undefined) {
        await tx.commissionRule.upsert({
          where: { id: `comm-vendor-${id}` },
          update: {
            ratePct: payload.commissionPct,
            reason: "Commission updated via vendor profile edit",
          },
          create: {
            id: `comm-vendor-${id}`,
            name: `Custom Rate - ${updated.businessName}`,
            vendorId: id,
            ratePct: payload.commissionPct,
            effectiveFrom: new Date(),
            createdByUserId: actorUserId || adminUserId,
          },
        });
      }

      if (actorUserId) {
        await tx.adminAuditLog.create({
          data: {
            adminUserId: actorUserId,
            targetType: "VENDOR",
            targetId: id,
            action: "UPDATE",
            changesSummary: {
              before: {
                businessName: vendor.businessName,
                ownerName: vendor.ownerName,
                businessCategory: vendor.businessCategory,
                city: vendor.city,
                shopAddress: vendor.shopAddress,
                gstin: vendor.gstin,
                licenceNumber: vendor.licenceNumber,
                commissionPct: vendor.commissionRules[0] ? Number(vendor.commissionRules[0].ratePct) : 8,
              },
              after: {
                businessName: updated.businessName,
                ownerName: updated.ownerName,
                businessCategory: updated.businessCategory,
                city: updated.city,
                shopAddress: updated.shopAddress,
                gstin: updated.gstin,
                licenceNumber: updated.licenceNumber,
                commissionPct: payload.commissionPct,
              },
            },
          },
        });
      }

      return {
        success: true,
        vendor: updated,
      };
    });
  }

  public async updateStatus(
    id: string,
    adminUserId: string,
    payload: UpdateVendorStatusRequest
  ) {
    return await this.prisma.$transaction(async (tx) => {
      const vendor = await tx.vendor.findUnique({ where: { id } });
      if (!vendor) {
        throw new NotFoundError("Vendor not found");
      }

      // Valid state transitions
      // PENDING_ONBOARDING -> ACTIVE requires APPROVED verification status
      if (vendor.status === "PENDING_ONBOARDING" && payload.status === "ACTIVE") {
        if (vendor.verificationStatus !== "APPROVED") {
          throw new ConflictError(
            "Cannot activate vendor before document verification is approved."
          );
        }
      }

      // Inactive -> Active requires verification
      if (vendor.status === "INACTIVE" && payload.status === "ACTIVE") {
        if (vendor.verificationStatus !== "APPROVED") {
          throw new ConflictError(
            "Cannot activate unverified vendor. Approve documents first."
          );
        }
      }

      const actorUserId = await this.resolveAdminUserId(tx, adminUserId);
      const updated = await tx.vendor.update({
        where: { id },
        data: {
          status: payload.status as VendorStatus,
          statusReason: payload.reason || null,
          statusRemarks: payload.remarks || null,
          statusChangedAt: new Date(),
          statusChangedByUserId: actorUserId,
        },
      });

      if (actorUserId) {
        await tx.adminAuditLog.create({
          data: {
            adminUserId: actorUserId,
            targetType: "VENDOR",
            targetId: id,
            action: "UPDATE",
            changesSummary: {
              before: { status: vendor.status },
              after: { status: updated.status, reason: payload.reason, remarks: payload.remarks },
            },
          },
        });
      }

      return {
        success: true,
        data: { vendor: updated },
        vendor: updated,
        vendorId: updated.id,
        status: updated.status,
      };
    });
  }

  public async updateCommission(
    id: string,
    adminUserId: string,
    payload: UpdateVendorCommissionRequest
  ) {
    return await this.prisma.$transaction(async (tx) => {
      const vendor = await tx.vendor.findUnique({ where: { id } });
      if (!vendor) {
        throw new NotFoundError("Vendor not found");
      }

      const existingRule = await tx.commissionRule.findFirst({
        where: { vendorId: id, isActive: true, isDeleted: false },
      });

      const rule = await tx.commissionRule.upsert({
        where: { id: `comm-vendor-${id}` },
        update: {
          ratePct: payload.commissionPct,
          reason: payload.reason || "Custom vendor commission updated by admin",
        },
        create: {
          id: `comm-vendor-${id}`,
          name: `Custom Rate - ${vendor.businessName}`,
          vendorId: id,
          ratePct: payload.commissionPct,
          effectiveFrom: new Date(),
          createdByUserId: adminUserId,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          targetType: "VENDOR",
          targetId: id,
          action: "UPDATE",
          changesSummary: {
            before: { commissionPct: existingRule ? Number(existingRule.ratePct) : null },
            after: { commissionPct: payload.commissionPct, ruleId: rule.id, reason: payload.reason },
          },
        },
      });

      return {
        success: true,
        vendorId: id,
        commissionPct: Number(rule.ratePct),
      };
    });
  }

  public async getVendorDocuments(vendorId: string) {
    try {
      const vendor = await this.prisma.vendor.findUnique({ where: { id: vendorId } });
      if (!vendor) throw new NotFoundError("Vendor not found");

      const documents = await this.prisma.document.findMany({
        where: {
          vendorId,
          isDeleted: false,
          documentType: { isActive: true },
        },
        include: { documentType: true, fileAsset: true },
        orderBy: [{ documentType: { displayOrder: "asc" } }, { createdAt: "desc" }],
      });

      // Keep only one latest active record per document type for clean UI presentation
      const uniqueDocsMap = new Map<string, typeof documents[0]>();
      for (const d of documents) {
        if (!uniqueDocsMap.has(d.documentTypeId)) {
          uniqueDocsMap.set(d.documentTypeId, d);
        } else {
          // If existing is not approved but this one is approved, prefer approved
          const existing = uniqueDocsMap.get(d.documentTypeId)!;
          if (existing.status !== "APPROVED" && d.status === "APPROVED") {
            uniqueDocsMap.set(d.documentTypeId, d);
          }
        }
      }

      const deduplicated = Array.from(uniqueDocsMap.values());

      return {
        vendorId,
        documents: deduplicated.map((d) => ({
          id: d.id,
          name: d.documentType?.name || "Document",
          documentType: d.documentType?.code || "VENDOR_DOC",
          requirementLevel: d.documentType?.requirementLevel || "REQUIRED",
          purpose: d.documentType?.purpose || "",
          status: d.status,
          documentNumberMasked: d.documentNumberMasked || "â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢",
          rejectReason: d.rejectReason,
          rejectRemarks: d.rejectRemarks,
          fileUrl: d.fileAsset?.fileUrl || `/api/v1/admin/documents/${d.id}/file`,
          createdAt: d.createdAt.toISOString(),
          reviewedAt: d.reviewedAt ? d.reviewedAt.toISOString() : null,
        })),
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getVendorOptions(query?: { search?: string; status?: string }) {
    try {
      const where: Record<string, unknown> = { isDeleted: false };
      if (query?.status && query.status !== "ALL") {
        where.status = query.status;
      }
      if (query?.search) {
        where.OR = [
          { businessName: { contains: query.search, mode: "insensitive" } },
          { ownerName: { contains: query.search, mode: "insensitive" } },
        ];
      }

      const vendors = await this.prisma.vendor.findMany({
        where,
        take: 100,
        orderBy: { businessName: "asc" },
        select: {
          id: true,
          businessName: true,
          ownerName: true,
          status: true,
          verificationStatus: true,
          businessCategory: true,
          city: true,
        },
      });

      return {
        success: true,
        options: vendors.map((v) => ({
          id: v.id,
          name: v.businessName || v.ownerName || "Vendor",
          businessName: v.businessName,
          ownerName: v.ownerName,
          status: v.status,
          verificationStatus: v.verificationStatus,
          canAddProducts: v.status === "ACTIVE" && v.verificationStatus === "APPROVED",
          category: v.businessCategory,
          city: v.city,
        })),
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getVendorProducts(vendorId: string, query: GetVendorProductsQuery & { categoryId?: string }) {
    try {
      const vendor = await this.prisma.vendor.findUnique({
        where: { id: vendorId },
        include: { stores: { select: { id: true, storeName: true } } },
      });
      if (!vendor) throw new NotFoundError("Vendor not found");

      const storeIds = vendor.stores.map((s) => s.id);
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const where: Record<string, unknown> = {
        isDeleted: false,
        OR: [
          { vendorId },
          { variants: { some: { inventoryBalances: { some: { storeId: { in: storeIds } } } } } },
        ],
      };

      if (query.status === "ACTIVE") {
        where.isActive = true;
        where.isDisabledByAdmin = false;
      } else if (query.status === "INACTIVE") {
        where.OR = [{ isActive: false }, { isDisabledByAdmin: true }];
      }

      if (query.categoryId && query.categoryId !== "ALL") {
        where.categoryId = query.categoryId;
      }

      if (query.search) {
        where.name = { contains: query.search.trim(), mode: "insensitive" };
      }

      const [products, total, activeCount, inactiveCount, outOfStockCount, categoriesUsed] = await Promise.all([
        this.prisma.product.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            category: { select: { id: true, name: true, slug: true } },
            variants: {
              where: { isDeleted: false },
              include: {
                inventoryBalances: {
                  where: { storeId: { in: storeIds } },
                },
              },
            },
          },
        }),
        this.prisma.product.count({ where }),
        this.prisma.product.count({
          where: {
            vendorId,
            isDeleted: false,
            isActive: true,
            isDisabledByAdmin: false,
          },
        }),
        this.prisma.product.count({
          where: {
            vendorId,
            isDeleted: false,
            OR: [{ isActive: false }, { isDisabledByAdmin: true }],
          },
        }),
        this.prisma.product.count({
          where: {
            vendorId,
            isDeleted: false,
            stock: 0,
          },
        }),
        this.prisma.category.findMany({
          where: {
            products: { some: { vendorId, isDeleted: false } },
          },
          select: { id: true, name: true, slug: true },
        }),
      ]);

      const productIds = products.map((product) => product.id);
      const statusAuditLogs = productIds.length
        ? await this.prisma.adminAuditLog.findMany({
            where: {
              targetType: "CATALOG",
              targetId: { in: productIds },
              action: "UPDATE",
            },
            orderBy: { createdAt: "desc" },
            include: {
              adminUser: { select: { fullName: true, emailNormalized: true } },
            },
          })
        : [];
      const latestStatusAuditByProduct = new Map<
        string,
        { status: unknown; createdAt: string; adminName: string | null }
      >();
      for (const audit of statusAuditLogs) {
        const changes = audit.changesSummary as Record<string, unknown> | null;
        if (changes?.action !== "STATUS_TOGGLE" || latestStatusAuditByProduct.has(audit.targetId)) continue;
        const after = changes.after as Record<string, unknown> | undefined;
        latestStatusAuditByProduct.set(audit.targetId, {
          status: after?.status,
          createdAt: audit.createdAt.toISOString(),
          adminName: audit.adminUser?.fullName || audit.adminUser?.emailNormalized || null,
        });
      }

      const formatted = products.map((p) => {
        const defaultVar = p.variants[0];
        const stockQty = p.stock || defaultVar?.inventoryBalances[0]?.quantityOnHand || 0;
        const mrpVal = p.mrpPaisa ? Number(p.mrpPaisa) / 100 : (defaultVar?.mrpPaisa ? Number(defaultVar.mrpPaisa) / 100 : 100);
        const saleVal = p.salePricePaisa ? Number(p.salePricePaisa) / 100 : (defaultVar?.salePricePaisa ? Number(defaultVar.salePricePaisa) / 100 : mrpVal);
        const isLive = p.isActive && !p.isDisabledByAdmin;
        const statusAudit = latestStatusAuditByProduct.get(p.id);
        const hasInactiveStatusAudit = p.isDisabledByAdmin && statusAudit?.status === "INACTIVE";

        return {
          id: p.id,
          variantId: defaultVar?.id || p.id,
          name: p.name,
          productName: p.name,
          sku: defaultVar?.sku || `SKU-${p.id.slice(0, 6)}`,
          category: p.category?.name || "General",
          categoryId: p.categoryId,
          price: `â‚¹${saleVal.toFixed(2)}`,
          pricePaisa: Math.round(saleVal * 100),
          mrp: `â‚¹${mrpVal.toFixed(2)}`,
          mrpPaisa: Math.round(mrpVal * 100),
          stock: stockQty,
          unit: p.unit || defaultVar?.variantName || "1 pc",
          imageUrl: p.imageUrl || null,
          isActive: isLive,
          status: isLive ? "Active" : p.isDisabledByAdmin ? "Disabled by Admin" : "Inactive",
          isApproved: p.isApproved,
          isDisabledByAdmin: p.isDisabledByAdmin,
          disabledReason: p.disabledReason,
          deactivatedAt: hasInactiveStatusAudit ? statusAudit?.createdAt ?? null : null,
          deactivatedBy: hasInactiveStatusAudit ? statusAudit?.adminName ?? null : null,
          moderationStatus: p.moderationStatus,
          updatedAt: p.updatedAt.toISOString(),
        };
      });

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      };

      return {
        items: formatted,
        products: formatted,
        listings: formatted,
        summary: {
          totalProducts: total,
          activeCount,
          inactiveCount,
          outOfStockCount,
        },
        categoriesUsed,
        pagination,
        meta: pagination,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async updateProductListingStatus(
    vendorId: string,
    variantId: string,
    adminUserId: string,
    payload: UpdateVendorProductListingStatusRequest
  ) {
    return await this.prisma.$transaction(async (tx) => {
      const vendor = await tx.vendor.findUnique({
        where: { id: vendorId },
        include: { stores: { select: { id: true } } },
      });
      if (!vendor) throw new NotFoundError("Vendor not found");

      const storeIds = vendor.stores.map((s) => s.id);

      const listing = await tx.inventoryBalance.findFirst({
        where: {
          storeId: { in: storeIds },
          variantId,
        },
        include: {
          variant: { include: { product: true } },
        },
      });

      if (!listing) {
        throw new NotFoundError("Store-level product listing not found for this vendor");
      }

      const updated = await tx.inventoryBalance.update({
        where: { id: listing.id },
        data: {
          isActive: payload.isActive,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          targetType: "CATALOG",
          targetId: listing.id,
          action: "UPDATE",
          changesSummary: {
            before: { isActive: listing.isActive },
            after: {
              isActive: updated.isActive,
              variantId,
              productName: listing.variant.product.name,
              vendorId,
              reason: payload.reason,
            },
          },
        },
      });

      return {
        success: true,
        listingId: updated.id,
        variantId,
        isActive: updated.isActive,
        status: updated.isActive ? "Active" : "Inactive",
      };
    });
  }

  public async getVendorOrders(vendorId: string, query: GetVendorOrdersQuery) {
    try {
      const vendor = await this.prisma.vendor.findUnique({
        where: { id: vendorId },
        include: { stores: { select: { id: true } } },
      });
      if (!vendor) throw new NotFoundError("Vendor not found");

      const storeIds = vendor.stores.map((s) => s.id);
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const where: Record<string, unknown> = {
        storeId: { in: storeIds },
      };
      if (query.status && query.status !== "ALL") {
        where.status = query.status;
      }

      const [items, total] = await Promise.all([
        this.prisma.order.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            customerProfile: {
              include: {
                user: { select: { fullName: true, phone: true } },
              },
            },
            items: true,
          },
        }),
        this.prisma.order.count({ where }),
      ]);

      const formatted = items.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customerProfile?.user?.fullName || "Guest Customer",
        customerPhone: o.customerProfile?.user?.phone || "",
        itemsCount: o.items.length,
        totalAmount: `â‚¹${(Number(o.totalAmountPaisa) / 100).toFixed(2)}`,
        status: o.status,
        createdAt: o.createdAt.toISOString(),
      }));

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      };

      return {
        items: formatted,
        vendors: formatted,
        pagination,
        meta: pagination,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getVendorPayouts(vendorId: string, query: GetVendorPayoutsQuery) {
    try {
      const vendor = await this.prisma.vendor.findUnique({ where: { id: vendorId } });
      if (!vendor) throw new NotFoundError("Vendor not found");

      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const where: Record<string, unknown> = { vendorId };
      if (query.status && query.status !== "ALL") {
        where.status = query.status;
      }

      const [items, total] = await Promise.all([
        this.prisma.payout.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            vendorBankAccount: { select: { bankName: true, accountNumberMasked: true } },
          },
        }),
        this.prisma.payout.count({ where }),
      ]);

      const formatted = items.map((p) => ({
        id: p.id,
        amount: `â‚¹${(Number(p.netPayoutPaisa) / 100).toFixed(2)}`,
        amountPaisa: Number(p.netPayoutPaisa),
        grossAmount: `â‚¹${(Number(p.grossAmountPaisa) / 100).toFixed(2)}`,
        status: p.status,
        bankName: p.vendorBankAccount?.bankName || "HDFC Bank",
        accountMasked: p.vendorBankAccount?.accountNumberMasked || "â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢",
        utrNumber: p.utrNumber || "N/A",
        processedAt: p.processedAt ? p.processedAt.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
      }));

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      };

      return {
        items: formatted,
        vendors: formatted,
        pagination,
        meta: pagination,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getVendorActivity(vendorId: string, query: GetEntityActivityQuery) {
    try {
      const vendor = await this.prisma.vendor.findUnique({ where: { id: vendorId } });
      if (!vendor) throw new NotFoundError("Vendor not found");

      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const where = {
        targetType: "VENDOR" as const,
        targetId: vendorId,
      };

      const [items, total] = await Promise.all([
        this.prisma.adminAuditLog.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            adminUser: { select: { fullName: true, displayEmail: true } },
          },
        }),
        this.prisma.adminAuditLog.count({ where }),
      ]);

      const formatted = items.map((a) => ({
        id: a.id,
        action: a.action,
        adminName: a.adminUser?.fullName || a.adminUser?.displayEmail || "System Admin",
        changes: a.changesSummary,
        createdAt: a.createdAt.toISOString(),
      }));

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      };

      return {
        items: formatted,
        vendors: formatted,
        pagination,
        meta: pagination,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }
}
