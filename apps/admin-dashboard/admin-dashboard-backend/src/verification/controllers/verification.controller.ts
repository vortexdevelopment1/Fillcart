import type { Response, NextFunction } from "express";
import type { AdminAuthRequest } from "../../middleware/admin-auth.middleware.js";
import type { VerificationService } from "../services/verification.service.js";
import type {
  GetApplicantsQuery,
  ReviewDocumentRequest,
  RequestReuploadRequest,
  ApproveAllDocumentsRequest,
  ApplicantDecisionRequest,
} from "../../shared/validations/index.js";

export class VerificationController {
  constructor(private verificationService: VerificationService) {}

  public getApplicantStats = async (
    _req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await this.verificationService.getApplicantStats();
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getApplicants = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const query = req.query as unknown as GetApplicantsQuery;
      const result = await this.verificationService.getApplicants(query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getApplicantDetails = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const id = req.params.id as string;
      const result = await this.verificationService.getApplicantDetails(id);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public reviewDocument = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const documentId = req.params.id as string;
      const adminUserId = req.adminUser!.id;
      const payload = req.body as ReviewDocumentRequest;
      const result = await this.verificationService.reviewDocument(
        documentId,
        adminUserId,
        payload
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public requestReupload = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const documentId = req.params.id as string;
      const adminUserId = req.adminUser!.id;
      const payload = req.body as RequestReuploadRequest;
      const result = await this.verificationService.requestReupload(
        documentId,
        adminUserId,
        payload
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public requestApplicantReupload = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const applicantId = req.params.id as string;
      const adminUserId = req.adminUser!.id;
      const payload = req.body as RequestReuploadRequest;
      const result = await this.verificationService.requestApplicantReupload(
        applicantId,
        adminUserId,
        payload
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public approveAllDocuments = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const applicantId = req.params.id as string;
      const adminUserId = req.adminUser!.id;
      const payload = req.body as ApproveAllDocumentsRequest;
      const result = await this.verificationService.approveAllDocuments(
        applicantId,
        adminUserId,
        payload
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getDocumentPreview = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const documentId = req.params.id as string;
      const result = await this.verificationService.getDocumentPreview(documentId);
      if (req.headers.accept?.includes("application/json")) {
        res.status(200).json(result);
      } else {
        res.redirect(result.previewUrl);
      }
    } catch (err) {
      next(err);
    }
  };

  public getDocumentDownload = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const documentId = req.params.id as string;
      const result = await this.verificationService.getDocumentDownload(documentId);
      res.setHeader("Content-Type", result.contentType);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${encodeURIComponent(result.filename)}"`
      );
      if (result.contentLength) {
        res.setHeader("Content-Length", result.contentLength);
      }
      result.stream.pipe(res);
    } catch (err) {
      next(err);
    }
  };

  public getDocumentReviews = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const documentId = req.params.id as string;
      const result = await this.verificationService.getDocumentReviews(documentId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public applicantDecision = async (
    req: AdminAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const applicantId = req.params.id as string;
      const adminUserId = req.adminUser!.id;
      const payload = req.body as ApplicantDecisionRequest;
      const result = await this.verificationService.applicantDecision(
        applicantId,
        adminUserId,
        payload
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}

