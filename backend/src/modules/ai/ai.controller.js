'use strict';

/**
 * src/modules/ai/ai.controller.js
 *
 * HTTP handlers for AI Smart Cart Suggestions & Natural-Language Search.
 */

const { aiService } = require('./ai.service');
const { sendSuccess } = require('../../utils/response');

const aiController = {
  async cartSuggestions(req, res, next) {
    try {
      const {
        productIds = [],
        productNames = [],
        subtotal = 0,
        limit = 6,
      } = req.body || {};

      const result = await aiService.getCartSuggestions({
        productIds: Array.isArray(productIds) ? productIds : [],
        productNames: Array.isArray(productNames) ? productNames : [],
        subtotal: Number(subtotal) || 0,
        limit: Number(limit) || 6,
      });

      return sendSuccess(res, result, 'Cart suggestions generated');
    } catch (err) {
      next(err);
    }
  },

  async smartSearch(req, res, next) {
    try {
      const q = String(req.query.q || '').trim();
      const limit = Number(req.query.limit) || 16;

      const result = await aiService.smartSearch({ query: q, limit });
      return sendSuccess(res, result, 'Smart search completed');
    } catch (err) {
      next(err);
    }
  },
};

module.exports = { aiController };
