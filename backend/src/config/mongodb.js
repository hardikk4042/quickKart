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

async function connectMongoDB() {
  if (!MONGO_URI) {
    logger.warn('MONGODB_URI not set — Reviews module will be unavailable');
    return;
  }

  try {
    await mongoose.connect(MONGO_URI);
    logger.info('MongoDB connected');
  } catch (err) {
    logger.error('MongoDB connection failed', { error: err.message });
    // Don't crash the server — PostgreSQL features still work
  }
}

module.exports = { connectMongoDB };
