'use strict';

/**
 * src/modules/orders/orders.routes.js
 *
 * Customer order routes (authentication required on all routes).
 *
 *   POST /api/orders            — create a COD order (transactional + idempotent)
 *   GET  /api/orders            — list authenticated customer's own orders
 *   GET  /api/orders/:id        — get order details (ownership checked)
 *   GET  /api/orders/:id/track  — get order status timeline (ownership checked)
 *   POST /api/orders/:id/cancel — cancel an active order (ownership checked)
 */

const { Router } = require('express');
const { ordersController } = require('./orders.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { validate } = require('../../middleware/validation.middleware');
const { createOrderSchema, cancelOrderSchema } = require('./orders.validation');

const router = Router();

router.use(authenticate);

function attachIdempotencyHeader(req, _res, next) {
  if (!req.body?.idempotencyKey && req.headers['idempotency-key']) {
    req.body = { ...req.body, idempotencyKey: req.headers['idempotency-key'] };
  }
  return next();
}

router.post('/', attachIdempotencyHeader, validate(createOrderSchema), ordersController.createOrder);
router.get('/', ordersController.getMyOrders);
router.get('/:id/track', ordersController.trackOrder);
router.post('/:id/cancel', validate(cancelOrderSchema), ordersController.cancelOrder);
router.get('/:id', ordersController.getOrderById);

module.exports = router;
