// src/services/ai.api.js
import apiClient from './api';
import { normalizeProduct } from './product.api';

export const aiAPI = {
  /**
   * POST /api/ai/cart-suggestions
   * Returns complementary in-stock products for the current cart.
   */
  getCartSuggestions: async ({ productIds = [], productNames = [], subtotal = 0, limit = 6 } = {}) => {
    const body = await apiClient.post(
      '/ai/cart-suggestions',
      {
        productIds,
        productNames,
        subtotal,
        limit,
      },
      { timeout: 25000 }
    );
    const data = body.data || {};
    return {
      provider: data.provider || 'postgres-fallback',
      freeDeliveryGap: data.freeDeliveryGap ?? 0,
      suggestions: (data.suggestions || []).map((s) => ({
        product: normalizeProduct(s.product),
        reason: s.reason || 'Goes well with your cart',
      })),
    };
  },

  /**
   * GET /api/ai/search?q=...
   * Natural-language / recipe / budget search.
   */
  smartSearch: async (query, limit = 16) => {
    const body = await apiClient.get('/ai/search', {
      params: { q: query, limit },
      timeout: 25000,
    });
    const data = body.data || {};
    return {
      provider: data.provider || 'postgres-fallback',
      intentSummary: data.intentSummary || '',
      keywords: data.keywords || [],
      maxPriceRupees: data.maxPriceRupees ?? null,
      products: (data.products || []).map(normalizeProduct),
    };
  },
};
