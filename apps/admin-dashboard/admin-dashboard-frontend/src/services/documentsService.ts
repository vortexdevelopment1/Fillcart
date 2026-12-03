import { adminClient } from './adminApi';

export const VENDOR_DOCUMENT_TYPES = [
  { value: 'SHOP_LICENSE', label: 'Shop License' },
  { value: 'GST_CERTIFICATE', label: 'GST Certificate' },
  { value: 'FSSAI_LICENSE', label: 'FSSAI License' },
  { value: 'PAN_CARD', label: 'PAN Card' },
  { value: 'AADHAAR_CARD', label: 'Aadhaar Card' },
  { value: 'BANK_PASSBOOK', label: 'Bank Passbook' },
  { value: 'STORE_PHOTO', label: 'Store Photo' },
  { value: 'OTHER', label: 'Other' },
] as const;

export const RIDER_DOCUMENT_TYPES = [
  { value: 'DRIVING_LICENSE', label: 'Driving License' },
  { value: 'VEHICLE_RC', label: 'Vehicle RC' },
  { value: 'AADHAAR_CARD', label: 'Aadhaar Card' },
  { value: 'PAN_CARD', label: 'PAN Card' },
  { value: 'VEHICLE_INSURANCE', label: 'Vehicle Insurance' },
  { value: 'POLICE_VERIFICATION', label: 'Police Verification' },
  { value: 'PROFILE_PHOTO', label: 'Profile Photo' },
  { value: 'OTHER', label: 'Other' },
] as const;

export const MAX_DOC_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_DOC_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

export function validateDocumentFileClient(file: File): string | null {
  if (!ALLOWED_DOC_TYPES.includes(file.type)) {
    return 'Only JPG, PNG, and PDF files are allowed.';
  }
  if (file.size > MAX_DOC_SIZE_BYTES) {
    return 'File size must be 5 MB or less.';
  }
  return null;
}

export function validateDocumentNumberClient(documentType: string, documentNumber: string): string | null {
  const num = documentNumber.trim().toUpperCase();
  if (!num) return null;

  if (documentType === 'AADHAAR_CARD' && !/^\d{12}$/.test(num)) {
    return 'Aadhaar number must be exactly 12 digits.';
  }
  if (documentType === 'PAN_CARD' && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(num)) {
    return 'PAN number must match format ABCDE1234F.';
  }
  if (documentType === 'DRIVING_LICENSE' && !/^[A-Z]{2}[0-9]{2}[0-9A-Z]{11}$/.test(num.replace(/[-\s]/g, ''))) {
    return 'Driving License number format is invalid.';
  }
  if (documentType === 'VEHICLE_RC' && !/^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{4}$/.test(num.replace(/[-\s]/g, ''))) {
    return 'Vehicle RC number format is invalid.';
  }
  if (documentType === 'FSSAI_LICENSE' && !/^\d{14}$/.test(num)) {
    return 'FSSAI license number must be exactly 14 digits.';
  }
  return null;
}

export async function uploadVerificationDocument(params: {
  entityType: 'vendor' | 'rider';
  entityId: string;
  documentType: string;
  documentNumber?: string;
  file: File;
}) {
  const formData = new FormData();
  formData.append('entityType', params.entityType);
  formData.append('entityId', params.entityId);
  formData.append('documentType', params.documentType);
  if (params.documentNumber?.trim()) {
    formData.append('documentNumber', params.documentNumber.trim());
  }
  formData.append('file', params.file);

  const response = await adminClient.post('/verification/documents/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}
