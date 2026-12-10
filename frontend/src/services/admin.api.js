// src/services/admin.api.js
import api from './api';

export const adminAPI = {
  getDashboardStats: async () => {
    const res = await api.get('/admin/dashboard');
    return res.data;
  },

  listUsers: async (params = {}) => {
    const res = await api.get('/admin/users', { params });
    return res.data;
  },

  createUser: async (payload) => {
    const res = await api.post('/admin/users', payload);
    return res.data.user;
  },

  updateUser: async (id, payload) => {
    const res = await api.patch(`/admin/users/${id}`, payload);
    return res.data.user;
  },

  deleteUser: async (id) => {
    const res = await api.delete(`/admin/users/${id}`);
    return res.data.deleted;
  },
};
