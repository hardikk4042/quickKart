'use strict';

/**
 * src/config/mongodb.js
 *
 * MongoDB connection using Mongoose.
 * Used for Reviews & Ratings module (Polyglot Persistence pattern).
 * PostgreSQL (via Prisma) handles relational data.
 * MongoDB (via Mongoose) handles flexible document data like reviews.
 */

const mongoose = require('mongoose');
const logger   = require('../utils/logger');

const MONGO_URI = process.env.MONGODB_URI;

function isLocalMongoUri(uri) {
  return /^mongodb(\+srv)?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(uri);
}

function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}

async function connectMongoDB() {
  if (isMongoConnected()) return;

  if (!MONGO_URI) {
    logger.warn('MONGODB_URI not set — Reviews module will be unavailable');
    return;
  }

  if (process.env.VERCEL && isLocalMongoUri(MONGO_URI)) {
    logger.warn('MONGODB_URI points to localhost in Vercel — skipping MongoDB connection');
    return;
  }

  if (!globalThis.__quickkartMongoPromise) {
    globalThis.__quickkartMongoPromise = mongoose
      .connect(MONGO_URI, { serverSelectionTimeoutMS: 3000 })
      .then(() => {
        logger.info('MongoDB connected');
      })
      .catch((err) => {
        globalThis.__quickkartMongoPromise = null;
        logger.error('MongoDB connection failed', { error: err.message });
        // Don't crash the server — PostgreSQL features still work
      });
  }

  return globalThis.__quickkartMongoPromise;
}

module.exports = { connectMongoDB, isMongoConnected };
