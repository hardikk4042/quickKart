'use strict';

/**
 * src/middleware/rateLimit.middleware.js
 *
 * Simple in-memory fixed-window rate limiter middleware for auth & OTP endpoints.
 */

const AppError = require('../utils/errors');

function createRateLimiter({
  windowMs = 60 * 1000,
  max = 10,
  keyGenerator = (req) => req.ip || 'unknown',
  message = 'Too many requests. Please try again shortly.',
} = {}) {
  const hits = new Map();

  function middleware(req, res, next) {
    // Allow opting out in unit/unrelated integration suites via env, unless explicitly enabled in tests
    if (process.env.DISABLE_RATE_LIMIT === 'true') {
      return next();
    }

    const now = Date.now();
    const key = String(keyGenerator(req));
    const entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (entry.count >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return next(new AppError(message, 429, 'RATE_LIMITED', { retryAfterSeconds: retryAfterSec }));
    }

    entry.count += 1;
    return next();
  }

  middleware.reset = () => hits.clear();

  return middleware;
}

module.exports = { createRateLimiter };

