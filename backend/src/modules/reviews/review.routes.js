'use strict';

/**
 * src/modules/reviews/review.routes.js
 *
 * Express routes for the Reviews module.
 * Public routes: GET reviews (no auth needed)
 * Protected routes: POST, DELETE, PATCH (auth required)
 */

const { Router } = require('express');
const { reviewController } = require('./review.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { connectMongoDB, isMongoConnected } = require('../../config/mongodb');

const router = Router();

router.use(async (_req, res, next) => {
  if (!isMongoConnected()) {
    await connectMongoDB();
  }
  if (!isMongoConnected()) {
    return res.status(503).json({
      success: false,
      message: 'Reviews service is unavailable (MongoDB not connected)',
      error: { code: 'SERVICE_UNAVAILABLE' },
    });
  }
  return next();
});

// ── Public routes (no login required) ──────────────────────
// GET /api/reviews/product/:productId        — list all reviews for a product
router.get('/product/:productId', reviewController.getProductReviews);

// GET /api/reviews/product/:productId/stats  — get average rating & count
router.get('/product/:productId/stats', reviewController.getProductStats);

// ── Protected routes (login required) ──────────────────────
// POST /api/reviews                          — submit a new review
router.post('/', authenticate, reviewController.createReview);

// PATCH /api/reviews/:id/helpful             — toggle helpful vote
router.patch('/:id/helpful', authenticate, reviewController.toggleHelpful);

// DELETE /api/reviews/:id                    — delete your own review
router.delete('/:id', authenticate, reviewController.deleteReview);

module.exports = router;
