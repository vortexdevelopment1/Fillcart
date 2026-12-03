import { adminClient, parseApiError } from './adminApi';
import { ManagementRider, RiderDeliveryRecord, TimelineEvent } from '../data/mockManagementData';

export interface RiderListParams {
  search?: string;
  city?: string;
  status?: string;
  availability?: string;
  verificationStatus?: string;
  vehicleType?: string;
  page?: number;
  limit?: number;
}

export function mapBackendRiderToManagement(r: any): ManagementRider {
  if (!r) {
    return {
      id: '',
      name: '',
      initials: 'RD',
      phone: '',
      email: '',
      city: '',
      status: 'Inactive',
      verificationStatus: 'Pending',
      rating: 5.0,
      joiningDate: '',
      vehicleType: 'Motorcycle',
      availability: 'Offline',
      liveStatus: 'Offline',
    } as any;
  }

  const nameParts = (r.fullName || 'Rider').trim().split(/\s+/);
  const initials =
    nameParts.length > 1
      ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
      : (r.fullName || 'RD').slice(0, 2).toUpperCase();

  const primaryVehicle = r.vehicles?.find((v: any) => v.isPrimary) || r.vehicles?.[0];
  const primaryBank = r.bankAccounts?.find((b: any) => b.isPrimary) || r.bankAccounts?.[0];

  const statusMap: Record<string, 'Active' | 'Inactive' | 'Suspended'> = {
    ACTIVE: 'Active',
    INACTIVE: 'Inactive',
    SUSPENDED: 'Suspended',
    PENDING_ONBOARDING: 'Inactive',
  };

  const availMap: Record<string, 'Online' | 'Offline' | 'On delivery'> = {
    ONLINE: 'Online',
    OFFLINE: 'Offline',
    ON_DELIVERY: 'On delivery',
  };

  const verMap: Record<string, 'Verified' | 'Pending' | 'Rejected'> = {
    APPROVED: 'Verified',
    PENDING: 'Pending',
    REJECTED: 'Rejected',
  };

  return {
    id: r.id,
    name: r.fullName,
    initials,
    phone: r.phone || r.user?.phone || '',
    email: r.email || r.user?.displayEmail || r.user?.emailNormalized || '',
    city: r.city,
    address: r.address,
    vehicleType: (primaryVehicle?.vehicleType as any) || 'Motorcycle',
    vehicleNumber: primaryVehicle?.plateNumber || '-',
    emergencyContact: {
      name: r.emergencyContactName || '',
      relation: r.emergencyContactRelation || '',
      phone: r.emergencyContactPhone || '',
    },
    availability: availMap[r.availability] || 'Offline',
    joinedDate: r.joinedDate
      ? new Date(r.joinedDate).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : 'Recently',
    deliveriesCompleted: r.deliveriesCompleted || 0,
    onTimePct: Number(r.onTimePct || 100),
    rating: Number(r.ratingAverage || 5.0),
    verificationStatus: verMap[r.verificationStatus] || 'Pending',
    status: statusMap[r.status] || 'Inactive',
    statusReason: r.statusReason,
    statusRemarks: r.statusRemarks,
    statusDate: r.statusChangedAt ? new Date(r.statusChangedAt).toLocaleDateString() : undefined,
    statusAdmin: r.statusChangedBy?.fullName,
    bankDetails: {
      accountMasked: primaryBank?.accountNumberMasked || 'XXXX-XXXX-0000',
      bankName: primaryBank?.bankName || 'Not configured',
    },
    lastPayout: '₹0',
    pendingPayout: '₹0',
    weeklyEarnings: [450, 620, 580, 710, 890, 1100, 950],
    recentDeliveries: [],
    activity: [],
  };
}

