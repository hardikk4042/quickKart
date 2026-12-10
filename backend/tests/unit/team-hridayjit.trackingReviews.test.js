'use strict';

/**
 * tests/unit/team-hridayjit.trackingReviews.test.js
 *
 * Team Member 3: Hridayjit Singh Nanda (HridayjitNanda)
 * Module: Live Order Tracking Transitions & Customer Reviews (5 Jest Test Cases)
 * Note: Changing status transition, actor ownership, COD flag, or duplicate review fields fails tests.
 */

jest.mock('../../src/modules/orders/orders.repository', () => ({
  ordersRepository: {
    findById: jest.fn(),
    findByOrderNumber: jest.fn(),
    findUserById: jest.fn(),
    findStoreByManagerId: jest.fn(),
    updateStatusTransactional: jest.fn(),
  },
}));

jest.mock('../../src/modules/reviews/review.repository', () => ({
  reviewRepository: {
    findByUserProductOrder: jest.fn(),
    create: jest.fn(),
  },
}));

const { ordersService } = require('../../src/modules/orders/orders.service');
const { ordersRepository } = require('../../src/modules/orders/orders.repository');
const { reviewService } = require('../../src/modules/reviews/review.service');
const { reviewRepository } = require('../../src/modules/reviews/review.repository');

describe('Team Suite — HridayjitNanda: Live Order Tracking & Reviews [5 Tests]', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('1. trackOrder returns order for owner and throws 403 for another customer', async () => {
    ordersRepository.findById.mockResolvedValue({
      id: 'ord-1',
      orderNumber: 'QK501200',
      customerId: 'cust-owner',
      status: 'PACKING',
    });

    const ok = await ordersService.trackOrder('ord-1', { userId: 'cust-owner', role: 'CUSTOMER' });
    expect(ok.order.status).toBe('PACKING');

    await expect(
      ordersService.trackOrder('ord-1', { userId: 'cust-intruder', role: 'CUSTOMER' })
    ).rejects.toMatchObject({ statusCode: 403 });
  });

  test('2. updateOrderStatus advances CONFIRMED to PACKING with exact note and null inventoryAction', async () => {
    ordersRepository.findById.mockResolvedValue({
      id: 'ord-2',
      orderNumber: 'QK501201',
      storeId: 'store-1',
      status: 'CONFIRMED',
      items: [{ productId: 'p1', quantity: 2 }],
      payment: { method: 'UPI' },
    });
    ordersRepository.updateStatusTransactional.mockResolvedValue({
      id: 'ord-2',
      status: 'PACKING',
    });

    const res = await ordersService.updateOrderStatus(
      'ord-2',
      { status: 'PACKING', note: 'Packing items in insulated bag' },
      { userId: 'admin-1', role: 'ADMIN' }
    );

    expect(ordersRepository.updateStatusTransactional).toHaveBeenCalledWith({
      orderId: 'ord-2',
      storeId: 'store-1',
      items: [{ productId: 'p1', quantity: 2 }],
      nextStatus: 'PACKING',
      note: 'Packing items in insulated bag',
      inventoryAction: null,
      markCodPaid: false,
    });
    expect(res.order.status).toBe('PACKING');
  });

  test('3. updateOrderStatus rejects invalid status skip (CONFIRMED -> DELIVERED) with 400', async () => {
    ordersRepository.findById.mockResolvedValue({
      id: 'ord-3',
      orderNumber: 'QK501202',
      storeId: 'store-1',
      status: 'CONFIRMED',
      items: [],
    });

    await expect(
      ordersService.updateOrderStatus('ord-3', { status: 'DELIVERED' }, { userId: 'admin-1', role: 'ADMIN' })
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(ordersRepository.updateStatusTransactional).not.toHaveBeenCalled();
  });

  test('4. updateOrderStatus confirms inventory and sets markCodPaid=true on COD DELIVERED', async () => {
    ordersRepository.findById.mockResolvedValue({
      id: 'ord-4',
      orderNumber: 'QK501203',
      storeId: 'store-1',
      status: 'OUT_FOR_DELIVERY',
      items: [{ productId: 'p2', quantity: 1 }],
      payment: { method: 'COD' },
    });
    ordersRepository.updateStatusTransactional.mockResolvedValue({
      id: 'ord-4',
      status: 'DELIVERED',
    });

    await ordersService.updateOrderStatus('ord-4', { status: 'DELIVERED' }, { userId: 'admin-1', role: 'ADMIN' });

    expect(ordersRepository.updateStatusTransactional).toHaveBeenCalledWith(
      expect.objectContaining({
        nextStatus: 'DELIVERED',
        inventoryAction: 'CONFIRM',
        markCodPaid: true,
      })
    );
  });

  test('5. createReview saves exact verified rating and blocks duplicate review (409)', async () => {
    reviewRepository.findByUserProductOrder
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'rev-existing' });
    reviewRepository.create.mockImplementation(async (doc) => ({ id: 'rev-1', ...doc }));

    const saved = await reviewService.createReview({
      productId: 'p1',
      userId: 'u1',
      userName: 'Hridayjit',
      orderId: 'ord-4',
      rating: 5,
      deliveryRating: 5,
      title: 'Super fast delivery',
      body: 'Arrived fresh in 11 minutes',
    });

    expect(saved.rating).toBe(5);
    expect(saved.verified).toBe(true);

    await expect(
      reviewService.createReview({ productId: 'p1', userId: 'u1', orderId: 'ord-4', rating: 4 })
    ).rejects.toMatchObject({ statusCode: 409 });
  });
});
