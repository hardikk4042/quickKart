'use strict';

/**
 * src/modules/reviews/review.repository.js
 *
 * Data access layer for Reviews using Mongoose (MongoDB).
 * All DB queries are isolated here — the service never calls Mongoose directly.
 */

const Review = require('./review.model');

const reviewRepository = {

  /**
   * Create a new review document in MongoDB.
   */
  async create(data) {
    const review = new Review(data);
    return review.save();
  },

  /**
   * Get all reviews for a specific product, sorted newest first.
   */
  async findByProductId(productId, { limit = 20, skip = 0 } = {}) {
    return Review.find({ productId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(); // .lean() returns plain JS objects (faster, no Mongoose overhead)
  },

  /**
   * Get a single review by ID.
   */
  async findById(id) {
    return Review.findById(id).lean();
  },

  /**
   * Check if a user has already reviewed a specific product within a specific order.
   */
  async findByUserProductOrder(userId, productId, orderId) {
    return Review.findOne({ userId, productId, orderId }).lean();
  },

  /**
   * Check if a user has already reviewed a specific product.
   */
  async findByUserAndProduct(userId, productId) {
    return Review.findOne({ userId, productId }).lean();
  },

  /**
   * Calculate average rating and count for a product.
   * Uses MongoDB Aggregation Pipeline.
   */
  async getProductStats(productId) {
    const result = await Review.aggregate([
      { $match: { productId } },
      {
        $group: {
          _id: '$productId',
          averageRating: { $avg: '$rating' },
          totalReviews:  { $sum: 1 },
          // Count how many reviews have each star (1-5)
          fiveStar:  { $sum: { $cond: [{ $eq: ['$rating', 5] }, 1, 0] } },
          fourStar:  { $sum: { $cond: [{ $eq: ['$rating', 4] }, 1, 0] } },
          threeStar: { $sum: { $cond: [{ $eq: ['$rating', 3] }, 1, 0] } },
          twoStar:   { $sum: { $cond: [{ $eq: ['$rating', 2] }, 1, 0] } },
          oneStar:   { $sum: { $cond: [{ $eq: ['$rating', 1] }, 1, 0] } },
        },
      },
    ]);

    if (!result.length) {
      return { averageRating: 0, totalReviews: 0, breakdown: {} };
    }

    const r = result[0];
    return {
      averageRating: Math.round(r.averageRating * 10) / 10,
      totalReviews:  r.totalReviews,
      breakdown: {
        5: r.fiveStar,
        4: r.fourStar,
        3: r.threeStar,
        2: r.twoStar,
        1: r.oneStar,
      },
    };
  },

  /**
   * Toggle helpful vote — add userId if not present, remove if already voted.
   */
  async toggleHelpful(reviewId, userId) {
    const review = await Review.findById(reviewId);
    if (!review) return null;

    const alreadyVoted = review.helpful.includes(userId);
    if (alreadyVoted) {
      review.helpful = review.helpful.filter((id) => id !== userId);
    } else {
      review.helpful.push(userId);
    }
    return review.save();
  },

  /**
   * Delete a review by ID (only the author can delete).
   */
  async deleteByIdAndUser(id, userId) {
    return Review.findOneAndDelete({ _id: id, userId });
  },

  /**
   * Count total reviews for a product.
   */
  async countByProduct(productId) {
    return Review.countDocuments({ productId });
  },
};

module.exports = { reviewRepository };
