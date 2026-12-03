'use strict';

/**
 * src/modules/orders/orders.controller.js
 *
 * HTTP handlers for customer and admin order routes.
 */

const { ordersService } = require('./orders.service');
const { sendSuccess, sendCreated } = require('../../utils/response');

const ordersController = {
  async createOrder(req, res, next) {
    try {
      const idempotencyKey = req.body.idempotencyKey || req.headers['idempotency-key'];
      const { order, idempotent } = await ordersService.createOrder(
        { ...req.body, idempotencyKey },
        req.user
      );

      if (idempotent) {
        return sendSuccess(res, { order, idempotent: true }, 'Order already placed for this request');
      }
      return sendCreated(res, { order, idempotent: false }, 'Order placed successfully');
    } catch (err) {
      return next(err);
    }
  },

  async getMyOrders(req, res, next) {
    try {
      const result = await ordersService.getMyOrders(req.user);
      return sendSuccess(res, result, 'Orders retrieved successfully');
    } catch (err) {
      return next(err);
    }
  },

  async getOrderById(req, res, next) {
    try {
      const result = await ordersService.getOrderById(req.params.id, req.user);
      return sendSuccess(res, result, 'Order retrieved successfully');
    } catch (err) {
      return next(err);
    }
  },

  async trackOrder(req, res, next) {
    try {
      const result = await ordersService.trackOrder(req.params.id, req.user);
      return sendSuccess(res, result, 'Order tracking retrieved successfully');
    } catch (err) {
      return next(err);
    }
  },

  async cancelOrder(req, res, next) {
    try {
      const result = await ordersService.cancelOrder(req.params.id, req.body?.reason, req.user);
      return sendSuccess(res, result, 'Order cancelled successfully');
    } catch (err) {
      return next(err);
    }
  },

  // ── Admin & Store Manager handlers ───────────────────────────
  async getAllOrdersAdmin(req, res, next) {
    try {
      const result = await ordersService.getAllOrdersAdmin(req.query, req.user);
      return sendSuccess(res, result, 'All orders retrieved successfully');
    } catch (err) {
      return next(err);
    }
  },

  async getStoreOrders(req, res, next) {
    try {
      const result = await ordersService.getStoreOrders(req.query, req.user);
      return sendSuccess(res, result, 'Store orders retrieved successfully');
    } catch (err) {
      return next(err);
    }
  },

  async updateOrderStatus(req, res, next) {
    try {
      const result = await ordersService.updateOrderStatus(req.params.id, req.body, req.user);
      return sendSuccess(res, result, 'Order status updated successfully');
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = { ordersController };

