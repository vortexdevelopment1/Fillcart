/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from "vitest";
import type { Response } from "express";
import {
  requirePermission,
  type AdminAuthRequest,
} from "../../src/modules/admin/middleware/admin-auth.middleware.js";
import { ForbiddenError } from "../../src/errors/app-error.js";
import {
  reviewDocumentSchema,
  applicantDecisionSchema,
  updateVendorStatusSchema,
  updateRiderStatusSchema,
  updateRiderAvailabilitySchema,
  getApplicantsQuerySchema,
  getOrdersQuerySchema,
} from "@fillcart/validations";
import { VerificationService } from "../../src/modules/admin/verification/services/verification.service.js";

describe("Phase A: Super Admin Bypass, Exact Enums & Verification Flow", () => {
  describe("Super Admin Bypass & Permission Checking", () => {
    it("allows user with Super Admin profile regardless of direct permissions", () => {
      const req = {
        adminUser: {
          id: "admin-1",
          roleName: "STAFF",
          profileNames: ["Super Admin"],
          permissions: new Set<string>(),
        },
      } as unknown as AdminAuthRequest;

      const next = vi.fn();
      requirePermission("vendors:write")(req, {} as Response, next);
      expect(next).toHaveBeenCalledWith();
    });

    it("allows user with *:* wildcard permission", () => {
      const req = {
        adminUser: {
          id: "admin-2",
          roleName: "OPS",
          profileNames: [],
          permissions: new Set(["*:*"]),
        },
      } as unknown as AdminAuthRequest;

      const next = vi.fn();
      requirePermission("finance:approve")(req, {} as Response, next);
      expect(next).toHaveBeenCalledWith();
    });

    it("STRICTLY REJECTS user with roleName 'ADMIN' if profile is not 'Super Admin' and lacks wildcard", () => {
      const req = {
        adminUser: {
          id: "admin-3",
          roleName: "ADMIN",
          profileNames: ["Finance Profile"],
          permissions: new Set(["finance:read"]),
        },
      } as unknown as AdminAuthRequest;

      const next = vi.fn();
      requirePermission("riders:write")(req, {} as Response, next);
      expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
    });

    it("allows user with exact canonical permission (resource:action)", () => {
      const req = {
        adminUser: {
          id: "admin-4",
          profileNames: ["Orders Agent"],
          permissions: new Set(["orders:assign-rider"]),
        },
      } as unknown as AdminAuthRequest;

      const next = vi.fn();
      requirePermission("orders:assign-rider")(req, {} as Response, next);
      expect(next).toHaveBeenCalledWith();
    });
  });

  describe("Exact Schema Enums Validation", () => {
    it("reviewDocumentSchema validates uppercase enums and rejects mixed-case", () => {
      expect(reviewDocumentSchema.safeParse({ status: "APPROVED" }).success).toBe(true);
      expect(reviewDocumentSchema.safeParse({ status: "REJECTED" }).success).toBe(true);
      expect(reviewDocumentSchema.safeParse({ status: "REUPLOAD_REQUESTED" }).success).toBe(true);
      expect(reviewDocumentSchema.safeParse({ status: "Approved" }).success).toBe(false);
      expect(reviewDocumentSchema.safeParse({ status: "Pending" }).success).toBe(false);
    });

    it("applicantDecisionSchema validates uppercase enums and rejects mixed-case", () => {
      expect(applicantDecisionSchema.safeParse({ decision: "APPROVED" }).success).toBe(true);
      expect(applicantDecisionSchema.safeParse({ decision: "REJECTED" }).success).toBe(true);
      expect(applicantDecisionSchema.safeParse({ decision: "Approved" }).success).toBe(false);
      expect(applicantDecisionSchema.safeParse({ decision: "Rejected" }).success).toBe(false);
    });

    it("getApplicantsQuerySchema validates exact DocumentStatus and ApplicantType enums", () => {
      expect(getApplicantsQuerySchema.safeParse({ type: "VENDOR", status: "PENDING" }).success).toBe(true);
      expect(getApplicantsQuerySchema.safeParse({ type: "RIDER", status: "APPROVED" }).success).toBe(true);
      expect(getApplicantsQuerySchema.safeParse({ status: "Pending" }).success).toBe(false);
    });

    it("updateVendorStatusSchema validates exact VendorStatus enums", () => {
      expect(updateVendorStatusSchema.safeParse({ status: "ACTIVE" }).success).toBe(true);
      expect(updateVendorStatusSchema.safeParse({ status: "SUSPENDED" }).success).toBe(true);
      expect(updateVendorStatusSchema.safeParse({ status: "PENDING_ONBOARDING" }).success).toBe(true);
      expect(updateVendorStatusSchema.safeParse({ status: "REJECTED" }).success).toBe(false);
    });

    it("updateRiderStatusSchema and availability validate exact Rider enums", () => {
      expect(updateRiderStatusSchema.safeParse({ status: "ACTIVE" }).success).toBe(true);
      expect(updateRiderStatusSchema.safeParse({ status: "SUSPENDED" }).success).toBe(true);
      expect(updateRiderAvailabilitySchema.safeParse({ availability: "ONLINE" }).success).toBe(true);
      expect(updateRiderAvailabilitySchema.safeParse({ availability: "OFFLINE" }).success).toBe(true);
      expect(updateRiderAvailabilitySchema.safeParse({ availability: "ON_DELIVERY" }).success).toBe(true);
      expect(updateRiderAvailabilitySchema.safeParse({ availability: "BUSY" }).success).toBe(false);
    });

    it("getOrdersQuerySchema validates exact OrderStatus enums", () => {
      expect(getOrdersQuerySchema.safeParse({ status: "PLACED" }).success).toBe(true);
      expect(getOrdersQuerySchema.safeParse({ status: "DELIVERED" }).success).toBe(true);
      expect(getOrdersQuerySchema.safeParse({ status: "CANCELLED" }).success).toBe(true);
      expect(getOrdersQuerySchema.safeParse({ status: "Shipped" }).success).toBe(false);
    });
  });

  describe("Verification Service Logic", () => {
    it("reviewDocument transitions document status and records DocumentReview with action", async () => {
      const mockPrisma: any = {
        $transaction: vi.fn((cb) => cb(mockPrisma)),
        document: {
          findUnique: vi.fn().mockResolvedValue({ id: "doc-1", status: "PENDING" }),
          update: vi.fn().mockResolvedValue({ id: "doc-1", status: "APPROVED" }),
        },
        documentReview: {
          create: vi.fn().mockResolvedValue({ id: "rev-1" }),
        },
        adminAuditLog: {
          create: vi.fn().mockResolvedValue({ id: "audit-1" }),
        },
      };

      const service = new VerificationService(mockPrisma);
      const res = await service.reviewDocument("doc-1", "admin-1", {
        status: "APPROVED",
        reason: "Valid GST",
      });

      expect(res.success).toBe(true);
      expect(res.status).toBe("APPROVED");
      expect(mockPrisma.document.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "doc-1" },
          data: expect.objectContaining({ status: "APPROVED", reviewedByUserId: "admin-1" }),
        })
      );
      expect(mockPrisma.documentReview.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            documentId: "doc-1",
            reviewedByUserId: "admin-1",
            action: "APPROVED",
          }),
        })
      );
    });

    it("applicantDecision transitions Vendor to ACTIVE and verificationStatus to APPROVED on approval", async () => {
      const mockPrisma: any = {
        $transaction: vi.fn((cb) => cb(mockPrisma)),
        vendor: {
          findUnique: vi.fn().mockResolvedValue({ id: "vendor-1", status: "PENDING_ONBOARDING", verificationStatus: "PENDING" }),
          update: vi.fn().mockResolvedValue({ id: "vendor-1" }),
        },
        rider: {
          findUnique: vi.fn().mockResolvedValue(null),
        },
        document: {
          findMany: vi.fn().mockResolvedValue([
            { id: "doc-1", status: "APPROVED", isDeleted: false },
            { id: "doc-2", status: "APPROVED", isDeleted: false },
          ]),
        },
        adminAuditLog: {
          create: vi.fn().mockResolvedValue({ id: "audit-2" }),
        },
      };

      const service = new VerificationService(mockPrisma);
      const res = await service.applicantDecision("vendor-1", "admin-1", {
        decision: "APPROVED",
        notes: "KYC passed",
      });

      expect(res.success).toBe(true);
      expect(res.applicantType).toBe("VENDOR");
      expect(res.status).toBe("ACTIVE");
      expect(res.verificationStatus).toBe("APPROVED");
      expect(mockPrisma.vendor.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "vendor-1" },
          data: expect.objectContaining({
            status: "ACTIVE",
            verificationStatus: "APPROVED",
            statusChangedByUserId: "admin-1",
          }),
        })
      );
      expect(mockPrisma.adminAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            targetType: "VENDOR",
            action: "APPROVE",
            changesSummary: expect.objectContaining({
              after: expect.objectContaining({ verificationStatus: "APPROVED" }),
            }),
          }),
        })
      );
    });

    it("applicantDecision rejects approval with 409 Conflict if KYC documents are pending or unapproved", async () => {
      const mockPrisma: any = {
        $transaction: vi.fn((cb) => cb(mockPrisma)),
        vendor: {
          findUnique: vi.fn().mockResolvedValue({ id: "vendor-1", status: "PENDING_ONBOARDING", verificationStatus: "PENDING" }),
        },
        rider: { findUnique: vi.fn().mockResolvedValue(null) },
        document: {
          findMany: vi.fn().mockResolvedValue([
            { id: "doc-1", status: "APPROVED", isDeleted: false },
            { id: "doc-2", status: "PENDING", isDeleted: false },
          ]),
        },
      };

      const service = new VerificationService(mockPrisma);
      await expect(
        service.applicantDecision("vendor-1", "admin-1", { decision: "APPROVED", notes: "Pass" })
      ).rejects.toThrow("all required KYC documents must be approved first");
    });

    it("applicantDecision rejects approval with 409 Conflict if applicant has no KYC documents", async () => {
      const mockPrisma: any = {
        $transaction: vi.fn((cb) => cb(mockPrisma)),
        vendor: {
          findUnique: vi.fn().mockResolvedValue({ id: "vendor-1", status: "PENDING_ONBOARDING", verificationStatus: "PENDING" }),
        },
        rider: { findUnique: vi.fn().mockResolvedValue(null) },
        document: {
          findMany: vi.fn().mockResolvedValue([]),
        },
      };

      const service = new VerificationService(mockPrisma);
      await expect(
        service.applicantDecision("vendor-1", "admin-1", { decision: "APPROVED", notes: "Pass" })
      ).rejects.toThrow("no required KYC documents found for this applicant");
    });

    it("applicantDecision requires a reason/notes when rejecting an applicant (400)", async () => {
      const mockPrisma: any = {
        $transaction: vi.fn((cb) => cb(mockPrisma)),
        vendor: {
          findUnique: vi.fn().mockResolvedValue({ id: "vendor-1" }),
        },
      };

      const service = new VerificationService(mockPrisma);
      await expect(
        service.applicantDecision("vendor-1", "admin-1", { decision: "REJECTED", notes: "" })
      ).rejects.toThrow("Rejection requires a reason");
    });

    it("applicantDecision allows approval when optional document is pending but required documents are approved", async () => {
      const mockPrisma: any = {
        $transaction: vi.fn((cb) => cb(mockPrisma)),
        vendor: {
          findUnique: vi.fn().mockResolvedValue({ id: "vendor-1", status: "PENDING_ONBOARDING", verificationStatus: "PENDING", businessCategory: "GROCERY" }),
          update: vi.fn().mockResolvedValue({ id: "vendor-1" }),
        },
        rider: { findUnique: vi.fn().mockResolvedValue(null) },
        documentType: {
          findMany: vi.fn().mockResolvedValue([
            { id: "dt-req", code: "GST", name: "GST Certificate", requirementLevel: "REQUIRED", isCategorySpecific: false },
          ]),
        },
        document: {
          findMany: vi.fn().mockResolvedValue([
            { id: "doc-1", documentTypeId: "dt-req", status: "APPROVED", isDeleted: false, documentType: { requirementLevel: "REQUIRED" } },
            { id: "doc-2", documentTypeId: "dt-opt", status: "PENDING", isDeleted: false, documentType: { requirementLevel: "OPTIONAL" } },
          ]),
        },
        adminAuditLog: {
          create: vi.fn().mockResolvedValue({ id: "audit-opt" }),
        },
      };

      const service = new VerificationService(mockPrisma);
      const res = await service.applicantDecision("vendor-1", "admin-1", {
        decision: "APPROVED",
        notes: "Approved with optional doc pending",
      });

      expect(res.success).toBe(true);
      expect(res.verificationStatus).toBe("APPROVED");
      expect(res.status).toBe("ACTIVE");
      expect(mockPrisma.vendor.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: "ACTIVE",
            verificationStatus: "APPROVED",
          }),
        })
      );
    });

    it("applicantDecision successfully rejects applicant with reason, sets verificationStatus to REJECTED, and keeps account status unchanged (not SUSPENDED)", async () => {
      const mockPrisma: any = {
        $transaction: vi.fn((cb) => cb(mockPrisma)),
        vendor: {
          findUnique: vi.fn().mockResolvedValue({ id: "vendor-1", status: "PENDING_ONBOARDING", verificationStatus: "PENDING" }),
          update: vi.fn().mockResolvedValue({ id: "vendor-1" }),
        },
        rider: { findUnique: vi.fn().mockResolvedValue(null) },
        adminAuditLog: {
          create: vi.fn().mockResolvedValue({ id: "audit-rej" }),
        },
      };

      const service = new VerificationService(mockPrisma);
      const res = await service.applicantDecision("vendor-1", "admin-1", {
        decision: "REJECTED",
        notes: "Invalid GST certificate",
      });

      expect(res.success).toBe(true);
      expect(res.verificationStatus).toBe("REJECTED");
      expect(res.status).toBe("PENDING_ONBOARDING");
      expect(mockPrisma.vendor.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            verificationStatus: "REJECTED",
            status: "PENDING_ONBOARDING",
            statusReason: "Invalid GST certificate",
          }),
        })
      );
      expect(mockPrisma.adminAuditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: "REJECT",
            changesSummary: expect.objectContaining({
              before: expect.objectContaining({ status: "PENDING_ONBOARDING" }),
              after: expect.objectContaining({
                verificationStatus: "REJECTED",
                status: "PENDING_ONBOARDING",
                reason: "Invalid GST certificate",
              }),
            }),
          }),
        })
      );
    });
  });
});
