import type { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import { z } from "zod";
import { storageService } from "../../services/storage.service.js";
import { AppError, NotFoundError } from "../../errors/app-error.js";
import { ERROR_CODES } from "../../constants/error-codes.js";

const VENDOR_DOC_TYPES = [
  "SHOP_LICENSE",
  "GST_CERTIFICATE",
  "FSSAI_LICENSE",
  "PAN_CARD",
  "AADHAAR_CARD",
  "BANK_PASSBOOK",
  "STORE_PHOTO",
  "OTHER",
] as const;

const RIDER_DOC_TYPES = [
  "DRIVING_LICENSE",
  "VEHICLE_RC",
  "AADHAAR_CARD",
  "PAN_CARD",
  "VEHICLE_INSURANCE",
  "POLICE_VERIFICATION",
  "PROFILE_PHOTO",
  "OTHER",
] as const;

const uploadDocumentBodySchema = z.object({
  entityType: z.enum(["vendor", "rider"]),
  entityId: z.string().uuid("Invalid entityId"),
  documentType: z.string().trim().min(1, "Document type is required"),
  documentNumber: z.string().trim().max(50).optional(),
});

function validateDocumentNumberFormat(documentType: string, documentNumber?: string): string | null {
  const num = documentNumber?.trim().toUpperCase();
  if (!num) return null;

  if (documentType === "AADHAAR_CARD" && !/^\d{12}$/.test(num)) {
    throw new AppError("Aadhaar number must be exactly 12 digits.", 400, ERROR_CODES.VALIDATION_ERROR);
  }
  if (documentType === "PAN_CARD" && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(num)) {
    throw new AppError("PAN number must match format ABCDE1234F.", 400, ERROR_CODES.VALIDATION_ERROR);
  }
  if (documentType === "DRIVING_LICENSE" && !/^[A-Z]{2}[0-9]{2}[0-9A-Z]{11}$/.test(num.replace(/[-\s]/g, ""))) {
    throw new AppError("Driving License number format is invalid.", 400, ERROR_CODES.VALIDATION_ERROR);
  }
  if (documentType === "VEHICLE_RC" && !/^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{4}$/.test(num.replace(/[-\s]/g, ""))) {
    throw new AppError("Vehicle RC number format is invalid.", 400, ERROR_CODES.VALIDATION_ERROR);
  }
  if (documentType === "FSSAI_LICENSE" && !/^\d{14}$/.test(num)) {
    throw new AppError("FSSAI license number must be exactly 14 digits.", 400, ERROR_CODES.VALIDATION_ERROR);
  }
  return num;
}

function maskDocNumber(num: string | null): string | null {
  if (!num) return null;
  if (num.length <= 4) return "****";
  return `${"*".repeat(num.length - 4)}${num.slice(-4)}`;
}

export function createUploadDocumentHandler(prisma: any) {
  return async function uploadDocumentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const file = (req as Request & { file?: Express.Multer.File }).file;
    if (!file) {
      throw new AppError("Document file is required.", 400, ERROR_CODES.VALIDATION_ERROR);
    }

    const parsed = uploadDocumentBodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || "Invalid document upload payload.",
        400,
        ERROR_CODES.VALIDATION_ERROR
      );
    }

    const { entityType, entityId, documentType, documentNumber } = parsed.data;
    const allowedTypes = entityType === "vendor" ? VENDOR_DOC_TYPES : RIDER_DOC_TYPES;
    if (!(allowedTypes as readonly string[]).includes(documentType)) {
      throw new AppError(
        `Invalid documentType for ${entityType}. Allowed: ${allowedTypes.join(", ")}`,
        400,
        ERROR_CODES.VALIDATION_ERROR
      );
    }

    const normalizedDocNumber = validateDocumentNumberFormat(documentType, documentNumber);

    if (entityType === "vendor") {
      const vendor = await prisma.vendor.findUnique({ where: { id: entityId }, select: { id: true } });
      if (!vendor) throw new NotFoundError("Vendor not found");
    } else {
      const rider = await prisma.rider.findUnique({ where: { id: entityId }, select: { id: true } });
      if (!rider) throw new NotFoundError("Rider not found");
    }

    const uploaded = await storageService.uploadPrivateDocument({
      entityType,
      entityId,
      documentType,
      buffer: file.buffer,
    });

    const docId = crypto.randomUUID();
    const adminUserId = (req as Request & { adminUser?: { id: string } }).adminUser?.id || null;

    if (entityType === "vendor") {
      await prisma.vendorDocument.create({
        data: {
          id: docId,
          vendorId: entityId,
          documentType: documentType as never,
          documentNumber: normalizedDocNumber,
          fileUrl: uploaded.storageKey,
          status: "PENDING",
        },
      });
    } else {
      await prisma.riderDocument.create({
        data: {
          id: docId,
          riderId: entityId,
          documentType: documentType as never,
          documentNumber: normalizedDocNumber,
          fileUrl: uploaded.storageKey,
          status: "PENDING",
        },
      });
    }

    await prisma.authAuditLog.create({
      data: {
        id: crypto.randomUUID(),
        actorType: "USER",
        actorId: adminUserId || "system",
        actorUserId: adminUserId,
        targetType: entityType === "vendor" ? "VendorDocument" : "RiderDocument",
        targetId: docId,
        action: "DOCUMENT_UPLOADED",
        metadata: {
          entityType,
          entityId,
          documentType,
          maskedNumber: maskDocNumber(normalizedDocNumber),
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
        },
      },
    });

    return res.status(201).json({
      success: true,
      data: {
        id: docId,
        entityType,
        entityId,
        documentType,
        maskedNumber: maskDocNumber(normalizedDocNumber),
        status: "PENDING",
      },
    });
  } catch (err) {
    return next(err);
  }
  };
}
