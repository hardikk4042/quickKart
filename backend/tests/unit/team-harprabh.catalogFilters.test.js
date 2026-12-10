'use strict';

/**
 * tests/unit/team-harprabh.catalogFilters.test.js
 *
 * Team Member 2: Harprabh Singh (Harprabh-singh)
 * Module: Smarter Discovery — Catalog Search, Categories & Product Filters (5 Jest Test Cases)
 * Note: Changing query filters, page, limit, or category fields fails strict assertions.
 */

jest.mock('../../src/modules/products/product.repository', () => ({
  productRepository: {
    findMany: jest.fn(),
    findById: jest.fn(),
    findBySlug: jest.fn(),
    findStoreByManagerId: jest.fn(),
    findInventoryByStoreAndProduct: jest.fn(),
  },
}));

jest.mock('../../src/modules/categories/category.repository', () => ({
  categoryRepository: {
    findAll: jest.fn(),
    findById: jest.fn(),
    findBySlug: jest.fn(),
    findByName: jest.fn(),
    findBySlugRaw: jest.fn(),
    create: jest.fn(),
  },
}));

const { productService } = require('../../src/modules/products/product.service');
const { productRepository } = require('../../src/modules/products/product.repository');
const { categoryService } = require('../../src/modules/categories/category.service');
const { categoryRepository } = require('../../src/modules/categories/category.repository');

describe('Team Suite — Harprabh-singh: Catalog Discovery & Filters [5 Tests]', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('1. getProducts enforces isActive=true for CUSTOMER and computes pagination flags', async () => {
    productRepository.findMany.mockResolvedValue({
      products: [{ id: 'p1', name: 'Amul Milk' }],
      total: 45,
    });

    const query = { page: 2, limit: 20, sort: 'price_asc' };
    const res = await productService.getProducts(query, { userId: 'u1', role: 'CUSTOMER' });

    expect(productRepository.findMany).toHaveBeenCalledWith({
      page: 2,
      limit: 20,
      sort: 'price_asc',
      isActive: true,
    });
    expect(res.pagination).toEqual({
      total: 45,
      page: 2,
      limit: 20,
      totalPages: 3,
      hasNext: true,
      hasPrev: true,
    });
  });

  test('2. getProducts forwards exact categorySlug, minPrice, maxPrice & sort filters for guests', async () => {
    productRepository.findMany.mockResolvedValue({ products: [], total: 0 });

    await productService.getProducts(
      { categorySlug: 'snacks', minPrice: 50, maxPrice: 250, sort: 'discount', page: 1, limit: 12 },
      null
    );

    expect(productRepository.findMany).toHaveBeenCalledWith({
      categorySlug: 'snacks',
      minPrice: 50,
      maxPrice: 250,
      sort: 'discount',
      page: 1,
      limit: 12,
      isActive: true,
    });
  });

  test('3. getProductById blocks inactive product for guest (404) but returns it for ADMIN', async () => {
    productRepository.findById.mockResolvedValue({
      id: 'p-hidden',
      name: 'Discontinued Item',
      isActive: false,
    });

    await expect(productService.getProductById('p-hidden', null)).rejects.toMatchObject({
      statusCode: 404,
    });

    const adminView = await productService.getProductById('p-hidden', { role: 'ADMIN' });
    expect(adminView.id).toBe('p-hidden');
  });

  test('4. categoryService.createCategory derives exact kebab-case slug from name', async () => {
    categoryRepository.findByName.mockResolvedValue(null);
    categoryRepository.findBySlugRaw.mockResolvedValue(null);
    categoryRepository.create.mockImplementation(async (data) => ({ id: 'c-1', ...data }));

    const created = await categoryService.createCategory({
      name: 'Dairy & Breakfast Essentials',
      sortOrder: 2,
    });

    expect(created.slug).toBe('dairy-breakfast-essentials');
    expect(created.sortOrder).toBe(2);
  });

  test('5. categoryService.createCategory throws 409 CONFLICT when name already exists', async () => {
    categoryRepository.findByName.mockResolvedValue({ id: 'c-dup', name: 'Dairy' });
    categoryRepository.findBySlugRaw.mockResolvedValue(null);

    await expect(categoryService.createCategory({ name: 'Dairy' })).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(categoryRepository.create).not.toHaveBeenCalled();
  });
});
