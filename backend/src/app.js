'use strict';

/**
 * src/app.js
 *
 * Express application setup.
 * Registers middleware, routes, and the global error handler.
 * Does NOT start the HTTP server — that is server.js's job.
 */

const express = require('express');
const cors    = require('cors');
const helmet  = require('helmet');
const morgan  = require('morgan');

const env                = require('./config/env');
const errorMiddleware    = require('./middleware/error.middleware');
const authRoutes         = require('./modules/auth/auth.routes');
const usersRoutes        = require('./modules/users/users.routes');
const addressesRoutes    = require('./modules/addresses/addresses.routes');
const adminRoutes        = require('./modules/admin/admin.routes');
const storesRoutes       = require('./modules/stores/stores.routes');
const storeManagerRoutes = require('./modules/storeManager/storeManager.routes');
const deliveryRoutes     = require('./modules/delivery/delivery.routes');
const categoriesRoutes   = require('./modules/categories/category.routes');
const productsRoutes     = require('./modules/products/product.routes');
const inventoryRoutes    = require('./modules/inventory/inventory.routes');
const ordersRoutes       = require('./modules/orders/orders.routes');
const reviewsRoutes      = require('./modules/reviews/review.routes');
const aiRoutes           = require('./modules/ai/ai.routes');
const couponsRoutes      = require('./modules/coupons/coupons.routes');

const app = express();

// Trust Vercel / reverse-proxy headers (X-Forwarded-For, X-Forwarded-Proto)
app.set('trust proxy', 1);

// ── Security headers ─────────────────────────────────────────
app.use(helmet());

// ── CORS ─────────────────────────────────────────────────────
const allowedOrigins = new Set(
  (env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
);
for (const vercelHost of [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
]) {
  if (vercelHost) allowedOrigins.add(`https://${vercelHost}`);
}

app.use(cors({
  origin(origin, callback) {
    // Allow same-origin / server-to-server requests with no Origin header
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
}));

// ── Body parsing ─────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// ── Request logging (development only) ───────────────────────
if (env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// ── Health check ─────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── API routes ───────────────────────────────────────────────
app.use('/api/auth',       authRoutes);
app.use('/api/users',      usersRoutes);
app.use('/api/addresses',  addressesRoutes);
app.use('/api/admin',      adminRoutes);
app.use('/api/stores',     storesRoutes);
app.use('/api/store',      storeManagerRoutes);
app.use('/api/delivery',   deliveryRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/products',   productsRoutes);
app.use('/api/inventory',  inventoryRoutes);
app.use('/api/orders',     ordersRoutes);
app.use('/api/reviews',    reviewsRoutes);
app.use('/api/ai',         aiRoutes);
app.use('/api/coupons',    couponsRoutes);

// ── 404 for unknown routes ───────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    error: { code: 'NOT_FOUND' },
  });
});

// ── Global error handler (must be last) ──────────────────────
app.use(errorMiddleware);

module.exports = app;
