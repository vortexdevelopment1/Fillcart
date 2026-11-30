import { adminClient, parseApiError } from './adminApi';
import { initialOrders, Order, OrderStatus } from '../data/ordersData';

export interface GetOrdersParams {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
}

// Convert Backend Order to Frontend Order format
export const mapBackendOrderToFrontend = (o: any): Order => {
  const statusMap: Record<string, OrderStatus> = {
    PLACED: 'Placed',
    ACCEPTED: 'Preparing',
    PREPARING: 'Preparing',
    READY_FOR_PICKUP: 'Preparing',
    OUT_FOR_DELIVERY: 'Out for delivery',
    DELIVERED: 'Delivered',
    CANCELLED: 'Cancelled',
    REFUNDED: 'Refund Issued',
  };

  const createdDate = o.createdAt ? new Date(o.createdAt) : new Date();
  const dateStr = createdDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = createdDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  const isCod = o.paymentMethod === 'COD' || (o.payment?.paymentMethod as any) === 'COD';
  const isRefundedFlag = !isCod && Boolean(o.isRefunded || o.paymentStatus === 'REFUNDED' || o.refundRecord);
  const rawStatus = statusMap[o.status] || (o.status as OrderStatus) || 'Placed';
  const frontendStatus: OrderStatus =
    isRefundedFlag && (rawStatus === 'Cancelled' || o.status === 'CANCELLED' || o.status === 'REFUNDED')
      ? 'Refund Issued'
      : rawStatus;
  const isCancelled = frontendStatus === 'Cancelled' || frontendStatus === 'Refund Issued';

  // Format delivery address cleanly
  let customerAddress = 'Delivery Address';
  if (typeof o.deliveryAddress === 'string' && o.deliveryAddress.trim()) {
    customerAddress = o.deliveryAddress.trim();
  } else if (o.deliveryAddressFormatted && o.deliveryAddressFormatted.trim()) {
    customerAddress = o.deliveryAddressFormatted.trim();
  } else if (o.deliveryAddress && typeof o.deliveryAddress === 'object') {
    const parts = [
      o.deliveryAddress.flatHouseNumber,
      o.deliveryAddress.streetAddress,
      o.deliveryAddress.city,
      o.deliveryAddress.postalCode ? `- ${o.deliveryAddress.postalCode}` : '',
    ].filter(Boolean);
    if (parts.length > 0) customerAddress = parts.join(', ');
  } else if (o.customer?.address) {
    customerAddress = o.customer.address;
  }

  // Format vendor store address cleanly
  let storeAddress = '';
  if (typeof o.storeAddress === 'string' && o.storeAddress.trim()) {
    storeAddress = o.storeAddress.trim();
  } else if (o.storeAddressFormatted && o.storeAddressFormatted.trim()) {
    storeAddress = o.storeAddressFormatted.trim();
  } else if (o.store && typeof o.store === 'object') {
    const parts = [
      o.store.addressLine1,
      o.store.addressLine2,
      o.store.city,
      o.store.postalCode ? `- ${o.store.postalCode}` : '',
    ].filter(Boolean);
    if (parts.length > 0) storeAddress = parts.join(', ');
  } else if (o.vendor?.address) {
    storeAddress = o.vendor.address;
  }

  // Accurate monetary breakdown from backend single source of truth
  const totalAmount = Number(
    o.totalAmount ?? (o.totalAmountPaisa ? Number(o.totalAmountPaisa) / 100 : 0)
  );
  const deliveryFee = Number(
    o.deliveryFee ?? (o.deliveryFeePaisa ? Number(o.deliveryFeePaisa) / 100 : 0)
  );
  const tax = Number(
    o.tax ?? (o.taxPaisa ? Number(o.taxPaisa) / 100 : 0)
  );
  const discount = Number(
    o.discount ?? (o.discountPaisa ? Number(o.discountPaisa) / 100 : 0)
  );
  const itemTotal = Number(
    o.itemTotal ??
      (o.itemTotalPaisa
        ? Number(o.itemTotalPaisa) / 100
        : Math.max(0, totalAmount - deliveryFee - tax + discount))
  );

  return {
    id: o.id,
    orderNumber: o.orderNumber ? (o.orderNumber.startsWith('#') ? o.orderNumber : `#${o.orderNumber}`) : `#ORD-${o.id.slice(0, 4)}`,
    date: dateStr,
    time: timeStr,
    paymentMethod: o.paymentMethod || (o.payment?.paymentMethod as any) || 'UPI',
    customer: {
      name: o.customerName || o.customerProfile?.user?.fullName || o.customer?.name || 'Customer',
      phone: o.customerPhone || o.customerProfile?.user?.phone || o.customer?.phone || '',
      email: o.customerEmail || o.customerProfile?.user?.displayEmail || o.customer?.email || '',
      address: customerAddress,
    },
    vendor: {
      name: o.storeName || o.store?.storeName || o.vendor?.name || 'Merchant Store',
      phone: o.storePhone || o.store?.phone || o.vendor?.phone || '',
      address: storeAddress,
    },
    rider: isCancelled
      ? null
      : o.activeRider
      ? o.activeRider
      : o.riderName && o.riderName !== 'Unassigned'
      ? {
          id: o.deliveryAssignments?.[0]?.riderId || o.rider?.id || 'r-1',
          name: o.riderName || o.rider?.name || 'Assigned Rider',
          phone: o.riderPhone || o.rider?.phone || '',
          vehicleType: o.riderVehicleType || o.rider?.vehicleType || 'Motorcycle',
        }
      : o.rider || null,
    items: Array.isArray(o.items) && o.items.length > 0
      ? o.items.map((it: any, idx: number) => ({
          id: it.id || `item-${idx}`,
          name: it.productName || it.name || 'Product item',
          qty: it.quantity || it.qty || 1,
          price: it.unitPricePaisa ? Number(it.unitPricePaisa) / 100 : (it.salePricePaisa ? Number(it.salePricePaisa) / 100 : (it.price || 0)),
          unit: it.variantName || it.unit || 'unit',
        }))
      : [
          {
            id: 'item-1',
            name: 'Standard Order Package',
            qty: o.itemCount || 1,
            price: itemTotal || totalAmount,
            unit: 'pkg',
          },
        ],
    itemTotal,
    deliveryFee,
    tax,
    totalAmount,
    status: frontendStatus,
    timeline: {
      placedAt: timeStr,
      ...(frontendStatus === 'Preparing' ? { preparingAt: timeStr } : {}),
      ...(frontendStatus === 'Out for delivery' ? { outForDeliveryAt: timeStr } : {}),
      ...(frontendStatus === 'Delivered' ? { deliveredAt: timeStr } : {}),
      ...(frontendStatus === 'Cancelled' ? { cancelledAt: timeStr } : {}),
    },
    cancelReason: o.cancelReason || o.cancellationRecord?.customReason || (isCancelled ? 'Cancelled by admin' : undefined),
    cancelRemarks: o.cancelRemarks || undefined,
    cancelledBy: o.cancelledBy || (isCancelled ? 'Admin' : undefined),
    isRefunded: isRefundedFlag,
  };
};

