// src/services/auth.api.js
import apiClient from './api';

// The axios interceptor in api.js returns response.data (the full JSON body).
// Backend shape: { success: true, data: { ... }, message: "..." }
// So apiClient returns { success, data, message } and we extract .data

export const authAPI = {
  // POST /api/auth/login -> returns { otpRequired, challengeId, emailMasked, expiresInSeconds, resendCooldownSeconds }
  login: async ({ email, password }) => {
    const body = await apiClient.post('/auth/login', { email, password });
    return body.data;
  },

  // POST /api/auth/register -> returns { user, otpRequired, challengeId, emailMasked, expiresInSeconds, resendCooldownSeconds }
  register: async (data) => {
    const body = await apiClient.post('/auth/register', data);
    return body.data;
  },

  // POST /api/auth/verify-otp -> returns { user, token }
  verifyOtp: async ({ challengeId, code }) => {
    const body = await apiClient.post('/auth/verify-otp', { challengeId, code });
    return body.data;
  },

  // POST /api/auth/resend-otp -> returns { otpRequired, challengeId, emailMasked, expiresInSeconds, resendCooldownSeconds }
  resendOtp: async ({ challengeId }) => {
    const body = await apiClient.post('/auth/resend-otp', { challengeId });
    return body.data;
  },

  // POST /api/auth/forgot-password -> returns { otpRequired, challengeId, emailMasked, expiresInSeconds, resendCooldownSeconds }
  forgotPassword: async ({ email }) => {
    const body = await apiClient.post('/auth/forgot-password', { email });
    return body.data;
  },

  // POST /api/auth/reset-password -> returns { reset: true, emailMasked }
  resetPassword: async ({ challengeId, code, newPassword }) => {
    const body = await apiClient.post('/auth/reset-password', { challengeId, code, newPassword });
    return body.data;
  },

  // Logout — no backend endpoint needed, just clear state
  logout: async () => {
    return { success: true };
  },

  // GET /api/auth/me
  getMe: async () => {
    const body = await apiClient.get('/auth/me');
    return body.data; // { user }
  },
};
