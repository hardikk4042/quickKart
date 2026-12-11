'use strict';

/**
 * src/modules/auth/mail.service.js
 *
 * Nodemailer SMTP mail sender for 6-digit login/registration OTP emails
 * and welcome emails (supports Gmail SMTP with App Password or any standard SMTP host).
 * Never logs SMTP credentials or OTP codes.
 */

const nodemailer = require('nodemailer');
const env = require('../../config/env');
const AppError = require('../../utils/errors');
const logger = require('../../utils/logger');

let customTransporter = null;

function isSmtpConfigured() {
  return Boolean(
    (env.SMTP_HOST || process.env.SMTP_HOST) &&
    (env.SMTP_USER || process.env.SMTP_USER) &&
    (env.SMTP_PASS || process.env.SMTP_PASS)
  );
}

function getTransporter() {
  if (customTransporter) return customTransporter;

  if (!isSmtpConfigured()) {
    return null;
  }

  const host = env.SMTP_HOST || process.env.SMTP_HOST;
  const port = Number(env.SMTP_PORT || process.env.SMTP_PORT || 465);
  const secure =
    typeof env.SMTP_SECURE === 'boolean'
      ? env.SMTP_SECURE
      : String(process.env.SMTP_SECURE ?? 'true') === 'true';
  const user = env.SMTP_USER || process.env.SMTP_USER;
  const pass = env.SMTP_PASS || process.env.SMTP_PASS;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
}

function resolveFromAddress() {
  const configured = env.SMTP_FROM || process.env.SMTP_FROM;
  if (configured) return configured;
  const smtpUser = env.SMTP_USER || process.env.SMTP_USER;
  if (smtpUser) return `QuickKart <${smtpUser}>`;
  return 'QuickKart <no-reply@quickkart.local>';
}

const mailService = {
  /**
   * Override Nodemailer transporter (used in automated tests when SMTP credentials are absent).
   */
  setTransporter(transporter) {
    customTransporter = transporter;
  },

  resetTransporter() {
    customTransporter = null;
  },

  async sendOtpEmail({ to, name, code, purpose = 'LOGIN' }) {
    const transporter = getTransporter();
    if (!transporter) {
      logger.warn('Email delivery failed: SMTP is not configured', { purpose });
      throw new AppError(
        'Email delivery is not configured on the server. Please configure Gmail SMTP settings in backend/.env.',
        503,
        'EMAIL_DELIVERY_UNAVAILABLE'
      );
    }

    const from = resolveFromAddress();
    const isRegister = purpose === 'REGISTER';
    const isPasswordReset = purpose === 'PASSWORD_RESET';

    const actionLabel = isRegister
      ? 'complete your QuickKart registration'
      : isPasswordReset
        ? 'reset your QuickKart password'
        : 'sign in to QuickKart';

    const subject = isRegister
      ? 'Welcome to QuickKart — Verify your email'
      : isPasswordReset
        ? 'Reset your QuickKart password — Verification code'
        : 'Your QuickKart login verification code';

    const introLine = isRegister
      ? 'Welcome to QuickKart! Everything you need, delivered fast.'
      : isPasswordReset
        ? 'We received a request to reset the password for your QuickKart account.'
        : 'We received a login request for your QuickKart account.';

    const heading = isRegister
      ? 'Welcome to QuickKart!'
      : isPasswordReset
        ? 'Reset Your QuickKart Password'
        : 'QuickKart Login Verification';

    const text = [
      `Hi ${name || 'there'},`,
      '',
      introLine,
      '',
      `Use this 6-digit verification code to ${actionLabel}:`,
      '',
      `${code}`,
      '',
      'This code expires in 5 minutes and can only be used once.',
      'If you did not request this code, you can safely ignore this email.',
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
        <h2 style="margin-bottom: 8px;">${heading}</h2>
        <p>Hi ${name || 'there'},</p>
        <p>${isRegister ? 'Thanks for registering with QuickKart. ' : ''}${isPasswordReset ? 'Use the 6-digit code below to reset your password:' : `Use the 6-digit code below to ${actionLabel}:`}</p>
        <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; padding: 14px 20px; background: #f4f4f5; border-radius: 10px; display: inline-block; margin: 12px 0;">
          ${code}
        </div>
        <p style="font-size: 13px; color: #52525b;">This code expires in 5 minutes and can only be used once.</p>
      </div>
    `;

    try {
      await transporter.sendMail({
        from,
        to,
        subject,
        text,
        html,
      });
      logger.info('OTP verification email dispatched', { purpose });
    } catch (err) {
      logger.error('Failed to dispatch OTP email', { purpose, error: err.message });
      throw new AppError(
        'We could not deliver your verification code right now. Please try again shortly.',
        503,
        'EMAIL_DELIVERY_FAILED'
      );
    }
  },

  async sendWelcomeEmail({ to, name }) {
    const transporter = getTransporter();
    if (!transporter) return;

    const from = resolveFromAddress();
    const subject = 'Welcome to QuickKart! Your account is verified';
    const text = [
      `Hi ${name || 'there'},`,
      '',
      'Welcome to QuickKart! Your email has been verified and your account is ready.',
      'You can now browse products, place Cash on Delivery orders, and track deliveries live.',
      '',
      'Happy shopping!',
      'Team QuickKart',
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1a1a1a;">
        <h2 style="margin-bottom: 8px;">Welcome to QuickKart! ⚡</h2>
        <p>Hi ${name || 'there'},</p>
        <p>Your email is verified and your QuickKart account is ready to use.</p>
        <p>Browse essentials, checkout securely with Cash on Delivery, and track your order progress live.</p>
        <p style="font-size: 13px; color: #52525b; margin-top: 16px;">Team QuickKart</p>
      </div>
    `;

    try {
      await transporter.sendMail({
        from,
        to,
        subject,
        text,
        html,
      });
      logger.info('Welcome email dispatched');
    } catch (err) {
      // Non-fatal after OTP verification already succeeded
      logger.warn('Failed to dispatch welcome email', { error: err.message });
    }
  },
};

module.exports = { mailService };
