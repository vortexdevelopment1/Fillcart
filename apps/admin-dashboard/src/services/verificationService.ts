import { adminClient, parseApiError } from './adminApi';
import {
  Applicant,
  VerificationDocument,
  VerificationStatus,
  DocumentStatus,
  RequirementType,
  VerificationTimelineItem,
} from '../data/verification';

export interface VerificationStatsSummary {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  reuploadRequested?: number;
}

export interface GetApplicantsParams {
  search?: string;
  type?: 'All' | 'Riders' | 'Vendors' | 'VENDOR' | 'RIDER';
  status?: string;
  page?: number;
  limit?: number;
}

export function mapBackendDocStatusToFrontend(status: string): DocumentStatus {
  switch (status?.toUpperCase()) {
    case 'APPROVED':
      return 'Approved';
    case 'REJECTED':
      return 'Rejected';
    default:
      return 'Pending';
  }
}

export function mapBackendApplicantStatusToFrontend(status: string): VerificationStatus {
  switch (status?.toUpperCase()) {
    case 'APPROVED':
      return 'Approved';
    case 'REJECTED':
      return 'Rejected';
    case 'REUPLOAD_REQUESTED':
      return 'Reupload';
    default:
      return 'Pending';
  }
}

export function mapBackendApplicantToFrontend(backendApp: any): Applicant {
  const isVendor =
    backendApp.entityType === 'VENDOR' ||
    backendApp.type === 'Vendor' ||
    backendApp.applicantType === 'VENDOR';

  const name =
    backendApp.name ||
    backendApp.applicantName ||
    (isVendor
      ? backendApp.vendor?.businessName || backendApp.vendor?.ownerName || 'Vendor Applicant'
      : backendApp.rider?.fullName || 'Rider Applicant');

  const nameParts = name.trim().split(/\s+/);
  const initials =
    backendApp.initials ||
    (nameParts.length > 1
      ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase());

  const documents: VerificationDocument[] = (backendApp.documents || []).map((doc: any) => {
    const docTypeName = doc.name || doc.documentType?.name || doc.documentType || 'Official Document';
    const reqRaw = doc.requirement || doc.documentType?.requirementLevel || 'REQUIRED';
    let requirement: RequirementType = 'Required';
    if (typeof reqRaw === 'string') {
      if (reqRaw.toUpperCase() === 'OPTIONAL') requirement = 'Optional';
      else if (reqRaw.toUpperCase() === 'CONDITIONAL') requirement = 'Conditional';
      else requirement = 'Required';
    }

    return {
      id: doc.id,
      name: docTypeName,
      purpose:
        doc.purpose ||
        doc.documentType?.purpose ||
        (isVendor ? 'Business verification' : 'Identity verification'),
      requirement,
      status: mapBackendDocStatusToFrontend(doc.status),
      rejectReason: doc.rejectReason || undefined,
      rejectRemarks: doc.rejectRemarks || undefined,
      isNotApplicable: Boolean(doc.isNotApplicable),
      hint:
        doc.documentCode === 'GST_CERTIFICATE' || doc.documentType?.code === 'GST_CERTIFICATE'
          ? 'GST certificate verification'
          : undefined,
    };
  });

  const timeline: VerificationTimelineItem[] = [];
  if (Array.isArray(backendApp.timeline) && backendApp.timeline.length > 0) {
    timeline.push(...backendApp.timeline);
  } else {
    if (backendApp.submittedAt) {
      timeline.push({
        id: `tl-sub-${backendApp.id}`,
        text: 'Application submitted for review',
        timestamp: new Date(backendApp.submittedAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
      });
    }

    if (backendApp.reviewedAt) {
      timeline.push({
        id: `tl-rev-${backendApp.id}`,
        text: `Status updated to ${backendApp.status}${backendApp.reviewerNotes ? `: ${backendApp.reviewerNotes}` : ''}`,
        timestamp: new Date(backendApp.reviewedAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
      });
    }
  }

  return {
    id: backendApp.id,
    entityId: backendApp.entityId || (isVendor ? backendApp.vendor?.id : backendApp.rider?.id) || backendApp.id,
    name,
    initials,
    type: isVendor ? 'Vendor' : 'Rider',
    businessCategory: backendApp.businessCategory || backendApp.vendor?.businessCategory || undefined,
    vehicleType: !isVendor ? backendApp.vehicleType || backendApp.rider?.vehicleType || 'Motorcycle' : undefined,
    vehicleNumber: backendApp.vehicleNumber || undefined,
    city: backendApp.city || (isVendor ? backendApp.vendor?.city || '' : backendApp.rider?.city || ''),
    phone: backendApp.phone || (isVendor ? backendApp.vendor?.phone || '' : backendApp.rider?.phone || ''),
    email: backendApp.email || (isVendor ? backendApp.vendor?.email || '' : backendApp.rider?.email || ''),
    submittedAt: backendApp.submittedAt
      ? new Date(backendApp.submittedAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : 'Recently',
    status: mapBackendApplicantStatusToFrontend(backendApp.status || backendApp.verificationStatus),
    stepApproved: (backendApp.status || backendApp.verificationStatus) === 'APPROVED',
    documents,
    timeline,
  };
}

export const verificationService = {
  async getApplicants(params?: GetApplicantsParams): Promise<{
    applicants: Applicant[];
    stats: VerificationStatsSummary;
    total: number;
    page: number;
    totalPages: number;
  }> {
    try {
      const queryParams: Record<string, any> = {
        page: params?.page || 1,
        limit: params?.limit || 50,
      };

      if (params?.search?.trim()) {
        queryParams.search = params.search.trim();
      }

      if (params?.type && params.type !== 'All') {
        queryParams.type = params.type.toUpperCase().startsWith('RIDER') ? 'RIDER' : 'VENDOR';
      }

      if (params?.status && params.status !== 'All') {
        const s = params.status.toUpperCase();
        if (s === 'REUPLOAD') {
          queryParams.status = 'REUPLOAD_REQUESTED';
        } else {
          queryParams.status = s;
        }
      }

      const res = await adminClient.get('/verification/applicants', { params: queryParams });
      const payload = res.data?.data || res.data;
      const rawItems = payload?.items || payload?.applicants || [];
      const statsRaw = payload?.stats || {};

      const applicants = rawItems.map(mapBackendApplicantToFrontend);
      const stats: VerificationStatsSummary = {
        total: Number(statsRaw.total || 0),
        pending: Number(statsRaw.pending || 0),
        approved: Number(statsRaw.approved || 0),
        rejected: Number(statsRaw.rejected || 0),
        reuploadRequested: Number(statsRaw.reuploadRequested || 0),
      };

      return {
        applicants,
        stats,
        total: payload?.total || applicants.length,
        page: payload?.page || 1,
        totalPages: payload?.totalPages || 1,
      };
    } catch (err) {
      throw parseApiError(err);
    }
  },

  async getStats(): Promise<VerificationStatsSummary> {
    try {
      const res = await adminClient.get('/verification/applicants/stats');
      const data = res.data?.data || res.data;
      return {
        total: Number(data?.total || 0),
        pending: Number(data?.pending || 0),
        approved: Number(data?.approved || 0),
        rejected: Number(data?.rejected || 0),
        reuploadRequested: Number(data?.reuploadRequested || 0),
      };
    } catch (err) {
      throw parseApiError(err);
    }
  },

  async getApplicant(id: string): Promise<Applicant> {
    try {
      const res = await adminClient.get(`/verification/applicants/${id}`);
      const raw = res.data?.data?.applicant || res.data?.applicant || res.data?.data || res.data;
      return mapBackendApplicantToFrontend(raw);
    } catch (err) {
      throw parseApiError(err);
    }
  },

  async reviewDocument(docId: string, payload: {
    status: 'APPROVED' | 'REJECTED' | 'REUPLOAD_REQUESTED';
    reason?: string;
    rejectionReason?: string;
    remarks?: string;
  }): Promise<void> {
    try {
      await adminClient.patch(`/verification/documents/${docId}/review`, {
        status: payload.status,
        reason: payload.reason || payload.rejectionReason,
        remarks: payload.remarks,
      });
    } catch (err) {
      throw parseApiError(err);
    }
  },

  async requestReupload(docId: string, reason: string, remarks?: string): Promise<void> {
    try {
      await adminClient.post(`/verification/documents/${docId}/request-reupload`, {
        reason: reason || 'Please upload a clearer image or valid copy of this document.',
        remarks,
      });
    } catch (err) {
      throw parseApiError(err);
    }
  },

  async approveAllDocuments(applicantId: string, remarks?: string): Promise<void> {
    try {
      const cleanId = applicantId.replace(/^app-(v|r)-/, '').replace(/^app-/, '');
      await adminClient.post(`/verification/applicants/${cleanId}/approve-all`, {
        notes: remarks || 'Approved via approve-all',
      });
    } catch (err) {
      throw parseApiError(err);
    }
  },

  async makeDecision(applicantId: string, payload: {
    decision: 'APPROVE' | 'REJECT' | 'APPROVED' | 'REJECTED';
    reason?: string;
    remarks?: string;
    notes?: string;
  }): Promise<void> {
    try {
      const cleanId = applicantId.replace(/^app-(v|r)-/, '').replace(/^app-/, '');
      const decisionEnum = payload.decision === 'APPROVE' || payload.decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
      const notes = payload.notes || payload.reason || payload.remarks || (decisionEnum === 'REJECTED' ? 'Verification rejected by reviewer' : 'Approved by reviewer');
      await adminClient.post(`/verification/applicants/${cleanId}/decision`, {
        decision: decisionEnum,
        notes,
      });
    } catch (err) {
      throw parseApiError(err);
    }
  },

  async getDocumentPreview(docId: string): Promise<{ url?: string; content?: string }> {
    try {
      const res = await adminClient.get(`/verification/documents/${docId}/preview`);
      return res.data?.data || res.data;
    } catch (err) {
      throw parseApiError(err);
    }
  },
};
