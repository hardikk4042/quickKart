// src/services/order.api.js
import apiClient from './api';

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&q=80';

export function normalizeOrder(order) {
  if (!order) return null;

  const addr = order.address;
  const addressLine = addr
    ? [addr.line1, addr.line2, addr.city, addr.state, addr.pincode].filter(Boolean).join(', ')
    : '';

  const paymentMethod = order.payment?.method || 'COD';
  const paymentStatus = order.payment?.status || 'PENDING';
  const paymentLabel =
    paymentMethod === 'COD'
      ? paymentStatus === 'SUCCESS'
        ? 'Cash on Delivery (Paid)'
        : 'Cash on Delivery (Payable on delivery)'
      : `${paymentMethod} (${paymentStatus})`;

  const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];

  return {
    ...order,
    id: order.id,
    orderNumber: order.orderNumber || order.id,
    status: order.status,
    createdAt: order.createdAt,
    estimatedDelivery: order.status === 'DELIVERED' ? 'Delivered' : '15–25 minutes',
    pricing: {
      subtotal: Math.round((order.subtotal ?? 0) / 100),
      deliveryFee: Math.round((order.deliveryFee ?? 0) / 100),
      discount: Math.round((order.discountAmount ?? 0) / 100),
      tax: Math.round((order.taxAmount ?? 0) / 100),
      total: Math.round((order.totalAmount ?? 0) / 100),
    },
    items: (order.items || []).map((item) => ({
      id: item.productId,
      orderItemId: item.id,
      productId: item.productId,
      name: item.productName,
      image: item.productImage || FALLBACK_IMAGE,
      price: Math.round((item.unitPrice ?? 0) / 100),
      quantity: item.quantity,
      totalPrice: Math.round((item.totalPrice ?? 0) / 100),
    })),
    address: addr
      ? {
          ...addr,
          line: addressLine,
        }
      : null,
    payment: {
      ...(order.payment || {}),
      method: paymentMethod,
      status: paymentStatus,
      label: paymentLabel,
    },
    statusHistory: history,
    timeline: history,
    delivery: order.delivery
      ? {
          ...order.delivery,
          partner: order.delivery.partner
            ? {
                name: order.delivery.partner.user?.name || 'Delivery Partner',
                phone: order.delivery.partner.user?.phone || '',
                image: order.delivery.partner.user?.avatarUrl || null,
                rating: order.delivery.partner.avgRating || 4.8,
                totalDeliveries: order.delivery.partner.totalDeliveries || 0,
              }
            : null,
        }
      : { partner: null },
  };
}

export const orderAPI = {
  // POST /api/orders
  createOrder: async (payload) => {
    const res = await apiClient.post('/orders', payload);
    const data = res.data ?? res;
    return normalizeOrder(data.order);
  },

  // GET /api/orders
  getOrders: async () => {
    const res = await apiClient.get('/orders');
    const data = res.data ?? res;
    return (data.orders || []).map(normalizeOrder);
  },

  // GET /api/orders/:id
  getOrder: async (id) => {
    const res = await apiClient.get(`/orders/${id}`);
    const data = res.data ?? res;
    return normalizeOrder(data.order);
  },

  // POST /api/orders/:id/cancel
  cancelOrder: async (id, reason) => {
    const res = await apiClient.post(`/orders/${id}/cancel`, reason ? { reason } : {});
    const data = res.data ?? res;
    return normalizeOrder(data.order);
  },

  // GET /api/orders/:id/track
  trackOrder: async (id) => {
    const res = await apiClient.get(`/orders/${id}/track`);
    const data = res.data ?? res;
    return normalizeOrder(data.order);
  },

  // ── Admin & Store Manager Order Management ───────────────────
  getAdminOrders: async (params = {}) => {
    const res = await apiClient.get('/admin/orders', { params });
    const data = res.data ?? res;
    return (data.orders || []).map(normalizeOrder);
  },

  updateOrderStatus: async (id, { status, note }) => {
    const res = await apiClient.patch(`/admin/orders/${id}/status`, { status, note });
    const data = res.data ?? res;
    return normalizeOrder(data.order);
  },

  getStoreOrders: async (params = {}) => {
    const res = await apiClient.get('/store/orders', { params });
    const data = res.data ?? res;
    return {
      orders: (data.orders || []).map(normalizeOrder),
      store: data.store || null,
      allStores: Boolean(data.allStores),
    };
  },

  updateStoreOrderStatus: async (id, { status, note }) => {
    const res = await apiClient.patch(`/store/orders/${id}/status`, { status, note });
    const data = res.data ?? res;
    return normalizeOrder(data.order);
  },
};
