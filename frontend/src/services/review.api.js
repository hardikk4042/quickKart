// src/services/review.api.js
import apiClient from './api';

// Backend shape: { success: true, data: { ... }, message: "..." }
// apiClient returns response.data, so we receive { success, data, message }

export const reviewAPI = {
  // POST /api/reviews  — submit a new review (auth required)
  createReview: async (data) => {
    const res = await apiClient.post('/reviews', data);
    return res.data; // { review }
  },

  // GET /api/reviews/product/:productId  — get all reviews for a product
  getProductReviews: async (productId, { page = 1, limit = 10 } = {}) => {
    const res = await apiClient.get(`/reviews/product/${productId}`, {
      params: { page, limit },
    });
    return res.data; // { reviews, stats, pagination }
  },

  // GET /api/reviews/product/:productId/stats  — just rating stats
  getProductStats: async (productId) => {
    const res = await apiClient.get(`/reviews/product/${productId}/stats`);
    return res.data; // { stats }
  },

  // PATCH /api/reviews/:id/helpful  — toggle helpful vote
  toggleHelpful: async (reviewId) => {
    const res = await apiClient.patch(`/reviews/${reviewId}/helpful`);
    return res.data; // { review }
  },

  // DELETE /api/reviews/:id  — delete your own review
  deleteReview: async (reviewId) => {
    const res = await apiClient.delete(`/reviews/${reviewId}`);
    return res.data;
  },
};
