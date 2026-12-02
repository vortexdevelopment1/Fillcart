import { PrescriptionService } from "../services/prescription.service.js";

const prescriptionService = new PrescriptionService();

export async function getPrescriptions(req, res, next) {
  try {
    const prescriptions = await prescriptionService.getPrescriptions(req.user.id);
    return res.status(200).json({
      success: true,
      data: prescriptions,
    });
  } catch (err) {
    next(err);
  }
}

export async function getPrescriptionById(req, res, next) {
  try {
    const prescription = await prescriptionService.getPrescriptionById(
      req.user.id,
      req.params.id
    );
    return res.status(200).json({
      success: true,
      data: prescription,
    });
  } catch (err) {
    next(err);
  }
}

export async function createPrescription(req, res, next) {
  try {
    const prescription = await prescriptionService.createPrescription(
      req.user.id,
      req.body
    );
    return res.status(201).json({
      success: true,
      data: prescription,
    });
  } catch (err) {
    next(err);
  }
}

export async function uploadPrescription(req, res, next) {
  try {
    const prescription = await prescriptionService.uploadPrescription(
      req.user.id,
      req.body
    );
    return res.status(201).json({
      success: true,
      data: prescription,
    });
  } catch (err) {
    next(err);
  }
}

export async function downloadPrescriptionFile(req, res, next) {
  try {
    const fileInfo = await prescriptionService.getPrescriptionFile(
      req.user.id,
      req.params.id
    );
    if (fileInfo.externalUrl) {
      return res.redirect(fileInfo.externalUrl);
    }
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", fileInfo.mimeType);
    const safeName = String(fileInfo.fileName || "prescription").replace(/["\r\n]/g, "");
    res.setHeader("Content-Disposition", `inline; filename="${safeName}"`);
    return res.sendFile(fileInfo.filePath);
  } catch (err) {
    next(err);
  }
}

export async function deletePrescription(req, res, next) {
  try {
    const result = await prescriptionService.deletePrescription(
      req.user.id,
      req.params.id
    );
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
