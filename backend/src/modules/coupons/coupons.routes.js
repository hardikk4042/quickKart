'use strict';

/**
 * src/modules/coupons/coupons.routes.js
 *
 * Database-backed Coupon listing & cart validation endpoints.
 */

const { Router } = require('express');
const prisma = require('../../config/database');
const { sendSuccess } = require('../../utils/response');

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const now = new Date();
    const coupons = await prisma.coupon.findMany({
      where: {
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { minOrderValue: 'asc' },
    });

    const formatted = coupons.map((c) => ({
      id: c.id,
      code: c.code,
      description: c.description,
      type: c.type.toLowerCase(),
      discount: c.type === 'PERCENT' ? c.discountValue : Math.round(c.discountValue / 100),
      maxDiscount: c.maxDiscount !== null ? Math.round(c.maxDiscount / 100) : null,
      minOrder: Math.round(c.minOrderValue / 100),
      isFirstOrderOnly: c.isFirstOrderOnly,
      isActive: c.isActive,
    }));

    return sendSuccess(res, { coupons: formatted }, 'Active coupons loaded');
  } catch (err) {
    return next(err);
  }
});

router.post('/validate', async (req, res, next) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const cartTotalRupees = Number(req.body?.cartTotal || 0);
    const subtotalPaise = Math.round(cartTotalRupees * 100);

    if (!code) {
      return sendSuccess(res, { valid: false, message: 'Enter a coupon code' });
    }

    const coupon = await prisma.coupon.findUnique({ where: { code } });
    if (!coupon || !coupon.isActive || (coupon.expiresAt && coupon.expiresAt < new Date())) {
      return sendSuccess(res, { valid: false, message: 'Invalid or expired coupon code' });
    }

    if (subtotalPaise < coupon.minOrderValue) {
      return sendSuccess(res, {
        valid: false,
        message: `Minimum order of ₹${Math.round(coupon.minOrderValue / 100)} required`,
      });
    }

    let discountPaise = 0;
    if (coupon.type === 'FLAT') {
      discountPaise = Math.min(subtotalPaise, coupon.discountValue);
    } else if (coupon.type === 'PERCENT') {
      discountPaise = Math.floor((subtotalPaise * coupon.discountValue) / 100);
      if (coupon.maxDiscount !== null) {
        discountPaise = Math.min(discountPaise, coupon.maxDiscount);
      }
      discountPaise = Math.min(subtotalPaise, discountPaise);
    }

    return sendSuccess(res, {
      valid: true,
      coupon: {
        code: coupon.code,
        description: coupon.description,
        type: coupon.type.toLowerCase(),
      },
      discountAmount: Math.round(discountPaise / 100),
      isFreeDelivery: coupon.type === 'FREE_DELIVERY',
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
