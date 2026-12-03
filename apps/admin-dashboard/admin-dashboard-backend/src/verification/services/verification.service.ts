import type {
  PrismaClient,
  DocumentStatus,
  DocumentReviewAction,
  VerificationStatus,
  VendorStatus,
  RiderStatus,
  ApplicantType,
} from "../../database/generated/client/client.js";
import {
  NotFoundError,
  BadRequestError,
  ConflictError,
  handlePrismaTableErrors,
} from "../../errors/app-error.js";
import type {
  GetApplicantsQuery,
  ReviewDocumentRequest,
  RequestReuploadRequest,
  ApproveAllDocumentsRequest,
  ApplicantDecisionRequest,
} from "../../shared/validations/index.js";
import {
  type StorageProvider,
  createStorageProvider,
} from "./storage-provider.js";
import { recordAdminAudit } from "../../utils/audit-logger.js";

export class VerificationService {
  private storageProvider: StorageProvider;

  constructor(
    private prisma: PrismaClient,
    storageProvider?: StorageProvider
  ) {
    this.storageProvider = storageProvider || createStorageProvider();
  }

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

  public setStorageProvider(provider: StorageProvider) {
    this.storageProvider = provider;
  }

  public async getApplicantStats() {
    try {
      const [vendorStatsRaw, riderStatsRaw, docReuploadCounts] = await Promise.all([
        this.prisma.vendor.groupBy({
          by: ["verificationStatus"],
          where: { isDeleted: false },
          _count: { id: true },
        }),
        this.prisma.rider.groupBy({
          by: ["verificationStatus"],
          where: { isDeleted: false },
          _count: { id: true },
        }),
        this.prisma.document.findMany({
          where: { status: "REUPLOAD_REQUESTED", isDeleted: false },
          select: { entityType: true, vendorId: true, riderId: true },
        }),
      ]);

      const uniqueVendorReuploads = new Set(
        docReuploadCounts.filter((d) => d.entityType === "VENDOR" && d.vendorId).map((d) => d.vendorId)
      ).size;
      const uniqueRiderReuploads = new Set(
        docReuploadCounts.filter((d) => d.entityType === "RIDER" && d.riderId).map((d) => d.riderId)
      ).size;

      const vendorMap: Record<string, number> = {};
      let vendorTotal = 0;
      for (const item of vendorStatsRaw) {
        vendorMap[item.verificationStatus] = item._count.id;
        vendorTotal += item._count.id;
      }

      const riderMap: Record<string, number> = {};
      let riderTotal = 0;
      for (const item of riderStatsRaw) {
        riderMap[item.verificationStatus] = item._count.id;
        riderTotal += item._count.id;
      }

      const vendors = {
        total: vendorTotal,
        pending: vendorMap["PENDING"] || 0,
        approved: vendorMap["APPROVED"] || 0,
        rejected: vendorMap["REJECTED"] || 0,
        reuploadRequested: uniqueVendorReuploads,
      };

      const riders = {
        total: riderTotal,
        pending: riderMap["PENDING"] || 0,
        approved: riderMap["APPROVED"] || 0,
        rejected: riderMap["REJECTED"] || 0,
        reuploadRequested: uniqueRiderReuploads,
      };

      return {
        total: vendors.total + riders.total,
        pending: vendors.pending + riders.pending,
        approved: vendors.approved + riders.approved,
        rejected: vendors.rejected + riders.rejected,
        reuploadRequested: vendors.reuploadRequested + riders.reuploadRequested,
        vendors,
        riders,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
      throw err;
    }
  }

  public async getApplicants(query: GetApplicantsQuery) {
    try {
      const page = query.page || 1;
      const limit = query.limit || 20;
      const typeFilter = query.type || "ALL";
      const statusFilter = query.status || "ALL";
      const search = query.search?.trim().toLowerCase();

      // Fetch vendors and/or riders depending on type filter
      let vendorList: Array<any> = [];
      let riderList: Array<any> = [];

      const includeVendorDocs = {
        include: {
          user: { select: { fullName: true, displayEmail: true, phone: true } },
          stores: { select: { storeName: true } },
          documents: {
            where: { isDeleted: false },
            include: {
              documentType: true,
              fileAsset: true,
              reviews: { orderBy: { createdAt: "desc" as const } },
            },
          },
        },
      };

      const includeRiderDocs = {
        include: {
          user: { select: { fullName: true, displayEmail: true, phone: true } },
          vehicles: true,
          documents: {
            where: { isDeleted: false },
            include: {
              documentType: true,
              fileAsset: true,
              reviews: { orderBy: { createdAt: "desc" as const } },
            },
          },
        },
      };

      if (typeFilter === "ALL" || typeFilter === "VENDOR") {
        vendorList = await this.prisma.vendor.findMany({
          where: { isDeleted: false },
          ...includeVendorDocs,
          orderBy: { createdAt: "desc" },
        });
      }

      if (typeFilter === "ALL" || typeFilter === "RIDER") {
        riderList = await this.prisma.rider.findMany({
          where: { isDeleted: false },
          ...includeRiderDocs,
          orderBy: { createdAt: "desc" },
        });
      }

      // Format both sets into unified applicant records
      const allApplicants: Array<any> = [];

      for (const v of vendorList) {
        const storeName = v.businessName || v.stores?.[0]?.storeName || "";
        const ownerName = v.user?.fullName || "";
        const name = storeName || ownerName || "Vendor Applicant";
        const city = v.city || "";
        const phone = v.user?.phone || "";
        const email = v.user?.displayEmail || "";
        const initials = name
          .split(" ")
          .filter(Boolean)
          .map((w: string) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase() || "VA";

        const docs = v.documents || [];
        const hasReupload = docs.some((d: any) => d.status === "REUPLOAD_REQUESTED");
        const hasRejected = docs.some((d: any) => d.status === "REJECTED");
        let derivedStatus: string;
        if (hasReupload || v.statusReason?.startsWith("REUPLOAD_REQUESTED:")) {
          derivedStatus = "REUPLOAD_REQUESTED";
        } else if (v.verificationStatus === "REJECTED" || hasRejected) {
          derivedStatus = "REJECTED";
        } else if (v.verificationStatus === "APPROVED") {
          derivedStatus = "APPROVED";
        } else {
          derivedStatus = "PENDING";
        }

        const formattedDocs = docs.map((doc: any) => ({
          id: doc.id,
          name: doc.documentType?.name || "Official Document",
          documentType: doc.documentType?.name || "Official Document",
          documentCode: doc.documentType?.code || "DOC",
          purpose: doc.documentType?.purpose || "KYC Verification",
          requirement: doc.documentType?.requirementLevel || "REQUIRED",
          status: doc.status,
          documentNumberMasked: doc.documentNumberMasked || "XXXX-XXXX",
          fileUrl: doc.fileAsset?.fileUrl || "",
          rejectReason: doc.rejectReason,
          rejectRemarks: doc.rejectRemarks,
          submittedAt: doc.createdAt?.toISOString() || v.createdAt.toISOString(),
          reviewedAt: doc.reviewedAt?.toISOString() || null,
          reviews: doc.reviews || [],
        }));

        allApplicants.push({
          id: v.id,
          entityId: v.id,
          applicantId: v.id,
          entityType: "VENDOR",
          type: "Vendor",
          name,
          applicantName: name,
          storeName,
          ownerName,
          initials,
          phone,
          applicantPhone: phone,
          email,
          city,
          businessCategory: v.businessCategory || "Grocery",
          status: derivedStatus,
          verificationStatus: v.verificationStatus,
          statusReason: v.statusReason?.startsWith("REUPLOAD_REQUESTED:")
            ? v.statusReason.slice("REUPLOAD_REQUESTED:".length).trim()
            : v.statusReason || undefined,
          rejectReason: v.statusReason?.startsWith("REUPLOAD_REQUESTED:")
            ? undefined
            : v.statusReason || undefined,
          submittedAt: v.createdAt.toISOString(),
          documents: formattedDocs,
          uploadedDocumentsCount: docs.length,
          timeline: [
            {
              id: `t1-${v.id}`,
              text: "Store onboarding submitted",
              timestamp: v.createdAt.toISOString(),
            },
            ...(v.verificationStatus === "APPROVED"
              ? [
                  {
                    id: `t2-${v.id}`,
                    text: "All compliance documents verified & approved",
                    timestamp: v.statusChangedAt?.toISOString() || v.updatedAt.toISOString(),
                  },
                ]
              : []),
            ...(v.verificationStatus === "REJECTED"
              ? [
                  {
                    id: `t-rej-${v.id}`,
                    text: `Application rejected by reviewer${v.statusReason ? `: ${v.statusReason}` : ''}`,
                    timestamp: v.statusChangedAt?.toISOString() || v.updatedAt.toISOString(),
                  },
                ]
              : []),
          ],
        });
      }

      for (const r of riderList) {
        const ownerName = r.fullName || r.user?.fullName || "";
        const name = ownerName || "Rider Applicant";
        const city = r.city || "";
        const phone = r.phone || r.user?.phone || "";
        const email = r.user?.displayEmail || "";
        const initials = name
          .split(" ")
          .filter(Boolean)
          .map((w: string) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase() || "RA";

        const docs = r.documents || [];
        const hasReupload = docs.some((d: any) => d.status === "REUPLOAD_REQUESTED");
        const hasRejected = docs.some((d: any) => d.status === "REJECTED");
        let derivedStatus: string;
        if (hasReupload || r.statusReason?.startsWith("REUPLOAD_REQUESTED:")) {
          derivedStatus = "REUPLOAD_REQUESTED";
        } else if (r.statusReason?.startsWith("REUPLOAD_REQUESTED:")) {
          derivedStatus = "REUPLOAD_REQUESTED";
        } else if (r.verificationStatus === "REJECTED" || hasRejected) {
          derivedStatus = "REJECTED";
        } else if (r.verificationStatus === "APPROVED") {
          derivedStatus = "APPROVED";
        } else {
          derivedStatus = "PENDING";
        }

        const vehicle = r.vehicles?.[0];
        const isBicycleOrFoot =
          vehicle?.vehicleType === "Bicycle" || vehicle?.vehicleType === "On foot";

        const formattedDocs = docs.map((doc: any) => ({
          id: doc.id,
          name: doc.documentType?.name || "Official Document",
          documentType: doc.documentType?.name || "Official Document",
          documentCode: doc.documentType?.code || "DOC",
          purpose: doc.documentType?.purpose || "KYC Verification",
          requirement: doc.documentType?.requirementLevel || "REQUIRED",
          status: doc.status,
          documentNumberMasked: doc.documentNumberMasked || "XXXX-XXXX",
          fileUrl: doc.fileAsset?.fileUrl || "",
          rejectReason: doc.rejectReason,
          rejectRemarks: doc.rejectRemarks,
          isNotApplicable: doc.documentType?.isVehicleRequired && isBicycleOrFoot,
          submittedAt: doc.createdAt?.toISOString() || r.createdAt.toISOString(),
          reviewedAt: doc.reviewedAt?.toISOString() || null,
          reviews: doc.reviews || [],
        }));

        allApplicants.push({
          id: r.id,
          entityId: r.id,
          applicantId: r.id,
          entityType: "RIDER",
          type: "Rider",
          name,
          applicantName: name,
          ownerName,
          initials,
          phone,
          applicantPhone: phone,
          email,
          city,
          vehicleType: vehicle?.vehicleType || "Motorcycle",
          vehicleNumber: vehicle?.plateNumber || "",
          status: derivedStatus,
          verificationStatus: r.verificationStatus,
          statusReason: r.statusReason?.startsWith("REUPLOAD_REQUESTED:")
            ? r.statusReason.slice("REUPLOAD_REQUESTED:".length).trim()
            : r.statusReason || undefined,
          rejectReason: r.statusReason?.startsWith("REUPLOAD_REQUESTED:")
            ? undefined
            : r.statusReason || undefined,
          submittedAt: r.createdAt.toISOString(),
          documents: formattedDocs,
          uploadedDocumentsCount: docs.length,
          timeline: [
            {
              id: `t1-${r.id}`,
              text: "Rider onboarding submitted",
              timestamp: r.createdAt.toISOString(),
            },
            ...(r.verificationStatus === "APPROVED"
              ? [
                  {
                    id: `t2-${r.id}`,
                    text: "All onboarding documents verified & approved",
                    timestamp: r.statusChangedAt?.toISOString() || r.updatedAt.toISOString(),
                  },
                ]
              : []),
            ...(r.verificationStatus === "REJECTED"
              ? [
                  {
                    id: `t-rej-${r.id}`,
                    text: `Application rejected by reviewer${r.statusReason ? `: ${r.statusReason}` : ''}`,
                    timestamp: r.statusChangedAt?.toISOString() || r.updatedAt.toISOString(),
                  },
                ]
              : []),
          ],
        });
      }

      // Sort by submittedAt descending
      allApplicants.sort(
        (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      );

      // Counts describe the complete vendor/rider list, independent of the current page or filters.
      const counts = allApplicants.reduce(
        (result, applicant) => {
          result.total += 1;
          if (applicant.status === "APPROVED") result.approved += 1;
          else if (applicant.status === "REJECTED") result.rejected += 1;
          else if (applicant.status === "REUPLOAD_REQUESTED") result.reuploadRequested += 1;
          else result.pending += 1;
          return result;
        },
        { total: 0, pending: 0, approved: 0, rejected: 0, reuploadRequested: 0 }
      );

      // Apply status and search filters across all vendors and riders before pagination.
      let filtered = allApplicants;
      if (statusFilter !== "ALL") {
        filtered = filtered.filter(
          (a) =>
            a.status === statusFilter ||
            a.verificationStatus === statusFilter ||
            (statusFilter === "REUPLOAD_REQUESTED" && a.status === "REUPLOAD_REQUESTED")
        );
      }

      if (search) {
        filtered = filtered.filter(
          (a) =>
            [
              a.id,
              a.entityId,
              a.applicantId,
              a.name,
              a.storeName,
              a.ownerName,
              a.city,
              a.phone,
              a.vehicleType,
              a.vehicleNumber,
              a.businessCategory,
              a.email,
              a.type,
            ].some((value) => String(value || "").toLowerCase().includes(search))
        );
      }

      const total = filtered.length;
      const skip = (page - 1) * limit;
      const items = filtered.slice(skip, skip + limit);

      return {
        items,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
        counts,
      };
    } catch (err) {
      handlePrismaTableErrors(err);
      throw err;
    }
  }

  public async getApplicantDetails(id: string) {
    try {
      // 1. Try finding by direct Vendor or Rider ID
      const [vendor, rider] = await Promise.all([
        this.prisma.vendor.findFirst({
          where: { id, isDeleted: false },
          include: {
            user: { select: { id: true, fullName: true, displayEmail: true, phone: true, createdAt: true } },
            stores: true,
            documents: {
              where: { isDeleted: false },
              include: {
                documentType: true,
                fileAsset: true,
                reviews: {
                  orderBy: { createdAt: "desc" },
                  include: { reviewedBy: { select: { id: true, fullName: true, displayEmail: true } } },
                },
              },
            },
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
          },
        }),
        this.prisma.rider.findFirst({
          where: { id, isDeleted: false },
          include: {
            user: { select: { id: true, fullName: true, displayEmail: true, phone: true, createdAt: true } },
            vehicles: true,
            documents: {
              where: { isDeleted: false },
              include: {
                documentType: true,
                fileAsset: true,
                reviews: {
                  orderBy: { createdAt: "desc" },
                  include: { reviewedBy: { select: { id: true, fullName: true, displayEmail: true } } },
                },
              },
            },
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
          },
        }),
      ]);

      if (vendor) {
        return this.formatApplicantDetails("VENDOR", vendor);
      }

      if (rider) {
        return this.formatApplicantDetails("RIDER", rider);
      }

      // 2. Fallback: check if id is a Document ID
      const doc = await this.prisma.document.findFirst({
        where: { id, isDeleted: false },
        select: {
          id: true,
          vendorId: true,
          riderId: true,
          entityType: true,
        },
      });

      if (!doc) {
        throw new NotFoundError("Applicant verification record not found");
      }

      const targetId = doc.vendorId || doc.riderId || doc.id;
      if (doc.vendorId) {
        const v = await this.prisma.vendor.findUnique({
          where: { id: doc.vendorId },
          include: {
            user: { select: { id: true, fullName: true, displayEmail: true, phone: true, createdAt: true } },
            stores: true,
            documents: {
              where: { isDeleted: false },
              include: {
                documentType: true,
                fileAsset: true,
                reviews: {
                  orderBy: { createdAt: "desc" },
                  include: { reviewedBy: { select: { id: true, fullName: true, displayEmail: true } } },
                },
              },
            },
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
          },
        });
        if (v) return this.formatApplicantDetails("VENDOR", v, doc.id);
      }

      if (doc.riderId) {
        const r = await this.prisma.rider.findUnique({
          where: { id: doc.riderId },
          include: {
            user: { select: { id: true, fullName: true, displayEmail: true, phone: true, createdAt: true } },
            vehicles: true,
            documents: {
              where: { isDeleted: false },
              include: {
                documentType: true,
                fileAsset: true,
                reviews: {
                  orderBy: { createdAt: "desc" },
                  include: { reviewedBy: { select: { id: true, fullName: true, displayEmail: true } } },
                },
              },
            },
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
          },
        });
        if (r) return this.formatApplicantDetails("RIDER", r, doc.id);
      }

      throw new NotFoundError("Applicant verification record not found");
    } catch (err) {
      handlePrismaTableErrors(err);
      throw err;
    }
  }

  private formatApplicantDetails(entityType: ApplicantType, entity: any, primaryDocId?: string) {
    const isVendor = entityType === "VENDOR";
    const name = isVendor
      ? entity.businessName || entity.user?.fullName || "Vendor Applicant"
      : entity.fullName || entity.user?.fullName || "Rider Applicant";
    const phone = isVendor ? entity.user?.phone || "" : entity.phone || entity.user?.phone || "";
    const email = entity.user?.displayEmail || "";
    const city = entity.city || "";

    const docs = entity.documents || [];
    const formattedDocs = docs.map((d: any) => ({
      id: d.id,
      name: d.documentType?.name || "Official Document",
      documentType: d.documentType?.name || "Official Document",
      documentCode: d.documentType?.code || "DOC",
      purpose: d.documentType?.purpose || "KYC Verification",
      requirement: d.documentType?.requirementLevel || "REQUIRED",
      status: d.status,
      documentNumberMasked: d.documentNumberMasked || "XXXX-XXXX",
      fileUrl: d.fileAsset?.fileUrl || "",
      rejectReason: d.rejectReason,
      rejectRemarks: d.rejectRemarks,
      submittedAt: d.createdAt?.toISOString() || entity.createdAt.toISOString(),
      reviewedAt: d.reviewedAt?.toISOString() || null,
      reviews: d.reviews || [],
      isNotApplicable:
        !isVendor &&
        d.documentType?.isVehicleRequired &&
        (entity.vehicles?.[0]?.vehicleType === "Bicycle" ||
          entity.vehicles?.[0]?.vehicleType === "On foot"),
    }));

    const safeEntity = { ...entity };
    delete safeEntity.documents;

    const primaryDoc = primaryDocId
      ? docs.find((d: any) => d.id === primaryDocId) || docs[0]
      : docs[0];

    return {
      id: primaryDocId || entity.id,
      applicantId: entity.id,
      entityType,
      type: isVendor ? "Vendor" : "Rider",
      vendorId: isVendor ? entity.id : null,
      riderId: !isVendor ? entity.id : null,
      name,
      applicantName: name,
      phone,
      applicantPhone: phone,
      email,
      city,
      businessCategory: isVendor ? entity.businessCategory || "Grocery" : undefined,
      vehicleType: !isVendor ? entity.vehicles?.[0]?.vehicleType || "Motorcycle" : undefined,
      vehicleNumber: !isVendor ? entity.vehicles?.[0]?.plateNumber || "" : undefined,
      verificationStatus: entity.verificationStatus,
      status: entity.verificationStatus,
      submittedAt: entity.createdAt.toISOString(),
      documents: formattedDocs,
      documentNumberMasked: primaryDoc?.documentNumberMasked || "XXXX-XXXX",
      documentType: primaryDoc?.documentType || null,
      fileAsset: primaryDoc?.fileAsset || null,
      reviews: primaryDoc?.reviews || [],
      vendor: isVendor ? safeEntity : undefined,
      rider: !isVendor ? safeEntity : undefined,
      timeline: [
        {
          id: `t1-${entity.id}`,
          text: isVendor ? "Store onboarding submitted" : "Rider onboarding submitted",
          timestamp: entity.createdAt.toISOString(),
        },
        ...(entity.verificationStatus === "APPROVED"
          ? [
              {
                id: `t2-${entity.id}`,
                text: "All compliance documents verified & approved",
                timestamp: entity.statusChangedAt?.toISOString() || entity.updatedAt.toISOString(),
              },
            ]
          : []),
      ],
    };
  }

  public async reviewDocument(
    documentId: string,
    adminUserId: string,
    payload: ReviewDocumentRequest
  ) {
    const isRejectOrReupload =
      payload.status === "REJECTED" || payload.status === "REUPLOAD_REQUESTED";
    if (isRejectOrReupload && (!payload.reason || payload.reason.trim().length < 3)) {
      throw new BadRequestError("Rejection or re-upload request requires a reason (min 3 characters)");
    }

    return await this.prisma.$transaction(async (tx) => {
      const actorUserId = await this.resolveAdminUserId(tx, adminUserId);
      const doc = await tx.document.findUnique({
        where: { id: documentId },
      });

      if (!doc) {
        throw new NotFoundError("Document not found");
      }

      const newStatus = payload.status;
      const action = payload.status;

      const updated = await tx.document.update({
        where: { id: documentId },
        data: {
          status: newStatus as DocumentStatus,
          rejectReason: payload.reason || null,
          rejectRemarks: payload.remarks || null,
          reviewedByUserId: actorUserId,
          reviewedAt: new Date(),
        },
        include: {
          documentType: true,
          vendor: { select: { businessName: true } },
          rider: { select: { fullName: true } },
        },
      });

      if (newStatus === "REJECTED") {
        if (doc.vendorId) {
          await tx.vendor.update({
            where: { id: doc.vendorId },
            data: { verificationStatus: "REJECTED" },
          });
        } else if (doc.riderId) {
          await tx.rider.update({
            where: { id: doc.riderId },
            data: { verificationStatus: "REJECTED" },
          });
        }
      }

      await tx.documentReview.create({
        data: {
          documentId,
          reviewedByUserId: actorUserId || adminUserId,
          action: action as DocumentReviewAction,
          reason: payload.reason || null,
          remarks: payload.remarks || null,
        },
      });

      const auditAction = newStatus === "APPROVED" ? "APPROVE" : "REJECT";
      const docName = (updated as any).documentType?.name || (updated as any).name || "Document";
      const party = (updated as any).vendor?.businessName
        ? `Vendor: ${(updated as any).vendor.businessName}`
        : (updated as any).rider?.fullName
        ? `Rider: ${(updated as any).rider.fullName}`
        : undefined;

      await recordAdminAudit(tx, {
        adminUserId: actorUserId || adminUserId,
        targetType: "DOCUMENT",
        targetId: documentId,
        action: auditAction,
        changesSummary: {
          actionName: newStatus === "APPROVED" ? "verification.document.approved" : "verification.document.rejected",
          documentType: docName,
          applicant: party,
          before: { status: doc.status },
          after: { status: updated.status },
          reason: payload.reason || null,
          remarks: payload.remarks || null,
        },
      });

      return {
        success: true,
        documentId: updated.id,
        status: updated.status,
      };
    });
  }

  public async requestReupload(
    documentId: string,
    adminUserId: string,
    payload: RequestReuploadRequest
  ) {
    if (!payload.reason || payload.reason.trim().length < 3) {
      throw new BadRequestError("Re-upload request requires a reason (min 3 characters)");
    }

    return await this.prisma.$transaction(async (tx) => {
      const actorUserId = await this.resolveAdminUserId(tx, adminUserId);
      const doc = await tx.document.findUnique({
        where: { id: documentId },
        include: {
          documentType: true,
          vendor: { select: { businessName: true } },
          rider: { select: { fullName: true } },
        },
      });

      if (!doc) {
        throw new NotFoundError("Document not found");
      }

      const updated = await tx.document.update({
        where: { id: documentId },
        data: {
          status: "REUPLOAD_REQUESTED",
          rejectReason: payload.reason,
          rejectRemarks: payload.remarks || null,
          reviewedByUserId: actorUserId,
          reviewedAt: new Date(),
        },
      });

      await tx.documentReview.create({
        data: {
          documentId,
          reviewedByUserId: actorUserId || adminUserId,
          action: "REUPLOAD_REQUESTED",
          reason: payload.reason,
          remarks: payload.remarks || null,
        },
      });

      let applicantLabel = "";
      if (doc.vendor?.businessName) {
        applicantLabel = `Vendor: ${doc.vendor.businessName}`;
      } else if (doc.rider?.fullName) {
        applicantLabel = `Rider: ${doc.rider.fullName}`;
      }

      await recordAdminAudit(tx, {
        adminUserId: actorUserId || adminUserId,
        targetType: "DOCUMENT",
        targetId: documentId,
        action: "UPDATE",
        changesSummary: {
          actionName: "verification.document.reupload_requested",
          documentType: doc.documentType?.name || "Document",
          applicant: applicantLabel,
          reason: payload.reason,
          remarks: payload.remarks || null,
          before: { status: doc.status },
          after: { status: updated.status },
        },
      });

      return {
        success: true,
        documentId: updated.id,
        status: updated.status,
      };
    });
  }

  public async requestApplicantReupload(
    applicantId: string,
    adminUserId: string,
    payload: RequestReuploadRequest
  ) {
    const reason = payload.reason?.trim();
    if (!reason || reason.length < 3) {
      throw new BadRequestError("Re-upload request requires a reason (min 3 characters)");
    }

    return this.prisma.$transaction(async (tx) => {
      const actorUserId = await this.resolveAdminUserId(tx, adminUserId);
      const vendor = await tx.vendor.findFirst({ where: { id: applicantId, isDeleted: false } });
      const rider = vendor
        ? null
        : await tx.rider.findFirst({ where: { id: applicantId, isDeleted: false } });
      if (!vendor && !rider) throw new NotFoundError("Applicant not found");

      const documents = await tx.document.findMany({
        where: {
          ...(vendor ? { vendorId: applicantId } : { riderId: applicantId }),
          isDeleted: false,
          status: { not: "APPROVED" },
        },
      });
      for (const document of documents) {
        if (document.status !== "REUPLOAD_REQUESTED") {
          await tx.document.update({
            where: { id: document.id },
            data: {
              status: "REUPLOAD_REQUESTED",
              rejectReason: reason,
              rejectRemarks: payload.remarks || null,
              reviewedByUserId: actorUserId,
              reviewedAt: new Date(),
            },
          });
          await tx.documentReview.create({
            data: {
              documentId: document.id,
              reviewedByUserId: actorUserId || adminUserId,
              action: "REUPLOAD_REQUESTED",
              reason,
              remarks: payload.remarks || null,
            },
          });
        }
      }

      const entity = vendor || rider!;
      const previousReviewStatus = documents.some((document) => document.status === "REUPLOAD_REQUESTED")
        ? "REUPLOAD_REQUESTED"
        : entity.verificationStatus === "REJECTED" || documents.some((document) => document.status === "REJECTED")
        ? "REJECTED"
        : entity.verificationStatus === "APPROVED"
        ? "APPROVED"
        : "PENDING";
      const updated = vendor
        ? await tx.vendor.update({
            where: { id: applicantId },
            data: { statusReason: `REUPLOAD_REQUESTED: ${reason}` },
          })
        : await tx.rider.update({
            where: { id: applicantId },
            data: { statusReason: `REUPLOAD_REQUESTED: ${reason}` },
          });

      await recordAdminAudit(tx, {
        adminUserId: actorUserId || adminUserId,
        action: "UPDATE",
        targetType: vendor ? "VENDOR" : "RIDER",
        targetId: applicantId,
        changesSummary: {
          actionName: "verification.applicant.reupload_requested",
          before: {
            status: previousReviewStatus,
            accountStatus: entity.status,
            verificationStatus: entity.verificationStatus,
          },
          after: {
            status: "REUPLOAD_REQUESTED",
            accountStatus: updated.status,
            verificationStatus: updated.verificationStatus,
          },
          reason,
          documentsUpdated: documents.length,
        },
      });

      return {
        success: true,
        applicantId,
        applicantType: vendor ? "VENDOR" : "RIDER",
        status: "REUPLOAD_REQUESTED",
        documentsUpdated: documents.length,
      };
    });
  }

  public async approveAllDocuments(
    applicantId: string,
    adminUserId: string,
    payload?: ApproveAllDocumentsRequest
  ) {
    return await this.prisma.$transaction(async (tx) => {
      const actorUserId = await this.resolveAdminUserId(tx, adminUserId);
      // Check if applicantId is vendor or rider or doc
      const vendor = await tx.vendor.findUnique({ where: { id: applicantId } });
      const rider = !vendor ? await tx.rider.findUnique({ where: { id: applicantId } }) : null;

      let targetApplicantId = applicantId;
      let targetType: "VENDOR" | "RIDER" = vendor ? "VENDOR" : "RIDER";

      if (!vendor && !rider) {
        // Fallback: check document
        const doc = await tx.document.findUnique({ where: { id: applicantId } });
        if (!doc) {
          throw new NotFoundError("Applicant not found");
        }
        targetApplicantId = doc.vendorId || doc.riderId || doc.id;
        targetType = doc.entityType;
      }

      const docs = await tx.document.findMany({
        where: {
          ...(targetType === "VENDOR"
            ? { vendorId: targetApplicantId }
            : { riderId: targetApplicantId }),
          isDeleted: false,
        },
      });

      if (docs.length === 0) {
        throw new BadRequestError("No documents found for this applicant to approve");
      }

      let approvedCount = 0;
      for (const doc of docs) {
        if (doc.status !== "APPROVED") {
          await tx.document.update({
            where: { id: doc.id },
            data: {
              status: "APPROVED",
              rejectReason: null,
              rejectRemarks: null,
              reviewedByUserId: actorUserId,
              reviewedAt: new Date(),
            },
          });

          await tx.documentReview.create({
            data: {
              documentId: doc.id,
              reviewedByUserId: actorUserId || adminUserId,
              action: "APPROVED",
              remarks: payload?.notes || "Approved via approve-all",
            },
          });

          approvedCount++;
        }
      }

      await recordAdminAudit(tx, {
        adminUserId: actorUserId || adminUserId,
        targetType,
        targetId: targetApplicantId,
        action: "UPDATE",
        changesSummary: {
          actionName: "verification.documents.approved",
          before: { approvedCount: docs.filter((doc) => doc.status === "APPROVED").length },
          after: { approvedCount: docs.length },
          totalDocuments: docs.length,
          newlyApprovedCount: approvedCount,
          reason: payload?.notes || null,
        },
      });

      return {
        success: true,
        applicantId: targetApplicantId,
        approvedDocumentsCount: docs.length,
        newlyApprovedCount: approvedCount,
        message: "All documents approved successfully",
      };
    });
  }

  public async getDocumentPreview(documentId: string) {
    try {
      const doc = await this.prisma.document.findUnique({
        where: { id: documentId },
        include: { fileAsset: true, documentType: true },
      });

      if (!doc) {
        throw new NotFoundError("Document not found");
      }

      const previewUrl = await this.storageProvider.getPreviewUrl(
        doc.fileAsset?.storageKey || doc.id,
        doc.fileAsset?.fileUrl || ""
      );

      return {
        previewUrl,
        mimeType: doc.fileAsset?.mimeType || "application/pdf",
        filename: doc.documentType?.name || "document.pdf",
      };
    } catch (err) {
      handlePrismaTableErrors(err);
      throw err;
    }
  }

  public async getDocumentDownload(documentId: string) {
    try {
      const doc = await this.prisma.document.findUnique({
        where: { id: documentId },
        include: { fileAsset: true, documentType: true },
      });

      if (!doc) {
        throw new NotFoundError("Document not found");
      }

      const originalFilename = doc.documentType
        ? `${doc.documentType.code.toLowerCase()}_${doc.id.slice(0, 8)}.pdf`
        : "document.pdf";

      return await this.storageProvider.getDownloadStream(
        doc.fileAsset?.storageKey || doc.id,
        doc.fileAsset?.fileUrl || "",
        originalFilename
      );
    } catch (err) {
      handlePrismaTableErrors(err);
      throw err;
    }
  }

  public async getDocumentReviews(documentId: string) {
    try {
      const doc = await this.prisma.document.findUnique({
        where: { id: documentId },
      });

      if (!doc) {
        throw new NotFoundError("Document not found");
      }

      const reviews = await this.prisma.documentReview.findMany({
        where: { documentId },
        orderBy: { createdAt: "desc" },
        include: {
          reviewedBy: {
            select: { id: true, fullName: true, displayEmail: true },
          },
        },
      });

      return { documentId, reviews };
    } catch (err) {
      handlePrismaTableErrors(err);
      throw err;
    }
  }

  public async applicantDecision(
    applicantId: string,
    adminUserId: string,
    payload: ApplicantDecisionRequest
  ) {
    const isApproved = payload.decision === "APPROVED";
    const rejectionReason =
      (payload as { notes?: string; reason?: string; remarks?: string }).reason?.trim() ||
      payload.notes?.trim() ||
      (payload as { notes?: string; reason?: string; remarks?: string }).remarks?.trim();

    if (!isApproved && !rejectionReason) {
      throw new BadRequestError("Rejection requires a reason or notes explaining why the applicant was rejected");
    }

    return await this.prisma.$transaction(async (tx) => {
      const vendor = await tx.vendor.findUnique({
        where: { id: applicantId },
      });

      const rider = !vendor
        ? await tx.rider.findUnique({
            where: { id: applicantId },
          })
        : null;

      if (!vendor && !rider) {
        throw new NotFoundError("Applicant not found");
      }

      if (isApproved) {
        const entityType = vendor ? "VENDOR" : "RIDER";
        const docs = await tx.document.findMany({
          where: {
            ...(vendor ? { vendorId: applicantId } : { riderId: applicantId }),
            isDeleted: false,
          },
          orderBy: { createdAt: "desc" },
          include: {
            documentType: true,
          },
        });

        // 1. Fetch system configured REQUIRED document types for this applicant type
        let requiredDocTypes: Array<{
          id: string;
          name: string;
          code: string;
          isCategorySpecific: boolean;
          applicableCategory: string | null;
        }>;
        try {
          if (!tx.documentType?.findMany) {
            requiredDocTypes = [];
          } else {
            requiredDocTypes = await tx.documentType.findMany({
              where: {
                appliesTo: entityType,
                isActive: true,
                requirementLevel: "REQUIRED",
              },
            });
          }
        } catch (err: unknown) {
          handlePrismaTableErrors(err);
          throw err;
        }

        // 2. Filter applicable required document types respecting category-specific rules
        const applicableRequiredTypes = requiredDocTypes.filter((dt) => {
          if (dt.isCategorySpecific && dt.applicableCategory) {
            const vendorCat = vendor?.businessCategory;
            return vendorCat === dt.applicableCategory;
          }
          return true;
        });

        if (applicableRequiredTypes.length > 0) {
          // Check that every applicable REQUIRED document type has an APPROVED document.
          for (const reqType of applicableRequiredTypes) {
            const matchingDoc = docs.find((d) => d.documentTypeId === reqType.id);
            if (!matchingDoc || matchingDoc.status !== "APPROVED") {
              throw new ConflictError(
                `Cannot approve applicant: required document '${reqType.name}' (${reqType.code}) is not approved`
              );
            }
          }
        } else {
          // Fallback only when DocumentType table has zero matching rows
          const latestDocsMap = new Map<string, (typeof docs)[0]>();
          for (const doc of docs) {
            const key = doc.documentTypeId || doc.id;
            if (!latestDocsMap.has(key)) {
              latestDocsMap.set(key, doc);
            }
          }
          const latestDocs = Array.from(latestDocsMap.values());
          const requiredDocs = latestDocs.filter(
            (d) => !d.documentType || d.documentType.requirementLevel === "REQUIRED"
          );

          if (requiredDocs.length === 0) {
            throw new ConflictError(
              "Cannot approve applicant: no required KYC documents found for this applicant"
            );
          }

          const unapprovedRequired = requiredDocs.filter((d) => d.status !== "APPROVED");
          if (unapprovedRequired.length > 0) {
            throw new ConflictError(
              `Cannot approve applicant: all required KYC documents must be approved first (${unapprovedRequired.length} pending or unapproved)`
            );
          }
        }
      }

      // APPROVED sets status to ACTIVE and verificationStatus to APPROVED.
      // REJECTED sets verificationStatus to REJECTED only and preserves account status unchanged.
      const actorUserId = await this.resolveAdminUserId(tx, adminUserId);
      const status = isApproved ? "ACTIVE" : (vendor ? vendor.status : rider!.status);
      const verificationStatus = isApproved ? "APPROVED" : "REJECTED";
      const reason = isApproved ? "Approved by admin" : rejectionReason;

      if (vendor) {
        await tx.vendor.update({
          where: { id: applicantId },
          data: {
            status: status as VendorStatus,
            verificationStatus: verificationStatus as VerificationStatus,
            statusReason: reason,
            statusChangedAt: new Date(),
            statusChangedByUserId: actorUserId,
          },
        });

        if (!isApproved) {
          // Reject any pending documents for this vendor
          await tx.document.updateMany({
            where: { vendorId: applicantId, status: "PENDING", isDeleted: false },
            data: {
              status: "REJECTED",
              rejectReason: reason,
              reviewedByUserId: actorUserId,
              reviewedAt: new Date(),
            },
          });
        }

        await recordAdminAudit(tx, {
          adminUserId: actorUserId || adminUserId,
          targetType: "VENDOR",
          targetId: applicantId,
          action: isApproved ? "APPROVE" : "REJECT",
          changesSummary: {
            actionName: isApproved ? "verification.vendor.approved" : "verification.vendor.rejected",
            before: { status: vendor.status, verificationStatus: vendor.verificationStatus },
            after: { status, verificationStatus, reason },
            reason: isApproved ? null : reason,
          },
        });

        return { success: true, applicantType: "VENDOR", applicantId, status, verificationStatus, reason };
      }

      if (rider) {
        await tx.rider.update({
          where: { id: applicantId },
          data: {
            status: status as RiderStatus,
            verificationStatus: verificationStatus as VerificationStatus,
            statusReason: reason,
            statusChangedAt: new Date(),
            statusChangedByUserId: actorUserId,
          },
        });

        if (!isApproved) {
          // Reject any pending documents for this rider
          await tx.document.updateMany({
            where: { riderId: applicantId, status: "PENDING", isDeleted: false },
            data: {
              status: "REJECTED",
              rejectReason: reason,
              reviewedByUserId: actorUserId,
              reviewedAt: new Date(),
            },
          });
        }

        await recordAdminAudit(tx, {
          adminUserId: actorUserId || adminUserId,
          targetType: "RIDER",
          targetId: applicantId,
          action: isApproved ? "APPROVE" : "REJECT",
          changesSummary: {
            actionName: isApproved ? "verification.rider.approved" : "verification.rider.rejected",
            before: { status: rider.status, verificationStatus: rider.verificationStatus },
            after: { status, verificationStatus, reason },
            reason: isApproved ? null : reason,
          },
        });

        return { success: true, applicantType: "RIDER", applicantId, status, verificationStatus, reason };
      }

      throw new NotFoundError("Applicant not found");
    });
  }
}
