// src/hooks/useAuth.js
import { authAPI } from '@services/auth.api';
import useAuthStore from '@store/authStore';
import toast from 'react-hot-toast';

export const useAuth = () => {
  const { user, token, isLoggedIn, setUser, clearUser } = useAuthStore();

  const login = async (credentials) => {
    try {
      const data = await authAPI.login(credentials);
      if (data?.otpRequired) {
        toast.success(`Verification code sent to ${data.emailMasked || 'your email'}`);
        return { success: true, otpRequired: true, challenge: data };
      }
      setUser(data.user, data.token);
      localStorage.setItem('qk_token', data.token);
      toast.success(`Welcome back, ${data.user.name}!`);
      return { success: true, otpRequired: false, user: data.user };
    } catch (err) {
      const message = err.message || err.error?.message || 'Login failed';
      toast.error(message);
      return { success: false, error: message, code: err.error?.code };
    }
  };

  const register = async (data) => {
    try {
      // Create unverified account and trigger Email OTP challenge (no JWT issued yet)
      const res = await authAPI.register(data);
      if (res?.otpRequired) {
        toast.success(`Verification code sent to ${res.emailMasked || 'your email'}`);
        return { success: true, otpRequired: true, challenge: res };
      }
      return { success: true, otpRequired: false, user: res.user };
    } catch (err) {
      const message = err.message || err.error?.message || 'Registration failed';
      toast.error(message);
      return { success: false, error: message, code: err.error?.code };
    }
  };

  const verifyOtp = async ({ challengeId, code, isNewAccount = false }) => {
    try {
      const { user: verifiedUser, token: jwtToken } = await authAPI.verifyOtp({ challengeId, code });
      setUser(verifiedUser, jwtToken);
      localStorage.setItem('qk_token', jwtToken);
      toast.success(
        isNewAccount ? `Welcome to QuickKart, ${verifiedUser.name}!` : `Welcome back, ${verifiedUser.name}!`
      );
      return { success: true, user: verifiedUser };
    } catch (err) {
      const message = err.message || err.error?.message || 'Verification failed';
      toast.error(message);
      return {
        success: false,
        error: message,
        code: err.error?.code,
        attemptsRemaining: err.error?.details?.attemptsRemaining,
      };
    }
  };

  const resendOtp = async ({ challengeId }) => {
    try {
      const challenge = await authAPI.resendOtp({ challengeId });
      toast.success(`A new verification code was sent to ${challenge.emailMasked || 'your email'}`);
      return { success: true, challenge };
    } catch (err) {
      const message = err.message || err.error?.message || 'Could not resend verification code';
      toast.error(message);
      return {
        success: false,
        error: message,
        code: err.error?.code,
        retryAfterSeconds: err.error?.details?.retryAfterSeconds,
      };
    }
  };

  const logout = async () => {
    try { await authAPI.logout(); } catch {}
    clearUser();
    localStorage.removeItem('qk_token');
    toast.success('Logged out successfully');
  };

  return { user, token, isLoggedIn, login, register, verifyOtp, resendOtp, logout };
};
