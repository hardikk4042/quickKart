'use strict';

/**
 * src/modules/reviews/review.service.js
 *
 * Business logic for Reviews.
 * Coordinates between the MongoDB review repository and any PostgreSQL checks.
 */

const AppError = require('../../utils/errors');
const { reviewRepository } = require('./review.repository');

const reviewService = {

  /**
   * Submit a new review.
   * Validates that the user hasn't already reviewed this product for this order.
   */
  async createReview({ productId, userId, userName, userAvatar, orderId, rating, deliveryRating, title, body }) {
    // Check if user already reviewed this product for this specific order
    const existing = await reviewRepository.findByUserProductOrder(userId, productId, orderId);
    if (existing) {
      throw AppError.conflict('You have already reviewed this item for this order');
    }

    const review = await reviewRepository.create({
      productId,
      userId,
      orderId,
      userName,
      userAvatar: userAvatar || null,
      rating,
      deliveryRating: deliveryRating || null,
      title: title || '',
      body: body || '',
      verified: true,
    });

    return review;
  },

  /**
   * Get all reviews for a product with pagination.
   */
  async getProductReviews(productId, { page = 1, limit = 10 } = {}) {
    const skip = (page - 1) * limit;
    const [reviews, stats] = await Promise.all([
      reviewRepository.findByProductId(productId, { limit, skip }),
      reviewRepository.getProductStats(productId),
    ]);

    return {
      reviews,
      stats,
      pagination: {
        page,
        limit,
        total: stats.totalReviews,
        pages: Math.ceil(stats.totalReviews / limit),
      },
    };
  },

  /**
   * Toggle helpful vote on a review.
   */
  async toggleHelpful(reviewId, userId) {
    const review = await reviewRepository.findById(reviewId);
    if (!review) throw AppError.notFound('Review not found');
    return reviewRepository.toggleHelpful(reviewId, userId);
  },

  /**
   * Delete a review (only the author can delete).
   */
  async deleteReview(reviewId, userId) {
    const deleted = await reviewRepository.deleteByIdAndUser(reviewId, userId);
    if (!deleted) throw AppError.notFound('Review not found or not authorized');
    return { success: true };
  },

  /**
   * Get just the stats (average rating, count) for a product.
   * Used to display rating summary on product cards.
   */
  async getProductStats(productId) {
    return reviewRepository.getProductStats(productId);
  },
};

module.exports = { reviewService };
