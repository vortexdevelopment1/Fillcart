import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useVerification } from '../context/VerificationContext';
import { VerificationStatus } from '../data/verification';
import { SummaryPieCard } from '../components/verification/SummaryPieCard';
import { VerificationToolbar } from '../components/verification/VerificationToolbar';
import { ApplicantRow } from '../components/verification/ApplicantRow';
import { ReviewDrawer } from '../components/verification/ReviewDrawer';
import { Toast } from '../components/verification/Toast';
import { ArrowLeft, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Upload } from 'lucide-react';
import { UploadDocumentModal } from '../components/verification/UploadDocumentModal';
import { CustomSelect } from '../components/common/CustomSelect';

export const DocumentVerificationPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const {
    applicants,
    stats,
    totalApplicants,
    loadApplicants,
    selectedApplicant,
    setSelectedApplicant,
    toastMessage,
    approveDocument,
    rejectDocument,
    approveAllDocuments,
    approveApplication,
    rejectApplication,
    requestReupload,
    updateVehicleType,
    approveVerificationStep,
  } = useVerification();

  // Tab filter: All | Riders | Vendors
  const [activeTab, setActiveTab] = useState<'All' | 'Riders' | 'Vendors'>('All');

  // Search filter: name or city
  const [searchQuery, setSearchQuery] = useState('');

  // Status filter: All | Pending | Approved | Rejected | Reupload
  const [statusFilter, setStatusFilter] = useState<'All' | VerificationStatus>('All');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [loadError, setLoadError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  // Reset to first page when any filter or page size changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery, statusFilter, pageSize]);

  const typeParam = searchParams.get('type') || searchParams.get('tab');
  const targetId = searchParams.get('id') || searchParams.get('openAppId');

  // Back link metadata
  const backRoute = typeParam?.toLowerCase().startsWith('rider')
    ? { path: '/riders', label: 'Back to Riders' }
    : typeParam?.toLowerCase().startsWith('vendor')
    ? { path: '/vendors', label: 'Back to Vendors' }
    : null;

  // Sync tab and open target from URL parameters
  useEffect(() => {
    if (typeParam) {
      if (typeParam.toLowerCase().startsWith('vendor')) {
        setActiveTab('Vendors');
      } else if (typeParam.toLowerCase().startsWith('rider')) {
        setActiveTab('Riders');
      }
    }

    if (targetId) {
      const match = applicants.find(
        (a) => a.id === targetId || a.entityId === targetId || a.id === `app-${targetId}`
      );
      if (match) {
        setSelectedApplicant(match);
      }
    }
  }, [typeParam, targetId, applicants, setSelectedApplicant]);

  const [totalPages, setTotalPages] = useState(1);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setIsLoading(true);
      setLoadError(false);
      loadApplicants({
        search: searchQuery,
        type: activeTab,
        status: statusFilter,
        page: currentPage,
        limit: pageSize,
      })
        .then((result) => {
          if (active) setTotalPages(Math.max(1, result.totalPages));
        })
        .catch(() => {
          if (active) setLoadError(true);
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    }, searchQuery.trim() ? 250 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [activeTab, currentPage, loadApplicants, pageSize, retryAttempt, searchQuery, statusFilter]);

  // API filtering and pagination cover the complete server-side applicant list.
  const totalFiltered = totalApplicants;
  const startItem = totalFiltered === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalFiltered);

  const goToPage = (page: number) => {
    const target = Math.max(1, Math.min(totalPages, page));
    setCurrentPage(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

      {/* C) APPLICANT LIST = CARD ROWS */}
      <div className="flex justify-end mb-2.5">
        <button
          type="button"
          onClick={() => setIsUploadOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-white text-xs font-sans font-medium hover:opacity-90 transition-opacity shadow-xs"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload Document</span>
        </button>
      </div>
      <div className="flex flex-col gap-2.5 w-full">
        {loadError ? (
          <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-center text-ink/55 text-[13px] font-sans bg-white rounded-[20px] border border-black/[0.06]">
            <span>Could not load applications</span>
            <button
              type="button"
              onClick={() => setRetryAttempt((attempt) => attempt + 1)}
              className="px-4 py-2 rounded-full bg-primary text-white text-xs font-medium hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-secondary"
            >
              Retry
            </button>
          </div>
        ) : isLoading ? (
          <div className="w-full py-16 text-center text-ink/55 text-[13px] font-sans bg-white rounded-[20px] border border-black/[0.06]">
            Loading applications…
          </div>
        ) : applicants.length > 0 ? (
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

      {/* D) PAGINATION FOOTER */}
      {!loadError && totalFiltered > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 pb-2 px-1">
          <div className="text-xs font-sans text-ink/60">
            Showing <strong className="text-ink font-semibold">{startItem}-{endItem}</strong> of <strong className="text-ink font-semibold">{totalFiltered}</strong> applications
          </div>

          <div className="flex items-center gap-2">
            {/* Page Size Selector */}
            <div className="w-28 flex-shrink-0">
              <CustomSelect
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="w-full text-xs py-1.5 px-3 rounded-full border border-primary/10 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value={8}>8 / page</option>
                <option value={16}>16 / page</option>
                <option value={24}>24 / page</option>
              </CustomSelect>
            </div>

            {/* « First Button */}
            <button
              type="button"
              onClick={() => goToPage(1)}
              disabled={currentPage === 1}
              title="First page"
              aria-label="First page"
              className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center bg-white border border-primary/10 text-[12px] font-sans text-ink hover:bg-neutral focus:ring-2 focus:ring-primary focus:outline-none transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-white"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>

            {/* < Previous Button */}
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1}
              title="Previous page"
              aria-label="Previous page"
              className="flex w-8 h-8 rounded-full items-center justify-center bg-white border border-primary/10 text-[12px] font-sans text-ink hover:bg-neutral focus:ring-2 focus:ring-primary focus:outline-none transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-white"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {/* Current Page Pill in Center */}
            <span className="w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-sans bg-primary text-white font-medium shadow-xs select-none">
              {currentPage}
            </span>

            {/* Next > Button */}
            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              title="Next page"
              aria-label="Next page"
              className="flex w-8 h-8 rounded-full items-center justify-center bg-white border border-primary/10 text-[12px] font-sans text-ink hover:bg-neutral focus:ring-2 focus:ring-primary focus:outline-none transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-white"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Last » Button */}
            <button
              type="button"
              onClick={() => goToPage(totalPages)}
              disabled={currentPage === totalPages}
              title="Last page"
              aria-label="Last page"
              className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center bg-white border border-primary/10 text-[12px] font-sans text-ink hover:bg-neutral focus:ring-2 focus:ring-primary focus:outline-none transition-colors disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-white"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Review Drawer / Modal */}
      <ReviewDrawer
        isOpen={Boolean(selectedApplicant)}
        applicant={selectedApplicant}
        onClose={() => setSelectedApplicant(null)}
        onApproveDoc={approveDocument}
        onRejectDoc={rejectDocument}
        onApproveAll={approveAllDocuments}
        onRequestReupload={requestReupload}
        onRejectApplication={rejectApplication}
        onApproveApplication={approveApplication}
        onApproveStep={approveVerificationStep}
        onUpdateVehicleType={updateVehicleType}
      />

      {/* Black Toast Notification (2.2s duration) */}
      <Toast message={toastMessage} />

      <UploadDocumentModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onSuccess={() => setRetryAttempt((a) => a + 1)}
      />
    </div>
  );
};
