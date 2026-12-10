'use strict';

/**
 * api/index.js
 *
 * Vercel Serverless Function entry point.
 * Wraps the Express app from backend/src/app.js and ensures lazy MongoDB setup.
 */

const app = require('../backend/src/app');
const { connectMongoDB } = require('../backend/src/config/mongodb');

module.exports = async (req, res) => {
  await connectMongoDB();
  return app(req, res);
};

