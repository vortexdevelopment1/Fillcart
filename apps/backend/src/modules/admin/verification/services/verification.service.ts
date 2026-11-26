import type {
  PrismaClient,
  DocumentStatus,
  DocumentReviewAction,
  VerificationStatus,
  VendorStatus,
  RiderStatus,
} from "../../../../database/generated/client/client.js";
import { NotFoundError, BadRequestError, ConflictError, handlePrismaTableErrors } from "../../../../errors/app-error.js";
import { ERROR_CODES } from "../../../../constants/error-codes.js";
import type {
  GetApplicantsQuery,
  ReviewDocumentRequest,
  ApplicantDecisionRequest,
} from "@fillcart/validations";

export class VerificationService {
  constructor(private prisma: PrismaClient) {}

  public async getApplicants(query: GetApplicantsQuery) {
    try {
      const page = query.page || 1;
      const limit = query.limit || 20;
      const skip = (page - 1) * limit;

      const where: Record<string, unknown> = { isDeleted: false };
      if (query.type && query.type !== "ALL") {
        where.entityType = query.type.toUpperCase();
      }
      if (query.status && query.status !== "ALL") {
        where.status = query.status.toUpperCase();
      }

      const [items, total] = await Promise.all([
        this.prisma.document.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            documentType: true,
            fileAsset: true,
            vendor: {
              include: {
                user: { select: { fullName: true, displayEmail: true, phone: true } },
                stores: { select: { storeName: true } },
              },
            },
            rider: {
              include: {
                user: { select: { fullName: true, displayEmail: true, phone: true } },
                vehicles: true,
              },
            },
          },
        }),
        this.prisma.document.count({ where }),
      ]);

      const formatted = items.map((doc) => {
        const applicantName =
          doc.entityType === "VENDOR"
            ? doc.vendor?.businessName || doc.vendor?.user?.fullName || "Vendor Applicant"
            : doc.rider?.fullName || doc.rider?.user?.fullName || "Rider Applicant";

        const applicantPhone =
          doc.entityType === "VENDOR"
            ? doc.vendor?.user?.phone || ""
            : doc.rider?.user?.phone || "";

        return {
          id: doc.id,
          entityType: doc.entityType,
          applicantId: doc.vendorId || doc.riderId || doc.id,
          applicantName,
          applicantPhone,
          documentType: doc.documentType?.name || "Official Document",
          documentCode: doc.documentType?.code || "DOC",
          documentNumberMasked: doc.documentNumberMasked || "XXXX-XXXX",
          fileUrl: doc.fileAsset?.fileUrl || "",
          status: doc.status,
          rejectReason: doc.rejectReason,
          rejectRemarks: doc.rejectRemarks,
          submittedAt: doc.createdAt.toISOString(),
          reviewedAt: doc.reviewedAt?.toISOString() || null,
        };
      });

      return {
        items: formatted,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      };
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async getApplicantDetails(id: string) {
    try {
      const doc = await this.prisma.document.findFirst({
        where: {
          OR: [{ id }, { vendorId: id }, { riderId: id }],
          isDeleted: false,
        },
        select: {
          id: true,
          entityType: true,
          vendorId: true,
          riderId: true,
          documentTypeId: true,
          documentNumberMasked: true,
          status: true,
          rejectReason: true,
          rejectRemarks: true,
          reviewedByUserId: true,
          reviewedAt: true,
          createdAt: true,
          documentType: true,
          fileAsset: true,
          vendor: {
            include: {
              user: { select: { id: true, fullName: true, displayEmail: true, phone: true, createdAt: true } },
              stores: true,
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
          },
          rider: {
            include: {
              user: { select: { id: true, fullName: true, displayEmail: true, phone: true, createdAt: true } },
              vehicles: true,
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
          },
          reviews: {
            orderBy: { createdAt: "desc" },
          },
        },
      });

      if (!doc) {
        throw new NotFoundError("Applicant verification record not found");
      }

      return doc;
    } catch (err) {
      handlePrismaTableErrors(err);
    }
  }

  public async reviewDocument(
    documentId: string,
    adminUserId: string,
    payload: ReviewDocumentRequest
  ) {
    return await this.prisma.$transaction(async (tx) => {
      const doc = await tx.document.findUnique({
        where: { id: documentId },
      });

      if (!doc) {
        throw new NotFoundError("Document not found");
      }

      const newStatus = payload.status;
      const action = payload.status;

      const updated = await tx.document.update({
        where: { id: documentId, updatedAt: doc.updatedAt },
        data: {
          status: newStatus as DocumentStatus,
          rejectReason: payload.reason || null,
          rejectRemarks: payload.remarks || null,
          reviewedByUserId: adminUserId,
          reviewedAt: new Date(),
        },
      });

      await tx.documentReview.create({
        data: {
          documentId,
          reviewedByUserId: adminUserId,
          action: action as DocumentReviewAction,
          reason: payload.reason || null,
          remarks: payload.remarks || null,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          adminUserId,
          targetType: "DOCUMENT",
          targetId: documentId,
          action: "UPDATE",
          changesSummary: {
            before: { status: doc.status },
            after: { status: updated.status, reason: payload.reason },
          },
        },
      });

      return {
        success: true,
        documentId: updated.id,
        status: updated.status,
      };
    });
  }

  public async applicantDecision(
    applicantId: string,
    adminUserId: string,
    payload: ApplicantDecisionRequest
  ) {
    const isApproved = payload.decision === "APPROVED";
    const rejectionReason =
      payload.notes?.trim() ||
      (payload as { notes?: string; reason?: string }).reason?.trim();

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
          // Since docs is ordered by createdAt desc, docs.find returns the LATEST non-deleted document of that type.
          for (const reqType of applicableRequiredTypes) {
            const matchingDoc = docs.find((d) => d.documentTypeId === reqType.id);
            if (!matchingDoc || matchingDoc.status !== "APPROVED") {
              throw new ConflictError(
                `Cannot approve applicant: required document '${reqType.name}' (${reqType.code}) is not approved`,
                ERROR_CODES.STATE_CONFLICT
              );
            }
          }
        } else {
          // Fallback only when DocumentType table exists and has zero rows: check docs submitted by applicant
          // Group docs by documentTypeId (or type code) and take the latest document of each type
          const latestDocsMap = new Map<string, (typeof docs)[0]>();
          for (const doc of docs) {
            const key = doc.documentTypeId || doc.type || doc.id;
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
              "Cannot approve applicant: no required KYC documents found for this applicant",
              ERROR_CODES.STATE_CONFLICT
            );
          }

          const unapprovedRequired = requiredDocs.filter((d) => d.status !== "APPROVED");
          if (unapprovedRequired.length > 0) {
            throw new ConflictError(
              `Cannot approve applicant: all required KYC documents must be approved first (${unapprovedRequired.length} pending or unapproved)`,
              ERROR_CODES.STATE_CONFLICT
            );
          }
        }
      }

      // APPROVED sets status to ACTIVE and verificationStatus to APPROVED.
      // REJECTED sets verificationStatus to REJECTED only and preserves account status unchanged (does NOT set SUSPENDED).
      const status = isApproved ? "ACTIVE" : (vendor ? vendor.status : rider!.status);
      const verificationStatus = isApproved ? "APPROVED" : "REJECTED";
      const reason = isApproved ? "Approved by admin" : rejectionReason;

      if (vendor) {
        await tx.vendor.update({
          where: { id: applicantId, updatedAt: vendor.updatedAt },
          data: {
            status: status as VendorStatus,
            verificationStatus: verificationStatus as VerificationStatus,
            statusReason: reason,
            statusChangedAt: new Date(),
            statusChangedByUserId: adminUserId,
          },
        });

        await tx.adminAuditLog.create({
          data: {
            adminUserId,
            targetType: "VENDOR",
            targetId: applicantId,
            action: isApproved ? "APPROVE" : "REJECT",
            changesSummary: {
              before: { status: vendor.status, verificationStatus: vendor.verificationStatus },
              after: { status, verificationStatus, reason },
            },
          },
        });

        return { success: true, applicantType: "VENDOR", applicantId, status, verificationStatus };
      }

      if (rider) {
        await tx.rider.update({
          where: { id: applicantId, updatedAt: rider.updatedAt },
          data: {
            status: status as RiderStatus,
            verificationStatus: verificationStatus as VerificationStatus,
            statusReason: reason,
            statusChangedAt: new Date(),
            statusChangedByUserId: adminUserId,
          },
        });

        await tx.adminAuditLog.create({
          data: {
            adminUserId,
            targetType: "RIDER",
            targetId: applicantId,
            action: isApproved ? "APPROVE" : "REJECT",
            changesSummary: {
              before: { status: rider.status, verificationStatus: rider.verificationStatus },
              after: { status, verificationStatus, reason },
            },
          },
        });

        return { success: true, applicantType: "RIDER", applicantId, status, verificationStatus };
      }

      throw new NotFoundError("Applicant not found");
    });
  }
}