export const ridersService = {
  // POST /riders
  createRider: async (payload: Record<string, unknown>) => {
    const res = await adminClient.post('/riders', payload);
    return res.data?.data ?? res.data;
  },

  // GET /riders
  getRiders: async (params?: RiderListParams): Promise<{ riders: ManagementRider[]; meta: any }> => {
    try {
      const res = await adminClient.get('/riders', { params });
      const rawRiders = res.data?.riders || res.data?.items || res.data?.data?.riders || [];
      const meta = res.data?.pagination || res.data?.meta || res.data?.data?.meta || { total: rawRiders.length, page: 1, limit: 50 };
      return {
        riders: rawRiders.map(mapBackendRiderToManagement),
        meta,
      };
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /riders/:id
  getRiderDetails: async (id: string): Promise<ManagementRider> => {
    try {
      const res = await adminClient.get(`/riders/${id}`);
      const raw = res.data?.rider || res.data?.data?.rider || res.data || {};
      return mapBackendRiderToManagement(raw);
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // PATCH /riders/:id
  updateRider: async (
    id: string,
    payload: {
      fullName?: string;
      city?: string;
      address?: string;
      emergencyContactName?: string;
      emergencyContactRelation?: string;
      emergencyContactPhone?: string;
      vehicleType?: string;
      plateNumber?: string;
      make?: string;
      model?: string;
    }
  ): Promise<ManagementRider> => {
    try {
      const res = await adminClient.patch(`/riders/${id}`, payload);
      return mapBackendRiderToManagement(res.data?.data?.rider);
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // PATCH /riders/:id/status
  updateRiderStatus: async (
    id: string,
    status: 'Active' | 'Inactive' | 'Suspended',
    reason?: string,
    remarks?: string
  ): Promise<ManagementRider> => {
    try {
      const backendStatus =
        status === 'Active' ? 'ACTIVE' : status === 'Suspended' ? 'SUSPENDED' : 'INACTIVE';
      const res = await adminClient.patch(`/riders/${id}/status`, {
        status: backendStatus,
        reason,
        remarks,
      });
      const returnedRider = res.data?.data?.rider || res.data?.rider;
      if (returnedRider) {
        return mapBackendRiderToManagement(returnedRider);
      }
      return await ridersService.getRiderDetails(id);
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // PATCH /riders/:id/availability
  updateRiderAvailability: async (
    id: string,
    availability: 'Online' | 'Offline' | 'On delivery'
  ): Promise<ManagementRider> => {
    try {
      const backendAvail =
        availability === 'Online' ? 'ONLINE' : availability === 'On delivery' ? 'ON_DELIVERY' : 'OFFLINE';
      const res = await adminClient.patch(`/riders/${id}/availability`, {
        availability: backendAvail,
      });
      return mapBackendRiderToManagement(res.data?.data?.rider);
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /riders/:id/vehicle
  getRiderVehicle: async (id: string): Promise<any> => {
    try {
      const res = await adminClient.get(`/riders/${id}/vehicle`);
      return res.data?.data?.vehicle || null;
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /riders/:id/documents
  getRiderDocuments: async (id: string): Promise<any[]> => {
    try {
      const res = await adminClient.get(`/riders/${id}/documents`);
      return res.data?.documents || res.data?.data?.documents || [];
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /riders/:id/deliveries
  getRiderDeliveries: async (id: string, params?: any): Promise<{ deliveries: any[]; meta: any }> => {
    try {
      const res = await adminClient.get(`/riders/${id}/deliveries`, { params });
      return {
        deliveries: res.data?.data?.deliveries || [],
        meta: res.data?.data?.meta || { total: 0, page: 1, limit: 20 },
      };
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /riders/:id/payouts
  getRiderPayouts: async (id: string, params?: any): Promise<{ payouts: any[]; meta: any }> => {
    try {
      const res = await adminClient.get(`/riders/${id}/payouts`, { params });
      return {
        payouts: res.data?.data?.payouts || [],
        meta: res.data?.data?.meta || { total: 0, page: 1, limit: 20 },
      };
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /riders/:id/weekly-earnings
  getRiderWeeklyEarnings: async (id: string): Promise<any> => {
    try {
      const res = await adminClient.get(`/riders/${id}/weekly-earnings`);
      return res.data?.data?.weeklyEarnings || null;
    } catch (err) {
      throw parseApiError(err);
    }
  },

  // GET /riders/:id/activity
  getRiderActivity: async (id: string, params?: any): Promise<{ activity: any[]; meta: any }> => {
    try {
      const res = await adminClient.get(`/riders/${id}/activity`, { params });
      return {
        activity: res.data?.data?.activity || [],
        meta: res.data?.data?.meta || { total: 0, page: 1, limit: 20 },
      };
    } catch (err) {
      throw parseApiError(err);
    }
  },
};
