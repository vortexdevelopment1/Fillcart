import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useVerification } from '../context/VerificationContext';
import { ManagementVendor, VendorProduct, TimelineEvent } from '../data/mockManagementData';
import { vendorsService } from '../services/vendorsService';
import { PersonFormModal } from '../components/management/PersonFormModal';
import { ConfirmActionModal, ActionType } from '../components/management/ConfirmActionModal';
import { Lightbox } from '../components/verification/Lightbox';
import { SearchInput } from '../components/common/SearchInput';
import {
  ArrowLeft,
  ExternalLink,
  Edit2,
  Eye,
  Store,
  Phone,
  Mail,
  MapPin,
  Calendar,
  FileText,
  Search,
  Building2,
  CreditCard,
  Percent,
  Package,
  ShoppingBag,
  Clock,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';

const VALID_TABS = ['overview', 'documents', 'products', 'orders', 'payouts', 'activity'] as const;
type TabType = typeof VALID_TABS[number];

export const VendorDetailPage: React.FC = () => {
  const { vendorId } = useParams<{ vendorId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabListRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const { showToast } = useVerification();

  // ──────────── REAL BACKEND STATE ────────────
  const [vendor, setVendor] = useState<ManagementVendor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Tab specific data
  const [documents, setDocuments] = useState<any[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);

  const [productsList, setProductsList] = useState<any[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productSearch, setProductSearch] = useState('');

  const [ordersList, setOrdersList] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [payoutsList, setPayoutsList] = useState<any[]>([]);
  const [payoutsLoading, setPayoutsLoading] = useState(false);

  const [activityList, setActivityList] = useState<any[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);

  // Load Vendor Details
  const fetchVendorDetails = useCallback(async () => {
    if (!vendorId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await vendorsService.getVendorDetails(vendorId);
      setVendor(res.vendor);
    } catch (err: any) {
      setError(err?.message || 'Failed to load vendor details');
    } finally {
      setLoading(false);
    }
  }, [vendorId]);

  useEffect(() => {
    fetchVendorDetails();
  }, [fetchVendorDetails]);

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
    if (!vendorId) return;

    if (activeTab === 'documents') {
      setDocsLoading(true);
      vendorsService
        .getVendorDocuments(vendorId)
        .then(setDocuments)
        .catch((err) => showToast(err?.message || 'Failed to load documents'))
        .finally(() => setDocsLoading(false));
    } else if (activeTab === 'products') {
      setProductsLoading(true);
      vendorsService
        .getVendorProducts(vendorId, { search: productSearch || undefined })
        .then((res) => setProductsList(res.listings))
        .catch((err) => showToast(err?.message || 'Failed to load products'))
        .finally(() => setProductsLoading(false));
    } else if (activeTab === 'orders') {
      setOrdersLoading(true);
      vendorsService
        .getVendorOrders(vendorId)
        .then((res) => setOrdersList(res.orders))
        .catch((err) => showToast(err?.message || 'Failed to load orders'))
        .finally(() => setOrdersLoading(false));
    } else if (activeTab === 'payouts') {
      setPayoutsLoading(true);
      vendorsService
        .getVendorPayouts(vendorId)
        .then((res) => setPayoutsList(res.payouts))
        .catch((err) => showToast(err?.message || 'Failed to load payouts'))
        .finally(() => setPayoutsLoading(false));
    } else if (activeTab === 'activity') {
      setActivityLoading(true);
      vendorsService
        .getVendorActivity(vendorId)
        .then((res) => setActivityList(res.activity))
        .catch((err) => showToast(err?.message || 'Failed to load activity'))
        .finally(() => setActivityLoading(false));
    }
  }, [activeTab, vendorId, productSearch, showToast]);

  // Modals state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ActionType | null>(null);
  const [lightboxDoc, setLightboxDoc] = useState<string | null>(null);

  // Toggle store-level product listing
  const handleToggleProductStatus = async (variantId: string, currentActive: boolean) => {
    if (!vendorId) return;
    try {
      const updated = await vendorsService.updateProductListingStatus(vendorId, variantId, !currentActive);
      setProductsList((prev) =>
        prev.map((item) => (item.variantId === variantId ? { ...item, isActive: updated.isActive } : item))
      );
      showToast(`Product listing ${!currentActive ? 'activated' : 'deactivated'} for this store`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to toggle product status');
    }
  };

  // 7-day chart calculations
  const chartData = vendor?.salesLast7Days || [3500, 4200, 4900, 5100, 6800, 7500, 6200];
  const maxVal = Math.max(...chartData, 1);
  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // Handle action confirmation (Suspend / Reactivate / Inactive / Active)
  const handleConfirmAction = async (reason?: string, remarks?: string) => {
    if (!vendor || !confirmAction) return;

    try {
      if (confirmAction === 'suspend') {
        await vendorsService.updateVendorStatus(vendor.id, 'Suspended', reason || 'Policy violation', remarks);
        showToast('Vendor suspended successfully');
      } else if (confirmAction === 'reactivate') {
        await vendorsService.updateVendorStatus(vendor.id, 'Active', undefined, remarks);
        showToast('Vendor reactivated successfully');
      } else if (confirmAction === 'set_inactive') {
        await vendorsService.updateVendorStatus(vendor.id, 'Inactive', reason);
        showToast('Vendor marked as inactive');
      } else if (confirmAction === 'set_active') {
        await vendorsService.updateVendorStatus(vendor.id, 'Active');
        showToast('Vendor marked as active');
      }
      await fetchVendorDetails();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update vendor status');
    } finally {
      setConfirmAction(null);
    }
  };

  const handleEditSubmit = async (formData: any) => {
    if (!vendor) return;
    try {
      await vendorsService.updateVendor(vendor.id, {
        businessName: formData.storeName,
        ownerName: formData.ownerName,
        businessCategory: formData.businessCategory,
        city: formData.city,
        shopAddress: formData.shopAddress,
        gstin: formData.gstin,
      });
      showToast('Vendor details updated successfully');
      setIsEditOpen(false);
      await fetchVendorDetails();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save changes');
    }
  };

  const handleBack = () => {
    navigate('/vendors');
  };

  if (loading) {
    return (
      <div className="w-full flex flex-col items-center justify-center py-24 gap-3">
        <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-ink/60 font-sans">Loading vendor details...</span>
      </div>
    );
  }

  if (error || !vendor) {
    return (
      <div className="w-full flex flex-col items-center justify-center py-20 px-4 text-center">
        <div className="w-16 h-16 rounded-[20px] bg-neutral text-primary flex items-center justify-center mb-4">
          <Store className="w-8 h-8" />
        </div>
        <h2 className="font-heading text-2xl text-ink font-normal mb-2">
          {error ? 'Error Loading Vendor' : 'Vendor Not Found'}
        </h2>
        <p className="font-sans text-xs text-ink/60 max-w-md mb-6">
          {error || `The vendor with ID ${vendorId} could not be found.`}
        </p>
        <button
          type="button"
          onClick={() => navigate('/vendors')}
          className="min-h-[40px] px-5 rounded-full bg-primary text-white text-xs font-sans font-medium flex items-center gap-2 hover:opacity-90 transition-all shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Vendors
        </button>
      </div>
    );
  }

  const isVerified = vendor.verificationStatus === 'Verified';

  // Badges styling
  const verBadgeClass = {
    Verified: 'bg-primary text-white border-transparent',
    Pending: 'bg-secondary/18 text-primary border border-secondary/35',
    Rejected: 'bg-white text-ink border border-primary/25',
  }[vendor.verificationStatus];

  const accBadgeClass = {
    Active: 'bg-primary text-white border-transparent',
    Inactive: 'bg-white text-ink border border-primary/25',
    Suspended: 'bg-primary text-white border-transparent',
  }[vendor.status];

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
          Back to Vendors
        </button>

        <span className="text-[11px] font-sans text-ink/50">
          Vendor ID: <span className="font-mono text-ink font-medium">{vendor.id}</span>
        </span>
      </div>

      {/* ──────────── HERO SUMMARY BANNER ──────────── */}
      <div className="w-full p-4 sm:p-5 rounded-[22px] bg-white border border-primary/10 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Avatar + Title info */}
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-[18px] bg-neutral text-primary flex items-center justify-center font-heading text-xl sm:text-2xl flex-shrink-0 border border-primary/10">
            {vendor.initials}
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-heading text-xl sm:text-2xl text-ink font-normal truncate">
                {vendor.storeName}
              </h1>
              {/* Verification & Account Badges */}
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold tracking-wide ${verBadgeClass}`}>
                {vendor.verificationStatus}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-sans font-medium ${accBadgeClass}`}>
                {vendor.status}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs font-sans text-ink/65 mt-1 flex-wrap">
              <span className="font-medium text-ink">{vendor.ownerName}</span>
              <span>•</span>
              <span>{vendor.businessCategory}</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3 text-ink/40" />
                {vendor.city}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
          <button
            type="button"
            onClick={() => setIsEditOpen(true)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-primary/15 bg-white text-xs font-sans font-medium text-ink hover:bg-neutral flex items-center gap-1.5 transition-colors focus:ring-2 focus:ring-secondary shadow-xs"
          >
            <Edit2 className="w-3.5 h-3.5 text-ink/70" />
            Edit Profile
          </button>

          {vendor.status === 'Active' && (
            <>
              <button
                type="button"
                onClick={() => setConfirmAction('set_inactive')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-primary/25 bg-white text-ink text-xs font-sans font-medium hover:bg-neutral transition-colors focus:ring-2 focus:ring-secondary shadow-xs"
              >
                Mark Inactive
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction('suspend')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-rose-600 text-white text-xs font-sans font-medium hover:opacity-90 transition-opacity focus:ring-2 focus:ring-rose-500 shadow-xs"
              >
                Suspend Store
              </button>
            </>
          )}

          {vendor.status === 'Suspended' && (
            <>
              <button
                type="button"
                onClick={() => setConfirmAction('reactivate')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-secondary text-white text-xs font-sans font-medium hover:opacity-90 transition-opacity focus:ring-2 focus:ring-secondary shadow-xs"
              >
                Reactivate Store
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction('set_inactive')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-primary/25 bg-white text-ink text-xs font-sans font-medium hover:bg-neutral transition-colors focus:ring-2 focus:ring-secondary shadow-xs"
              >
                Mark Inactive
              </button>
            </>
          )}

          {vendor.status === 'Inactive' && (
            <>
              <button
                type="button"
                onClick={() => setConfirmAction('set_active')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-secondary text-white text-xs font-sans font-medium hover:opacity-90 transition-opacity focus:ring-2 focus:ring-secondary shadow-xs"
              >
                Activate Store
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction('suspend')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-rose-600 text-white text-xs font-sans font-medium hover:opacity-90 transition-opacity focus:ring-2 focus:ring-rose-500 shadow-xs"
              >
                Suspend Store
              </button>
            </>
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
              {/* Section 1: Business Identity */}
              <div className="p-4 sm:p-5 rounded-[20px] bg-white border border-primary/10 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-1.5 border-b border-primary/10">
                  <Building2 className="w-4 h-4 text-primary" />
                  <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                    Business Identity
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderFieldCard('Store / Business Name', vendor.storeName)}
                  {renderFieldCard('Registered Category', vendor.businessCategory)}
                  {renderFieldCard('Primary Contact Person (Owner)', vendor.ownerName)}
                  {renderFieldCard('Assigned Store Code', `STR-${vendor.id.slice(0, 8).toUpperCase()}`)}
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
                    <span className="font-mono">{vendor.phone || 'Not available'}</span>
                  )}
                  {renderFieldCard('Email Address', vendor.email || 'Not available')}
                </div>
              </div>

              {/* Section 3: Tax & Legal Compliance */}
              <div className="p-4 sm:p-5 rounded-[20px] bg-white border border-primary/10 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-1.5 border-b border-primary/10">
                  <FileText className="w-4 h-4 text-primary" />
                  <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                    Tax & Business Compliance
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {renderFieldCard('GSTIN', vendor.gstin || 'Not registered')}
                  {renderFieldCard('Business Verification', vendor.verificationStatus)}
                  {renderFieldCard('Account Status', vendor.status)}
                </div>
              </div>

              {/* Section 4: Address */}
              <div className="p-4 sm:p-5 rounded-[20px] bg-white border border-primary/10 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-1.5 border-b border-primary/10">
                  <MapPin className="w-4 h-4 text-primary" />
                  <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                    Store Location & Address
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {renderFieldCard('Shop Address', `${vendor.shopAddress}, ${vendor.city}`, true)}
                  {renderFieldCard('City', vendor.city)}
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
                    `${vendor.bankDetails.accountMasked} (${vendor.bankDetails.bankName})`
                  )}
                  {renderFieldCard('IFSC Code', vendor.bankDetails.ifsc)}
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Summary/Stat Cards */}
            <div className="w-full flex flex-col gap-3.5 order-1 lg:order-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-3 w-full">
                {renderStatCard(
                  'Commission Rate',
                  `${vendor.commissionPct}%`,
                  'Platform fee per completed order',
                  <Percent className="w-4 h-4 text-primary" />
                )}
                {renderStatCard(
                  'Joined Date',
                  vendor.joinedDate,
                  'Active merchant partner',
                  <Calendar className="w-4 h-4 text-primary" />
                )}
                {renderStatCard(
                  'Store Listings',
                  vendor.productsCount,
                  'Active variant balance rows',
                  <Package className="w-4 h-4 text-primary" />
                )}
                {renderStatCard(
                  'Total Orders',
                  vendor.ordersCount.toLocaleString(),
                  'Lifetime fulfilled orders',
                  <ShoppingBag className="w-4 h-4 text-primary" />
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DOCUMENTS */}
        {activeTab === 'documents' && (
          <div className="space-y-4">
            <div className="p-4 sm:p-5 rounded-[20px] bg-white border border-primary/10 shadow-xs flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                  Verified Onboarding Documents
                </h3>
                <p className="text-[11px] font-sans text-ink/55 mt-0.5">
                  Secure masked document references stored in backend registry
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
                              : 'bg-secondary/20 text-primary border border-secondary/40'
                          }`}
                        >
                          {doc.status}
                        </span>
                      </div>
                      <div className="mt-2 text-xs font-mono text-ink/80 bg-neutral/50 p-2 rounded-[8px]">
                        {doc.documentNumberMasked || 'XXXX-XXXX-XXXX'}
                      </div>
                    </div>
                    {(doc.fileUrl || doc.fileAsset?.fileUrl) && (
                      <button
                        type="button"
                        onClick={() => setLightboxDoc(doc.name || doc.documentType?.name || 'Document')}
                        className="mt-3 text-xs text-primary font-medium flex items-center gap-1 hover:underline"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Preview Document
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="w-full py-16 text-center text-ink/50 text-xs bg-white rounded-[20px] border border-primary/10">
                No documents uploaded for this vendor.
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PRODUCTS (STORE-LEVEL PRODUCT LISTINGS) */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <div className="p-3.5 sm:p-4 rounded-[20px] bg-white border border-primary/10 shadow-xs flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                  Store Product Listings ({productsList.length} variants)
                </h3>
                <p className="text-[11px] font-sans text-ink/55 mt-0.5">
                  Activate or deactivate store-level offerings without altering the master catalog Product.
                </p>
              </div>

              {/* Product search input */}
              <SearchInput
                value={productSearch}
                onChange={setProductSearch}
                placeholder="Search products..."
                containerClassName="w-full sm:w-64"
                className="py-1.5 min-h-[38px] rounded-full border border-primary/10 focus:ring-2 focus:ring-secondary"
              />
            </div>

            {/* Products Table */}
            <div className="w-full overflow-x-auto border border-primary/10 rounded-[20px] bg-white shadow-xs">
              <table className="w-full min-w-[650px] text-left text-xs font-sans border-collapse">
                <thead>
                  <tr className="bg-neutral/40 border-b border-primary/10 text-ink/70">
                    <th className="py-3 px-4 font-medium">Product & Variant</th>
                    <th className="py-3 px-4 font-medium">SKU</th>
                    <th className="py-3 px-4 font-medium">Price</th>
                    <th className="py-3 px-4 font-medium">Stock (Qty)</th>
                    <th className="py-3 px-4 font-medium">Listing Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {productsLoading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-ink/50">
                        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Loading store product listings...
                      </td>
                    </tr>
                  ) : productsList.length > 0 ? (
                    productsList.map((item) => {
                      const v = item.variant || {};
                      const p = v.product || {};
                      const productName = item.name || item.productName || p.name || 'Product';
                      const variantName = item.variantName || v.variantName || '';
                      const sku = item.sku || v.sku || '-';
                      const priceDisplay = item.price || (item.pricePaisa ? `₹${(item.pricePaisa / 100).toFixed(2)}` : (v.salePricePaisa ? `₹${(v.salePricePaisa / 100).toFixed(2)}` : '₹0'));
                      const stockDisplay = item.stock ?? item.quantityOnHand ?? 0;
                      const isActive = item.isActive;
                      return (
                        <tr
                          key={item.variantId}
                          className="border-b border-primary/5 hover:bg-neutral/20 transition-colors last:border-b-0"
                        >
                          <td className="py-3 px-4 text-ink font-medium">
                            <div>{productName}</div>
                            {variantName && <div className="text-[10px] text-ink/50">{variantName}</div>}
                          </td>
                          <td className="py-3 px-4 text-ink/65 font-mono text-[11px]">{sku}</td>
                          <td className="py-3 px-4 text-ink font-medium">{priceDisplay}</td>
                          <td className="py-3 px-4 text-ink font-medium">{stockDisplay}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium ${
                                isActive
                                  ? 'bg-primary text-white'
                                  : 'bg-neutral text-ink/60 border border-primary/10'
                              }`}
                            >
                              {isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleProductStatus(item.variantId, isActive)}
                              className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
                                isActive
                                  ? 'border border-primary/20 text-ink hover:bg-neutral'
                                  : 'bg-secondary text-white hover:opacity-90'
                              }`}
                            >
                              {isActive ? 'Deactivate' : 'Reactivate'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-ink/50 text-xs">
                        No product listings found for this store.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: ORDERS */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="p-3.5 sm:p-4 rounded-[20px] bg-white border border-primary/10 shadow-xs flex items-center justify-between gap-3 flex-wrap">
              <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                Orders Dispatched ({ordersList.length} orders)
              </h3>
            </div>

            <div className="w-full overflow-x-auto border border-primary/10 rounded-[20px] bg-white shadow-xs">
              <table className="w-full min-w-[600px] text-left text-xs font-sans border-collapse">
                <thead>
                  <tr className="bg-neutral/40 border-b border-primary/10 text-ink/70">
                    <th className="py-3 px-4 font-medium">Order Number</th>
                    <th className="py-3 px-4 font-medium">Customer</th>
                    <th className="py-3 px-4 font-medium">Items</th>
                    <th className="py-3 px-4 font-medium">Total (₹)</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {ordersLoading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-ink/50">
                        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Loading orders...
                      </td>
                    </tr>
                  ) : ordersList.length > 0 ? (
                    ordersList.map((ord) => (
                      <tr
                        key={ord.id}
                        className="border-b border-primary/5 hover:bg-neutral/20 transition-colors last:border-b-0"
                      >
                        <td className="py-3 px-4 text-ink font-mono font-medium">{ord.orderNumber}</td>
                        <td className="py-3 px-4 text-ink/75">
                          {ord.customerProfile?.fullName || ord.customerProfile?.user?.phone || 'Customer'}
                        </td>
                        <td className="py-3 px-4 text-ink/75">{ord.items?.length || 0}</td>
                        <td className="py-3 px-4 text-ink font-medium">
                          ₹{ord.totalAmountPaisa ? (ord.totalAmountPaisa / 100).toFixed(0) : '0'}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-neutral border border-primary/10">
                            {ord.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-ink/50">
                          {ord.createdAt ? new Date(ord.createdAt).toLocaleDateString() : '-'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-ink/50 text-xs">
                        No orders recorded for this store yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: PAYOUTS */}
        {activeTab === 'payouts' && (
          <div className="space-y-4">
            <div className="p-3.5 sm:p-4 rounded-[20px] bg-white border border-primary/10 shadow-xs flex items-center justify-between gap-3 flex-wrap">
              <h3 className="font-sans text-xs font-semibold text-ink uppercase tracking-wider">
                Payout Settlements ({payoutsList.length})
              </h3>
            </div>

            <div className="w-full overflow-x-auto border border-primary/10 rounded-[20px] bg-white shadow-xs">
              <table className="w-full min-w-[600px] text-left text-xs font-sans border-collapse">
                <thead>
                  <tr className="bg-neutral/40 border-b border-primary/10 text-ink/70">
                    <th className="py-3 px-4 font-medium">Payout ID</th>
                    <th className="py-3 px-4 font-medium">Amount (₹)</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium">UTR / Ref</th>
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
                  ) : payoutsList.length > 0 ? (
                    payoutsList.map((p) => (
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
                        No settlements recorded yet.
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
              Admin Audit Log Timeline ({activityList.length} events)
            </h4>
            {activityLoading ? (
              <div className="py-8 text-center">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
              </div>
            ) : activityList.length > 0 ? (
              <div className="border-l-2 border-primary/10 ml-2.5 pl-4 space-y-4 relative">
                {activityList.map((ev) => (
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
      {/* 1. Edit Form Modal */}
      <PersonFormModal
        isOpen={isEditOpen}
        type="vendor"
        item={vendor}
        onClose={() => setIsEditOpen(false)}
        onSubmit={handleEditSubmit}
      />

      {/* 2. Confirm Action Modal */}
      <ConfirmActionModal
        isOpen={Boolean(confirmAction)}
        action={confirmAction}
        targetName={vendor.storeName}
        isVerified={isVerified}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
        onOpenDocuments={() => {
          setConfirmAction(null);
          navigate(`/document-verification?type=vendor&id=${vendor.id}`);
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
