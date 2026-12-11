'use strict';

/**
 * src/modules/auth/auth.controller.js
 *
 * HTTP controller for authentication & Email OTP verification routes.
 */

const { authService } = require('./auth.service');
const { sendSuccess, sendCreated } = require('../../utils/response');

const authController = {
  async register(req, res, next) {
    try {
      const { name, email, password, phone } = req.body;
      const result = await authService.register({ name, email, password, phone });
      return sendCreated(res, result, 'Account created. Please verify the 6-digit code sent to your email.');
    } catch (err) {
      return next(err);
    }
  },

  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      const result = await authService.login({ email, password });
      return sendSuccess(res, result, 'Verification code sent to your email.');
    } catch (err) {
      return next(err);
    }
  },

  async verifyOtp(req, res, next) {
    try {
      const { challengeId, code } = req.body;
      const result = await authService.verifyOtp({ challengeId, code });
      return sendSuccess(res, result, 'Logged in successfully');
    } catch (err) {
      return next(err);
    }
  },

  async resendOtp(req, res, next) {
    try {
      const { challengeId } = req.body;
      const result = await authService.resendOtp({ challengeId });
      return sendSuccess(res, result, 'A new verification code has been sent to your email.');
    } catch (err) {
      return next(err);
    }
  },

  async forgotPassword(req, res, next) {
    try {
      const { email } = req.body;
      const result = await authService.forgotPassword({ email });
      return sendSuccess(res, result, 'Password reset verification code sent to your email.');
    } catch (err) {
      return next(err);
    }
  },

  async resetPassword(req, res, next) {
    try {
      const { challengeId, code, newPassword } = req.body;
      const result = await authService.resetPassword({ challengeId, code, newPassword });
      return sendSuccess(res, result, 'Password updated successfully. You can now log in.');
    } catch (err) {
      return next(err);
    }
  },

  async me(req, res, next) {
    try {
      const result = await authService.getMe(req.user.userId);
      return sendSuccess(res, result, 'User retrieved successfully');
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = { authController };
