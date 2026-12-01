import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useVerification } from '../context/VerificationContext';
import { ManagementVendor, VendorProduct, TimelineEvent } from '../data/mockManagementData';
import { vendorsService } from '../services/vendorsService';
import { PersonFormModal } from '../components/management/PersonFormModal';
import { ConfirmActionModal, ActionType } from '../components/management/ConfirmActionModal';
import { Lightbox } from '../components/verification/Lightbox';
import { DocumentDownloadButton, DocumentPreviewTile } from '../components/verification/DocumentPreviewActions';
import { SearchInput } from '../components/common/SearchInput';
import { ProductModal } from '../components/products/ProductModal';
import { Toast } from '../components/verification/Toast';
import { categoriesService } from '../services/productsService';
import { Category } from '../data/products';
import { adminApi } from '../services/adminApi';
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
  Plus,
  CheckSquare,
  Square,
  Filter,
  AlertCircle,
  Tag,
  Layers,
  RefreshCw,
  X,
} from 'lucide-react';

const VALID_TABS = ['overview', 'documents', 'products', 'orders', 'payouts', 'activity'] as const;
type TabType = typeof VALID_TABS[number];

const formatDeactivationDate = (value?: string | null) => {
  if (!value) return 'Not available';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not available';
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);
  const formatted = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${formatted.day} ${formatted.month} ${formatted.year}, ${formatted.hour}:${formatted.minute} ${formatted.dayPeriod.toUpperCase()}`;
};

export const VendorDetailPage: React.FC = () => {
  const { vendorId } = useParams<{ vendorId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabListRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const { showToast, toastMessage } = useVerification();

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
  const [productCategoryFilter, setProductCategoryFilter] = useState('ALL');
  const [productStatusFilter, setProductStatusFilter] = useState('ALL');
  const [productsSummary, setProductsSummary] = useState<{
    totalProducts: number;
    activeCount: number;
    inactiveCount: number;
    outOfStockCount: number;
  } | null>(null);
  const [categoriesUsed, setCategoriesUsed] = useState<any[]>([]);
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [productToDeactivate, setProductToDeactivate] = useState<any | null>(null);
  const [deactivationReason, setDeactivationReason] = useState('');
  const [isDeactivatingProduct, setIsDeactivatingProduct] = useState(false);
  const [deactivationDetailsProduct, setDeactivationDetailsProduct] = useState<any | null>(null);
  const [isBulkDeactivateOpen, setIsBulkDeactivateOpen] = useState(false);
  const [bulkDeactivationReason, setBulkDeactivationReason] = useState('');
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);

  const [ordersList, setOrdersList] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [payoutsList, setPayoutsList] = useState<any[]>([]);
  const [payoutsLoading, setPayoutsLoading] = useState(false);

  const [activityList, setActivityList] = useState<any[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);

  useEffect(() => {
    if (!deactivationDetailsProduct) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDeactivationDetailsProduct(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [deactivationDetailsProduct]);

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

  const fetchProducts = useCallback(async () => {
    if (!vendorId) return;
    setProductsLoading(true);
    try {
      const res = await vendorsService.getVendorProducts(vendorId, {
        search: productSearch || undefined,
        categoryId: productCategoryFilter !== 'ALL' ? productCategoryFilter : undefined,
        status: productStatusFilter !== 'ALL' ? productStatusFilter : undefined,
      });
      setProductsList(res.listings);
      if (res.summary) {
        setProductsSummary(res.summary);
      }
      if (res.categoriesUsed) {
        setCategoriesUsed(res.categoriesUsed);
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load products');
    } finally {
      setProductsLoading(false);
    }
  }, [vendorId, productSearch, productCategoryFilter, productStatusFilter, showToast]);

  useEffect(() => {
    adminApi
      .getCategories(true)
      .then((res) => {
        if (res?.items && res.items.length > 0) {
          const flatList: Category[] = [];
          for (const root of res.items) {
            flatList.push({
              id: root.id,
              name: root.name,
              iconName: root.iconName || 'ShoppingBag',
              productCount: root._count?.products || 0,
              isActive: root.isActive ?? true,
            });
            if (root.subCategories) {
              for (const sub of root.subCategories) {
                flatList.push({
                  id: sub.id,
                  name: sub.name,
                  iconName: sub.iconName || 'Tag',
                  productCount: sub._count?.products || 0,
                  isActive: sub.isActive ?? true,
                });
              }
            }
          }
          if (flatList.length > 0) {
            setAllCategories(flatList);
            return;
          }
        }
        categoriesService.getCategories().then((cRes) => {
          if (cRes.data) setAllCategories(cRes.data);
        });
      })
      .catch(() => {
        categoriesService.getCategories().then((cRes) => {
          if (cRes.data) setAllCategories(cRes.data);
        });
      });
  }, []);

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
      fetchProducts();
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

  // Split documents into required vs optional
  const { requiredDocs, optionalDocs, requiredApprovedCount } = useMemo(() => {
    const required: any[] = [];
    const optional: any[] = [];
    documents.forEach((doc) => {
      const isOpt =
        doc.requirementLevel === 'OPTIONAL' ||
        doc.name?.toLowerCase().includes('optional') ||
        doc.documentType?.toLowerCase().includes('opt_');
      if (isOpt) {
        optional.push(doc);
      } else {
        required.push(doc);
      }
    });
    const approved = required.filter((d) => d.status === 'APPROVED').length;
    return { requiredDocs: required, optionalDocs: optional, requiredApprovedCount: approved };
  }, [documents]);

  // Master Product status toggle with optimistic UI + error rollback
  const handleToggleProductStatus = async (item: any) => {
    if (!item) return;
    if (item.isActive) {
      setProductToDeactivate(item);
      setDeactivationReason('');
      return;
    }

    const prevList = [...productsList];
    setProductsList((prev) =>
      prev.map((p) => (p.id === item.id ? { ...p, isActive: true, status: 'Active', isDisabledByAdmin: false } : p))
    );

    try {
      await vendorsService.updateMasterProductStatus(item.id, 'ACTIVE');
      showToast(`Product "${item.productName || item.name}" activated`);
      fetchProducts();
    } catch (err: any) {
      setProductsList(prevList);
      showToast(err?.message || 'Failed to activate product');
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!productToDeactivate || isDeactivatingProduct || !deactivationReason.trim()) return;
    const target = productToDeactivate;
    const reason = deactivationReason.trim();

    setIsDeactivatingProduct(true);
    try {
      const updated = await vendorsService.updateMasterProductStatus(target.id, 'INACTIVE', reason);
      setProductsList((prev) =>
        prev.map((p) =>
          p.id === target.id
            ? {
                ...p,
                isActive: false,
                status: 'Inactive',
                isDisabledByAdmin: true,
                disabledReason: reason,
                deactivatedAt: updated.deactivatedAt,
                deactivatedBy: updated.deactivatedBy,
              }
            : p
        )
      );
      setProductToDeactivate(null);
      setDeactivationReason('');
      showToast(`Product "${target.productName || target.name}" deactivated`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to deactivate product');
    } finally {
      setIsDeactivatingProduct(false);
    }
  };

  const handleCancelDeactivate = () => {
    if (isDeactivatingProduct) return;
    setProductToDeactivate(null);
    setDeactivationReason('');
  };

  const handleSelectAllProducts = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedProductIds(productsList.map((p) => p.id));
    } else {
      setSelectedProductIds([]);
    }
  };

  const handleToggleSelectProduct = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkActivate = async () => {
    if (selectedProductIds.length === 0) return;
    const count = selectedProductIds.length;
    const prevList = [...productsList];
    setProductsList((prev) =>
      prev.map((p) => (selectedProductIds.includes(p.id) ? { ...p, isActive: true, status: 'Active' } : p))
    );

    try {
      await vendorsService.bulkUpdateMasterProductStatus(selectedProductIds, 'ACTIVE');
      showToast(`${count} products activated`);
      setSelectedProductIds([]);
      fetchProducts();
    } catch (err: any) {
      setProductsList(prevList);
      showToast(err?.message || 'Bulk activation failed');
    }
  };

  const handleConfirmBulkDeactivate = async () => {
    if (selectedProductIds.length === 0) return;
    const count = selectedProductIds.length;
    const reason = bulkDeactivationReason.trim() || undefined;

    const prevList = [...productsList];
    setProductsList((prev) =>
      prev.map((p) =>
        selectedProductIds.includes(p.id)
          ? { ...p, isActive: false, status: 'Inactive', isDisabledByAdmin: true, disabledReason: reason }
          : p
      )
    );
    setIsBulkDeactivateOpen(false);

    try {
      await vendorsService.bulkUpdateMasterProductStatus(selectedProductIds, 'INACTIVE', reason);
      showToast(`${count} products deactivated`);
      setSelectedProductIds([]);
      fetchProducts();
    } catch (err: any) {
      setProductsList(prevList);
      showToast(err?.message || 'Bulk deactivation failed');
    }
  };

  const isValidUUID = (id?: string): boolean => {
    if (!id) return false;
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  };

  const handleSaveNewProduct = async (productData: any) => {
    try {
      let targetCatId = productData.categoryId;
      if (!targetCatId || !isValidUUID(targetCatId)) {
        const found =
          allCategories.find((c) => (c.id === productData.categoryId || c.name === productData.category) && isValidUUID(c.id)) ||
          allCategories.find((c) => isValidUUID(c.id));

        if (found) {
          targetCatId = found.id;
        } else {
          const res = await adminApi.getCategories(true);
          const backendCat =
            res?.items?.find((c: any) => c.name === productData.category && isValidUUID(c.id)) ||
            res?.items?.find((c: any) => isValidUUID(c.id));
          if (backendCat) {
            targetCatId = backendCat.id;
          }
        }
      }

      if (!targetCatId || !isValidUUID(targetCatId)) {
        throw new Error('Please select a valid category from the system catalogue.');
      }

      const fallbackName = `${productData.brand || 'Product'} ${productData.unit || 'Standard'}`.trim();
      const finalName = productData.name?.trim() || fallbackName;

      const mapUnitType = (unitStr: string): 'GRAM' | 'KG' | 'MILLILITER' | 'LITER' | 'PIECE' | 'PACK' | 'METER' => {
        const u = (unitStr || '').toLowerCase();
        if (u.includes('kg')) return 'KG';
        if (u.includes('500 g') || u.includes('g') && !u.includes('pkg')) return 'GRAM';
        if (u.includes('ml')) return 'MILLILITER';
        if (u.includes('l') && !u.includes('pack')) return 'LITER';
        if (u.includes('pack')) return 'PACK';
        return 'PIECE';
      };

      await adminApi.createProduct({
        name: finalName,
        description: productData.description || undefined,
        categoryId: targetCatId,
        hsnCode: productData.hsnCode || undefined,
        status: productData.status === 'Active' ? 'ACTIVE' : 'DRAFT',
        variants: [
          {
            sku: productData.sku || `SKU-${Date.now().toString().slice(-6)}`,
            variantName: productData.unit || 'Standard',
            unitQuantity: 1,
            unitType: mapUnitType(productData.unit),
            mrpPaisa: String(Math.round((productData.mrp || 100) * 100)),
            salePricePaisa: String(Math.round((productData.salePrice || 90) * 100)),
            isDefault: true,
          },
        ],
        ...({
          vendorId: productData.vendorId || vendorId || vendor?.id,
          imageUrl: productData.imageUrl,
          unit: productData.unit,
          mrpPaisa: String(Math.round((productData.mrp || 100) * 100)),
          salePricePaisa: String(Math.round((productData.salePrice || 90) * 100)),
          stock: 50,
          hsnCode: productData.hsnCode || undefined,
        } as any),
      });

      showToast('Product added successfully for this vendor');
      setIsAddProductOpen(false);
      await fetchProducts();
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to create product';
      showToast(errMsg);
      throw new Error(errMsg);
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
        const effectiveReason = reason || remarks || 'Policy violation';
        setVendor((prev) => (prev ? { ...prev, status: 'Suspended', statusReason: effectiveReason, statusRemarks: remarks } : null));
        await vendorsService.updateVendorStatus(vendor.id, 'Suspended', effectiveReason, remarks);
        showToast('Vendor suspended successfully');
      } else if (confirmAction === 'reactivate') {
        setVendor((prev) => (prev ? { ...prev, status: 'Active', statusReason: undefined, statusRemarks: undefined } : null));
        await vendorsService.updateVendorStatus(vendor.id, 'Active', undefined, remarks);
        showToast('Vendor reactivated successfully');
      } else if (confirmAction === 'set_inactive') {
        const effectiveReason = reason || remarks || 'Administrative deactivation';
        setVendor((prev) => (prev ? { ...prev, status: 'Inactive', statusReason: effectiveReason, statusRemarks: remarks } : null));
        await vendorsService.updateVendorStatus(vendor.id, 'Inactive', effectiveReason, remarks);
        showToast('Vendor marked as inactive');
      } else if (confirmAction === 'set_active') {
        setVendor((prev) => (prev ? { ...prev, status: 'Active', statusReason: undefined, statusRemarks: undefined } : null));
        await vendorsService.updateVendorStatus(vendor.id, 'Active');
        showToast('Vendor marked as active');
      }
      await fetchVendorDetails();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update vendor status');
      await fetchVendorDetails();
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
              {(vendor.statusReason || vendor.statusRemarks) && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-sans font-medium bg-rose-50 text-rose-700 border border-rose-200">
                  Reason: {vendor.statusReason || vendor.statusRemarks}
                </span>
              )}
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
          <div className="space-y-6">
            {/* Vendor Rejection Notice Banner */}
            {(vendor.verificationStatus === 'Rejected' || (vendor as any).verificationStatus === 'REJECTED') && (
              <div className="p-4 rounded-[18px] bg-rose-50 border border-rose-200 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-rose-900 uppercase tracking-wide">
                    Vendor Onboarding Application is Rejected
                  </h4>
                  <p className="text-xs text-rose-700 mt-0.5 leading-relaxed">
                    This vendor's overall store application was rejected by admin. Individual documents below show their respective review status when they were checked.
                  </p>
                  {((vendor as any).statusReason || (vendor as any).deactivationReason) && (
                    <p className="text-xs text-rose-900 mt-1.5 font-medium bg-rose-100/70 px-2.5 py-1 rounded-[8px] inline-block">
                      Rejection Reason: {(vendor as any).statusReason || (vendor as any).deactivationReason}
                    </p>
                  )}
                </div>
              </div>
            )}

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
                {requiredApprovedCount}/{requiredDocs.length} required verified · {optionalDocs.length} optional
              </span>
            </div>

            {docsLoading ? (
              <div className="w-full py-12 flex justify-center bg-white rounded-[20px] border border-primary/10">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <>
                {/* 1. Required Documents Section */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-sans font-semibold text-ink uppercase tracking-wider flex items-center gap-2">
                      <span>Required Documents</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary/10 text-primary font-medium">
                        {requiredApprovedCount}/{requiredDocs.length} verified
                      </span>
                    </h4>
                  </div>
                  {requiredDocs.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {requiredDocs.map((doc) => {
                        const isAgreement =
                          doc.documentType === 'VENDOR_AGREEMENT' ||
                          doc.name?.toLowerCase().includes('agreement');
                        const isApproved = doc.status === 'APPROVED';
                        const documentName = doc.name ||
                          (typeof doc.documentType === 'string' ? doc.documentType : doc.documentType?.name) ||
                          'Document';
                        return (
                          <div
                            key={doc.id}
                            className="p-4 rounded-[16px] bg-white border border-primary/10 shadow-xs flex flex-col justify-between"
                          >
                            <div className="flex flex-col sm:flex-row items-start gap-3">
                              <div className="flex flex-col items-center gap-2 flex-shrink-0">
                                <DocumentPreviewTile
                                  documentName={documentName}
                                  onPreview={() => setLightboxDoc(documentName)}
                                />
                                <DocumentDownloadButton
                                  documentName={documentName}
                                  fileUrl={doc.fileUrl}
                                  onPreview={() => setLightboxDoc(documentName)}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                              <span
                                title={documentName}
                                className="block text-xs font-sans font-semibold text-ink break-words [overflow-wrap:anywhere]"
                              >
                                {documentName}
                              </span>
                              <div className="mt-2 text-xs font-mono text-ink/80 bg-neutral/50 p-2 rounded-[8px] flex items-center justify-between gap-2">
                                <span>{doc.documentNumberMasked || '••••••••'}</span>
                                {isAgreement && isApproved && (
                                  <span className="text-[10px] font-sans text-secondary font-medium">
                                    Platform e-Sign
                                  </span>
                                )}
                              </div>
                              {doc.rejectReason && (
                                <p className="mt-1.5 text-[11px] font-sans text-rose-600 bg-rose-50 p-1.5 rounded break-words [overflow-wrap:anywhere]">
                                  Reason: {doc.rejectReason}
                                </p>
                              )}
                              <div className="mt-2">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium inline-flex ${
                                    isApproved
                                      ? 'bg-primary text-white'
                                      : doc.status === 'REJECTED'
                                      ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                      : 'bg-secondary/20 text-primary border border-secondary/40'
                                  }`}
                                >
                                  {isAgreement && isApproved ? 'Signed' : doc.status}
                                </span>
                              </div>
                            </div>
                          </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-4 text-center text-xs text-ink/50 bg-white rounded-[16px] border border-primary/10">
                      No required documents uploaded.
                    </div>
                  )}
                </div>

                {/* 2. Optional Documents Section */}
                {optionalDocs.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-sans font-semibold text-ink/80 uppercase tracking-wider flex items-center gap-2">
                        <span>Optional Documents</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-neutral text-ink/60 font-medium border border-primary/10">
                          {optionalDocs.length} on file
                        </span>
                      </h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {optionalDocs.map((doc) => {
                        const isApproved = doc.status === 'APPROVED';
                        const documentName = doc.name ||
                          (typeof doc.documentType === 'string' ? doc.documentType : doc.documentType?.name) ||
                          'Optional Document';
                        return (
                          <div
                            key={doc.id}
                            className="p-4 rounded-[16px] bg-white border border-primary/10 shadow-xs flex flex-col justify-between"
                          >
                            <div className="flex flex-col sm:flex-row items-start gap-3">
                              <div className="flex flex-col items-center gap-2 flex-shrink-0">
                                <DocumentPreviewTile
                                  documentName={documentName}
                                  onPreview={() => setLightboxDoc(documentName)}
                                />
                                <DocumentDownloadButton
                                  documentName={documentName}
                                  fileUrl={doc.fileUrl}
                                  onPreview={() => setLightboxDoc(documentName)}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <span
                                  title={documentName}
                                  className="block text-xs font-sans font-semibold text-ink break-words [overflow-wrap:anywhere]"
                                >
                                  {documentName}
                                </span>
                              <div className="mt-2 text-xs font-mono text-ink/80 bg-neutral/50 p-2 rounded-[8px] break-all">
                                {doc.documentNumberMasked || '••••••••'}
                              </div>
                              {doc.rejectReason && (
                                <p className="mt-1.5 text-[11px] font-sans text-rose-600 bg-rose-50 p-1.5 rounded break-words [overflow-wrap:anywhere]">
                                  Reason: {doc.rejectReason}
                                </p>
                              )}
                              <div className="mt-2">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium inline-flex ${
                                    isApproved
                                      ? 'bg-primary text-white'
                                      : doc.status === 'REJECTED'
                                      ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                      : 'bg-secondary/20 text-primary border border-secondary/40'
                                  }`}
                                >
                                  {doc.status}
                                </span>
                              </div>
                            </div>
                          </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 3: PRODUCTS (VENDOR CATALOGUE & STORE OFFERINGS) */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            {/* Top Stat Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-[16px] bg-white border border-primary/10 shadow-xs flex items-center gap-3">
                <div className="w-9 h-9 rounded-[10px] bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] text-ink/55 font-medium uppercase tracking-wider">Total Products</div>
                  <div className="text-lg font-bold text-ink">
                    {productsSummary?.totalProducts ?? productsList.length}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-[16px] bg-white border border-primary/10 shadow-xs flex items-center gap-3">
                <div className="w-9 h-9 rounded-[10px] bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] text-ink/55 font-medium uppercase tracking-wider">Active</div>
                  <div className="text-lg font-bold text-emerald-700">
                    {productsSummary?.activeCount ?? productsList.filter((p) => p.isActive).length}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-[16px] bg-white border border-primary/10 shadow-xs flex items-center gap-3">
                <div className="w-9 h-9 rounded-[10px] bg-rose-50 text-rose-700 flex items-center justify-center flex-shrink-0">
                  <XCircle className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] text-ink/55 font-medium uppercase tracking-wider">Inactive</div>
                  <div className="text-lg font-bold text-rose-700">
                    {productsSummary?.inactiveCount ?? productsList.filter((p) => !p.isActive).length}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-[16px] bg-white border border-primary/10 shadow-xs flex items-center gap-3">
                <div className="w-9 h-9 rounded-[10px] bg-amber-50 text-amber-700 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] text-ink/55 font-medium uppercase tracking-wider">Out of Stock</div>
                  <div className="text-lg font-bold text-amber-700">
                    {productsSummary?.outOfStockCount ?? productsList.filter((p) => (p.stock || 0) === 0).length}
                  </div>
                </div>
              </div>
            </div>

            {/* Filter and Action Bar */}
            <div className="p-3.5 sm:p-4 rounded-[20px] bg-white border border-primary/10 shadow-xs flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap flex-1 min-w-[280px]">
                {/* Search */}
                <SearchInput
                  value={productSearch}
                  onChange={setProductSearch}
                  placeholder="Search by product name, SKU..."
                  containerClassName="w-full sm:w-56"
                  className="py-1.5 min-h-[36px] rounded-full border border-primary/10 focus:ring-2 focus:ring-secondary text-xs"
                />

                {/* Category Filter */}
                <select
                  value={productCategoryFilter}
                  onChange={(e) => setProductCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-full border border-primary/10 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-secondary"
                >
                  <option value="ALL">All Categories</option>
                  {categoriesUsed.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>

                {/* Status Filter */}
                <select
                  value={productStatusFilter}
                  onChange={(e) => setProductStatusFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-full border border-primary/10 bg-white text-ink focus:outline-none focus:ring-2 focus:ring-secondary"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>

                <button
                  type="button"
                  onClick={() => fetchProducts()}
                  className="p-2 rounded-full border border-primary/10 hover:bg-neutral/40 text-ink/70"
                  title="Refresh"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Add Product Button */}
              <button
                type="button"
                onClick={() => setIsAddProductOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-white text-xs font-semibold hover:opacity-90 transition-all shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product for Vendor
              </button>
            </div>

            {/* Bulk Actions Toolbar */}
            {selectedProductIds.length > 0 && (
              <div className="p-3 rounded-[16px] bg-primary/5 border border-primary/20 flex items-center justify-between gap-3 animate-fade-in">
                <span className="text-xs font-semibold text-primary">
                  {selectedProductIds.length} products selected
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleBulkActivate}
                    className="px-3 py-1 text-xs rounded-full bg-emerald-600 text-white font-medium hover:bg-emerald-700"
                  >
                    Activate Selected
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBulkDeactivationReason('');
                      setIsBulkDeactivateOpen(true);
                    }}
                    className="px-3 py-1 text-xs rounded-full bg-rose-600 text-white font-medium hover:bg-rose-700"
                  >
                    Deactivate Selected
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedProductIds([])}
                    className="px-2.5 py-1 text-xs text-ink/60 hover:text-ink"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            {/* Products Table */}
            <div className="w-full overflow-x-auto border border-primary/10 rounded-[20px] bg-white shadow-xs">
              <table className="w-full min-w-[750px] text-left text-xs font-sans border-collapse">
                <thead>
                  <tr className="bg-neutral/40 border-b border-primary/10 text-ink/70">
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={productsList.length > 0 && selectedProductIds.length === productsList.length}
                        onChange={handleSelectAllProducts}
                        className="rounded border-primary/20 text-primary focus:ring-primary"
                      />
                    </th>
                    <th className="py-3 px-4 font-medium">Product Details</th>
                    <th className="py-3 px-4 font-medium">SKU</th>
                    <th className="py-3 px-4 font-medium">Price / MRP</th>
                    <th className="py-3 px-4 font-medium">Stock</th>
                    <th className="py-3 px-4 font-medium">Catalogue Status</th>
                    <th className="py-3 px-4 font-medium">Approval</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {productsLoading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-ink/50">
                        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        Loading vendor products...
                      </td>
                    </tr>
                  ) : productsList.length > 0 ? (
                    productsList.map((item) => {
                      const productName = item.name || item.productName || 'Product';
                      const sku = item.sku || '-';
                      const priceDisplay = item.price || (item.pricePaisa ? `₹${(item.pricePaisa / 100).toFixed(2)}` : '₹0');
                      const mrpDisplay = item.mrp || (item.mrpPaisa ? `₹${(item.mrpPaisa / 100).toFixed(2)}` : priceDisplay);
                      const stockDisplay = item.stock ?? 0;
                      const isLive = item.isActive && !item.isDisabledByAdmin;
                      const isSelected = selectedProductIds.includes(item.id);

                      return (
                        <tr
                          key={item.id}
                          className={`border-b border-primary/5 hover:bg-neutral/20 transition-colors last:border-b-0 ${
                            isSelected ? 'bg-primary/[0.03]' : ''
                          }`}
                        >
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectProduct(item.id)}
                              className="rounded border-primary/20 text-primary focus:ring-primary"
                            />
                          </td>
                          <td className="py-3 px-4 text-ink font-medium">
                            <div className="flex items-center gap-2.5">
                              {item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt={productName}
                                  className="w-9 h-9 rounded-[8px] object-cover border border-primary/10 flex-shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-[8px] bg-neutral/60 text-ink/40 flex items-center justify-center flex-shrink-0">
                                  <Package className="w-4 h-4" />
                                </div>
                              )}
                              <div>
                                <div className="text-[13px] font-normal text-ink line-clamp-1">{productName}</div>
                                <div className="text-[11px] text-ink/50 flex items-center gap-2 mt-0.5">
                                  <span>{item.category || 'General'}</span>
                                  {item.unit && <span>· {item.unit}</span>}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-ink/65 font-mono text-[11px]">{sku}</td>
                          <td className="py-3 px-4">
                            <div className="text-[13px] font-normal text-ink">{priceDisplay}</div>
                            {mrpDisplay !== priceDisplay && (
                              <div className="text-[11px] text-ink/40 line-through">{mrpDisplay}</div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-normal ${
                                stockDisplay > 10
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : stockDisplay > 0
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {stockDisplay > 0 ? `${stockDisplay} in stock` : 'Out of stock'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              {item.isDisabledByAdmin ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-normal bg-rose-50 text-rose-700 border border-rose-200">
                                  Disabled by Admin
                                </span>
                              ) : item.isActive ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-normal bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Active
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-normal bg-neutral/80 text-ink/60 border border-primary/10">
                                  Inactive
                                </span>
                              )}
                              {(!item.isActive || item.isDisabledByAdmin) && (
                                <button
                                  type="button"
                                  aria-label="View deactivation details"
                                  title="View details"
                                  onClick={() => setDeactivationDetailsProduct({ ...item, productName, sku })}
                                  className="inline-flex items-center justify-center w-6 h-6 rounded-full text-ink/60 hover:text-primary hover:bg-neutral focus:outline-none focus:ring-2 focus:ring-secondary"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-normal ${
                                item.isApproved
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {item.isApproved ? 'Approved' : 'Pending'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleProductStatus(item)}
                              className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
                                item.isActive
                                  ? 'border border-rose-200 text-rose-700 hover:bg-rose-50'
                                  : 'bg-primary text-white hover:opacity-90'
                              }`}
                            >
                              {item.isActive ? 'Deactivate' : 'Reactivate'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-ink/50 text-xs">
                        <Package className="w-8 h-8 mx-auto text-ink/20 mb-2" />
                        No products found matching filters.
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

      {/* 4. Single Product Deactivation Modal */}
      {productToDeactivate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-[24px] p-6 max-w-md w-full shadow-lg border border-primary/10">
            <div className="flex items-center gap-2 text-rose-600 mb-2 font-semibold text-sm">
              <AlertTriangle className="w-5 h-5" />
              Deactivate Product
            </div>
            <p className="text-xs text-ink/70 mb-4">
              Are you sure you want to deactivate{' '}
              <span className="font-semibold text-ink">
                "{productToDeactivate.productName || productToDeactivate.name}"
              </span>
              ? It will immediately be hidden from the Customer App / Website catalog.
            </p>
            <div className="mb-4">
              <label className="block text-xs font-medium text-ink/70 mb-1">
                Reason for deactivation (optional)
              </label>
              <textarea
                value={deactivationReason}
                onChange={(e) => setDeactivationReason(e.target.value)}
                placeholder="e.g. Quality inspection, Policy violation, Vendor out of stock..."
                rows={3}
                className="w-full text-xs p-2.5 rounded-[12px] border border-primary/20 focus:outline-none focus:ring-2 focus:ring-secondary resize-none"
              />
            </div>
            <div className="flex items-center justify-end gap-3 mt-5 pt-3 border-t border-primary/10">
              <button
                type="button"
                onClick={handleCancelDeactivate}
                disabled={isDeactivatingProduct}
                className="px-5 py-2.5 text-xs font-medium text-ink/70 hover:bg-neutral rounded-full transition-colors border border-primary/15"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeactivate}
                disabled={!deactivationReason.trim() || isDeactivatingProduct}
                style={{ backgroundColor: '#e11d48', color: '#ffffff', opacity: !deactivationReason.trim() || isDeactivatingProduct ? 0.55 : 1 }}
                className="min-w-[132px] px-5 py-2.5 text-xs font-semibold disabled:cursor-not-allowed active:scale-95 rounded-full shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                {isDeactivatingProduct ? (
                  <span>Deactivating…</span>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Deactivate</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Bulk Deactivation Modal */}
      {isBulkDeactivateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-[24px] p-6 max-w-md w-full shadow-lg border border-primary/10">
            <div className="flex items-center gap-2 text-rose-600 mb-2 font-semibold text-sm">
              <AlertTriangle className="w-5 h-5" />
              Deactivate {selectedProductIds.length} Products
            </div>
            <p className="text-xs text-ink/70 mb-4">
              Are you sure you want to deactivate {selectedProductIds.length} selected products? They will immediately be hidden from the customer app.
            </p>
            <div className="mb-4">
              <label className="block text-xs font-medium text-ink/70 mb-1">
                Reason for bulk deactivation (optional)
              </label>
              <textarea
                value={bulkDeactivationReason}
                onChange={(e) => setBulkDeactivationReason(e.target.value)}
                placeholder="e.g. Vendor temporary suspension, seasonal catalog switch..."
                rows={3}
                className="w-full text-xs p-2.5 rounded-[12px] border border-primary/20 focus:outline-none focus:ring-2 focus:ring-secondary resize-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsBulkDeactivateOpen(false)}
                className="px-4 py-2 text-xs font-medium text-ink/70 hover:bg-neutral rounded-full"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmBulkDeactivate}
                className="px-4 py-2 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-full"
              >
                Deactivate All Selected
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Add Product for Vendor Modal */}
      {isAddProductOpen && vendor && (
        <ProductModal
          isOpen={isAddProductOpen}
          product={null}
          categories={allCategories}
          initialVendorId={vendor.id}
          isVendorLocked={true}
          onClose={() => setIsAddProductOpen(false)}
          onSave={handleSaveNewProduct}
        />
      )}

      {deactivationDetailsProduct && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/40 p-4 transition-opacity animate-fade-in"
          onClick={(event) => {
            if (event.target === event.currentTarget) setDeactivationDetailsProduct(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="deactivation-details-title"
            className="w-[92vw] max-w-[420px] max-h-[90vh] flex flex-col rounded-[16px] border border-primary/10 bg-white p-6 shadow-floating overflow-hidden select-none"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-primary/10 flex-shrink-0">
              <h2 id="deactivation-details-title" className="text-sm font-semibold text-ink leading-tight">
                Deactivation details
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setDeactivationDetailsProduct(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-ink/55 hover:text-ink hover:bg-neutral transition-colors focus:outline-none focus:ring-2 focus:ring-secondary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="overflow-y-auto pt-4 space-y-4 text-xs font-sans">
              {/* Context Badge */}
              <div>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                  Disabled by Admin
                </span>
              </div>

              {/* 1. Product Name + SKU */}
              <div>
                <dt className="text-[11px] font-normal text-ink/55 mb-1">Product</dt>
                <dd className="text-xs text-ink font-normal leading-snug break-words">
                  {deactivationDetailsProduct.productName || deactivationDetailsProduct.name}
                </dd>
                <dd className="mt-1 font-mono text-[10px] text-ink/50 break-all">
                  SKU: {deactivationDetailsProduct.sku || '-'}
                </dd>
              </div>

              {/* 2. Reason */}
              <div>
                <dt className="text-[11px] font-normal text-ink/55 mb-1">Reason</dt>
                <dd className="p-3 rounded-[12px] bg-neutral/80 border border-black/[0.04] text-xs text-ink font-normal leading-[1.6] whitespace-pre-wrap break-words" style={{ overflowWrap: 'anywhere' }}>
                  {deactivationDetailsProduct.disabledReason?.trim() || 'No reason provided'}
                </dd>
              </div>

              {/* 3. Deactivated on */}
              <div>
                <dt className="text-[11px] font-normal text-ink/55 mb-1">Deactivated on</dt>
                <dd className="text-xs text-ink font-normal">
                  {formatDeactivationDate(deactivationDetailsProduct.deactivatedAt)}
                </dd>
              </div>

              {/* 4. Deactivated by */}
              <div>
                <dt className="text-[11px] font-normal text-ink/55 mb-1">Deactivated by</dt>
                <dd className="text-xs text-ink font-normal break-words">
                  {deactivationDetailsProduct.deactivatedBy || 'Not available'}
                </dd>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-4 pt-3 border-t border-primary/10 flex items-center justify-end flex-shrink-0">
              <button
                type="button"
                onClick={() => setDeactivationDetailsProduct(null)}
                className="px-4 py-1.5 rounded-full text-xs font-sans text-ink/75 hover:text-ink bg-neutral hover:bg-neutral/80 border border-primary/10 transition-colors cursor-pointer font-medium"
              >
                Close
              </button>
            </div>
          </section>
        </div>,
        document.body
      )}

      {/* Floating Action Feedback Toast */}
      <Toast message={toastMessage} />
    </div>
  );
};
