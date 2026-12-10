'use strict';

/**
 * api/index.js
 *
 * Vercel Serverless Function entry point.
 * Connects MongoDB on review endpoints so relational PostgreSQL routes never wait on MongoDB timeouts.
 */

const app = require('../backend/src/app');
const { connectMongoDB } = require('../backend/src/config/mongodb');

module.exports = async (req, res) => {
  if (req.url && req.url.startsWith('/api/reviews')) {
    await connectMongoDB();
  }
  return app(req, res);
};
