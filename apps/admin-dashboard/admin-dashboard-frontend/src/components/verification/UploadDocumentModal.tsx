import React, { useState } from 'react';
import { X, Upload, Loader2 } from 'lucide-react';
import {
  VENDOR_DOCUMENT_TYPES,
  RIDER_DOCUMENT_TYPES,
  validateDocumentFileClient,
  validateDocumentNumberClient,
  uploadVerificationDocument,
} from '../../services/documentsService';

interface UploadDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const UploadDocumentModal: React.FC<UploadDocumentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [entityType, setEntityType] = useState<'vendor' | 'rider'>('vendor');
  const [entityId, setEntityId] = useState('');
  const [documentType, setDocumentType] = useState<string>(VENDOR_DOCUMENT_TYPES[0].value);
  const [documentNumber, setDocumentNumber] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const docTypes = entityType === 'vendor' ? VENDOR_DOCUMENT_TYPES : RIDER_DOCUMENT_TYPES;

  const handleEntityTypeChange = (nextType: 'vendor' | 'rider') => {
    setEntityType(nextType);
    const nextList = nextType === 'vendor' ? VENDOR_DOCUMENT_TYPES : RIDER_DOCUMENT_TYPES;
    setDocumentType(nextList[0].value);
    setError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] || null;
    if (!selected) {
      setFile(null);
      return;
    }
    const fileErr = validateDocumentFileClient(selected);
    if (fileErr) {
      setError(fileErr);
      setFile(null);
      return;
    }
    setError(null);
    setFile(selected);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!entityId.trim()) {
      setError('Please enter a valid Vendor or Rider ID.');
      return;
    }
    const numErr = validateDocumentNumberClient(documentType, documentNumber);
    if (numErr) {
      setError(numErr);
      return;
    }
    if (!file) {
      setError('Please select a JPG, PNG, or PDF file (max 5 MB).');
      return;
    }

    setSubmitting(true);
    try {
      await uploadVerificationDocument({
        entityType,
        entityId: entityId.trim(),
        documentType,
        documentNumber: documentNumber.trim() || undefined,
        file,
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } }; message?: string })?.response?.data?.error
          ?.message ||
        (err as { message?: string })?.message ||
        'Failed to upload document.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl border border-primary/10">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading text-lg text-ink">Upload Document</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-full hover:bg-neutral text-ink/60"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink/75 mb-1">Partner Type</label>
            <div className="grid grid-cols-2 gap-2">
              {(['vendor', 'rider'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleEntityTypeChange(type)}
                  className={`py-2 rounded-xl text-xs font-medium border transition-colors ${
                    entityType === type
                      ? 'bg-primary text-white border-primary'
                      : 'bg-white text-ink border-primary/15 hover:bg-neutral'
                  }`}
                >
                  {type === 'vendor' ? 'Vendor' : 'Rider'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink/75 mb-1">
              {entityType === 'vendor' ? 'Vendor ID (UUID)' : 'Rider ID (UUID)'}
            </label>
            <input
              type="text"
              value={entityId}
              onChange={(e) => setEntityId(e.target.value)}
              placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
              className="w-full px-3 py-2 rounded-xl border border-primary/15 text-xs focus:outline-none focus:ring-2 focus:ring-secondary"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink/75 mb-1">Document Type</label>
            <select
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-primary/15 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-secondary"
            >
              {docTypes.map((dt) => (
                <option key={dt.value} value={dt.value}>
                  {dt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink/75 mb-1">
              Document Number <span className="text-ink/40">(Optional)</span>
            </label>
            <input
              type="text"
              value={documentNumber}
              onChange={(e) => setDocumentNumber(e.target.value)}
              placeholder="e.g. PAN / Aadhaar / FSSAI / DL / RC"
              className="w-full px-3 py-2 rounded-xl border border-primary/15 text-xs focus:outline-none focus:ring-2 focus:ring-secondary"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-ink/75 mb-1">
              File (JPG, PNG, PDF — max 5 MB)
            </label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
              onChange={handleFileChange}
              className="w-full text-xs text-ink/75 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-medium file:bg-neutral file:text-primary hover:file:bg-primary/10"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-full border border-primary/15 text-xs font-medium text-ink hover:bg-neutral"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-full bg-primary text-white text-xs font-medium flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>{submitting ? 'Uploading...' : 'Upload Document'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
