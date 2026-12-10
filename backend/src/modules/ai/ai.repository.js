'use strict';

/**
 * src/modules/ai/ai.repository.js
 *
 * PostgreSQL (Prisma) queries powering AI context & fallback recommendations/search.
 */

const prisma = require('../../config/database');
const { productSelect } = require('../products/product.repository');

const aiRepository = {
  /**
   * Fetch active products (with stock info) for catalog context & fallback matching.
   */
  async getCatalogSnapshot(limit = 350) {
    return prisma.product.findMany({
      where: { isActive: true },
      select: productSelect,
      orderBy: [{ isFeatured: 'desc' }, { reviewCount: 'desc' }, { avgRating: 'desc' }],
      take: limit,
    });
  },

  /**
   * Fetch specific active products by IDs.
   */
  async findProductsByIds(ids) {
    if (!ids?.length) return [];
    return prisma.product.findMany({
      where: {
        id: { in: ids },
        isActive: true,
      },
      select: productSelect,
    });
  },

  /**
   * PostgreSQL co-occurrence query:
   * Finds products most frequently purchased in the SAME Order as any item in cartProductIds.
   */
  async getCoPurchasedProductIds(cartProductIds, limit = 12) {
    if (!cartProductIds?.length) return [];

    // Find recent orders that contained any of the cart items
    const matchingOrderItems = await prisma.orderItem.findMany({
      where: { productId: { in: cartProductIds } },
      select: { orderId: true },
      orderBy: { createdAt: 'desc' },
      take: 250,
    });

    const orderIds = [...new Set(matchingOrderItems.map((oi) => oi.orderId))];
    if (!orderIds.length) return [];

    // Group other items in those same orders by frequency
    const coItems = await prisma.orderItem.groupBy({
      by: ['productId'],
      where: {
        orderId: { in: orderIds },
        productId: { notIn: cartProductIds },
      },
      _count: { productId: true },
      orderBy: { _count: { productId: 'desc' } },
      take: limit,
    });

    return coItems.map((row) => ({
      productId: row.productId,
      coCount: row._count.productId,
    }));
  },

  /**
   * Search active products in PostgreSQL matching any keyword and optional max price (in paise).
   */
  async searchByKeywords(keywords, { excludeIds = [], maxPricePaise = null, limit = 24 } = {}) {
    const cleanKeywords = (keywords || [])
      .map((k) => String(k).trim())
      .filter((k) => k.length >= 2);

    const where = {
      isActive: true,
      ...(excludeIds.length ? { id: { notIn: excludeIds } } : {}),
      ...(maxPricePaise !== null ? { price: { lte: maxPricePaise } } : {}),
    };

    if (cleanKeywords.length > 0) {
      where.OR = cleanKeywords.flatMap((kw) => [
        { name: { contains: kw, mode: 'insensitive' } },
        { description: { contains: kw, mode: 'insensitive' } },
        { tags: { has: kw.toLowerCase() } },
        { category: { name: { contains: kw, mode: 'insensitive' } } },
        { category: { slug: { contains: kw.toLowerCase(), mode: 'insensitive' } } },
      ]);
    }

    return prisma.product.findMany({
      where,
      select: productSelect,
      orderBy: [{ reviewCount: 'desc' }, { avgRating: 'desc' }],
      take: limit,
    });
  },
};

module.exports = { aiRepository };
