'use strict';

/**
 * tests/unit/ai.service.test.js
 *
 * Jest unit test suite (5 test cases) for QuickKart AI Suggestions & Smart Search.
 * Verifies Gemini/HF provider integration, PostgreSQL fallback, and budget filtering.
 */

jest.mock('../../src/modules/ai/ai.provider', () => ({
  aiProvider: {
    generateJson: jest.fn(),
  },
}));

jest.mock('../../src/modules/ai/ai.repository', () => ({
  aiRepository: {
    getCatalogSnapshot: jest.fn(),
    findProductsByIds: jest.fn(),
    getCoPurchasedProductIds: jest.fn(),
    searchByKeywords: jest.fn(),
  },
}));

const { aiService } = require('../../src/modules/ai/ai.service');
const { aiProvider } = require('../../src/modules/ai/ai.provider');
const { aiRepository } = require('../../src/modules/ai/ai.repository');

const MOCK_CATALOG = [
  {
    id: 'p-milk',
    name: 'Amul Taaza Toned Milk',
    price: 5400,
    mrp: 5800,
    avgRating: 4.8,
    tags: ['milk', 'dairy'],
    isActive: true,
    category: { name: 'Dairy & Breakfast', slug: 'dairy-breakfast' },
    inventory: [{ quantityOnHand: 40, quantityReserved: 0 }],
  },
  {
    id: 'p-bread',
    name: 'Harvest Gold White Bread',
    price: 4500,
    mrp: 5000,
    avgRating: 4.7,
    tags: ['bread', 'bakery'],
    isActive: true,
    category: { name: 'Bakery', slug: 'bakery' },
    inventory: [{ quantityOnHand: 30, quantityReserved: 0 }],
  },
  {
    id: 'p-eggs',
    name: 'Farm Fresh Brown Eggs',
    price: 9000,
    mrp: 9500,
    avgRating: 4.9,
    tags: ['eggs', 'breakfast'],
    isActive: true,
    category: { name: 'Dairy & Breakfast', slug: 'dairy-breakfast' },
    inventory: [{ quantityOnHand: 25, quantityReserved: 0 }],
  },
  {
    id: 'p-pasta',
    name: 'Borges Penne Rigate Pasta',
    price: 17500,
    mrp: 21000,
    avgRating: 4.8,
    tags: ['pasta', 'penne', 'italian'],
    isActive: true,
    category: { name: 'Instant Food', slug: 'instant-food' },
    inventory: [{ quantityOnHand: 20, quantityReserved: 0 }],
  },
  {
    id: 'p-chips',
    name: "Lay's Classic Salted Chips",
    price: 2000,
    mrp: 2000,
    avgRating: 4.6,
    tags: ['chips', 'snacks'],
    isActive: true,
    category: { name: 'Snacks', slug: 'snacks' },
    inventory: [{ quantityOnHand: 50, quantityReserved: 0 }],
  },
  {
    id: 'p-truffle',
    name: 'Imported Gourmet Cheese Platter',
    price: 65000,
    mrp: 70000,
    avgRating: 4.5,
    tags: ['cheese', 'snacks'],
    isActive: true,
    category: { name: 'Snacks', slug: 'snacks' },
    inventory: [{ quantityOnHand: 10, quantityReserved: 0 }],
  },
];

describe('AI Suggestions & Smart Search Service (Jest Suite)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    aiRepository.getCatalogSnapshot.mockResolvedValue(MOCK_CATALOG);
    aiRepository.findProductsByIds.mockResolvedValue([]);
    aiRepository.getCoPurchasedProductIds.mockResolvedValue([]);
    aiRepository.searchByKeywords.mockImplementation(async (kws, { maxPricePaise } = {}) =>
      MOCK_CATALOG.filter((p) => {
        if (maxPricePaise !== null && maxPricePaise !== undefined && p.price > maxPricePaise) return false;
        const hay = `${p.name} ${p.category.name} ${p.tags.join(' ')}`.toLowerCase();
        return kws.some((k) => hay.includes(k.toLowerCase()));
      })
    );
  });

  // Test Case 1: Gemini primary provider returns cart pairings
  test('1. getCartSuggestions uses LLM provider suggestions first when available', async () => {
    aiProvider.generateJson.mockResolvedValue({
      provider: 'gemini',
      data: {
        suggestions: [
          { id: 'p-bread', reason: 'Classic match with Milk' },
          { id: 'p-eggs', reason: 'Breakfast companion for Milk' },
        ],
      },
    });

    const res = await aiService.getCartSuggestions({
      productIds: ['p-milk'],
      productNames: ['Amul Taaza Toned Milk'],
      subtotal: 54,
      limit: 4,
    });

    expect(res.provider).toBe('gemini');
    expect(res.suggestions.map((s) => s.product.id)).toContain('p-bread');
    expect(res.suggestions.map((s) => s.product.id)).toContain('p-eggs');
    expect(res.suggestions.map((s) => s.product.id)).not.toContain('p-milk');
    expect(res.freeDeliveryGap).toBe(345);
  });

  // Test Case 2: Automatic fallback to PostgreSQL grocery rules when AI returns null
  test('2. getCartSuggestions falls back to PostgreSQL pairing rules when AI provider fails', async () => {
    aiProvider.generateJson.mockResolvedValue(null);

    const res = await aiService.getCartSuggestions({
      productIds: ['p-milk'],
      productNames: ['Amul Taaza Toned Milk'],
      subtotal: 54,
      limit: 4,
    });

    expect(res.provider).toBe('postgres-fallback');
    expect(res.suggestions.length).toBeGreaterThanOrEqual(2);
    const names = res.suggestions.map((s) => s.product.name);
    expect(names.some((n) => /bread|eggs/i.test(n))).toBe(true);
  });

  // Test Case 3: Smart Search handles natural-language recipe queries in fallback mode
  test('3. smartSearch finds pasta ingredients when user searches natural-language recipe', async () => {
    aiProvider.generateJson.mockResolvedValue(null);

    const res = await aiService.smartSearch({
      query: 'ingredients for pasta',
      limit: 10,
    });

    expect(res.provider).toBe('postgres-fallback');
    expect(res.products.some((p) => p.id === 'p-pasta')).toBe(true);
  });

  // Test Case 4: Budget parser enforces max price ("snacks under ₹200")
  test('4. smartSearch enforces parsed rupee budget constraint on returned items', async () => {
    aiProvider.generateJson.mockResolvedValue(null);

    const res = await aiService.smartSearch({
      query: 'snacks under ₹200',
      limit: 10,
    });

    expect(res.maxPriceRupees).toBe(200);
    expect(res.products.every((p) => p.price <= 20000)).toBe(true);
    expect(res.products.some((p) => p.id === 'p-truffle')).toBe(false);
  });

  // Test Case 5: Empty query returns safe empty result without calling LLM
  test('5. smartSearch handles empty query gracefully without invoking AI provider', async () => {
    const res = await aiService.smartSearch({ query: '   ' });

    expect(aiProvider.generateJson).not.toHaveBeenCalled();
    expect(res.products).toEqual([]);
    expect(res.provider).toBe('postgres-fallback');
  });
});
