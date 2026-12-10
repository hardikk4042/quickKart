// src/services/coupon.api.js
import api from './api';

export const couponAPI = {
  validate: async (code, cartTotal) => {
    const res = await api.post('/coupons/validate', { code, cartTotal });
    return res.data;
  },
  getAvailable: async () => {
    const res = await api.get('/coupons');
    return res.data.coupons || [];
  },
};
