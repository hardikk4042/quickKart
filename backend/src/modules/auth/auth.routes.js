'use strict';

/**
 * src/modules/auth/auth.routes.js
 *
 * Authentication & Email OTP route definitions.
 *
 * Public routes (rate-limited):
 *   POST /api/auth/register
 *   POST /api/auth/login
 *   POST /api/auth/verify-otp
 *   POST /api/auth/resend-otp
 *
 * Protected routes (JWT required):
 *   GET  /api/auth/me
 */

const { Router } = require('express');
const { authController } = require('./auth.controller');
const { validate } = require('../../middleware/validation.middleware');
const { authenticate } = require('../../middleware/auth.middleware');
const { createRateLimiter } = require('../../middleware/rateLimit.middleware');
const {
  registerSchema,
  loginSchema,
  verifyOtpSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} = require('./auth.validation');

const router = Router();

const challengeLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyGenerator: (req) => `${req.ip}:${(req.body?.email || '').toLowerCase()}`,
  message: 'Too many authentication attempts. Please try again in a few minutes.',
});

const otpVerifyLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  keyGenerator: (req) => `${req.ip}:${req.body?.challengeId || 'otp'}`,
  message: 'Too many verification attempts. Please wait a few minutes.',
});

// ── Public ───────────────────────────────────────────────────
router.post('/register',        challengeLimiter, validate(registerSchema),       authController.register);
router.post('/login',           challengeLimiter, validate(loginSchema),          authController.login);
router.post('/verify-otp',      otpVerifyLimiter, validate(verifyOtpSchema),      authController.verifyOtp);
router.post('/resend-otp',      otpVerifyLimiter, validate(resendOtpSchema),      authController.resendOtp);
router.post('/forgot-password', challengeLimiter, validate(forgotPasswordSchema), authController.forgotPassword);
router.post('/reset-password',  otpVerifyLimiter, validate(resetPasswordSchema),  authController.resetPassword);

// ── Protected ────────────────────────────────────────────────
router.get('/me', authenticate, authController.me);

module.exports = router;
