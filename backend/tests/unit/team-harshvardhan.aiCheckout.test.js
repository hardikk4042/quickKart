'use strict';

/**
 * tests/unit/team-harshvardhan.aiCheckout.test.js
 *
 * Team Member 4: Harshvardhan (being-hv)
 * Module: Checkout Pricing/Validation & AI Engine (5 Jest Test Cases)
 * Note: Changing item prices, quantities, expectedUnitPrice, subtotal, or budget caps fails assertions.
 */

jest.mock('../../src/modules/orders/orders.repository', () => ({
  ordersRepository: {
    findByIdempotencyKey: jest.fn(),
    findAddressById: jest.fn(),
    findProductsByIds: jest.fn(),
    findStoreById: jest.fn(),
    findByOrderNumber: jest.fn(),
    createOrderTransactional: jest.fn(),
  },
}));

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

const { ordersService } = require('../../src/modules/orders/orders.service');
const { ordersRepository } = require('../../src/modules/orders/orders.repository');
const { aiService } = require('../../src/modules/ai/ai.service');
const { aiProvider } = require('../../src/modules/ai/ai.provider');
const { aiRepository } = require('../../src/modules/ai/ai.repository');

const SAMPLE_CATALOG = [
  {
    id: 'prod-milk',
    name: 'Amul Gold Milk',
    price: 6800,
    avgRating: 4.9,
    tags: ['milk', 'dairy'],
    isActive: true,
    category: { name: 'Dairy', slug: 'dairy-breakfast' },
    inventory: [{ id: 'inv-1', storeId: 'store-1', quantityOnHand: 20, quantityReserved: 0 }],
  },
  {
    id: 'prod-bread',
    name: 'Harvest Brown Bread',
    price: 4500,
    avgRating: 4.7,
    tags: ['bread', 'bakery'],
    isActive: true,
    category: { name: 'Bakery', slug: 'bakery' },
    inventory: [{ id: 'inv-2', storeId: 'store-1', quantityOnHand: 20, quantityReserved: 0 }],
  },
  {
    id: 'prod-chips',
    name: 'Classic Salted Chips',
    price: 2000,
    avgRating: 4.5,
    tags: ['chips', 'snacks'],
    isActive: true,
    category: { name: 'Snacks', slug: 'snacks' },
    inventory: [{ id: 'inv-3', storeId: 'store-1', quantityOnHand: 25, quantityReserved: 0 }],
  },
  {
    id: 'prod-hamper',
    name: 'Deluxe Party Snack Box',
    price: 35000,
    avgRating: 4.8,
    tags: ['snacks', 'party'],
    isActive: true,
    category: { name: 'Snacks', slug: 'snacks' },
    inventory: [{ id: 'inv-4', storeId: 'store-1', quantityOnHand: 10, quantityReserved: 0 }],
  },
];

