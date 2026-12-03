'use strict';

/**
 * src/modules/orders/orders.validation.js
 *
 * Zod schemas for Order creation and status updates.
 */

const { z } = require('zod');

const orderItemInputSchema = z.object({
  productId: z.string({ required_error: 'Product ID is required' }).trim().min(1, 'Product ID is required'),
  quantity: z
    .number({ required_error: 'Quantity is required', invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be a whole integer')
    .min(1, 'Quantity must be at least 1')
    .max(99, 'Quantity cannot exceed 99 per item'),
  expectedUnitPrice: z
    .number({ invalid_type_error: 'expectedUnitPrice must be a number' })
    .int('expectedUnitPrice must be an integer in paise')
    .nonnegative('expectedUnitPrice cannot be negative')
    .optional(),
});

const createOrderSchema = z.object({
  addressId: z.string({ required_error: 'Delivery address is required' }).trim().min(1, 'Delivery address is required'),
  storeId: z.string().trim().min(1).optional(),
  items: z
    .array(orderItemInputSchema, { required_error: 'Order items are required' })
    .min(1, 'At least one item is required')
    .max(50, 'Cannot order more than 50 distinct items at once'),
  paymentMethod: z
    .enum(['COD', 'UPI', 'CARD', 'WALLET', 'NET_BANKING'])
    .optional()
    .default('COD'),
  couponCode: z
    .string()
    .trim()
    .max(50)
    .optional()
    .nullable(),
  idempotencyKey: z
    .string({ required_error: 'Order request identifier (idempotencyKey) is required' })
    .trim()
    .min(8, 'idempotencyKey must be at least 8 characters')
    .max(128, 'idempotencyKey must be at most 128 characters'),
});

const cancelOrderSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

const updateOrderStatusSchema = z.object({
  status: z.enum([
    'CONFIRMED',
    'PACKING',
    'READY_FOR_PICKUP',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'CANCELLED',
  ]),
  note: z.string().trim().max(300).optional(),
});

module.exports = {
  createOrderSchema,
  cancelOrderSchema,
  updateOrderStatusSchema,
};