export const ordersService = {
  // GET /api/v1/admin/orders
  getOrders: async (params?: GetOrdersParams): Promise<{ orders: Order[]; total: number }> => {
    try {
      const res = await adminClient.get('/orders', { params });
      const rawItems = res.data?.items || res.data?.orders || res.data?.data?.items || [];
      const total = res.data?.pagination?.total ?? res.data?.total ?? rawItems.length;

      if (Array.isArray(rawItems) && rawItems.length > 0) {
        return {
          orders: rawItems.map(mapBackendOrderToFrontend),
          total,
        };
      }
      return {
        orders: initialOrders,
        total: initialOrders.length,
      };
    } catch (err) {
      console.warn('Backend orders load fallback to initialOrders:', err);
      return {
        orders: initialOrders,
        total: initialOrders.length,
      };
    }
  },

  // GET /api/v1/admin/orders/:id
  getOrderById: async (id: string): Promise<Order | null> => {
    try {
      const res = await adminClient.get(`/orders/${id}`);
      const raw = res.data?.data || res.data;
      if (raw) return mapBackendOrderToFrontend(raw);
    } catch (err) {
      console.warn('Failed to load order from backend:', err);
    }
    const mock = initialOrders.find((o) => o.id === id) || null;
    return mock;
  },

  // POST /api/v1/admin/orders/:id/cancel
  cancelOrder: async (
    id: string,
    reason: string,
    remarks?: string,
    paymentMethod?: string
  ): Promise<any> => {
    try {
      const isCod = paymentMethod === 'COD';
      const res = await adminClient.post(`/orders/${id}/cancel`, {
        reason,
        remarks,
        triggerRefund: !isCod,
      });
      return res.data;
    } catch (err) {
      console.warn('Backend cancelOrder API warning:', err);
      throw parseApiError(err);
    }
  },

  // POST /api/v1/admin/orders/:id/refund
  refundOrder: async (
    id: string,
    reason?: string
  ): Promise<any> => {
    try {
      const res = await adminClient.post(`/orders/${id}/refund`, {
        reason: reason || 'Admin issued full refund',
      });
      return res.data;
    } catch (err) {
      console.warn('Backend refundOrder API warning:', err);
      throw parseApiError(err);
    }
  },

  // PATCH /api/v1/admin/orders/:id/assign-rider
  assignRider: async (
    id: string,
    riderId: string,
    notes?: string
  ): Promise<any> => {
    try {
      const res = await adminClient.patch(`/orders/${id}/assign-rider`, {
        riderId,
        notes,
      });
      return res.data;
    } catch (err) {
      console.warn('Backend assignRider API warning:', err);
      throw parseApiError(err);
    }
  },

  // PATCH /api/v1/admin/orders/:id/status
  updateOrderStatus: async (
    id: string,
    status: OrderStatus,
    reason?: string
  ): Promise<any> => {
    try {
      const statusMap: Record<OrderStatus, string> = {
        Placed: 'PLACED',
        Preparing: 'PREPARING',
        'Out for delivery': 'OUT_FOR_DELIVERY',
        Delivered: 'DELIVERED',
        Cancelled: 'CANCELLED',
        'Refund Issued': 'CANCELLED',
      };
      const backendStatus = statusMap[status] || status.toUpperCase().replace(/\s+/g, '_');
      const res = await adminClient.patch(`/orders/${id}/status`, {
        status: backendStatus,
        reason,
      });
      return res.data;
    } catch (err) {
      console.warn('Backend updateOrderStatus API warning:', err);
      throw parseApiError(err);
    }
  },

  // PUT /settings (orders.assignmentMode: 'Manual' | 'Auto')
  setAssignmentMode: async (
    mode: 'Manual' | 'Auto'
  ): Promise<{ assignmentMode: 'Manual' | 'Auto' }> => {
    try {
      await adminClient.patch('/settings/dispatch', { assignmentMode: mode }).catch(() => {});
    } catch {
      // fallback
    }
    return { assignmentMode: mode };
  },
};
