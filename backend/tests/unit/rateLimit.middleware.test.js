'use strict';

/**
 * tests/unit/rateLimit.middleware.test.js
 *
 * Focused unit test for auth/OTP rate limiting middleware.
 */

const { createRateLimiter } = require('../../src/middleware/rateLimit.middleware');

describe('createRateLimiter middleware', () => {
  test('allows requests up to max and rejects subsequent requests with 429', () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      max: 2,
      keyGenerator: (req) => req.ip,
      message: 'Rate limit exceeded',
    });

    const req = { ip: '127.0.0.1' };
    const res = { setHeader: jest.fn() };
    const next = jest.fn();

    limiter(req, res, next);
    limiter(req, res, next);
    expect(next).toHaveBeenNthCalledWith(1);
    expect(next).toHaveBeenNthCalledWith(2);

    limiter(req, res, next);
    const errArg = next.mock.calls[2][0];
    expect(errArg).toBeDefined();
    expect(errArg.statusCode).toBe(429);
    expect(errArg.code).toBe('RATE_LIMITED');
    expect(res.setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
  });
});

