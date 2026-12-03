import crypto from "crypto";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { AppError } from "../errors/app-error.js";
import { ERROR_CODES } from "../constants/error-codes.js";

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedMimeType = "image/jpeg" | "image/png" | "application/pdf";

/**
 * Validates file buffer using magic bytes (not just MIME/extension).
 * Returns the detected canonical MIME type and extension, or throws AppError.
 */
export function validateDocumentBuffer(buffer: Buffer): { mimeType: AllowedMimeType; ext: string } {
  if (!buffer || buffer.length === 0) {
    throw new AppError("Uploaded file is empty.", 400, ERROR_CODES.VALIDATION_ERROR);
  }
  if (buffer.length > MAX_DOCUMENT_BYTES) {
    throw new AppError("File size exceeds 5 MB limit.", 400, ERROR_CODES.VALIDATION_ERROR);
  }

  // JPEG: FF D8 FF
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: "image/jpeg", ext: "jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: "image/png", ext: "png" };
  }

  // PDF: %PDF- (25 50 44 46 2D)
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return { mimeType: "application/pdf", ext: "pdf" };
  }

  throw new AppError(
    "Invalid file content. Only JPG, PNG, and PDF files are allowed.",
    400,
    ERROR_CODES.VALIDATION_ERROR
  );
}

export class StorageService {
  private getClient(): { client: S3Client; bucket: string } {
    const bucket = process.env.STORAGE_BUCKET?.trim();
    const region = process.env.STORAGE_REGION?.trim() || "auto";
    const endpoint = process.env.STORAGE_ENDPOINT?.trim();
    const accessKeyId = process.env.STORAGE_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.STORAGE_SECRET_ACCESS_KEY?.trim();

    if (!bucket || !accessKeyId || !secretAccessKey) {
      throw new AppError(
        "Object storage is not configured. Please set STORAGE_BUCKET, STORAGE_ACCESS_KEY_ID, and STORAGE_SECRET_ACCESS_KEY.",
        503,
        ERROR_CODES.STORAGE_CREDENTIALS_MISSING
      );
    }

    const client = new S3Client({
      region,
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      credentials: { accessKeyId, secretAccessKey },
    });

    return { client, bucket };
  }

  async uploadPrivateDocument(params: {
    entityType: "vendor" | "rider";
    entityId: string;
    documentType: string;
    buffer: Buffer;
  }): Promise<{ storageKey: string; mimeType: AllowedMimeType; sizeBytes: number }> {
    const { mimeType, ext } = validateDocumentBuffer(params.buffer);
    const { client, bucket } = this.getClient();

    const safeDocType = params.documentType.toLowerCase().replace(/[^a-z0-9_-]/g, "_");
    const storageKey = `kyc-documents/${params.entityType}/${params.entityId}/${safeDocType}-${crypto.randomUUID()}.${ext}`;

    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: storageKey,
        Body: params.buffer,
        ContentType: mimeType,
      })
    );

    return {
      storageKey,
      mimeType,
      sizeBytes: params.buffer.length,
    };
  }

  async getSignedDocumentUrl(storageKey: string, expiresInSeconds = 900): Promise<string> {
    const { client, bucket } = this.getClient();
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: storageKey,
    });
    return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
  }
}

export const storageService = new StorageService();
