import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useVerification } from '../../context/VerificationContext';
import { ManagementVendor, ManagementRider } from '../../data/mockManagementData';
import { vendorsService } from '../../services/vendorsService';
import { ridersService } from '../../services/ridersService';
import { StatCardTotal } from './StatCardTotal';
import { StatCardActive } from './StatCardActive';
import { StatCardPending } from './StatCardPending';
import { StatCardSuspended } from './StatCardSuspended';
import { PersonRow } from './PersonRow';
import { PersonFormModal } from './PersonFormModal';
import { ConfirmActionModal, ActionType } from './ConfirmActionModal';
import { PaginationControl } from '../common/PaginationControl';
import { CustomSelect } from '../common/CustomSelect';
import { SearchInput } from '../common/SearchInput';
import { Toast } from '../verification/Toast';
import { Search, Upload, Plus, ChevronDown } from 'lucide-react';

export interface ManagementPageConfig {
  type: 'vendor' | 'rider';
  title: string;
  subtitle: string;
  addBtnText: string;
  itemLabel: string; // "vendors" or "riders"
  categoriesOrVehicleTypes: string[];
  filter1Label: string; // "Category" or "Vehicle Type"
}

export const ManagementPage: React.FC<{ config: ManagementPageConfig }> = ({ config }) => {
  const navigate = useNavigate();
  const { toastMessage, showToast } = useVerification();

  const isVendor = config.type === 'vendor';

  // ──────────── REAL BACKEND API STATE ────────────
  const [items, setItems] = useState<(ManagementVendor | ManagementRider)[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isVendor) {
        const res = await vendorsService.getVendors({ limit: 100 });
        setItems(res.vendors);
      } else {
        const res = await ridersService.getRiders({ limit: 100 });
        setItems(res.riders);
      }
    } catch (err: any) {
      setError(err?.message || `Failed to load ${config.itemLabel}`);
    } finally {
      setLoading(false);
    }
  }, [isVendor, config.itemLabel]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const rawList: (ManagementVendor | ManagementRider)[] = items;

  // ──────────── PERSISTENT TOOLBAR FILTERS STATE ────────────
  const storageKey = `mgmt_state_${config.type}`;
  const savedState = useMemo(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  }, [storageKey]);

  const [searchInput, setSearchInput] = useState(savedState?.searchInput || '');
  const [debouncedSearch, setDebouncedSearch] = useState(savedState?.searchInput || '');
  const [filter1, setFilter1] = useState(savedState?.filter1 || 'All'); // Category (Vendor) or Vehicle Type (Rider)
  const [availabilityFilter, setAvailabilityFilter] = useState(savedState?.availabilityFilter || 'All'); // Rider only
  const [accountStatusFilter, setAccountStatusFilter] = useState(savedState?.accountStatusFilter || 'All'); // All | Active | Inactive | Suspended
  const [verificationFilter, setVerificationFilter] = useState(savedState?.verificationFilter || 'All'); // All | Verified | Pending | Rejected

  // Pagination
  const [currentPage, setCurrentPage] = useState(savedState?.currentPage || 1);
  const [pageSize, setPageSize] = useState(8);

  // Save list state to sessionStorage whenever it changes
  useEffect(() => {
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          searchInput,
          filter1,
          availabilityFilter,
          accountStatusFilter,
          verificationFilter,
          currentPage,
        })
      );
    } catch {
      // Ignore sessionStorage errors
    }
  }, [storageKey, searchInput, filter1, availabilityFilter, accountStatusFilter, verificationFilter, currentPage]);

  // Modal states
  const [formItem, setFormItem] = useState<ManagementVendor | ManagementRider | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Confirm Action Modal
  const [confirmAction, setConfirmAction] = useState<ActionType | null>(null);
  const [actionTarget, setActionTarget] = useState<ManagementVendor | ManagementRider | null>(null);

  // Debounce search input by 200ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setCurrentPage(1);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Combined filtering
  const filteredList = useMemo(() => {
    return rawList.filter((item) => {
      // 1. Filter 1: Category (Vendor) or Vehicle Type (Rider)
      if (filter1 !== 'All') {
        if (isVendor) {
          if ((item as ManagementVendor).businessCategory !== filter1) return false;
        } else {
          if ((item as ManagementRider).vehicleType !== filter1) return false;
        }
      }

      // 2. Rider Availability filter
      if (!isVendor && availabilityFilter !== 'All') {
        if ((item as ManagementRider).availability !== availabilityFilter) return false;
      }

      // 3. Account Status filter
      if (accountStatusFilter !== 'All' && item.status !== accountStatusFilter) {
        return false;
      }

      // 4. Verification filter
      if (verificationFilter !== 'All' && item.verificationStatus !== verificationFilter) {
        return false;
      }

      // 5. Debounced Search (name, city, phone, email)
      if (debouncedSearch.trim()) {
        const q = debouncedSearch.toLowerCase().trim();
        const nameVal = isVendor
          ? (item as ManagementVendor).storeName?.toLowerCase() || ''
          : (item as ManagementRider).name?.toLowerCase() || '';
        const ownerVal = isVendor
          ? (item as ManagementVendor).ownerName?.toLowerCase() || ''
          : '';
        const cityVal = item.city?.toLowerCase() || '';
        const phoneVal = item.phone?.toLowerCase() || '';
        const emailVal = item.email?.toLowerCase() || '';

        const match =
          nameVal.includes(q) ||
          ownerVal.includes(q) ||
          cityVal.includes(q) ||
          phoneVal.includes(q) ||
          emailVal.includes(q);

        if (!match) return false;
      }

      return true;
    });
  }, [
    rawList,
    isVendor,
    filter1,
    availabilityFilter,
    accountStatusFilter,
    verificationFilter,
    debouncedSearch,
  ]);

  // Paginated list
  const totalPages = Math.ceil(filteredList.length / pageSize) || 1;
  const paginatedList = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredList.slice(start, start + pageSize);
  }, [filteredList, currentPage, pageSize]);

  // ──────────── STATS CALCULATION (Live from real backend records) ────────────
  const stats = useMemo(() => {
    let verified = 0;
    let pending = 0;
    let rejected = 0;
    let active = 0;
    let inactive = 0;
    let suspended = 0;

    rawList.forEach((item) => {
      if (item.verificationStatus === 'Verified') verified++;
      else if (item.verificationStatus === 'Rejected') rejected++;
      else pending++;

      if (isVendor) {
        if (item.status === 'Active') active++;
        else if (item.status === 'Suspended') suspended++;
        else inactive++;
      } else {
        // Riders: Online Now for card 2
        if ((item as ManagementRider).availability === 'Online') active++;
        if (item.status === 'Suspended') suspended++;
        if (item.status === 'Inactive') inactive++;
      }
    });

    const pendingPeople = rawList
      .filter((i) => i.verificationStatus === 'Pending')
      .map((i) => ({
        id: i.id,
        initials: i.initials,
        name: isVendor ? (i as ManagementVendor).storeName : (i as ManagementRider).name,
      }));

    return {
      total: rawList.length,
      verified,
      pending,
      rejected,
      active,
      inactive,
      suspended,
      pendingPeople,
    };
  }, [rawList, isVendor]);

  // Action handlers
  const handleOpenAction = (action: ActionType, target: ManagementVendor | ManagementRider) => {
    setActionTarget(target);
    setConfirmAction(action);
  };

  const handleConfirmAction = async (reason?: string, remarks?: string) => {
    if (!actionTarget || !confirmAction) return;

    try {
      if (isVendor) {
        if (confirmAction === 'suspend') {
          await vendorsService.updateVendorStatus(actionTarget.id, 'Suspended', reason || 'Policy violation', remarks);
          showToast('Vendor suspended successfully');
        } else if (confirmAction === 'reactivate') {
          await vendorsService.updateVendorStatus(actionTarget.id, 'Active', undefined, remarks);
          showToast('Vendor reactivated successfully');
        } else if (confirmAction === 'set_inactive') {
          await vendorsService.updateVendorStatus(actionTarget.id, 'Inactive', reason);
          showToast('Vendor marked as inactive');
        } else if (confirmAction === 'set_active') {
          await vendorsService.updateVendorStatus(actionTarget.id, 'Active');
          showToast('Vendor activated successfully');
        }
      } else {
        if (confirmAction === 'suspend') {
          await ridersService.updateRiderStatus(actionTarget.id, 'Suspended', reason || 'Policy violation', remarks);
          showToast('Rider suspended successfully');
        } else if (confirmAction === 'reactivate') {
          await ridersService.updateRiderStatus(actionTarget.id, 'Active', undefined, remarks);
          showToast('Rider reactivated successfully');
        } else if (confirmAction === 'set_inactive') {
          await ridersService.updateRiderStatus(actionTarget.id, 'Inactive', reason);
          showToast('Rider marked as inactive');
        } else if (confirmAction === 'set_active') {
          await ridersService.updateRiderStatus(actionTarget.id, 'Active');
          showToast('Rider activated successfully');
        }
      }
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update status');
    } finally {
      setConfirmAction(null);
      setActionTarget(null);
    }
  };

  const handleEditSubmit = async (formData: any) => {
    try {
      if (!formItem) {
        if (isVendor) {
          await vendorsService.createVendor({
            businessName: formData.storeName,
            ownerName: formData.ownerName,
            businessCategory: formData.businessCategory,
            city: formData.city,
            shopAddress: formData.shopAddress,
            gstin: formData.gstin || undefined,
            phone: formData.phone,
            email: formData.email,
            commissionPct: formData.commissionPct,
          } as any);
          showToast('Vendor created successfully');
        } else {
          await ridersService.createRider({
            fullName: formData.name,
            city: formData.city,
            address: formData.address,
            phone: formData.phone,
            email: formData.email,
            emergencyContactName: formData.emergencyContact?.name,
            emergencyContactRelation: formData.emergencyContact?.relation,
            emergencyContactPhone: formData.emergencyContact?.phone,
            vehicleType: formData.vehicleType,
            plateNumber: formData.vehicleNumber,
          } as any);
          showToast('Rider created successfully');
        }
        setIsFormOpen(false);
        setFormItem(null);
        await loadData();
        return;
      }

      if (isVendor) {
        await vendorsService.updateVendor(formItem.id, {
          businessName: formData.storeName,
          ownerName: formData.ownerName,
          businessCategory: formData.businessCategory,
          city: formData.city,
          shopAddress: formData.shopAddress,
          gstin: formData.gstin,
        });
        showToast('Vendor updated successfully');
      } else {
        await ridersService.updateRider(formItem.id, {
          fullName: formData.name,
          city: formData.city,
          address: formData.address,
          emergencyContactName: formData.emergencyContact?.name,
          emergencyContactRelation: formData.emergencyContact?.relation,
          emergencyContactPhone: formData.emergencyContact?.phone,
          vehicleType: formData.vehicleType,
          plateNumber: formData.vehicleNumber,
        });
        showToast('Rider updated successfully');
      }
      setIsFormOpen(false);
      setFormItem(null);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save changes');
    }
  };

  const handleExport = () => {
    if (items.length === 0) {
      showToast(`No ${config.itemLabel} to export`);
      return;
    }
    const headers = isVendor
      ? ['ID', 'Store Name', 'Owner Name', 'Phone', 'Email', 'Category', 'City', 'Status', 'Verification']
      : ['ID', 'Full Name', 'Phone', 'Email', 'Vehicle Type', 'City', 'Status', 'Verification'];
    const rows = items.map((i: any) =>
      isVendor
        ? [i.id, i.storeName, i.ownerName, i.phone, i.email, i.businessCategory, i.city, i.status, i.verificationStatus]
        : [i.id, i.fullName, i.phone, i.email, i.vehicleType, i.city, i.status, i.verificationStatus]
    );
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.map((c: any) => `"${(String(c ?? '')).replace(/"/g, '""')}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${isVendor ? 'vendors' : 'riders'}_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${items.length} ${config.itemLabel} to CSV`);
  };

  const handleOpenDocuments = (target: ManagementVendor | ManagementRider) => {
    navigate(`/document-verification?type=${config.type}&id=${target.id}`);
  };

  return (
    <div className="w-full flex flex-col gap-4 pb-12 pt-3">
      {/* ──────────── Top Actions Bar (Title/Subtitle handled by global Header) ──────────── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-sans text-ink/55 font-medium">
            {stats.total} registered {isVendor ? 'partner stores' : 'delivery partners'}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="h-[36px] px-4 rounded-full border border-primary/15 bg-white text-xs font-sans text-ink hover:bg-neutral flex items-center gap-1.5 transition-colors focus:ring-2 focus:ring-secondary shadow-xs"
          >
            <Upload className="w-3.5 h-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={() => {
              setFormItem(null);
              setIsFormOpen(true);
            }}
            className="h-[36px] px-4 rounded-full bg-primary text-white text-xs font-sans font-medium flex items-center gap-1.5 hover:opacity-90 active:scale-95 transition-all shadow-xs"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5] text-white" />
            {config.addBtnText}
          </button>
        </div>
      </div>

      {/* ──────────── RESPONSIVE STAT CARDS FOR < 1280px (ABOVE LIST) ──────────── */}
      <div className="grid min-[1440px]:hidden grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCardTotal
          title={isVendor ? 'Total Vendors' : 'Total Riders'}
          total={stats.total}
          verified={stats.verified}
          pending={stats.pending}
          rejected={stats.rejected}
          inactive={stats.inactive}
        />
        <StatCardActive
          title={isVendor ? 'Active Vendors' : 'Online Now'}
          activeCount={stats.active}
          total={stats.total}
          isRider={!isVendor}
          itemLabel={config.itemLabel}
        />
        <StatCardPending
          pendingCount={stats.pending}
          total={stats.total}
          pendingPeople={stats.pendingPeople}
          type={config.type}
        />
        <StatCardSuspended
          suspendedCount={stats.suspended}
          total={stats.total}
          items={rawList.map((i) => ({
            id: i.id,
            status: i.status,
            name: isVendor ? (i as ManagementVendor).storeName : (i as ManagementRider).name,
          }))}
        />
      </div>

      {/* ──────────── MAIN BODY GRID (DESKTOP >= 1280px: [1fr 270px]) ──────────── */}
      <div className="w-full grid grid-cols-1 min-[1440px]:grid-cols-[minmax(0,1fr)_270px] gap-4 items-start">
        {/* ──────────── LEFT COLUMN: Toolbar + List Rows + Pagination ──────────── */}
        <div className="w-full min-w-0 flex flex-col gap-3.5">
          {/* Toolbar */}
          <div className="w-full p-2.5 sm:p-3 rounded-[20px] bg-white border border-primary/10 shadow-xs flex flex-wrap items-center justify-between gap-2.5 select-none">
            {/* Search Input (name, city, phone, email) */}
            <SearchInput
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Search name, city or phone"
              containerClassName="flex-1 min-w-[200px]"
              className="py-2 rounded-full border border-primary/10 focus:ring-2 focus:ring-secondary"
            />

            {/* Filter Selects */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Filter 1: Category or Vehicle Type */}
              <CustomSelect
                value={filter1}
                onChange={(e) => {
                  setFilter1(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-[34px] px-3 text-xs font-sans bg-white border border-primary/10 rounded-full text-ink cursor-pointer focus:outline-none focus:ring-2 focus:ring-secondary shadow-xs"
              >
                <option value="All">All {config.filter1Label.toLowerCase()}s</option>
                {config.categoriesOrVehicleTypes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </CustomSelect>

              {/* Rider Availability Select (Riders only) */}
              {!isVendor && (
                <CustomSelect
                  value={availabilityFilter}
                  onChange={(e) => {
                    setAvailabilityFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-[34px] px-3 text-xs font-sans bg-white border border-primary/10 rounded-full text-ink cursor-pointer focus:outline-none focus:ring-2 focus:ring-secondary shadow-xs"
                >
                  <option value="All">All availability</option>
                  <option value="Online">Online</option>
                  <option value="Offline">Offline</option>
                  <option value="On delivery">On delivery</option>
                </CustomSelect>
              )}

              {/* Account Status Select (All / Active / Inactive / Suspended) */}
              <CustomSelect
                value={accountStatusFilter}
                onChange={(e) => {
                  setAccountStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-[34px] px-3 text-xs font-sans bg-white border border-primary/10 rounded-full text-ink cursor-pointer focus:outline-none focus:ring-2 focus:ring-secondary shadow-xs"
              >
                <option value="All">All status</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Suspended">Suspended</option>
              </CustomSelect>

              {/* Verification Select (All / Verified / Pending / Rejected) */}
              <CustomSelect
                value={verificationFilter}
                onChange={(e) => {
                  setVerificationFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-[34px] px-3 text-xs font-sans bg-white border border-primary/10 rounded-full text-ink cursor-pointer focus:outline-none focus:ring-2 focus:ring-secondary shadow-xs"
              >
                <option value="All">All verification</option>
                <option value="Verified">Verified</option>
                <option value="Pending">Pending</option>
                <option value="Rejected">Rejected</option>
              </CustomSelect>
            </div>
          </div>

          {/* Card Rows List (8 per page) */}
          <div className="flex flex-col gap-2.5 w-full">
            {loading ? (
              <div className="w-full py-16 flex flex-col items-center justify-center gap-2 text-ink/55 text-xs font-sans bg-white rounded-[20px] border border-black/[0.06]">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                <span>Loading {config.itemLabel}...</span>
              </div>
            ) : error ? (
              <div className="w-full py-12 px-4 flex flex-col items-center justify-center gap-3 text-center bg-white rounded-[20px] border border-black/[0.06]">
                <span className="text-xs text-ink/80 font-medium">{error}</span>
                <button
                  type="button"
                  onClick={() => loadData()}
                  className="px-4 py-1.5 rounded-full bg-primary text-white text-xs font-sans font-medium hover:opacity-90"
                >
                  Retry
                </button>
              </div>
            ) : paginatedList.length > 0 ? (
              paginatedList.map((item) => (
                <PersonRow
                  key={item.id}
                  type={config.type}
                  item={item}
                  onView={() => {
                    navigate(isVendor ? `/vendors/${item.id}` : `/riders/${item.id}`);
                  }}
                  onEdit={() => {
                    setFormItem(item);
                    setIsFormOpen(true);
                  }}
                  onSuspend={() => handleOpenAction('suspend', item)}
                  onReactivate={() => handleOpenAction('reactivate', item)}
                  onSetInactive={() => handleOpenAction('set_inactive', item)}
                  onSetActive={() => handleOpenAction('set_active', item)}
                  onOpenDocuments={() => handleOpenDocuments(item)}
                />
              ))
            ) : (
              <div className="w-full py-16 text-center text-ink/55 text-[13px] font-sans bg-white rounded-[20px] border border-black/[0.06]">
                No {config.itemLabel} match these filters.
              </div>
            )}
          </div>

          {/* Pagination Footer */}
          {!loading && !error && filteredList.length > 0 && (
            <div className="p-2 bg-white rounded-[18px] border border-black/[0.06]">
              <PaginationControl
                currentPage={currentPage}
                totalPages={totalPages}
                pageSize={pageSize}
                totalItems={filteredList.length}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
                itemLabel={config.itemLabel}
              />
            </div>
          )}
        </div>

        {/* ──────────── RIGHT COLUMN (270px, Desktop Sticky Top 16px) ──────────── */}
        <div className="hidden min-[1440px]:flex flex-col gap-[14px] w-[270px] flex-shrink-0 sticky top-4">
          {/* Card 1: Total */}
          <StatCardTotal
            title={isVendor ? 'Total Vendors' : 'Total Riders'}
            total={stats.total}
            verified={stats.verified}
            pending={stats.pending}
            rejected={stats.rejected}
            inactive={stats.inactive}
          />

          {/* Card 2: Active / Online */}
          <StatCardActive
            title={isVendor ? 'Active Vendors' : 'Online Now'}
            activeCount={stats.active}
            total={stats.total}
            isRider={!isVendor}
            itemLabel={config.itemLabel}
          />

          {/* Card 3: Pending Verification */}
          <StatCardPending
            pendingCount={stats.pending}
            total={stats.total}
            pendingPeople={stats.pendingPeople}
            type={config.type}
          />

          {/* Card 4: Suspended */}
          <StatCardSuspended
            suspendedCount={stats.suspended}
            total={stats.total}
            items={rawList.map((i) => ({
              id: i.id,
              status: i.status,
              name: isVendor ? (i as ManagementVendor).storeName : (i as ManagementRider).name,
            }))}
          />
        </div>
      </div>

      {/* ──────────── MODALS ──────────── */}
      {/* 1. Add / Edit Form Modal */}
      <PersonFormModal
        isOpen={isFormOpen}
        type={config.type}
        item={formItem}
        onClose={() => {
          setIsFormOpen(false);
          setFormItem(null);
        }}
        onSubmit={handleEditSubmit}
      />

      {/* 3. Confirm Action Modal */}
      <ConfirmActionModal
        isOpen={Boolean(confirmAction && actionTarget)}
        action={confirmAction}
        targetName={
          actionTarget
            ? isVendor
              ? (actionTarget as ManagementVendor).storeName
              : (actionTarget as ManagementRider).name
            : ''
        }
        isVerified={actionTarget?.verificationStatus === 'Verified'}
        onClose={() => {
          setConfirmAction(null);
          setActionTarget(null);
        }}
        onConfirm={handleConfirmAction}
        onOpenDocuments={() => {
          if (actionTarget) handleOpenDocuments(actionTarget);
        }}
      />

      {/* Black Toast Notification */}
      <Toast message={toastMessage} />
    </div>
  );
};
