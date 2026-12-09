'use strict';

/**
 * tests/integration/orders.routes.test.js
 *
 * Integration tests for Phase 2 (Secure COD Checkout) & Phase 3 (Admin status updates + transitions).
 * Runs against the real PostgreSQL database and cleans up all test records in afterAll.
 */

const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const prisma = require('../../src/config/database');
const env = require('../../src/config/env');

const RUN_ID = Date.now();

describe('Orders & Checkout API (/api/orders & /api/admin/orders)', () => {
  let customerA;
  let customerB;
  let adminUser;
  let storeManagerUser;
  let otherManagerUser;
  let tokenA;
  let tokenB;
  let tokenAdmin;
  let tokenStoreManager;
  let tokenOtherManager;

  let addressA;
  let addressB;
  let store;
  let otherStore;
  let category;
  let product1;
  let product2;
  let inactiveProduct;

  const createdOrderIds = [];

  beforeAll(async () => {
    const pwHash = await bcrypt.hash('Password1!', 10);

    [customerA, customerB, adminUser, storeManagerUser, otherManagerUser] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'Order Customer A',
          email: `order_cust_a_${RUN_ID}@quickkart-test.example`,
          passwordHash: pwHash,
          role: 'CUSTOMER',
          isEmailVerified: true,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Order Customer B',
          email: `order_cust_b_${RUN_ID}@quickkart-test.example`,
          passwordHash: pwHash,
          role: 'CUSTOMER',
          isEmailVerified: true,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Order Admin',
          email: `order_admin_${RUN_ID}@quickkart-test.example`,
          passwordHash: pwHash,
          role: 'ADMIN',
          isEmailVerified: true,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Store Manager 1',
          email: `order_mgr1_${RUN_ID}@quickkart-test.example`,
          passwordHash: pwHash,
          role: 'STORE_MANAGER',
          isEmailVerified: true,
        },
      }),
      prisma.user.create({
        data: {
          name: 'Store Manager 2',
          email: `order_mgr2_${RUN_ID}@quickkart-test.example`,
          passwordHash: pwHash,
          role: 'STORE_MANAGER',
          isEmailVerified: true,
        },
      }),
    ]);

    tokenA = jwt.sign({ userId: customerA.id, role: 'CUSTOMER' }, env.JWT_SECRET, { expiresIn: '1h' });
    tokenB = jwt.sign({ userId: customerB.id, role: 'CUSTOMER' }, env.JWT_SECRET, { expiresIn: '1h' });
    tokenAdmin = jwt.sign({ userId: adminUser.id, role: 'ADMIN' }, env.JWT_SECRET, { expiresIn: '1h' });
    tokenStoreManager = jwt.sign({ userId: storeManagerUser.id, role: 'STORE_MANAGER' }, env.JWT_SECRET, { expiresIn: '1h' });
    tokenOtherManager = jwt.sign({ userId: otherManagerUser.id, role: 'STORE_MANAGER' }, env.JWT_SECRET, { expiresIn: '1h' });

    [addressA, addressB, store, otherStore, category] = await Promise.all([
      prisma.address.create({
        data: {
          userId: customerA.id,
          label: 'Home',
          line1: '101 Test Street',
          city: 'Mumbai',
          state: 'MH',
          pincode: '400001',
          isDefault: true,
        },
      }),
      prisma.address.create({
        data: {
          userId: customerB.id,
          label: 'Work',
          line1: '202 Other Street',
          city: 'Mumbai',
          state: 'MH',
          pincode: '400002',
          isDefault: true,
        },
      }),
      prisma.store.create({
        data: {
          name: `Test Store ${RUN_ID}`,
          addressLine: '1 Store Rd',
          city: 'Mumbai',
          state: 'MH',
          pincode: '400001',
          latitude: 19.076,
          longitude: 72.8777,
          isActive: true,
          managerId: storeManagerUser.id,
        },
      }),
      prisma.store.create({
        data: {
          name: `Other Store ${RUN_ID}`,
          addressLine: '2 Other Rd',
          city: 'Mumbai',
          state: 'MH',
          pincode: '400002',
          latitude: 19.08,
          longitude: 72.88,
          isActive: true,
          managerId: otherManagerUser.id,
        },
      }),
      prisma.category.create({
        data: {
          name: `Test Cat ${RUN_ID}`,
          slug: `test-cat-${RUN_ID}`,
          isActive: true,
        },
      }),
    ]);

    [product1, product2, inactiveProduct] = await Promise.all([
      prisma.product.create({
        data: {
          name: `Test Milk ${RUN_ID}`,
          slug: `test-milk-${RUN_ID}`,
          categoryId: category.id,
          price: 6800, // ₹68
          isActive: true,
        },
      }),
      prisma.product.create({
        data: {
          name: `Test Last Unit Item ${RUN_ID}`,
          slug: `test-last-unit-${RUN_ID}`,
          categoryId: category.id,
          price: 15000, // ₹150
          isActive: true,
        },
      }),
      prisma.product.create({
        data: {
          name: `Test Inactive Item ${RUN_ID}`,
          slug: `test-inactive-${RUN_ID}`,
          categoryId: category.id,
          price: 5000,
          isActive: false,
        },
      }),
    ]);

    await prisma.inventory.createMany({
      data: [
        { storeId: store.id, productId: product1.id, quantityOnHand: 5, quantityReserved: 0 },
        { storeId: store.id, productId: product2.id, quantityOnHand: 1, quantityReserved: 0 },
        { storeId: store.id, productId: inactiveProduct.id, quantityOnHand: 10, quantityReserved: 0 },
      ],
    });
  });

  afterAll(async () => {
    try {
      if (createdOrderIds.length > 0) {
        await prisma.inventoryTransaction.deleteMany({ where: { orderId: { in: createdOrderIds } } });
        await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
      }
      await prisma.inventory.deleteMany({ where: { storeId: store.id } });
      await prisma.product.deleteMany({ where: { id: { in: [product1.id, product2.id, inactiveProduct.id] } } });
      await prisma.category.deleteMany({ where: { id: category.id } });
      await prisma.store.deleteMany({ where: { id: { in: [store.id, otherStore.id] } } });
      await prisma.address.deleteMany({ where: { id: { in: [addressA.id, addressB.id] } } });
      await prisma.user.deleteMany({
        where: { id: { in: [customerA.id, customerB.id, adminUser.id, storeManagerUser.id, otherManagerUser.id] } },
      });
    } catch (_) {}
  });

  test('401 — unauthenticated request to POST /api/orders is rejected', async () => {
    const res = await request(app).post('/api/orders').send({
      addressId: addressA.id,
      items: [{ productId: product1.id, quantity: 1 }],
      idempotencyKey: `unauth_${RUN_ID}`,
    });
    expect(res.status).toBe(401);
  });

  test('400 — rejects non-positive or non-integer quantities and unsupported online payment', async () => {
    const badQty = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        addressId: addressA.id,
        storeId: store.id,
        items: [{ productId: product1.id, quantity: 0 }],
        idempotencyKey: `bad_qty_${RUN_ID}`,
      });
    expect(badQty.status).toBe(400);

    const floatQty = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        addressId: addressA.id,
        storeId: store.id,
        items: [{ productId: product1.id, quantity: 1.5 }],
        idempotencyKey: `float_qty_${RUN_ID}`,
      });
    expect(floatQty.status).toBe(400);

    const onlinePay = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        addressId: addressA.id,
        storeId: store.id,
        items: [{ productId: product1.id, quantity: 1 }],
        paymentMethod: 'UPI',
        idempotencyKey: `upi_disabled_${RUN_ID}`,
      });
    expect(onlinePay.status).toBe(400);
  });

  test('403 / 404 — rejects address belonging to another user or missing address', async () => {
    const otherAddr = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        addressId: addressB.id,
        storeId: store.id,
        items: [{ productId: product1.id, quantity: 1 }],
        idempotencyKey: `other_addr_${RUN_ID}`,
      });
    expect(otherAddr.status).toBe(403);

    const missingAddr = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        addressId: 'nonexistent_address_id',
        storeId: store.id,
        items: [{ productId: product1.id, quantity: 1 }],
        idempotencyKey: `missing_addr_${RUN_ID}`,
      });
    expect(missingAddr.status).toBe(404);
  });

  test('409 — rejects inactive product and changed expectedUnitPrice with actionable message', async () => {
    const inactiveRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        addressId: addressA.id,
        storeId: store.id,
        items: [{ productId: inactiveProduct.id, quantity: 1 }],
        idempotencyKey: `inactive_${RUN_ID}`,
      });
    expect(inactiveRes.status).toBe(409);
    expect(inactiveRes.body.error.code).toBe('PRODUCT_UNAVAILABLE');

    const priceChangedRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        addressId: addressA.id,
        storeId: store.id,
        items: [{ productId: product1.id, quantity: 1, expectedUnitPrice: 5000 }],
        idempotencyKey: `price_change_${RUN_ID}`,
      });
    expect(priceChangedRes.status).toBe(409);
    expect(priceChangedRes.body.error.code).toBe('PRICE_CHANGED');
  });

  test('201 + 200 idempotent replay — creates COD order transactionally and prevents duplicate creation', async () => {
    const idempotencyKey = `cod_order_${RUN_ID}`;
    const payload = {
      addressId: addressA.id,
      storeId: store.id,
      items: [{ productId: product1.id, quantity: 2, expectedUnitPrice: 6800 }],
      paymentMethod: 'COD',
      idempotencyKey,
    };

    const first = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send(payload);

    expect(first.status).toBe(201);
    const order = first.body.data.order;
    createdOrderIds.push(order.id);

    expect(order.status).toBe('CONFIRMED');
    expect(order.subtotal).toBe(13600); // 2 * 6800
    expect(order.deliveryFee).toBe(2000); // subtotal < 39900
    expect(order.totalAmount).toBe(15600);
    expect(order.payment.method).toBe('COD');
    expect(order.payment.status).toBe('PENDING');
    expect(order.statusHistory).toHaveLength(1);
    expect(order.statusHistory[0].status).toBe('CONFIRMED');

    const invAfterFirst = await prisma.inventory.findUnique({
      where: { storeId_productId: { storeId: store.id, productId: product1.id } },
    });
    expect(invAfterFirst.quantityReserved).toBe(2);

    // Replay same request with same idempotencyKey
    const replay = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send(payload);

    expect(replay.status).toBe(200);
    expect(replay.body.data.idempotent).toBe(true);
    expect(replay.body.data.order.id).toBe(order.id);

    const invAfterReplay = await prisma.inventory.findUnique({
      where: { storeId_productId: { storeId: store.id, productId: product1.id } },
    });
    expect(invAfterReplay.quantityReserved).toBe(2);
  });

  test('Concurrency — prevents two simultaneous orders from taking the last unit', async () => {
    const req1 = request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        addressId: addressA.id,
        storeId: store.id,
        items: [{ productId: product2.id, quantity: 1 }],
        idempotencyKey: `race_1_${RUN_ID}`,
      });

    const req2 = request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        addressId: addressB.id,
        storeId: store.id,
        items: [{ productId: product2.id, quantity: 1 }],
        idempotencyKey: `race_2_${RUN_ID}`,
      });

    const [res1, res2] = await Promise.all([req1, req2]);
    const statuses = [res1.status, res2.status].sort();

    expect(statuses).toEqual([201, 409]);

    const winner = res1.status === 201 ? res1 : res2;
    createdOrderIds.push(winner.body.data.order.id);

    const inv = await prisma.inventory.findUnique({
      where: { storeId_productId: { storeId: store.id, productId: product2.id } },
    });
    expect(inv.quantityOnHand).toBe(1);
    expect(inv.quantityReserved).toBe(1);
  });

  test('Ownership — customer sees only own orders and cannot view or track another customer order', async () => {
    const listA = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listA.status).toBe(200);
    expect(listA.body.data.orders.length).toBeGreaterThanOrEqual(1);
    for (const o of listA.body.data.orders) {
      expect(o.customerId).toBe(customerA.id);
    }

    const orderAId = createdOrderIds[0];
    const forbiddenView = await request(app)
      .get(`/api/orders/${orderAId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(forbiddenView.status).toBe(403);

    const forbiddenTrack = await request(app)
      .get(`/api/orders/${orderAId}/track`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(forbiddenTrack.status).toBe(403);
  });

  test('Phase 3 — Admin status transitions enforce forward order, save history, and honor terminal states', async () => {
    const orderId = createdOrderIds[0];

    // Non-admin blocked
    const custUpdate = await request(app)
      .patch(`/api/admin/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ status: 'PACKING' });
    expect(custUpdate.status).toBe(403);

    // Invalid jump CONFIRMED -> DELIVERED rejected
    const badJump = await request(app)
      .patch(`/api/admin/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ status: 'DELIVERED' });
    expect(badJump.status).toBe(400);

    // Valid forward transitions
    for (const nextStatus of ['PACKING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'DELIVERED']) {
      const res = await request(app)
        .patch(`/api/admin/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ status: nextStatus });

      expect(res.status).toBe(200);
      expect(res.body.data.order.status).toBe(nextStatus);
    }

    // Verify customer tracking sees all 5 statusHistory timestamps & COD payment marked paid on delivery
    const trackRes = await request(app)
      .get(`/api/orders/${orderId}/track`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.data.order.statusHistory.map((h) => h.status)).toEqual([
      'CONFIRMED',
      'PACKING',
      'READY_FOR_PICKUP',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
    ]);
    expect(trackRes.body.data.order.payment.status).toBe('SUCCESS');

    // Inventory confirmed: 5 on hand - 2 delivered = 3 on hand, 0 reserved
    const invAfter = await prisma.inventory.findUnique({
      where: { storeId_productId: { storeId: store.id, productId: product1.id } },
    });
    expect(invAfter.quantityOnHand).toBe(3);
    expect(invAfter.quantityReserved).toBe(0);

    // Terminal state DELIVERED cannot be transitioned further
    const afterTerminal = await request(app)
      .patch(`/api/admin/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ status: 'CANCELLED' });
    expect(afterTerminal.status).toBe(400);
  });

  test('Store Manager — assigned manager can list & update own store orders, other store manager is 403', async () => {
    const raceOrderId = createdOrderIds[1];

    // Assigned store manager sees own store's orders
    const storeList = await request(app)
      .get('/api/store/orders')
      .set('Authorization', `Bearer ${tokenStoreManager}`);
    expect(storeList.status).toBe(200);
    expect(storeList.body.data.store.id).toBe(store.id);
    expect(storeList.body.data.orders.some((o) => o.id === raceOrderId)).toBe(true);

    // Other store manager sees none of store 1's orders and gets 403 when updating
    const otherList = await request(app)
      .get('/api/store/orders')
      .set('Authorization', `Bearer ${tokenOtherManager}`);
    expect(otherList.status).toBe(200);
    expect(otherList.body.data.orders).toHaveLength(0);

    const forbiddenUpdate = await request(app)
      .patch(`/api/store/orders/${raceOrderId}/status`)
      .set('Authorization', `Bearer ${tokenOtherManager}`)
      .send({ status: 'PACKING' });
    expect(forbiddenUpdate.status).toBe(403);

    // Assigned store manager advances order status
    const okUpdate = await request(app)
      .patch(`/api/store/orders/${raceOrderId}/status`)
      .set('Authorization', `Bearer ${tokenStoreManager}`)
      .send({ status: 'PACKING' });
    expect(okUpdate.status).toBe(200);
    expect(okUpdate.body.data.order.status).toBe('PACKING');
  });
});

