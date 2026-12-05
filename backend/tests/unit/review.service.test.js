'use strict';

/**
 * tests/unit/review.service.test.js
 *
 * Unit tests ensuring users can review different orders (even for the same product),
 * while preventing duplicate reviews for the same product within the same order.
 */

jest.mock('../../src/modules/reviews/review.repository', () => ({
  reviewRepository: {
    findByUserProductOrder: jest.fn(),
    create: jest.fn(),
  },
}));

const { reviewService } = require('../../src/modules/reviews/review.service');
const { reviewRepository } = require('../../src/modules/reviews/review.repository');

describe('reviewService.createReview', () => {
  beforeEach(() => jest.clearAllMocks());

  test('allows reviewing the same product on a new order', async () => {
    reviewRepository.findByUserProductOrder.mockResolvedValue(null);
    reviewRepository.create.mockResolvedValue({ id: 'rev_2', orderId: 'order_2', productId: 'prod_1', rating: 5 });

    const res = await reviewService.createReview({
      productId: 'prod_1',
      userId: 'user_1',
      userName: 'Hardik',
      orderId: 'order_2',
      rating: 5,
    });

    expect(reviewRepository.findByUserProductOrder).toHaveBeenCalledWith('user_1', 'prod_1', 'order_2');
    expect(res.id).toBe('rev_2');
  });

  test('rejects duplicate review for the same product and same order with 409', async () => {
    reviewRepository.findByUserProductOrder.mockResolvedValue({ id: 'rev_1' });

    await expect(
      reviewService.createReview({
        productId: 'prod_1',
        userId: 'user_1',
        userName: 'Hardik',
        orderId: 'order_1',
        rating: 4,
      })
    ).rejects.toMatchObject({ statusCode: 409 });
  });
});

