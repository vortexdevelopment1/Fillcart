import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useVerification } from '../context/VerificationContext';
import { ManagementRider, RiderDeliveryRecord, TimelineEvent } from '../data/mockManagementData';
import { ridersService } from '../services/ridersService';
import { PersonFormModal } from '../components/management/PersonFormModal';
import { ConfirmActionModal, ActionType } from '../components/management/ConfirmActionModal';
import { Lightbox } from '../components/verification/Lightbox';
import {
  ArrowLeft,
  ExternalLink,
  Edit2,
  Eye,
  Bike,
  Phone,
  Mail,
  MapPin,
  Calendar,
  FileText,
  CreditCard,
  Star,
  Clock,
  Shield,
  UserCheck,
  CheckCircle2,
  TrendingUp,
  Download,
} from 'lucide-react';

const VALID_TABS = ['overview', 'vehicle', 'documents', 'deliveries', 'payouts', 'activity'] as const;
type TabType = typeof VALID_TABS[number];

export const RiderDetailPage: React.FC = () => {
  const { riderId } = useParams<{ riderId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabListRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const { showToast } = useVerification();

  // ──────────── REAL BACKEND STATE ────────────
  const [rider, setRider] = useState<ManagementRider | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tab specific data
  const [vehicle, setVehicle] = useState<any>(null);
  const [vehicleLoading, setVehicleLoading] = useState(false);

  const [documents, setDocuments] = useState<any[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);

  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [deliveriesLoading, setDeliveriesLoading] = useState(false);

  const [payouts, setPayouts] = useState<any[]>([]);
  const [payoutsLoading, setPayoutsLoading] = useState(false);

  const [weeklyEarnings, setWeeklyEarnings] = useState<any>(null);
  const [activity, setActivity] = useState<any[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);

  // Load Rider Details
  const fetchRiderDetails = useCallback(async () => {
    if (!riderId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await ridersService.getRiderDetails(riderId);
      setRider(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load rider details');
    } finally {
      setLoading(false);
    }
  }, [riderId]);

  useEffect(() => {
    fetchRiderDetails();
  }, [fetchRiderDetails]);

  // Tab State via URL query parameter ?tab=...
  const tabParam = (searchParams.get('tab') || 'overview').toLowerCase();
  const activeTab: TabType = VALID_TABS.includes(tabParam as TabType) ? (tabParam as TabType) : 'overview';

  const handleTabChange = (newTab: TabType) => {
    setSearchParams({ tab: newTab });
  };

  // Auto-scroll active tab into view on mobile
  useEffect(() => {
    if (activeTabRef.current) {
      activeTabRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [activeTab]);

  // Fetch tab-specific data when tab changes
  useEffect(() => {
    if (!riderId) return;

    if (activeTab === 'vehicle') {
      setVehicleLoading(true);
      ridersService
        .getRiderVehicle(riderId)
        .then(setVehicle)
        .catch((err) => showToast(err?.message || 'Failed to load vehicle details'))
        .finally(() => setVehicleLoading(false));
    } else if (activeTab === 'documents') {
      setDocsLoading(true);
      ridersService
        .getRiderDocuments(riderId)
        .then(setDocuments)
        .catch((err) => showToast(err?.message || 'Failed to load documents'))
        .finally(() => setDocsLoading(false));
    } else if (activeTab === 'deliveries') {
      setDeliveriesLoading(true);
      ridersService
        .getRiderDeliveries(riderId)
        .then((res) => setDeliveries(res.deliveries))
        .catch((err) => showToast(err?.message || 'Failed to load deliveries'))
        .finally(() => setDeliveriesLoading(false));
    } else if (activeTab === 'payouts') {
      setPayoutsLoading(true);
      ridersService
        .getRiderPayouts(riderId)
        .then((res) => setPayouts(res.payouts))
        .catch((err) => showToast(err?.message || 'Failed to load payouts'))
        .finally(() => setPayoutsLoading(false));

      ridersService
        .getRiderWeeklyEarnings(riderId)
        .then(setWeeklyEarnings)
        .catch(() => {});
    } else if (activeTab === 'activity') {
      setActivityLoading(true);
      ridersService
        .getRiderActivity(riderId)
        .then((res) => setActivity(res.activity))
        .catch((err) => showToast(err?.message || 'Failed to load activity'))
        .finally(() => setActivityLoading(false));
    }
  }, [activeTab, riderId, showToast]);

  // Modals state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ActionType | null>(null);
  const [lightboxDoc, setLightboxDoc] = useState<string | null>(null);

  // Weekly earnings chart calculations
  const chartData = weeklyEarnings?.dailyEarnings || [450, 620, 580, 710, 920, 840, 690];
  const maxVal = Math.max(...chartData, 1);
  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // Handle action confirmation (Suspend / Reactivate / Inactive / Active)
  const handleConfirmAction = async (reason?: string, remarks?: string) => {
    if (!rider || !confirmAction) return;

    try {
      if (confirmAction === 'suspend') {
        await ridersService.updateRiderStatus(rider.id, 'Suspended', reason || 'Policy violation', remarks);
        showToast('Rider suspended successfully');
      } else if (confirmAction === 'reactivate') {
        await ridersService.updateRiderStatus(rider.id, 'Active', undefined, remarks);
        showToast('Rider reactivated successfully');
      } else if (confirmAction === 'set_inactive') {
        await ridersService.updateRiderStatus(rider.id, 'Inactive', reason);
        showToast('Rider marked as inactive');
      } else if (confirmAction === 'set_active') {
        await ridersService.updateRiderStatus(rider.id, 'Active');
        showToast('Rider activated successfully');
      }
      await fetchRiderDetails();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update rider status');
    } finally {
      setConfirmAction(null);
    }
  };

  const handleEditSubmit = async (formData: any) => {
    if (!rider) return;
    try {
      await ridersService.updateRider(rider.id, {
        fullName: formData.name,
        city: formData.city,
        address: formData.address,
        emergencyContactName: formData.emergencyContact?.name,
        emergencyContactRelation: formData.emergencyContact?.relation,
        emergencyContactPhone: formData.emergencyContact?.phone,
        vehicleType: formData.vehicleType,
        plateNumber: formData.vehicleNumber,
      });
      showToast('Rider details updated successfully');
      setIsEditOpen(false);
      await fetchRiderDetails();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save changes');
    }
  };

  const handleBack = () => {
    navigate('/riders');
  };

  if (loading) {
    return (
      <div className="w-full flex flex-col items-center justify-center py-24 gap-3">
        <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-ink/60 font-sans">Loading delivery partner details...</span>
      </div>
    );
  }

  if (error || !rider) {
    return (
      <div className="w-full flex flex-col items-center justify-center py-20 px-4 text-center">
        <div className="w-16 h-16 rounded-[20px] bg-neutral text-primary flex items-center justify-center mb-4">
          <Bike className="w-8 h-8" />
        </div>
        <h2 className="font-heading text-2xl text-ink font-normal mb-2">
          {error ? 'Error Loading Rider' : 'Rider Not Found'}
        </h2>
        <p className="font-sans text-xs text-ink/60 max-w-md mb-6">
          {error || `The delivery partner with ID ${riderId} could not be found.`}
        </p>
        <button
          type="button"
          onClick={() => navigate('/riders')}
          className="min-h-[40px] px-5 rounded-full bg-primary text-white text-xs font-sans font-medium flex items-center gap-2 hover:opacity-90 transition-all shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Riders
        </button>
      </div>
    );
  }

  const isVerified = rider.verificationStatus === 'Verified';

  // Badges styling
  const verBadgeClass = {
    Verified: 'bg-primary text-white border-transparent',
    Pending: 'bg-secondary/18 text-primary border border-secondary/35',
    Rejected: 'bg-white text-ink border border-primary/25',
  }[rider.verificationStatus];

  const accBadgeClass = {
    Active: 'bg-primary text-white border-transparent',
    Inactive: 'bg-white text-ink border border-primary/25',
    Suspended: 'bg-primary text-white border-transparent',
  }[rider.status];

  // Render individual field card matching modal style
  const renderFieldCard = (label: string, value: React.ReactNode, fullWidth = false) => (
    <div
      className={`p-3 rounded-[12px] bg-black/[0.02] border border-primary/10 ${
        fullWidth ? 'col-span-full' : ''
      }`}
    >
      <span className="text-[10px] text-ink/50 block font-sans">{label}</span>
      <div className="text-ink font-medium mt-0.5 text-xs font-sans break-words">{value}</div>
    </div>
  );

  // Render summary stat card
  const renderStatCard = (title: string, value: React.ReactNode, subtitle?: string, icon?: React.ReactNode) => (
    <div className="p-4 rounded-[16px] bg-white border border-primary/10 shadow-xs flex flex-col justify-between">
      <div className="flex items-center justify-between text-xs font-sans text-ink/55">
        <span>{title}</span>
        {icon}
      </div>
      <div className="font-heading text-2xl text-ink font-normal mt-2 leading-none">{value}</div>
      {subtitle && <p className="text-[10px] font-sans text-ink/50 mt-1.5">{subtitle}</p>}
    </div>
  );

  return (
    <div className="w-full flex flex-col gap-4 pb-12 pt-1 select-none">
      {/* ──────────── TOP BAR & BACK LINK ──────────── */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <button
          type="button"
          onClick={handleBack}
          className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-sans font-medium text-ink/75 hover:text-ink transition-colors py-2 px-3.5 rounded-full hover:bg-neutral active:bg-neutral/80 focus:outline-none focus:ring-2 focus:ring-secondary"
        >
          <ArrowLeft className="w-4 h-4 text-ink" />
          Back to Riders
        </button>

        <span className="text-[11px] font-sans text-ink/50">
          Rider ID: <span className="font-mono text-ink font-medium">{rider.id}</span>
        </span>
      </div>

      {/* ──────────── HERO SUMMARY BANNER ──────────── */}
      <div className="w-full p-4 sm:p-5 rounded-[22px] bg-white border border-primary/10 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Avatar + Title info */}
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-[18px] bg-neutral text-primary flex items-center justify-center font-heading text-xl sm:text-2xl flex-shrink-0 border border-primary/10">
            {rider.initials}
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-heading text-xl sm:text-2xl text-ink font-normal truncate">
                {rider.name}
              </h1>
              {/* Verification & Account Badges */}
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold tracking-wide ${verBadgeClass}`}>
                {rider.verificationStatus}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-sans font-medium ${accBadgeClass}`}>
                {rider.status}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-medium bg-neutral border border-primary/10">
                {rider.availability}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs font-sans text-ink/65 mt-1 flex-wrap">
              <span className="font-medium text-ink">{rider.vehicleType}</span>
              <span>•</span>
              <span className="font-mono text-[11px]">{rider.vehicleNumber}</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-ink/40" />
                {rider.city}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
          {rider.status === 'Active' && (
            <button
              type="button"
              onClick={() => setConfirmAction('suspend')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-primary text-white text-xs font-sans font-medium hover:opacity-90 transition-opacity focus:ring-2 focus:ring-secondary shadow-xs"
            >
              Suspend Rider
            </button>
          )}

          {rider.status === 'Suspended' && (
            <button
              type="button"
              onClick={() => setConfirmAction('reactivate')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-secondary text-white text-xs font-sans font-medium hover:opacity-90 transition-opacity focus:ring-2 focus:ring-secondary shadow-xs"
            >
              Reactivate Rider
            </button>
          )}

          {rider.status === 'Inactive' && (
            <button
              type="button"
              onClick={() => setConfirmAction('set_active')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-secondary text-white text-xs font-sans font-medium hover:opacity-90 transition-opacity focus:ring-2 focus:ring-secondary shadow-xs"
            >
              Activate Rider
            </button>
          )}
        </div>
      </div>

      {/* ──────────── TAB NAVIGATION (PILL STYLE) ──────────── */}
      <div className="w-full overflow-x-auto pb-1" ref={tabListRef}>
        <div className="inline-flex items-center gap-1.5 p-1 rounded-full bg-white border border-primary/10 shadow-xs min-w-max">
          {VALID_TABS.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                ref={isActive ? activeTabRef : null}
                type="button"
                onClick={() => handleTabChange(tab)}
                className={`min-h-[36px] px-4 py-1.5 rounded-full text-xs font-sans font-medium capitalize transition-all duration-150 ${
                  isActive
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-ink/65 hover:text-ink hover:bg-neutral'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* ──────────── TAB PANELS ──────────── */}
      <div className="w-full">
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4 items-start">
            {/* LEFT COLUMN: Organized Information Sections */}
            <div className="space-y-4">
              {/* Section 1: Partner Identity */}
              <div className="p-4 sm:p-5 rounded-[20px] bg-white border border-primary/10 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-1.5 border-b border-primary/10">
                  <UserCheck className="w-4 h-4 text-primary" />
                  <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                    Partner Identity
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderFieldCard('Full Legal Name', rider.name)}
                  {renderFieldCard('Operating City', rider.city)}
                  {renderFieldCard('Verification Status', rider.verificationStatus)}
                  {renderFieldCard('Current Fleet Availability', rider.availability)}
                </div>
              </div>

              {/* Section 2: Contact Information */}
              <div className="p-4 sm:p-5 rounded-[20px] bg-white border border-primary/10 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-1.5 border-b border-primary/10">
                  <Phone className="w-4 h-4 text-primary" />
                  <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                    Contact & Communication
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderFieldCard(
                    'Phone Number (Login ID)',
                    <span className="font-mono">{rider.phone || 'Not available'}</span>
                  )}
                  {renderFieldCard('Email Address', rider.email || 'Not available')}
                </div>
              </div>

              {/* Section 3: Emergency Contact */}
              <div className="p-4 sm:p-5 rounded-[20px] bg-white border border-primary/10 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-1.5 border-b border-primary/10">
                  <Shield className="w-4 h-4 text-primary" />
                  <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                    Emergency Contact Details
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {renderFieldCard('Emergency Name', rider.emergencyContact.name)}
                  {renderFieldCard('Relationship', rider.emergencyContact.relation)}
                  {renderFieldCard('Emergency Phone', rider.emergencyContact.phone)}
                </div>
              </div>

              {/* Section 4: Residential Address */}
              <div className="p-4 sm:p-5 rounded-[20px] bg-white border border-primary/10 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-1.5 border-b border-primary/10">
                  <MapPin className="w-4 h-4 text-primary" />
                  <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                    Residential Address
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderFieldCard('Address', `${rider.address}, ${rider.city}`, true)}
                  {renderFieldCard('City', rider.city)}
                  {renderFieldCard('Country', 'India')}
                </div>
              </div>

              {/* Section 5: Bank & Settlement */}
              <div className="p-4 sm:p-5 rounded-[20px] bg-white border border-primary/10 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-1.5 border-b border-primary/10">
                  <CreditCard className="w-4 h-4 text-primary" />
                  <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                    Settlement & Bank Details
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderFieldCard(
                    'Masked Bank Account',
                    `${rider.bankDetails.accountMasked} (${rider.bankDetails.bankName})`
                  )}
                  {renderFieldCard('Payout Method', 'Automated Direct Deposit')}
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Summary/Stat Cards */}
            <div className="w-full flex flex-col gap-3.5 order-1 lg:order-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-3 w-full">
                {renderStatCard(
                  'Deliveries Done',
                  rider.deliveriesCompleted,
                  'Lifetime completed dispatches',
                  <Bike className="w-4 h-4 text-primary" />
                )}
                {renderStatCard(
                  'On-Time SLA',
                  `${rider.onTimePct}%`,
                  'Within promised delivery window',
                  <Clock className="w-4 h-4 text-primary" />
                )}
                {renderStatCard(
                  'Average Rating',
                  `★ ${rider.rating.toFixed(1)}`,
                  'Rated by customers & merchants',
                  <Star className="w-4 h-4 text-primary" />
                )}
                {renderStatCard(
                  'Joined Date',
                  rider.joinedDate,
                  'Delivery partner tenure',
                  <Calendar className="w-4 h-4 text-primary" />
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: VEHICLE */}
        {activeTab === 'vehicle' && (
          <div className="space-y-4">
            <div className="p-4 sm:p-5 rounded-[20px] bg-white border border-primary/10 shadow-xs space-y-3">
              <div className="flex items-center gap-2 pb-1.5 border-b border-primary/10">
                <Bike className="w-4 h-4 text-primary" />
                <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                  Registered Vehicle Information
                </h3>
              </div>
              {vehicleLoading ? (
                <div className="py-8 text-center">
                  <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                </div>
              ) : vehicle ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {renderFieldCard('Vehicle Type', vehicle.vehicleType)}
                  {renderFieldCard('Registration Number', vehicle.plateNumber || '-')}
                  {renderFieldCard('Make & Model', `${vehicle.make || ''} ${vehicle.model || ''}`.trim() || 'N/A')}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderFieldCard('Vehicle Type', rider.vehicleType)}
                  {renderFieldCard('Registration Plate', rider.vehicleNumber)}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: DOCUMENTS */}
        {activeTab === 'documents' && (
          <div className="space-y-4">
            <div className="p-4 sm:p-5 rounded-[20px] bg-white border border-primary/10 shadow-xs flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                  Driver Licence & Identity Documents
                </h3>
                <p className="text-[11px] font-sans text-ink/55 mt-0.5">
                  Masked document credentials verified by admin operations
                </p>
              </div>
              <span className="text-xs font-sans text-ink/70 font-medium">
                {documents.length} documents on file
              </span>
            </div>

            {docsLoading ? (
              <div className="w-full py-12 flex justify-center bg-white rounded-[20px] border border-primary/10">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            ) : documents.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 rounded-[16px] bg-white border border-primary/10 shadow-xs flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-sans font-semibold text-ink">
                          {doc.name || (typeof doc.documentType === 'string' ? doc.documentType : doc.documentType?.name) || 'Document'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                            doc.status === 'APPROVED'
                              ? 'bg-primary text-white'
                              : doc.status === 'REJECTED'
                              ? 'bg-rose-100 text-rose-700 border border-rose-300'
                              : 'bg-secondary/20 text-primary border border-secondary/40'
                          }`}
                        >
                          {doc.status}
                        </span>
                      </div>
                      <div className="mt-2 text-xs font-mono text-ink/80 bg-neutral/50 p-2 rounded-[8px]">
                        {doc.documentNumberMasked || 'XXXX-XXXX-XXXX'}
                      </div>
                      {doc.rejectReason && (
                        <div className="mt-1.5 text-[11px] text-rose-600 bg-rose-50/80 px-2 py-1 rounded-[6px] border border-rose-200">
                          <strong>Reason:</strong> {doc.rejectReason}
                        </div>
                      )}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setLightboxDoc(doc.name || (typeof doc.documentType === 'string' ? doc.documentType : doc.documentType?.name) || 'Document')}
                        className="text-xs text-primary font-medium flex items-center gap-1 hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Preview Document
                      </button>

                      {doc.fileUrl || doc.fileAsset?.fileUrl ? (
                        <a
                          href={doc.fileUrl || doc.fileAsset?.fileUrl}
                          download={`${doc.name || 'document'}.jpg`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-ink/70 hover:text-primary font-medium flex items-center gap-1 hover:underline"
                          title="Download Document"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setLightboxDoc(doc.name || (typeof doc.documentType === 'string' ? doc.documentType : doc.documentType?.name) || 'Document')}
                          className="text-xs text-ink/70 hover:text-primary font-medium flex items-center gap-1 hover:underline"
                          title="Download Document"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="w-full py-16 text-center text-ink/50 text-xs bg-white rounded-[20px] border border-primary/10">
                No documents uploaded for this rider.
              </div>
            )}
          </div>
        )}

        {/* TAB 4: DELIVERIES */}
        {activeTab === 'deliveries' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-sans">
              <div className="p-4 rounded-[18px] bg-primary text-white shadow-xs">
                <span className="text-[10px] text-white/60 block">Total Deliveries</span>
                <span className="font-heading text-2xl font-normal mt-1 block text-white">
                  {rider.deliveriesCompleted}
                </span>
                <span className="text-[10px] text-white/70 block mt-0.5">
                  Lifetime completed dispatches
                </span>
              </div>
              <div className="p-4 rounded-[18px] bg-primary text-white shadow-xs">
                <span className="text-[10px] text-white/60 block">On-Time SLA</span>
                <span className="font-heading text-2xl font-normal mt-1 block text-white">
                  {rider.onTimePct}%
                </span>
                <span className="text-[10px] text-white/70 block mt-0.5">
                  Within promised delivery window
                </span>
              </div>
              <div className="p-4 rounded-[18px] bg-secondary text-white shadow-xs">
                <span className="text-[10px] text-white/70 block">Average Rating</span>
                <div className="flex items-center gap-1.5 mt-1">
                  <Star className="w-5 h-5 fill-white text-white" />
                  <span className="font-heading text-2xl font-normal text-white">
                    {rider.rating.toFixed(1)}
                  </span>
                </div>
                <span className="text-[10px] text-white/80 block mt-0.5">
                  Rated by customers & merchants
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto border border-primary/10 rounded-[20px] bg-white shadow-xs">
              <div className="p-3.5 sm:p-4 border-b border-primary/10 flex items-center justify-between">
                <h4 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                  Deliveries History ({deliveries.length})
                </h4>
              </div>
              <table className="w-full min-w-[500px] text-left text-xs font-sans border-collapse">
                <thead>
                  <tr className="bg-neutral/40 border-b border-primary/10 text-ink/70">
                    <th className="py-3 px-4 font-medium">Assignment ID</th>
                    <th className="py-3 px-4 font-medium">Order Number</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">Earnings (₹)</th>
                    <th className="py-3 px-4 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveriesLoading ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-ink/50">
                        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Loading delivery history...
                      </td>
                    </tr>
                  ) : deliveries.length > 0 ? (
                    deliveries.map((del) => (
                      <tr
                        key={del.id}
                        className="border-b border-primary/5 hover:bg-neutral/20 transition-colors last:border-b-0"
                      >
                        <td className="py-3 px-4 text-ink font-mono text-[11px]">{del.id.slice(0, 8)}...</td>
                        <td className="py-3 px-4 text-ink font-mono font-medium">
                          {del.order?.orderNumber || '-'}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-neutral border border-primary/10">
                            {del.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-ink font-medium">
                          ₹{del.riderEarningsPaisa ? (del.riderEarningsPaisa / 100).toFixed(0) : '0'}
                        </td>
                        <td className="py-3 px-4 text-right text-ink/50">
                          {del.createdAt ? new Date(del.createdAt).toLocaleDateString() : '-'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-ink/50 text-xs">
                        No delivery history records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: PAYOUTS & WEEKLY EARNINGS */}
        {activeTab === 'payouts' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-sans">
              <div className="p-4 rounded-[18px] bg-white border border-primary/10 shadow-xs">
                <span className="text-[10px] text-ink/50 block">Bank Account on File</span>
                <span className="text-ink font-semibold mt-1 block text-sm font-mono break-all">
                  {rider.bankDetails.accountMasked}
                </span>
                <span className="text-[10px] text-ink/50 block mt-0.5">
                  {rider.bankDetails.bankName}
                </span>
              </div>
              <div className="p-4 rounded-[18px] bg-secondary text-white border border-secondary shadow-xs">
                <span className="text-[10px] text-white/75 block">Current Week Total</span>
                <span className="text-white font-semibold text-lg mt-1 block">
                  ₹{chartData.reduce((acc: number, curr: number) => acc + curr, 0).toLocaleString()}
                </span>
                <span className="text-[10px] text-white/70 block mt-0.5">
                  Disbursed on upcoming settlement cycle
                </span>
              </div>
            </div>

            {/* 7-Bar Weekly Earnings Chart */}
            <div className="p-5 rounded-[20px] border border-primary/10 bg-white shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-heading text-base font-normal text-ink">
                    Weekly Earnings Overview
                  </h4>
                  <p className="text-[11px] font-sans text-ink/55 mt-0.5">
                    Completed delivery compensation for {rider.name}
                  </p>
                </div>
              </div>

              <div className="pt-4 px-1 sm:px-2 overflow-x-auto min-w-0">
                <div className="h-36 flex items-end justify-between gap-2 sm:gap-3 min-w-[280px]">
                  {chartData.map((amount: number, idx: number) => {
                    const isTallest = amount === maxVal && amount > 0;
                    const heightPercent = Math.max(12, (amount / maxVal) * 100);

                    return (
                      <div
                        key={daysOfWeek[idx]}
                        className="relative flex-1 flex flex-col items-center gap-1.5 h-full justify-end group min-w-0"
                      >
                        <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-150 bg-ink text-white text-[10px] font-sans font-medium px-2 py-0.5 rounded-[6px] shadow-md pointer-events-none whitespace-nowrap z-10">
                          ₹{amount.toLocaleString()}
                        </div>
                        <div
                          style={{ height: `${heightPercent}%` }}
                          className={`w-full max-w-[34px] rounded-t-[8px] transition-all duration-200 ${
                            isTallest ? 'bg-primary hover:bg-primary/90' : 'bg-secondary hover:bg-secondary/90'
                          }`}
                        />
                        <span
                          className={`text-[10px] font-sans transition-colors ${
                            isTallest ? 'font-semibold text-ink' : 'text-ink/60'
                          }`}
                        >
                          {daysOfWeek[idx]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Payouts Table */}
            <div className="w-full overflow-x-auto border border-primary/10 rounded-[20px] bg-white shadow-xs">
              <div className="p-3.5 sm:p-4 border-b border-primary/10">
                <h4 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                  Settlements ({payouts.length})
                </h4>
              </div>
              <table className="w-full min-w-[500px] text-left text-xs font-sans border-collapse">
                <thead>
                  <tr className="bg-neutral/40 border-b border-primary/10 text-ink/70">
                    <th className="py-3 px-4 font-medium">Payout ID</th>
                    <th className="py-3 px-4 font-medium">Amount (₹)</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">UTR</th>
                    <th className="py-3 px-4 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {payoutsLoading ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-ink/50">
                        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Loading payouts...
                      </td>
                    </tr>
                  ) : payouts.length > 0 ? (
                    payouts.map((p) => (
                      <tr
                        key={p.id}
                        className="border-b border-primary/5 hover:bg-neutral/20 transition-colors last:border-b-0"
                      >
                        <td className="py-3 px-4 text-ink font-mono text-[11px]">{p.id.slice(0, 8)}...</td>
                        <td className="py-3 px-4 text-ink font-medium">
                          ₹{p.netPayoutPaisa ? (p.netPayoutPaisa / 100).toFixed(0) : '0'}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-neutral border border-primary/10">
                            {p.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-ink/65 text-[11px]">{p.utrNumber || '-'}</td>
                        <td className="py-3 px-4 text-right text-ink/50">
                          {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '-'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-ink/50 text-xs">
                        No payout settlements found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 6: ACTIVITY (AUDIT LOGS) */}
        {activeTab === 'activity' && (
          <div className="p-5 rounded-[20px] bg-white border border-primary/10 shadow-xs space-y-4">
            <h4 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
              Admin Audit Log Timeline ({activity.length} events)
            </h4>
            {activityLoading ? (
              <div className="py-8 text-center">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
              </div>
            ) : activity.length > 0 ? (
              <div className="border-l-2 border-primary/10 ml-2.5 pl-4 space-y-4 relative">
                {activity.map((ev) => (
                  <div key={ev.id} className="relative text-xs font-sans">
                    <div className="absolute -left-[23px] top-1 w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-white" />
                    <p className="font-medium text-ink leading-tight">{ev.action}</p>
                    {ev.details && (
                      <p className="text-[11px] text-ink/65 mt-0.5 leading-snug break-words">
                        {typeof ev.details === 'string' ? ev.details : JSON.stringify(ev.details)}
                      </p>
                    )}
                    <span className="text-[10px] text-ink/50 leading-none block mt-1">
                      {ev.createdAt ? new Date(ev.createdAt).toLocaleString() : ''} · by{' '}
                      {ev.adminUser?.fullName || 'Admin'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-xs text-ink/50">No audit activity logged yet.</div>
            )}
          </div>
        )}
      </div>

      {/* ──────────── MODALS ──────────── */}
      {/* 1. Confirm Action Modal */}
      <ConfirmActionModal
        isOpen={Boolean(confirmAction)}
        action={confirmAction}
        targetName={rider.name}
        isVerified={isVerified}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
        onOpenDocuments={() => {
          setConfirmAction(null);
          navigate(`/document-verification?type=rider&id=${rider.id}`);
        }}
      />

      {/* 3. Lightbox for Document Preview */}
      <Lightbox
        isOpen={Boolean(lightboxDoc)}
        docName={lightboxDoc || ''}
        onClose={() => setLightboxDoc(null)}
      />
    </div>
  );
};
