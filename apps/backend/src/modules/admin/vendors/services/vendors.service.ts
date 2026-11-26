import type { PrismaClient, VendorStatus } from "../../../../database/generated/client/client.js";
import { NotFoundError, ConflictError, handlePrismaTableErrors } from "../../../../errors/app-error.js";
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
} from "@fillcart/validations";

export class VendorsService {
  constructor(private prisma: PrismaClient) {}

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
    if (!payload.userId) {
      throw new ConflictError(
        "Direct user and credential creation is blocked. User table is owned by Central Auth. You must link an existing User ID."
      );
    }

    const linkedUserId = payload.userId;

    return await this.prisma.$transaction(async (tx) => {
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
            createdByUserId: adminUserId,
          },
        });
      }

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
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
            createdByUserId: adminUserId,
          },
        });
      }

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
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

      const updated = await tx.vendor.update({
        where: { id, updatedAt: vendor.updatedAt },
        data: {
          status: payload.status as VendorStatus,
          statusReason: payload.reason || null,
          statusRemarks: payload.remarks || null,
          statusChangedAt: new Date(),
          statusChangedByUserId: adminUserId,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          targetType: "VENDOR",
          targetId: id,
          action: "UPDATE",
          changesSummary: {
            before: { status: vendor.status },
            after: { status: updated.status, reason: payload.reason, remarks: payload.remarks },
          },
        },
      });

      return {
        success: true,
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
        where: { vendorId, isDeleted: false },
        include: { documentType: true, fileAsset: true },
        orderBy: { createdAt: "desc" },
      });

      return {
        vendorId,
        documents: documents.map((d) => ({
          id: d.id,
          name: d.documentType?.name || "Document",
          documentType: d.documentType?.code || "VENDOR_DOC",
          status: d.status,
          documentNumberMasked: d.documentNumberMasked || "••••••••",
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

  public async getVendorProducts(vendorId: string, query: GetVendorProductsQuery) {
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

      if (query.status === "ACTIVE") where.isActive = true;
      if (query.status === "INACTIVE") where.isActive = false;

      if (query.search) {
        where.variant = {
          product: {
            name: { contains: query.search, mode: "insensitive" },
          },
        };
      }

      const [items, total] = await Promise.all([
        this.prisma.inventoryBalance.findMany({
          where,
          skip,
          take: limit,
          orderBy: { updatedAt: "desc" },
          include: {
            variant: {
              include: {
                product: {
                  include: { category: true },
                },
              },
            },
            store: { select: { id: true, storeName: true } },
          },
        }),
        this.prisma.inventoryBalance.count({ where }),
      ]);

      const formatted = items.map((ib) => ({
        id: ib.id,
        variantId: ib.variantId,
        productId: ib.variant.productId,
        name: ib.variant.product.name,
        productName: ib.variant.product.name,
        variantName: ib.variant.variantName,
        sku: ib.variant.sku,
        category: ib.variant.product.category?.name || "General",
        price: `₹${(Number(ib.variant.salePricePaisa) / 100).toFixed(2)}`,
        pricePaisa: Number(ib.variant.salePricePaisa),
        stock: ib.quantityOnHand,
        quantityOnHand: ib.quantityOnHand,
        storeName: ib.store.storeName,
        isActive: ib.isActive,
        status: ib.isActive ? "Active" : "Inactive",
        updatedAt: ib.updatedAt.toISOString(),
        variant: {
          id: ib.variantId,
          variantName: ib.variant.variantName,
          sku: ib.variant.sku,
          salePricePaisa: Number(ib.variant.salePricePaisa),
          product: {
            id: ib.variant.productId,
            name: ib.variant.product.name,
          },
        },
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
        totalAmount: `₹${(Number(o.totalAmountPaisa) / 100).toFixed(2)}`,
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
        amount: `₹${(Number(p.netPayoutPaisa) / 100).toFixed(2)}`,
        amountPaisa: Number(p.netPayoutPaisa),
        grossAmount: `₹${(Number(p.grossAmountPaisa) / 100).toFixed(2)}`,
        status: p.status,
        bankName: p.vendorBankAccount?.bankName || "HDFC Bank",
        accountMasked: p.vendorBankAccount?.accountNumberMasked || "••••••••",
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
