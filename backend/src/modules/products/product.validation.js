'use strict';

/**
 * src/modules/products/product.validation.js
 *
 * Zod schemas for Product API request validation.
 */

const { z } = require('zod');

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// ── Create product ────────────────────────────────────────────
const createProductSchema = z.object({
  name: z.string().min(2, 'Product name must be at least 2 characters').max(200),
  slug: z
    .string()
    .min(2)
    .max(200)
    .regex(slugRegex, 'Slug must be lowercase letters, numbers, and hyphens only')
    .optional(), // auto-generated from name if not supplied

  description: z.string().max(2000).optional().nullable(),

  categoryId: z.string().cuid('Invalid category ID'),

  brandId: z.string().cuid('Invalid brand ID').optional().nullable(),

  // Required when the caller is a STORE_MANAGER — identifies which store this product is added to.
  // Validated in the service layer against the manager's assigned store.
  // ADMIN may omit it (product added to global catalog without a store assignment).
  storeId: z.string().cuid('Invalid store ID').optional().nullable(),

  // Prices stored in paise (e.g. ₹68 = 6800)
  price: z
    .number({ required_error: 'Price is required', invalid_type_error: 'Price must be a number' })
    .int('Price must be a whole number (paise)')
    .min(1, 'Price must be at least 1 paise'),

  originalPrice: z
    .number({ invalid_type_error: 'Original price must be a number' })
    .int('Original price must be a whole number (paise)')
    .min(0)
    .optional()
    .nullable(),

  discountPct: z.number().int().min(0).max(100).optional(),

  weight: z.string().max(50).optional().nullable(),
  unit: z.string().max(20).optional().nullable(),

  images: z.array(z.string().url('Each image must be a valid URL')).max(10).optional(),

  tags: z.array(z.string().max(50)).max(20).optional(),

  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
});

// ── Update product ────────────────────────────────────────────
const updateProductSchema = z
  .object({
    name: z.string().min(2).max(200).optional(),
    slug: z.string().min(2).max(200).regex(slugRegex).optional(),
    description: z.string().max(2000).optional().nullable(),
    categoryId: z.string().cuid('Invalid category ID').optional(),
    brandId: z.string().cuid('Invalid brand ID').optional().nullable(),
    price: z.number().int().min(1).optional(),
    originalPrice: z.number().int().min(0).optional().nullable(),
    discountPct: z.number().int().min(0).max(100).optional(),
    weight: z.string().max(50).optional().nullable(),
    unit: z.string().max(20).optional().nullable(),
    images: z.array(z.string().url()).max(10).optional(),
    tags: z.array(z.string().max(50)).max(20).optional(),
    isFeatured: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

// ── Product status ────────────────────────────────────────────
const setProductStatusSchema = z.object({
  isActive: z.boolean({ required_error: 'isActive is required' }),
});

// ── Shared query helpers ──────────────────────────────────────
const optionalTrimmedString = z
  .string()
  .max(200, 'Search query must be at most 200 characters')
  .optional()
  .transform((v) => {
    if (typeof v !== 'string') return undefined;
    const trimmed = v.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  });

const optionalPaiseAmount = (label) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (v === undefined) return undefined;
      const trimmed = v.trim();
      if (trimmed === '') return undefined;
      if (!/^-?\d+$/.test(trimmed)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label} must be a valid whole number in paise`,
        });
        return z.NEVER;
      }
      const num = Number(trimmed);
      if (!Number.isSafeInteger(num) || num < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label} cannot be negative`,
        });
        return z.NEVER;
      }
      return num;
    });

const positiveIntQuery = (label, defaultValue, min, max) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (v === undefined || v.trim() === '') return defaultValue;
      const trimmed = v.trim();
      if (!/^\d+$/.test(trimmed)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label} must be a positive integer`,
        });
        return z.NEVER;
      }
      const num = Number(trimmed);
      if (num < min || num > max) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label} must be between ${min} and ${max}`,
        });
        return z.NEVER;
      }
      return num;
    });

const SORT_VALUES = ['relevance', 'newest', 'price_asc', 'price_desc', 'rating', 'discount', 'popular'];

function validatePriceRange(data, ctx) {
  if (data.minPrice !== undefined && data.maxPrice !== undefined && data.minPrice > data.maxPrice) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['minPrice'],
      message: 'Minimum price cannot be greater than maximum price',
    });
  }
}

// ── List / search query params ────────────────────────────────
const listProductsQuerySchema = z
  .object({
    q: optionalTrimmedString,
    page: positiveIntQuery('page', 1, 1, 10000),
    limit: positiveIntQuery('limit', 20, 1, 500),
    categoryId: z.string().cuid().optional(),
    categorySlug: z
      .string()
      .optional()
      .transform((v) => (v && v.trim() ? v.trim() : undefined)),
    brandId: z.string().cuid().optional(),
    isActive: z
      .string()
      .optional()
      .transform((v) => {
        if (v === 'true') return true;
        if (v === 'false') return false;
        return undefined;
      }),
    isFeatured: z
      .string()
      .optional()
      .transform((v) => {
        if (v === 'true') return true;
        if (v === 'false') return false;
        return undefined;
      }),
    sort: z.enum(SORT_VALUES).optional(),
    minPrice: optionalPaiseAmount('minPrice'),
    maxPrice: optionalPaiseAmount('maxPrice'),
  })
  .superRefine(validatePriceRange);

const searchQuerySchema = z
  .object({
    q: optionalTrimmedString,
    page: positiveIntQuery('page', 1, 1, 10000),
    limit: positiveIntQuery('limit', 20, 1, 100),
    categoryId: z.string().cuid().optional(),
    categorySlug: z
      .string()
      .optional()
      .transform((v) => (v && v.trim() ? v.trim() : undefined)),
    sort: z.enum(SORT_VALUES).optional(),
    minPrice: optionalPaiseAmount('minPrice'),
    maxPrice: optionalPaiseAmount('maxPrice'),
  })
  .superRefine(validatePriceRange);

module.exports = {
  createProductSchema,
  updateProductSchema,
  setProductStatusSchema,
  listProductsQuerySchema,
  searchQuerySchema,
};
