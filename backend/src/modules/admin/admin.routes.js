'use strict';

/**
 * src/modules/admin/admin.routes.js
 *
 * Admin role-protected routes for Dashboard metrics, Orders, and User Management.
 * All routes require authentication and ADMIN role authorization.
 */

const { Router } = require('express');
const { authenticate } = require('../../middleware/auth.middleware');
const { authorize } = require('../../middleware/role.middleware');
const { validate } = require('../../middleware/validation.middleware');
const { ordersController } = require('../orders/orders.controller');
const { updateOrderStatusSchema } = require('../orders/orders.validation');
const { adminController } = require('./admin.controller');
const { createUserSchema, updateUserSchema } = require('./admin.validation');

const router = Router();

// All routes in this router require ADMIN role
router.use(authenticate, authorize('ADMIN'));

router.get('/dashboard', adminController.getDashboardStats);

router.get('/orders', ordersController.getAllOrdersAdmin);
router.patch('/orders/:id/status', validate(updateOrderStatusSchema), ordersController.updateOrderStatus);

router.get('/users', adminController.listUsers);
router.post('/users', validate(createUserSchema), adminController.createUser);
router.patch('/users/:id', validate(updateUserSchema), adminController.updateUser);
router.delete('/users/:id', adminController.deleteUser);

module.exports = router;
