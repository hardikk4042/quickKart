// src/services/payment.api.js
// Online payments are disabled until gateway test credentials are configured.
// Cash on Delivery (COD) is handled directly during POST /api/orders.

import apiClient from './api';

export const paymentAPI = {
  createPayment: async (payload) => {
    const res = await apiClient.post('/payments/create', payload);
    return res.data ?? res;
  },

  verifyPayment: async (payload) => {
    const res = await apiClient.post('/payments/verify', payload);
    return res.data ?? res;
  },
};
