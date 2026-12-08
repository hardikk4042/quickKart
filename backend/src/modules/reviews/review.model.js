'use strict';

/**
 * src/modules/reviews/review.model.js
 *
 * Mongoose Schema for Product Reviews.
 * Stored in MongoDB — demonstrates flexible document storage.
 *
 * Each review is a document with:
 *  - productId  : links to PostgreSQL products table (by ID string)
 *  - userId     : links to PostgreSQL users table (by ID string)
 *  - orderId    : links to the order that allows the review
 *  - rating     : 1-5 stars
 *  - title      : short headline
 *  - body       : detailed text review
 *  - deliveryRating : separate rating for delivery experience
 *  - images     : array of image URLs (flexible — MongoDB's strength!)
 *  - helpful    : array of userIds who found this review helpful
 *  - verified   : whether the reviewer actually purchased the product
 */

const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
      index: true,       // Fast lookup by product
    },
    userId: {
      type: String,
      required: true,
      index: true,
    },
    orderId: {
      type: String,
      required: true,
    },
    userName: {
      type: String,
      required: true,
    },
    userAvatar: {
      type: String,
      default: null,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    deliveryRating: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    body: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    images: {
      type: [String],   // Array of image URLs — flexible, no schema change needed
      default: [],
    },
    helpful: {
      type: [String],   // Array of userIds who marked this helpful
      default: [],
    },
    verified: {
      type: Boolean,
      default: true,    // true because we require orderId
    },
  },
  {
    timestamps: true,   // Adds createdAt and updatedAt automatically
    versionKey: false,
  }
);

// Compound index — one review per user per product
reviewSchema.index({ productId: 1, userId: 1 }, { unique: true });

const Review = mongoose.model('Review', reviewSchema);

module.exports = Review;
