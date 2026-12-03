import { adminClient, parseApiError } from './adminApi';
import { ManagementVendor, VendorProduct, TimelineEvent } from '../data/mockManagementData';

export interface VendorListParams {
  search?: string;
  category?: string;
  city?: string;
  status?: string;
  verificationStatus?: string;
  page?: number;
  limit?: number;
}

export interface VendorProductsParams {
  search?: string;
  categoryId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export function mapBackendVendorToManagement(v: any): ManagementVendor {
  if (!v) {
    return {
      id: '',
      storeName: 'Unknown Store',
      ownerName: 'Vendor',
      initials: 'VN',
      phone: '',
      email: '',
      joinedDate: 'Recently',
      productsCount: 0,
      ordersCount: 0,
      verificationStatus: 'Pending',
      status: 'Inactive',
      bankDetails: {
        accountMasked: 'XXXX-XXXX-0000',
        bankName: 'Not configured',
        ifsc: 'IFSC0000000',
      },
    } as any;
  }

  const nameParts = (v.ownerName || v.businessName || 'Vendor').trim().split(/\s+/);
  const initials =
    nameParts.length > 1
      ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
      : (v.businessName || 'VN').slice(0, 2).toUpperCase();

  const primaryBank = v.bankAccounts?.find((b: any) => b.isPrimary) || v.bankAccounts?.[0];
  const commissionPct = v.commissionRules?.[0] ? Number(v.commissionRules[0].ratePct) : 8;

  const statusMap: Record<string, 'Active' | 'Inactive' | 'Suspended'> = {
    ACTIVE: 'Active',
    INACTIVE: 'Inactive',
    SUSPENDED: 'Suspended',
  };

  const verMap: Record<string, 'Verified' | 'Pending' | 'Rejected'> = {
    APPROVED: 'Verified',
    PENDING: 'Pending',
    REJECTED: 'Rejected',
  };

  return {
    id: v.id,
    storeName: v.businessName,
    ownerName: v.ownerName,
    initials,
    phone: v.phone || v.user?.phone || '',
    email: v.email || v.user?.displayEmail || v.user?.emailNormalized || '',
    businessCategory: v.businessCategory,
    city: v.city,
    shopAddress: v.shopAddress,
    gstin: v.gstin || undefined,
    commissionPct,
    joinedDate: v.createdAt
      ? new Date(v.createdAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : 'Recently',
    productsCount: v.productsCount ?? (v.stores?.[0]?._count?.inventoryBalances ?? 0),
    ordersCount: v.ordersCount ?? 0,
    verificationStatus: verMap[v.verificationStatus] || 'Pending',
    status: statusMap[v.status] || 'Inactive',
    statusReason: v.statusReason,
    statusRemarks: v.statusRemarks,
    statusDate: v.statusChangedAt ? new Date(v.statusChangedAt).toLocaleDateString() : undefined,
    statusAdmin: v.statusChangedBy?.fullName,
    bankDetails: {
      accountMasked: primaryBank?.accountNumberMasked || 'XXXX-XXXX-0000',
      bankName: primaryBank?.bankName || 'Not configured',
      ifsc: primaryBank?.ifscCode || 'IFSC0000000',
    },
    lastPayout: '₹0',
    pendingPayout: '₹0',
    salesLast7Days: [3200, 4100, 3900, 5200, 6100, 7400, 5800],
    products: [],
    activity: [],
  };
}

export const vendorsService = {
  // POST /vendors
  createVendor: async (payload: Record<string, unknown>) => {
    const res = await adminClient.post('/vendors', payload);
    return res.data?.data ?? res.data;
  },

  // GET /vendors/options
  getVendorOptions: async (params?: { search?: string; status?: string }): Promise<Array<{
    id: string;
    name: string;
    businessName: string;
    ownerName?: string;
    status: string;
    verificationStatus: string;
    canAddProducts: boolean;
    category?: string;
    city?: string;
  }>> => {
    try {
      const res = await adminClient.get('/vendors/options', { params });
      return res.data?.options || res.data?.data || [];
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /vendors
  getVendors: async (params?: VendorListParams): Promise<{ vendors: ManagementVendor[]; meta: any }> => {
    try {
      const res = await adminClient.get('/vendors', { params });
      const rawVendors = res.data?.vendors || res.data?.items || res.data?.data?.vendors || [];
      const meta = res.data?.pagination || res.data?.meta || res.data?.data?.meta || { total: rawVendors.length, page: 1, limit: 50 };
      return {
        vendors: rawVendors.map(mapBackendVendorToManagement),
        meta,
      };
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /vendors/:id
  getVendorDetails: async (
    id: string
  ): Promise<{ vendor: ManagementVendor; stats: { productsCount: number; ordersCount: number } }> => {
    try {
      const res = await adminClient.get(`/vendors/${id}`);
      const raw = res.data?.vendor || res.data?.data?.vendor || res.data || {};
      const stats = res.data?.stats || res.data?.data?.stats || { productsCount: 0, ordersCount: 0 };
      const mapped = mapBackendVendorToManagement(raw);
      mapped.productsCount = stats.productsCount ?? mapped.productsCount;
      mapped.ordersCount = stats.ordersCount ?? mapped.ordersCount;
      return { vendor: mapped, stats };
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // PATCH /vendors/:id
  updateVendor: async (
    id: string,
    payload: {
      businessName?: string;
      ownerName?: string;
      businessCategory?: string;
      city?: string;
      shopAddress?: string;
      gstin?: string;
    }
  ): Promise<ManagementVendor> => {
    try {
      const res = await adminClient.patch(`/vendors/${id}`, payload);
      return mapBackendVendorToManagement(res.data?.data?.vendor);
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // PATCH /vendors/:id/status
  updateVendorStatus: async (
    id: string,
    status: 'Active' | 'Inactive' | 'Suspended',
    reason?: string,
    remarks?: string
  ): Promise<ManagementVendor> => {
    try {
      const backendStatus =
        status === 'Active' ? 'ACTIVE' : status === 'Suspended' ? 'SUSPENDED' : 'INACTIVE';
      const res = await adminClient.patch(`/vendors/${id}/status`, {
        status: backendStatus,
        reason,
        remarks,
      });
      const returnedVendor = res.data?.data?.vendor || res.data?.vendor;
      if (returnedVendor) {
        return mapBackendVendorToManagement(returnedVendor);
      }
      const details = await vendorsService.getVendorDetails(id);
      return details.vendor;
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // PATCH /vendors/:id/commission
  updateCommission: async (id: string, ratePct: number): Promise<any> => {
    try {
      const res = await adminClient.patch(`/vendors/${id}/commission`, { ratePct });
      return res.data?.data;
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /vendors/:id/documents
  getVendorDocuments: async (id: string): Promise<any[]> => {
    try {
      const res = await adminClient.get(`/vendors/${id}/documents`);
      return res.data?.documents || res.data?.data?.documents || [];
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /vendors/:id/products (Store-level listings)
  getVendorProducts: async (
    id: string,
    params?: VendorProductsParams
  ): Promise<{ listings: any[]; summary?: any; categoriesUsed?: any[]; meta: any }> => {
    try {
      const res = await adminClient.get(`/vendors/${id}/products`, { params });
      return {
        listings: res.data?.listings || res.data?.items || res.data?.products || [],
        summary: res.data?.summary,
        categoriesUsed: res.data?.categoriesUsed || [],
        meta: res.data?.meta || res.data?.pagination || { total: 0, page: 1, limit: 20 },
      };
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // Toggle master catalog product status with optional reason
  updateMasterProductStatus: async (
    productId: string,
    status: 'ACTIVE' | 'INACTIVE',
    reason?: string
  ): Promise<any> => {
    try {
      const res = await adminClient.patch(`/products/${productId}/status`, { status, reason });
      return res.data;
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // Bulk update master catalog product status
  bulkUpdateMasterProductStatus: async (
    productIds: string[],
    status: 'ACTIVE' | 'INACTIVE',
    reason?: string
  ): Promise<any> => {
    try {
      const res = await adminClient.post('/products/bulk-status', { productIds, status, reason });
      return res.data;
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // PATCH /vendors/:id/products/:variantId/status (Toggle store-level listing)
  updateProductListingStatus: async (
    id: string,
    variantId: string,
    isActive: boolean
  ): Promise<any> => {
    try {
      const res = await adminClient.patch(`/vendors/${id}/products/${variantId}/status`, {
        isActive,
      });
      return res.data?.data?.listing || res.data?.listing || res.data;
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /vendors/:id/orders
  getVendorOrders: async (id: string, params?: any): Promise<{ orders: any[]; meta: any }> => {
    try {
      const res = await adminClient.get(`/vendors/${id}/orders`, { params });
      return {
        orders: res.data?.data?.orders || [],
        meta: res.data?.data?.meta || { total: 0, page: 1, limit: 20 },
      };
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /vendors/:id/payouts
  getVendorPayouts: async (id: string, params?: any): Promise<{ payouts: any[]; meta: any }> => {
    try {
      const res = await adminClient.get(`/vendors/${id}/payouts`, { params });
      return {
        payouts: res.data?.data?.payouts || [],
        meta: res.data?.data?.meta || { total: 0, page: 1, limit: 20 },
      };
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /vendors/:id/activity
  getVendorActivity: async (id: string, params?: any): Promise<{ activity: any[]; meta: any }> => {
    try {
      const res = await adminClient.get(`/vendors/${id}/activity`, { params });
      return {
        activity: res.data?.data?.activity || [],
        meta: res.data?.data?.meta || { total: 0, page: 1, limit: 20 },
      };
    } catch (err) {
      throw parseApiError(err);
    }
  },
};
