'use strict';

/**
 * src/config/mongodb.js
 *
 * MongoDB connection using Mongoose.
 * Used for Reviews & Ratings module (Polyglot Persistence pattern).
 * PostgreSQL (via Prisma) handles relational data.
 * MongoDB (via Mongoose) handles flexible document data like reviews.
 */

const dns = require('dns');
const mongoose = require('mongoose');
const logger = require('../utils/logger');

function isLocalMongoUri(uri) {
  return /^mongodb(\+srv)?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(uri);
}

function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}

async function connectMongoDB() {
  if (isMongoConnected()) return;

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    logger.warn('MONGODB_URI not set — Reviews module will be unavailable');
    return;
  }

  if (process.env.VERCEL && isLocalMongoUri(mongoUri)) {
    logger.warn('MONGODB_URI points to localhost in Vercel — skipping MongoDB connection');
    return;
  }

  if (!globalThis.__quickkartMongoPromise) {
    globalThis.__quickkartMongoPromise = mongoose
      .connect(mongoUri, { serverSelectionTimeoutMS: 8000 })
      .then(() => {
        logger.info('MongoDB connected');
      })
      .catch(async (err) => {
        // Retry once with public DNS resolvers when local ISP DNS rejects SRV lookups (EBADRESP)
        if (/querySrv\s+(EBADRESP|ESERVFAIL|ETIMEOUT)/i.test(err.message)) {
          try {
            dns.setServers(['8.8.8.8', '1.1.1.1']);
            await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 8000 });
            logger.info('MongoDB connected via fallback DNS');
            return;
          } catch (retryErr) {
            err = retryErr;
          }
        }
        globalThis.__quickkartMongoPromise = null;
        logger.error('MongoDB connection failed', { error: err.message });
        // Don't crash the server — PostgreSQL features still work
      });
  }

  return globalThis.__quickkartMongoPromise;
}

module.exports = { connectMongoDB, isMongoConnected };
