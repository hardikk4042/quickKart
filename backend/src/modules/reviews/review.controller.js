'use strict';

/**
 * src/modules/reviews/review.controller.js
 *
 * HTTP layer for Reviews. Handles request/response, delegates to service.
 */

const { reviewService } = require('./review.service');
const { sendSuccess, sendCreated } = require('../../utils/response');

const reviewController = {

  /**
   * POST /api/reviews
   * Submit a new review. Requires authentication.
   */
  async createReview(req, res, next) {
    try {
      const { productId, orderId, rating, deliveryRating, title, body, userName: bodyUserName } = req.body;
      const { userId } = req.user;

      // Polyglot link: fetch user profile from PostgreSQL (Neon) to attach to MongoDB review document
      let userName = bodyUserName || req.user.name;
      let userAvatar = req.user.avatarUrl || null;

      if (!userName) {
        try {
          const prisma = require('../../config/database');
          const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { firstName: true, lastName: true, avatarUrl: true },
          });
          if (user) {
            userName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'QuickKart Customer';
            userAvatar = user.avatarUrl || null;
          }
        } catch {
          userName = 'QuickKart Customer';
        }
      }

      const review = await reviewService.createReview({
        productId,
        userId,
        userName: userName || 'QuickKart Customer',
        userAvatar,
        orderId: orderId || 'general_order',
        rating: Number(rating),
        deliveryRating: deliveryRating ? Number(deliveryRating) : null,
        title,
        body,
      });

      return sendCreated(res, { review }, 'Review submitted successfully');
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/reviews/product/:productId
   * Get all reviews for a product (public — no auth required).
   */
  async getProductReviews(req, res, next) {
    try {
      const { productId } = req.params;
      const page  = parseInt(req.query.page)  || 1;
      const limit = parseInt(req.query.limit) || 10;

      const result = await reviewService.getProductReviews(productId, { page, limit });
      return sendSuccess(res, result, 'Reviews retrieved successfully');
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/reviews/product/:productId/stats
   * Get just the rating stats (average + count) for a product.
   */
  async getProductStats(req, res, next) {
    try {
      const stats = await reviewService.getProductStats(req.params.productId);
      return sendSuccess(res, { stats }, 'Stats retrieved successfully');
    } catch (err) {
      next(err);
    }
  },

  /**
   * PATCH /api/reviews/:id/helpful
   * Toggle helpful vote on a review. Requires authentication.
   */
  async toggleHelpful(req, res, next) {
    try {
      const review = await reviewService.toggleHelpful(req.params.id, req.user.userId);
      return sendSuccess(res, { review }, 'Helpful vote updated');
    } catch (err) {
      next(err);
    }
  },

  /**
   * DELETE /api/reviews/:id
   * Delete your own review. Requires authentication.
   */
  async deleteReview(req, res, next) {
    try {
      const result = await reviewService.deleteReview(req.params.id, req.user.userId);
      return sendSuccess(res, result, 'Review deleted successfully');
    } catch (err) {
      next(err);
    }
  },
};

module.exports = { reviewController };
