'use strict';

/**
 * src/config/env.js
 *
 * Central validated environment configuration.
 * Fails fast with a clear message if required variables are missing.
 * Nothing inside this module logs secrets.
 */

require('dotenv').config();

function required(key) {
  const value = process.env[key];
  if (!value) {
    throw new Error(`[env] Missing required environment variable: ${key}`);
  }
  return value;
}

function optional(key, defaultValue = undefined) {
  return process.env[key] ?? defaultValue;
}

const env = {
  NODE_ENV: optional('NODE_ENV', 'development'),
  PORT: parseInt(optional('PORT', '3000'), 10),

  DATABASE_URL: required('DATABASE_URL'),

  JWT_SECRET: required('JWT_SECRET'),
  JWT_EXPIRES_IN: optional('JWT_EXPIRES_IN', '15m'),

  // Reverse geocoding uses OpenStreetMap Nominatim (no API key required)
  // GOOGLE_MAPS_API_KEY removed — not needed

  CORS_ORIGIN: optional('CORS_ORIGIN', 'http://localhost:5173'),

  // Email OTP & Nodemailer SMTP configuration
  OTP_DIGEST_KEY: optional('OTP_DIGEST_KEY'),
  SMTP_HOST: optional('SMTP_HOST'),
  SMTP_PORT: parseInt(optional('SMTP_PORT', '587'), 10),
  SMTP_SECURE: optional('SMTP_SECURE', 'false') === 'true',
  SMTP_USER: optional('SMTP_USER'),
  SMTP_PASS: optional('SMTP_PASS'),
  SMTP_FROM: optional('SMTP_FROM', 'QuickKart <no-reply@quickkart.local>'),

  // Optional AI providers (Gemini / Hugging Face) — falls back to PostgreSQL when unset
  GEMINI_API_KEY: optional('GEMINI_API_KEY'),
  GEMINI_MODEL: optional('GEMINI_MODEL', 'gemini-2.5-flash'),
  HF_API_KEY: optional('HF_API_KEY'),
  HF_MODEL: optional('HF_MODEL', 'meta-llama/Llama-3.2-3B-Instruct'),
};

module.exports = env;
