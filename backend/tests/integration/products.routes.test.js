'use strict';

/**
 * tests/integration/products.routes.test.js
 *
 * Integration tests for Phase 1 Smarter Discovery on /api/products and /api/products/search.
 */

const request = require('supertest');
const app = require('../../src/app');

describe('Product Discovery Routes (/api/products & /api/products/search)', () => {
  test('GET /api/products/search matches product names case-insensitively and filters active products only', async () => {
    const res = await request(app).get('/api/products/search?q=  MiLk  &limit=10');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.query).toBe('MiLk');
    expect(Array.isArray(res.body.data.products)).toBe(true);
    expect(res.body.data.products.length).toBeGreaterThan(0);
    for (const p of res.body.data.products) {
      expect(p.isActive).toBe(true);
    }
  });

  test('GET /api/products/search trims blank input cleanly without error', async () => {
    const res = await request(app).get('/api/products/search?q=%20%20%20&limit=5');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.query).toBe('');
    expect(res.body.data.products.length).toBeLessThanOrEqual(5);
  });

  test('GET /api/products/search applies categorySlug, minPrice, maxPrice, and price_asc sorting before pagination', async () => {
    const res = await request(app).get(
      '/api/products/search?categorySlug=dairy-breakfast&minPrice=2000&maxPrice=20000&sort=price_asc&page=1&limit=10'
    );

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const { products, pagination } = res.body.data;
    expect(pagination.page).toBe(1);
    expect(pagination.limit).toBe(10);

    for (let i = 0; i < products.length; i++) {
      expect(products[i].isActive).toBe(true);
      expect(products[i].price).toBeGreaterThanOrEqual(2000);
      expect(products[i].price).toBeLessThanOrEqual(20000);
      expect(products[i].category.slug).toBe('dairy-breakfast');
      if (i > 0) {
        expect(products[i].price).toBeGreaterThanOrEqual(products[i - 1].price);
      }
    }
  });

  test('GET /api/products rejects negative prices, invalid numbers, and minPrice > maxPrice', async () => {
    const negRes = await request(app).get('/api/products?minPrice=-100');
    expect(negRes.status).toBe(400);
    expect(negRes.body.success).toBe(false);

    const invalidRes = await request(app).get('/api/products?maxPrice=abc');
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.success).toBe(false);

    const rangeRes = await request(app).get('/api/products/search?minPrice=10000&maxPrice=5000');
    expect(rangeRes.status).toBe(400);
    expect(rangeRes.body.success).toBe(false);
  });
});

