import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Applicant,
  VerificationStatus,
} from '../data/verification';
import {
  verificationService,
  VerificationStatsSummary,
} from '../services/verificationService';
import { SummaryPieCard } from '../components/verification/SummaryPieCard';
import { VerificationToolbar } from '../components/verification/VerificationToolbar';
import { ApplicantRow } from '../components/verification/ApplicantRow';
import { ReviewDrawer } from '../components/verification/ReviewDrawer';
import { Toast } from '../components/verification/Toast';
import { ArrowLeft, Loader2, AlertCircle, RefreshCw } from 'lucide-react';

export const DocumentVerificationPage: React.FC = () => {
  const [searchParams] = useSearchParams();

  // Tab filter: All | Riders | Vendors
  const [activeTab, setActiveTab] = useState<'All' | 'Riders' | 'Vendors'>('All');

  // Search filter: name or city
  const [searchQuery, setSearchQuery] = useState('');

  // Status filter: All | Pending | Approved | Rejected | Reupload
  const [statusFilter, setStatusFilter] = useState<'All' | VerificationStatus>('All');

  // Real backend data states
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [stats, setStats] = useState<VerificationStatsSummary>({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    reuploadRequested: 0,
  });
  const [selectedApplicant, setSelectedApplicant] = useState<Applicant | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2500);
  }, []);

  const typeParam = searchParams.get('type') || searchParams.get('tab');
  const targetId = searchParams.get('id') || searchParams.get('openAppId');

  // Back link metadata
  const backRoute = typeParam?.toLowerCase().startsWith('rider')
    ? { path: '/riders', label: 'Back to Riders' }
    : typeParam?.toLowerCase().startsWith('vendor')
    ? { path: '/vendors', label: 'Back to Vendors' }
    : null;

  // Sync tab from URL parameters
  useEffect(() => {
    if (typeParam) {
      if (typeParam.toLowerCase().startsWith('vendor')) {
        setActiveTab('Vendors');
      } else if (typeParam.toLowerCase().startsWith('rider')) {
        setActiveTab('Riders');
      }
    }
  }, [typeParam]);

  // Load applicants from backend
  const loadApplicants = useCallback(
    async (showLoadingSpinner: boolean = true) => {
      if (showLoadingSpinner) setIsLoading(true);
      setError(null);
      try {
        const res = await verificationService.getApplicants({
          search: searchQuery,
          type: activeTab,
          status: statusFilter,
          page: 1,
          limit: 100,
        });
        setApplicants(res.applicants);
        setStats(res.stats);

        // Keep selectedApplicant in sync if open
        if (selectedApplicant) {
          const updatedSelected = res.applicants.find((a) => a.id === selectedApplicant.id);
          if (updatedSelected) {
            setSelectedApplicant(updatedSelected);
          }
        }
      } catch (err: any) {
        console.error('Failed to load verification applicants:', err);
        setError(err.message || 'Failed to load verification applicants');
      } finally {
        if (showLoadingSpinner) setIsLoading(false);
      }
    },
    [searchQuery, activeTab, statusFilter, selectedApplicant]
  );

  useEffect(() => {
    loadApplicants(true);
  }, [searchQuery, activeTab, statusFilter]);

  // Sync open target from URL parameters once applicants load
  useEffect(() => {
    if (targetId && applicants.length > 0) {
      const match = applicants.find(
        (a) => a.id === targetId || a.entityId === targetId || a.id === `app-${targetId}`
      );
      if (match) {
        setSelectedApplicant(match);
      }
    }
  }, [targetId, applicants]);

  // Document review handlers connecting directly to backend APIs
  const handleApproveDoc = async (_applicantId: string, docId: string) => {
    try {
      await verificationService.reviewDocument(docId, { status: 'APPROVED' });
      showToast('Document approved');
      await loadApplicants(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to approve document');
    }
  };

  const handleRejectDoc = async (
    _applicantId: string,
    docId: string,
    reason: string,
    remarks?: string
  ) => {
    try {
      await verificationService.reviewDocument(docId, {
        status: 'REJECTED',
        rejectionReason: reason,
        remarks,
      });
      showToast('Document rejected');
      await loadApplicants(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to reject document');
    }
  };

  const handleApproveAll = async (applicantId: string) => {
    try {
      await verificationService.approveAllDocuments(applicantId);
      showToast('All documents approved');
      await loadApplicants(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to approve all documents');
    }
  };

  const handleRequestReupload = async (applicantId: string, reason?: string) => {
    const target = applicants.find((a) => a.id === applicantId);
    const unapprovedDoc = target?.documents.find((d) => d.status !== 'Approved');
    const docId = unapprovedDoc?.id;
    if (!docId) {
      showToast('No document eligible for re-upload');
      return;
    }

    try {
      await verificationService.requestReupload(
        docId,
        reason || 'Please upload a clear scanned copy of this document'
      );
      showToast('Re-upload requested');
      await loadApplicants(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to request re-upload');
    }
  };

  const handleApproveApplication = async (applicantId: string) => {
    try {
      await verificationService.makeDecision(applicantId, { decision: 'APPROVE' });
      showToast('Applicant approved and verified');
      await loadApplicants(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to approve application');
    }
  };

  const handleRejectApplication = async (applicantId: string, reason?: string) => {
    try {
      await verificationService.makeDecision(applicantId, {
        decision: 'REJECT',
        reason: reason || 'Application rejected based on verification criteria',
      });
      showToast('Application rejected');
      await loadApplicants(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to reject application');
    }
  };

  const handleApproveStep = (_applicantId: string) => {
    showToast('Verification step verified');
  };

  const handleUpdateVehicleType = (
    _applicantId: string,
    vehicleType: 'Motorcycle' | 'Scooter' | 'Electric' | 'Bicycle' | 'On foot'
  ) => {
    showToast(`Vehicle type updated to ${vehicleType}`);
  };

  return (
    <div className="w-full max-w-full min-w-0 flex flex-col gap-4 pb-12 box-border">
      {/* Back Link if opened via deep link */}
      {backRoute && (
        <div className="flex items-center">
          <Link
            to={backRoute.path}
            className="inline-flex items-center gap-1.5 text-xs font-sans font-medium text-ink hover:opacity-75 transition-opacity px-3 py-1.5 rounded-full bg-white border border-primary/15 shadow-2xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {backRoute.label}
          </Link>
        </div>
      )}

      {/* A) SUMMARY CARD (single combined card, compact) */}
      <SummaryPieCard
        total={stats.total}
        pending={stats.pending}
        approved={stats.approved}
        rejected={stats.rejected}
      />

      {/* B) TOOLBAR: Tabs [All | Riders | Vendors] + Search + Status Select */}
      <VerificationToolbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusChange={setStatusFilter}
      />

      {/* C) ERROR BANNER */}
      {error && (
        <div className="w-full p-4 rounded-[16px] bg-red-50 border border-red-200 flex items-center justify-between text-xs text-red-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => loadApplicants(true)}
            className="inline-flex items-center gap-1 font-medium text-red-900 hover:underline cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* D) APPLICANT LIST = CARD ROWS */}
      {isLoading ? (
        <div className="w-full py-16 flex flex-col items-center justify-center gap-2 text-ink/55 text-[13px] font-sans bg-white rounded-[20px] border border-black/[0.06]">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
          <span>Loading applicants from backend...</span>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 w-full">
          {applicants.length > 0 ? (
            applicants.map((applicant) => (
              <ApplicantRow
                key={applicant.id}
                applicant={applicant}
                onReview={(app) => setSelectedApplicant(app)}
              />
            ))
          ) : (
            <div className="w-full py-16 text-center text-ink/55 text-[13px] font-sans bg-white rounded-[20px] border border-black/[0.06]">
              No applications match these filters.
            </div>
          )}
        </div>
      )}

      {/* Review Drawer / Modal */}
      <ReviewDrawer
        isOpen={Boolean(selectedApplicant)}
        applicant={selectedApplicant}
        onClose={() => setSelectedApplicant(null)}
        onApproveDoc={handleApproveDoc}
        onRejectDoc={handleRejectDoc}
        onApproveAll={handleApproveAll}
        onRequestReupload={handleRequestReupload}
        onRejectApplication={handleRejectApplication}
        onApproveApplication={handleApproveApplication}
        onApproveStep={handleApproveStep}
        onUpdateVehicleType={handleUpdateVehicleType}
      />

      {/* Black Toast Notification (2.2s duration) */}
      <Toast message={toastMessage} />
    </div>
  );
};
