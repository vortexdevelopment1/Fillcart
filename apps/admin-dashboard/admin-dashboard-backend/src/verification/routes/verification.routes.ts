import { Router } from "express";
import multer from "multer";
import { validateRequest } from "../../middleware/validate-request.js";
import { requirePermission } from "../../middleware/admin-auth.middleware.js";
import type { VerificationController } from "../controllers/verification.controller.js";
import { createUploadDocumentHandler } from "../controllers/document-upload.handler.js";
import { MAX_DOCUMENT_BYTES } from "../../services/storage.service.js";
import {
  getApplicantsQuerySchema,
  reviewDocumentSchema,
  requestReuploadSchema,
  approveAllDocumentsSchema,
  applicantDecisionSchema,
} from "../../shared/validations/index.js";

export interface VerificationRouterDependencies {
  verificationController: VerificationController;
}

export function createVerificationRouter(
  deps: VerificationRouterDependencies
): Router {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_DOCUMENT_BYTES },
  });

  // POST /api/v1/admin/verification/documents/upload
  const prisma = (deps.verificationController as unknown as { verificationService?: { prisma?: unknown } }).verificationService?.prisma;
  router.post(
    "/documents/upload",
    requirePermission("verification", "review"),
    upload.single("file"),
    createUploadDocumentHandler(prisma)
  );

  // GET /api/v1/admin/verification/applicants/stats
  router.get(
    "/applicants/stats",
    requirePermission("verification", "view"),
    deps.verificationController.getApplicantStats
  );

  // GET /api/v1/admin/verification/applicants
  router.get(
    "/applicants",
    requirePermission("verification", "view"),
    validateRequest({ query: getApplicantsQuerySchema }),
    deps.verificationController.getApplicants
  );

  // GET /api/v1/admin/verification/applicants/:id
  router.get(
    "/applicants/:id",
    requirePermission("verification", "view"),
    deps.verificationController.getApplicantDetails
  );

  // PATCH /api/v1/admin/verification/documents/:id/review
  router.patch(
    "/documents/:id/review",
    requirePermission("verification", "review"),
    validateRequest({ body: reviewDocumentSchema }),
    deps.verificationController.reviewDocument
  );

  // POST /api/v1/admin/verification/documents/:id/request-reupload
  router.post(
    "/documents/:id/request-reupload",
    requirePermission("verification", "review"),
    validateRequest({ body: requestReuploadSchema }),
    deps.verificationController.requestReupload
  );

  // POST /api/v1/admin/verification/applicants/:id/request-reupload
  // Also supports applicants who have not uploaded any documents yet.
  router.post(
    "/applicants/:id/request-reupload",
    requirePermission("verification", "review"),
    validateRequest({ body: requestReuploadSchema }),
    deps.verificationController.requestApplicantReupload
  );

  // POST /api/v1/admin/verification/applicants/:id/approve-all
  router.post(
    "/applicants/:id/approve-all",
    requirePermission("verification", "decide"),
    validateRequest({ body: approveAllDocumentsSchema }),
    deps.verificationController.approveAllDocuments
  );

  // GET /api/v1/admin/verification/documents/:id/preview
  router.get(
    "/documents/:id/preview",
    requirePermission("verification", "view"),
    deps.verificationController.getDocumentPreview
  );

  // GET /api/v1/admin/verification/documents/:id/download
  router.get(
    "/documents/:id/download",
    requirePermission("verification", "view"),
    deps.verificationController.getDocumentDownload
  );

  // GET /api/v1/admin/verification/documents/:id/reviews
  router.get(
    "/documents/:id/reviews",
    requirePermission("verification", "view"),
    deps.verificationController.getDocumentReviews
  );

  // POST /api/v1/admin/verification/applicants/:id/decision
  router.post(
    "/applicants/:id/decision",
    requirePermission("verification", "decide"),
    validateRequest({ body: applicantDecisionSchema }),
    deps.verificationController.applicantDecision
  );

  return router;
}
