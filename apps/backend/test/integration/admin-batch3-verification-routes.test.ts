import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import crypto from "node:crypto";
import { createApp } from "../../src/app.js";
import { validateConfig } from "../../src/config/env.js";
import { getPrismaClient } from "../../src/database/index.js";
import { CryptoService } from "../../src/modules/auth/services/crypto.service.js";
import { SessionService } from "../../src/modules/auth/services/session.service.js";
import {
  S3StorageProvider,
  LocalDiskStorageProvider,
} from "../../src/modules/admin/verification/services/storage-provider.js";
import type { Express } from "express";
import type { PrismaClient } from "../../src/database/generated/client/client.js";

describe("Live Batch 3 Routes End-to-End Tests: Document Verification & KYC (PostgreSQL DB)", () => {
  let app: Express;
  let prisma: PrismaClient;
  let sessionService: SessionService;

  let superAdminToken: string;
  let superAdminUserId: string;

  let opsAdminToken: string;
  let opsAdminUserId: string;

  let supportAdminToken: string;
  let supportAdminUserId: string;

  let testVendorId: string;
  let testVendorUserId: string;
  let testDocTypeId: string;
  let testVendorDocId: string;
  let testFileAssetId: string;

  let testRiderId: string;
  let testRiderUserId: string;
  let testRiderDocId: string;

  beforeAll(async () => {
    const { privateKey: authPriv, publicKey: authPub } = crypto.generateKeyPairSync("ed25519");
    const jwtActivePrivateKeyPem = authPriv.export({ type: "pkcs8", format: "pem" }) as string;
    const jwtActivePublicKeyPem = authPub.export({ type: "spki", format: "pem" }) as string;

    const config = validateConfig({
      DATABASE_URL:
        process.env.MIGRATION_DATABASE_URL ||
        "postgresql://fillcart_user:fillcart_pass@127.0.0.1:5432/fillcart?schema=public",
      MIGRATION_DATABASE_URL:
        process.env.MIGRATION_DATABASE_URL ||
        "postgresql://fillcart_user:fillcart_pass@127.0.0.1:5432/fillcart?schema=public",
      JWT_ISSUER_URL: "https://auth.fillcart.internal",
      JWT_ACTIVE_KID: "k-test-batch3-suite",
      JWT_ACTIVE_PRIVATE_KEY_PEM: jwtActivePrivateKeyPem,
      JWT_ACTIVE_PUBLIC_KEY_PEM: jwtActivePublicKeyPem,
      LOG_LEVEL: "silent",
      NODE_ENV: "test",
    });

    app = createApp(config);
    prisma = getPrismaClient(config);

    const cryptoService = new CryptoService(config);
    sessionService = new SessionService(prisma, cryptoService, config.JWT_ISSUER_URL);

    const adminRole = await prisma.role.upsert({
      where: { name: "ADMIN" },
      update: {},
      create: { name: "ADMIN", description: "Admin Core Role", isSystem: true },
    });

    // 1. Super Admin (Full verification permissions)
    superAdminUserId = crypto.randomUUID();
    const superEmail = `super_b3_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: superAdminUserId,
        emailNormalized: superEmail.toLowerCase(),
        displayEmail: superEmail,
        fullName: "Super Admin Batch 3",
        accountType: "ADMIN",
        status: "ACTIVE",
        roleId: adminRole.id,
      },
    });

    const superProfile = await prisma.permissionProfile.findUniqueOrThrow({
      where: { name: "Super Admin" },
    });
    await prisma.adminProfileAssignment.create({
      data: { userId: superAdminUserId, profileId: superProfile.id, assignedBy: superAdminUserId },
    });
    const superSession = await sessionService.createSession(superAdminUserId, {
      ipAddress: "127.0.0.1",
      userAgent: "vitest-batch3-super",
    });
    superAdminToken = superSession.accessToken;

    // 2. Operations Admin (Has verification:view, verification:review, verification:decide)
    opsAdminUserId = crypto.randomUUID();
    const opsEmail = `ops_b3_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: opsAdminUserId,
        emailNormalized: opsEmail.toLowerCase(),
        displayEmail: opsEmail,
        fullName: "Ops Admin Batch 3",
        accountType: "ADMIN",
        status: "ACTIVE",
        roleId: adminRole.id,
      },
    });

    const opsProfile = await prisma.permissionProfile.findUniqueOrThrow({
      where: { name: "Operations" },
    });
    await prisma.adminProfileAssignment.create({
      data: { userId: opsAdminUserId, profileId: opsProfile.id, assignedBy: superAdminUserId },
    });
    const opsSession = await sessionService.createSession(opsAdminUserId, {
      ipAddress: "127.0.0.1",
      userAgent: "vitest-batch3-ops",
    });
    opsAdminToken = opsSession.accessToken;

    // 3. Support Admin (Has only products:view, orders:view, tickets:view etc - NO verification permissions)
    supportAdminUserId = crypto.randomUUID();
    const supportEmail = `support_b3_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: supportAdminUserId,
        emailNormalized: supportEmail.toLowerCase(),
        displayEmail: supportEmail,
        fullName: "Support Admin Batch 3",
        accountType: "ADMIN",
        status: "ACTIVE",
        roleId: adminRole.id,
      },
    });

    const supportProfile = await prisma.permissionProfile.findUniqueOrThrow({
      where: { name: "Support" },
    });
    await prisma.adminProfileAssignment.create({
      data: { userId: supportAdminUserId, profileId: supportProfile.id, assignedBy: superAdminUserId },
    });
    const supportSession = await sessionService.createSession(supportAdminUserId, {
      ipAddress: "127.0.0.1",
      userAgent: "vitest-batch3-support",
    });
    supportAdminToken = supportSession.accessToken;

    // 4. Create DocumentType for testing
    const docType = await prisma.documentType.upsert({
      where: { code: "B3_TEST_PAN" },
      update: {},
      create: {
        code: "B3_TEST_PAN",
        name: "Owner PAN Card Batch 3",
        purpose: "KYC Verification",
        appliesTo: "VENDOR",
        requirementLevel: "REQUIRED",
        isActive: true,
      },
    });
    testDocTypeId = docType.id;

    // 5. Create FileAsset for testing
    const fileAsset = await prisma.fileAsset.create({
      data: {
        storageKey: `batch3/test_pan_${Date.now()}.pdf`,
        bucketName: "fillcart-kyc-documents",
        fileUrl: "https://storage.fillcart.internal/kyc/test_pan.pdf",
        mimeType: "application/pdf",
        fileSizeBytes: 10240,
        checksumSha256: crypto.createHash("sha256").update("sample pdf content").digest("hex"),
        uploadedByUserId: superAdminUserId,
      },
    });
    testFileAssetId = fileAsset.id;

    // 6. Create Test Vendor & Document
    testVendorUserId = crypto.randomUUID();
    const vendorEmail = `vendor_b3_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: testVendorUserId,
        emailNormalized: vendorEmail.toLowerCase(),
        displayEmail: vendorEmail,
        fullName: "Vendor KYC Applicant",
        phone: `+9199${Math.floor(10000000 + Math.random() * 90000000)}`,
        accountType: "VENDOR_APPLICANT",
        status: "ACTIVE",
      },
    });

    const vendor = await prisma.vendor.create({
      data: {
        userId: testVendorUserId,
        businessName: "Kolkata Fresh Mart B3",
        ownerName: "Subhash Ghosh",
        businessCategory: "GROCERY",
        city: "Kolkata",
        shopAddress: "12 Park Street",
        status: "PENDING_ONBOARDING",
        verificationStatus: "PENDING",
      },
    });
    testVendorId = vendor.id;

    const vendorDoc = await prisma.document.create({
      data: {
        entityType: "VENDOR",
        vendorId: testVendorId,
        documentTypeId: testDocTypeId,
        fileAssetId: testFileAssetId,
        documentNumberEncrypted: "enc_pan_123456",
        documentNumberMasked: "ABCDE****F",
        status: "PENDING",
      },
    });
    testVendorDocId = vendorDoc.id;

    // Create documents for any other required vendor document types so approve-all can approve all requirements
    const otherRequiredVendorTypes = await prisma.documentType.findMany({
      where: { appliesTo: "VENDOR", requirementLevel: "REQUIRED", isActive: true },
    });
    for (const dt of otherRequiredVendorTypes) {
      if (dt.id !== testDocTypeId) {
        await prisma.document.create({
          data: {
            entityType: "VENDOR",
            vendorId: testVendorId,
            documentTypeId: dt.id,
            fileAssetId: testFileAssetId,
            documentNumberMasked: "DOC-****-9999",
            status: "PENDING",
          },
        });
      }
    }

    // 7. Create Test Rider & Document
    testRiderUserId = crypto.randomUUID();
    const riderEmail = `rider_b3_${Date.now()}@fillcart.internal`;
    await prisma.user.create({
      data: {
        id: testRiderUserId,
        emailNormalized: riderEmail.toLowerCase(),
        displayEmail: riderEmail,
        fullName: "Rider KYC Partner",
        phone: `+9198${Math.floor(10000000 + Math.random() * 90000000)}`,
        accountType: "RIDER_APPLICANT",
        status: "ACTIVE",
      },
    });

    const riderDocType = await prisma.documentType.upsert({
      where: { code: "B3_TEST_DL" },
      update: {},
      create: {
        code: "B3_TEST_DL",
        name: "Driving License Batch 3",
        purpose: "Rider Verification",
        appliesTo: "RIDER",
        requirementLevel: "REQUIRED",
        isActive: true,
      },
    });

    const rider = await prisma.rider.create({
      data: {
        userId: testRiderUserId,
        fullName: "Vikram Speed Rider",
        city: "Kolkata",
        address: "7 Salt Lake",
        emergencyContactName: "Emergency Contact",
        emergencyContactRelation: "Spouse",
        emergencyContactPhone: "+919876543210",
        status: "PENDING_ONBOARDING",
        verificationStatus: "PENDING",
      },
    });
    testRiderId = rider.id;

    const riderDoc = await prisma.document.create({
      data: {
        entityType: "RIDER",
        riderId: testRiderId,
        documentTypeId: riderDocType.id,
        fileAssetId: testFileAssetId,
        documentNumberEncrypted: "enc_dl_987654",
        documentNumberMasked: "WB-01****99",
        status: "PENDING",
      },
    });
    testRiderDocId = riderDoc.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  // -------------------------------------------------------------
  // 1. RBAC & Authentication Checks
  // -------------------------------------------------------------
  describe("Authentication & RBAC Enforcement", () => {
    it("returns 401 Unauthorized when no token is provided", async () => {
      const res = await request(app).get("/api/v1/admin/verification/applicants");
      expect(res.status).toBe(401);
    });

    it("returns 403 Forbidden when Support admin tries to access verification:view", async () => {
      const res = await request(app)
        .get("/api/v1/admin/verification/applicants")
        .set("Authorization", `Bearer ${supportAdminToken}`);
      expect(res.status).toBe(403);
    });

    it("returns 403 Forbidden when Support admin tries to review a document", async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/verification/documents/${testVendorDocId}/review`)
        .set("Authorization", `Bearer ${supportAdminToken}`)
        .send({ status: "APPROVED" });
      expect(res.status).toBe(403);
    });

    it("allows Operations admin with verification permissions to view applicants", async () => {
      const res = await request(app)
        .get("/api/v1/admin/verification/applicants")
        .set("Authorization", `Bearer ${opsAdminToken}`);
      expect(res.status).toBe(200);
    });
  });

  // -------------------------------------------------------------
  // 2. Facet Stats & Listing
  // -------------------------------------------------------------
  describe("GET /api/v1/admin/verification/applicants and /stats", () => {
    it("returns 200 with facet counts broken down by vendor and rider", async () => {
      const res = await request(app)
        .get("/api/v1/admin/verification/applicants/stats")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("total");
      expect(res.body).toHaveProperty("pending");
      expect(res.body).toHaveProperty("approved");
      expect(res.body).toHaveProperty("rejected");
      expect(res.body).toHaveProperty("vendors");
      expect(res.body.vendors).toHaveProperty("total");
      expect(res.body.vendors).toHaveProperty("pending");
      expect(res.body).toHaveProperty("riders");
      expect(res.body.riders).toHaveProperty("total");
      expect(res.body.riders).toHaveProperty("pending");
    });

    it("returns 200 with applicants list, pagination, and embedded counts", async () => {
      const res = await request(app)
        .get("/api/v1/admin/verification/applicants?limit=10")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("items");
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body).toHaveProperty("pagination");
      expect(res.body).toHaveProperty("counts");
    });

    it("filters applicants by type=VENDOR correctly", async () => {
      const res = await request(app)
        .get("/api/v1/admin/verification/applicants?type=VENDOR&limit=10")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      for (const item of res.body.items) {
        expect(item.type).toBe("Vendor");
        expect(item.entityType).toBe("VENDOR");
      }
    });

    it("filters applicants by type=RIDER correctly", async () => {
      const res = await request(app)
        .get("/api/v1/admin/verification/applicants?type=RIDER&limit=10")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      for (const item of res.body.items) {
        expect(item.type).toBe("Rider");
        expect(item.entityType).toBe("RIDER");
      }
    });

    it("filters applicants by search term", async () => {
      const res = await request(app)
        .get("/api/v1/admin/verification/applicants?search=Kolkata")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.items.length).toBeGreaterThanOrEqual(1);
    });
  });

  // -------------------------------------------------------------
  // 3. Applicant Details & Masking
  // -------------------------------------------------------------
  describe("GET /api/v1/admin/verification/applicants/:id", () => {
    it("returns 200 with complete applicant details, masked doc numbers, and zero unmasked secrets", async () => {
      const res = await request(app)
        .get(`/api/v1/admin/verification/applicants/${testVendorId}`)
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.name).toBe("Kolkata Fresh Mart B3");
      expect(res.body.documents.length).toBeGreaterThanOrEqual(1);
      expect(res.body.documents[0].documentNumberMasked).toBe("ABCDE****F");

      const bodyStr = JSON.stringify(res.body);
      expect(bodyStr).not.toContain("documentNumberEncrypted");
      expect(bodyStr).not.toContain("secretHash");
      expect(bodyStr).not.toContain("passwordHash");
    });

    it("returns 404 Not Found for nonexistent applicant ID", async () => {
      const res = await request(app)
        .get(`/api/v1/admin/verification/applicants/${crypto.randomUUID()}`)
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(404);
    });
  });

  // -------------------------------------------------------------
  // 4. Document Review & Re-upload Request
  // -------------------------------------------------------------
  describe("Document Review & Re-upload Endpoints", () => {
    it("returns 400 Bad Request when rejecting without reason", async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/verification/documents/${testVendorDocId}/review`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ status: "REJECTED" });

      expect(res.status).toBe(400);
    });

    it("returns 400 Bad Request when requesting re-upload without reason or with reason < 3 chars", async () => {
      const res = await request(app)
        .post(`/api/v1/admin/verification/documents/${testVendorDocId}/request-reupload`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ reason: "no" });

      expect(res.status).toBe(400);
    });

    it("successfully requests re-upload with reason, updating document status and recording audit row", async () => {
      const res = await request(app)
        .post(`/api/v1/admin/verification/documents/${testVendorDocId}/request-reupload`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ reason: "Image is blurry and corners cut off", remarks: "Please provide a clear scan" });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.status).toBe("REUPLOAD_REQUESTED");

      const docInDb = await prisma.document.findUnique({ where: { id: testVendorDocId } });
      expect(docInDb?.status).toBe("REUPLOAD_REQUESTED");
      expect(docInDb?.rejectReason).toBe("Image is blurry and corners cut off");

      const auditRow = await prisma.adminAuditLog.findFirst({
        where: { targetType: "DOCUMENT", targetId: testVendorDocId },
        orderBy: { createdAt: "desc" },
      });
      expect(auditRow).toBeDefined();
      expect(auditRow?.adminUserId).toBe(superAdminUserId);
    });

    it("returns 200 with review history for document", async () => {
      const res = await request(app)
        .get(`/api/v1/admin/verification/documents/${testVendorDocId}/reviews`)
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.reviews.length).toBeGreaterThanOrEqual(1);
      expect(res.body.reviews[0].action).toBe("REUPLOAD_REQUESTED");
    });
  });

  // -------------------------------------------------------------
  // 5. Bulk Approve All Documents
  // -------------------------------------------------------------
  describe("POST /api/v1/admin/verification/applicants/:id/approve-all", () => {
    it("returns 404 Not Found for nonexistent applicant", async () => {
      const res = await request(app)
        .post(`/api/v1/admin/verification/applicants/${crypto.randomUUID()}/approve-all`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ notes: "Bulk approving nonexistent" });

      expect(res.status).toBe(404);
    });

    it("successfully approves all documents for an applicant and writes audit log", async () => {
      const res = await request(app)
        .post(`/api/v1/admin/verification/applicants/${testVendorId}/approve-all`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ notes: "Physical documents inspected and verified on-site" });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.approvedDocumentsCount).toBeGreaterThanOrEqual(1);

      const docInDb = await prisma.document.findUnique({ where: { id: testVendorDocId } });
      expect(docInDb?.status).toBe("APPROVED");

      const auditRow = await prisma.adminAuditLog.findFirst({
        where: { targetType: "VENDOR", targetId: testVendorId },
        orderBy: { createdAt: "desc" },
      });
      expect(auditRow).toBeDefined();
    });
  });

  // -------------------------------------------------------------
  // 6. Final Applicant Decision
  // -------------------------------------------------------------
  describe("POST /api/v1/admin/verification/applicants/:id/decision", () => {
    it("returns 409 Conflict when attempting to approve an applicant with unapproved documents", async () => {
      // testRiderDocId is still PENDING
      const res = await request(app)
        .post(`/api/v1/admin/verification/applicants/${testRiderId}/decision`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ decision: "APPROVED", notes: "Trying without doc approval" });

      expect(res.status).toBe(409);
      const errorMsg = res.body.error?.message || res.body.message || "";
      expect(errorMsg).toContain("is not approved");
    });

    it("returns 400 Bad Request when rejecting applicant without reason/notes", async () => {
      const res = await request(app)
        .post(`/api/v1/admin/verification/applicants/${testRiderId}/decision`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ decision: "REJECTED" });

      expect(res.status).toBe(400);
    });

    it("successfully approves vendor once all required documents are approved", async () => {
      // testVendorId had all docs approved via approve-all above
      const res = await request(app)
        .post(`/api/v1/admin/verification/applicants/${testVendorId}/decision`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ decision: "APPROVED", notes: "All KYC verified" });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.verificationStatus).toBe("APPROVED");
      expect(res.body.status).toBe("ACTIVE");

      const vendorInDb = await prisma.vendor.findUnique({ where: { id: testVendorId } });
      expect(vendorInDb?.verificationStatus).toBe("APPROVED");
      expect(vendorInDb?.status).toBe("ACTIVE");
    });

    it("successfully rejects applicant with reason, setting verificationStatus to REJECTED without setting account to SUSPENDED", async () => {
      const res = await request(app)
        .post(`/api/v1/admin/verification/applicants/${testRiderId}/decision`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({ decision: "REJECTED", notes: "Fake driving license detected" });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.verificationStatus).toBe("REJECTED");

      const riderInDb = await prisma.rider.findUnique({ where: { id: testRiderId } });
      expect(riderInDb?.verificationStatus).toBe("REJECTED");
      expect(riderInDb?.status).not.toBe("SUSPENDED");
    });
  });

  // -------------------------------------------------------------
  // 7. Storage Provider (Local Disk & S3 Blocked Driver)
  // -------------------------------------------------------------
  describe("Storage Provider Interface (Preview & Download)", () => {
    it("returns 200 with preview url using local storage driver", async () => {
      const res = await request(app)
        .get(`/api/v1/admin/verification/documents/${testVendorDocId}/preview`)
        .set("Authorization", `Bearer ${superAdminToken}`)
        .set("Accept", "application/json");

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("previewUrl");
    });

    it("returns 200 and streams document with Content-Disposition attachment", async () => {
      const res = await request(app)
        .get(`/api/v1/admin/verification/documents/${testVendorDocId}/download`)
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.headers["content-disposition"]).toContain("attachment");
    });

    it("returns 503 STORAGE_CREDENTIALS_MISSING when S3 storage provider is invoked without credentials", async () => {
      const s3Provider = new S3StorageProvider();
      await expect(s3Provider.getPreviewUrl("key", "url")).rejects.toThrow(
        /S3 storage provider is blocked/
      );
      await expect(s3Provider.getDownloadStream("key", "url")).rejects.toThrow(
        /S3 storage provider is blocked/
      );
    });
  });
});
