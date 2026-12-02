import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { PrescriptionRepository } from "../repositories/prescription.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { serialize } from "../utils/serialize.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRESCRIPTION_UPLOAD_DIR = path.resolve(__dirname, "../../uploads/prescriptions");
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const LOCAL_FILE_URL_PREFIX = "/api/v1/prescriptions/files/";
const MIME_BY_EXT = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  pdf: "application/pdf",
};

function hasValidMagicBytes(buffer, ext) {
  if (buffer.length < 4) return false;
  if (ext === "pdf") {
    return buffer.subarray(0, 4).toString("ascii") === "%PDF";
  }
  if (ext === "png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (ext === "jpg" || ext === "jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  return false;
}

export class PrescriptionService {
  constructor() {
    this.prescriptionRepo = new PrescriptionRepository();
  }

  async getPrescriptions(userId) {
    const list = await this.prescriptionRepo.findAll(userId);
    return serialize(list);
  }

  async getPrescriptionById(userId, id) {
    const prescription = await this.prescriptionRepo.findById(id, userId);
    if (!prescription) {
      throw new ApiError(404, "Prescription not found", "NOT_FOUND");
    }
    return serialize(prescription);
  }

  async createPrescription(userId, data) {
    const count = await this.prescriptionRepo.countByUserId(userId);
    if (count >= 20) {
      throw new ApiError(
        400,
        "Maximum limit of 20 prescriptions per user reached. Please remove older prescriptions before adding new ones.",
        "PRESCRIPTION_LIMIT_REACHED"
      );
    }

    if (!data.fileUrl || !data.fileUrl.startsWith("https://")) {
      throw new ApiError(400, "Prescription file URL must be a valid secure HTTPS link", "INVALID_FILE_URL");
    }

    const created = await this.prescriptionRepo.create(userId, {
      fileName: data.fileName.trim(),
      fileUrl: data.fileUrl.trim(),
      fileType: data.fileType.trim().toLowerCase(),
      patientName: data.patientName ? data.patientName.trim() : null,
      doctorName: data.doctorName ? data.doctorName.trim() : null,
      notes: data.notes ? data.notes.trim() : null,
    });

    return serialize(created);
  }

  async uploadPrescription(userId, data) {
    const count = await this.prescriptionRepo.countByUserId(userId);
    if (count >= 20) {
      throw new ApiError(
        400,
        "Maximum limit of 20 prescriptions per user reached. Please remove older prescriptions before uploading new ones.",
        "PRESCRIPTION_LIMIT_REACHED"
      );
    }

    const rawFileName = data.fileName.trim();
    const extFromName = path.extname(rawFileName).replace(/^\./, "").toLowerCase();
    const fileType = (data.fileType || extFromName || "").trim().toLowerCase();
    if (!["jpg", "jpeg", "png", "pdf"].includes(fileType)) {
      throw new ApiError(
        400,
        "Unsupported file format. Allowed formats: JPG, PNG, PDF.",
        "UNSUPPORTED_FILE_TYPE"
      );
    }

    let base64Payload = data.fileDataBase64.trim();
    const dataUriMatch = /^data:([^;]+);base64,(.+)$/i.exec(base64Payload);
    if (dataUriMatch) {
      base64Payload = dataUriMatch[2];
    }

    const buffer = Buffer.from(base64Payload, "base64");
    if (!buffer || buffer.length === 0) {
      throw new ApiError(400, "Uploaded file is empty or invalid.", "INVALID_FILE_DATA");
    }
    if (buffer.length > MAX_UPLOAD_BYTES) {
      throw new ApiError(400, "Prescription file size must not exceed 10 MB.", "FILE_TOO_LARGE");
    }
    if (!hasValidMagicBytes(buffer, fileType)) {
      throw new ApiError(
        400,
        "File content does not match the allowed JPG, PNG, or PDF format.",
        "INVALID_FILE_SIGNATURE"
      );
    }

    await fs.promises.mkdir(PRESCRIPTION_UPLOAD_DIR, { recursive: true });
    const storedName = `${randomUUID()}.${fileType}`;
    const storedPath = path.join(PRESCRIPTION_UPLOAD_DIR, storedName);
    await fs.promises.writeFile(storedPath, buffer);

    try {
      const created = await this.prescriptionRepo.create(userId, {
        fileName: rawFileName,
        fileUrl: `${LOCAL_FILE_URL_PREFIX}${storedName}`,
        fileType,
        patientName: data.patientName ? data.patientName.trim() : null,
        doctorName: data.doctorName ? data.doctorName.trim() : null,
        notes: data.notes ? data.notes.trim() : null,
      });
      return serialize(created);
    } catch (err) {
      await fs.promises.unlink(storedPath).catch(() => {});
      throw err;
    }
  }

  async getPrescriptionFile(userId, id) {
    const prescription = await this.prescriptionRepo.findById(id, userId);
    if (!prescription) {
      throw new ApiError(404, "Prescription not found", "NOT_FOUND");
    }

    const fileUrl = prescription.fileUrl || "";
    if (!fileUrl.startsWith(LOCAL_FILE_URL_PREFIX)) {
      return {
        externalUrl: fileUrl,
        fileName: prescription.fileName,
        fileType: prescription.fileType,
      };
    }

    const storedName = path.basename(fileUrl.slice(LOCAL_FILE_URL_PREFIX.length));
    const resolvedPath = path.resolve(PRESCRIPTION_UPLOAD_DIR, storedName);
    if (!resolvedPath.startsWith(PRESCRIPTION_UPLOAD_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      throw new ApiError(404, "Prescription file not found on storage", "FILE_NOT_FOUND");
    }

    const ext = String(prescription.fileType || "").toLowerCase();
    return {
      filePath: resolvedPath,
      fileName: prescription.fileName || storedName,
      mimeType: MIME_BY_EXT[ext] || "application/octet-stream",
    };
  }

  async deletePrescription(userId, id) {
    const existing = await this.prescriptionRepo.findById(id, userId);
    if (!existing) {
      throw new ApiError(404, "Prescription not found", "NOT_FOUND");
    }

    await this.prescriptionRepo.delete(id, userId);

    if (existing.fileUrl && existing.fileUrl.startsWith(LOCAL_FILE_URL_PREFIX)) {
      const storedName = path.basename(existing.fileUrl.slice(LOCAL_FILE_URL_PREFIX.length));
      const resolvedPath = path.resolve(PRESCRIPTION_UPLOAD_DIR, storedName);
      if (resolvedPath.startsWith(PRESCRIPTION_UPLOAD_DIR + path.sep)) {
        await fs.promises.unlink(resolvedPath).catch(() => {});
      }
    }

    return { message: "Prescription deleted successfully" };
  }
}
