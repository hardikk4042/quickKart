'use strict';

/**
 * src/modules/admin/admin.validation.js
 *
 * Zod schemas for Admin User Management (Create & Update).
 */

const { z } = require('zod');

const USER_ROLES = ['CUSTOMER', 'STORE_MANAGER', 'DELIVERY_PARTNER', 'ADMIN'];

const createUserSchema = z.object({
  name: z.string({ required_error: 'Name is required' }).trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string({ required_error: 'Email is required' }).trim().email('Valid email is required').transform((v) => v.toLowerCase()),
  phone: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  password: z
    .string({ required_error: 'Password is required' })
    .min(6, 'Password must be at least 6 characters')
    .max(100),
  role: z.enum(USER_ROLES).optional().default('CUSTOMER'),
  isActive: z.boolean().optional().default(true),
  isEmailVerified: z.boolean().optional().default(true),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
  email: z.string().trim().email('Valid email is required').transform((v) => v.toLowerCase()).optional(),
  phone: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : (v && v.length > 0 ? v : null))),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(100)
    .optional(),
  role: z.enum(USER_ROLES).optional(),
  isActive: z.boolean().optional(),
  isEmailVerified: z.boolean().optional(),
});

module.exports = {
  USER_ROLES,
  createUserSchema,
  updateUserSchema,
};