describe('Team Suite — being-hv (Harshvardhan): Checkout Validation & AI Engine [5 Tests]', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    ordersRepository.findByIdempotencyKey.mockResolvedValue(null);
    ordersRepository.findAddressById.mockResolvedValue({ id: 'addr-1', userId: 'cust-1' });
    ordersRepository.findStoreById.mockResolvedValue({ id: 'store-1', isActive: true });
    ordersRepository.findByOrderNumber.mockResolvedValue(null);
    ordersRepository.createOrderTransactional.mockImplementation(async (args) => ({ id: 'ord-new', ...args }));

    aiRepository.getCatalogSnapshot.mockResolvedValue(SAMPLE_CATALOG);
    aiRepository.getCoPurchasedProductIds.mockResolvedValue([]);
    aiRepository.findProductsByIds.mockResolvedValue([]);
    aiRepository.searchByKeywords.mockImplementation(async (_kws, { maxPricePaise } = {}) =>
      SAMPLE_CATALOG.filter((p) => (maxPricePaise == null ? true : p.price <= maxPricePaise))
    );
  });

  test('1. createOrder charges exact ₹20 delivery fee under ₹399 and marks UPI payment SUCCESS', async () => {
    ordersRepository.findProductsByIds.mockResolvedValue([SAMPLE_CATALOG[0]]); // 6800 paise (₹68)

    const res = await ordersService.createOrder(
      {
        addressId: 'addr-1',
        items: [{ productId: 'prod-milk', quantity: 2 }], // subtotal = 13600 paise (₹136)
        paymentMethod: 'UPI',
        idempotencyKey: 'idem_upi_001',
      },
      { userId: 'cust-1', role: 'CUSTOMER' }
    );

    const tx = ordersRepository.createOrderTransactional.mock.calls[0][0];
    expect(tx.subtotal).toBe(13600);
    expect(tx.deliveryFee).toBe(2000);
    expect(tx.totalAmount).toBe(15600);
    expect(tx.paymentStatus).toBe('SUCCESS');
    expect(res.order.paymentMethod).toBe('UPI');
  });

  test('2. createOrder waives delivery fee (>= ₹399) and keeps COD payment status PENDING', async () => {
    ordersRepository.findProductsByIds.mockResolvedValue([SAMPLE_CATALOG[0]]);

    await ordersService.createOrder(
      {
        addressId: 'addr-1',
        items: [{ productId: 'prod-milk', quantity: 6 }], // subtotal = 40800 paise (₹408)
        paymentMethod: 'COD',
        idempotencyKey: 'idem_cod_002',
      },
      { userId: 'cust-1', role: 'CUSTOMER' }
    );

    const tx = ordersRepository.createOrderTransactional.mock.calls[0][0];
    expect(tx.subtotal).toBe(40800);
    expect(tx.deliveryFee).toBe(0);
    expect(tx.totalAmount).toBe(40800);
    expect(tx.paymentStatus).toBe('PENDING');
  });

  test('3. createOrder throws 409 PRICE_CHANGED when client expectedUnitPrice does not match DB', async () => {
    ordersRepository.findProductsByIds.mockResolvedValue([SAMPLE_CATALOG[0]]); // price = 6800

    await expect(
      ordersService.createOrder(
        {
          addressId: 'addr-1',
          items: [{ productId: 'prod-milk', quantity: 1, expectedUnitPrice: 5000 }],
          paymentMethod: 'COD',
          idempotencyKey: 'idem_price_003',
        },
        { userId: 'cust-1', role: 'CUSTOMER' }
      )
    ).rejects.toMatchObject({ statusCode: 409, code: 'PRICE_CHANGED' });
  });

  test('4. getCartSuggestions calculates exact freeDeliveryGap and returns Bread pairing for Milk', async () => {
    aiProvider.generateJson.mockResolvedValue(null); // exercise PostgreSQL rule engine

    const res = await aiService.getCartSuggestions({
      productIds: ['prod-milk'],
      productNames: ['Amul Gold Milk'],
      subtotal: 120,
      limit: 3,
    });

    expect(res.provider).toBe('postgres-fallback');
    expect(res.freeDeliveryGap).toBe(279);
    expect(res.suggestions.some((s) => s.product.id === 'prod-bread')).toBe(true);
    expect(res.suggestions.some((s) => s.product.id === 'prod-milk')).toBe(false);
  });

  test('5. smartSearch parses "under ₹150" budget cap and excludes ₹350 Deluxe Party Snack Box', async () => {
    aiProvider.generateJson.mockResolvedValue(null);

    const res = await aiService.smartSearch({ query: 'snacks under ₹150', limit: 10 });

    expect(res.maxPriceRupees).toBe(150);
    expect(res.products.every((p) => p.price <= 15000)).toBe(true);
    expect(res.products.some((p) => p.id === 'prod-chips')).toBe(true);
    expect(res.products.some((p) => p.id === 'prod-hamper')).toBe(false);
  });
});
