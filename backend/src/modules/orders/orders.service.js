'use strict';

/**
 * src/modules/orders/orders.service.js
 *
 * Business logic for checkout, order retrieval, cancellation, and status transitions.
 */

const crypto = require('crypto');
const { ordersRepository } = require('./orders.repository');
const AppError = require('../../utils/errors');
const logger = require('../../utils/logger');

// Pricing constants in paise (must match frontend cart rules)
const DELIVERY_FEE_PAISE = 2000;          // ₹20
const FREE_DELIVERY_THRESHOLD_PAISE = 39900; // ₹399

const VALID_TRANSITIONS = {
  CREATED:          ['CONFIRMED', 'CANCELLED'],
  PAYMENT_PENDING:  ['CONFIRMED', 'CANCELLED'],
  CONFIRMED:        ['PACKING', 'CANCELLED'],
  PACKING:          ['READY_FOR_PICKUP', 'CANCELLED'],
  READY_FOR_PICKUP: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED:        [],
  CANCELLED:        [],
  PAYMENT_FAILED:   [],
  REFUNDED:         [],
};

const CANCELLABLE_STATUSES = ['CREATED', 'PAYMENT_PENDING', 'CONFIRMED', 'PACKING'];
const GLOBAL_STORE_MANAGER_EMAILS = new Set(['hridayjitnanda@gmail.com']);

async function canManageAllStores(user) {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role !== 'STORE_MANAGER') return false;
  const dbUser = await ordersRepository.findUserById(user.userId);
  return Boolean(dbUser?.email && GLOBAL_STORE_MANAGER_EMAILS.has(dbUser.email.toLowerCase()));
}

function generateOrderNumber() {
  const num = crypto.randomInt(100000, 999999);
  return `QK${num}`;
}

function mergeOrderItems(items) {
  const byProduct = new Map();
  for (const item of items) {
    const existing = byProduct.get(item.productId);
    if (existing) {
      existing.quantity += item.quantity;
      if (item.expectedUnitPrice !== undefined) {
        existing.expectedUnitPrice = item.expectedUnitPrice;
      }
    } else {
      byProduct.set(item.productId, { ...item });
    }
  }
  return Array.from(byProduct.values()).sort((a, b) => a.productId.localeCompare(b.productId));
}

async function resolveOrderWithAccess(idOrNumber, user) {
  let order = await ordersRepository.findById(idOrNumber);
  if (!order) {
    order = await ordersRepository.findByOrderNumber(idOrNumber);
  }
  if (!order) {
    throw AppError.notFound('Order not found');
  }
  if (user.role !== 'ADMIN' && order.customerId !== user.userId) {
    throw AppError.forbidden('You do not have permission to view this order');
  }
  return order;
}

async function computeCouponDiscount(couponCode, subtotal, userId) {
  if (!couponCode) {
    return { couponId: null, couponCode: null, discountAmount: 0, freeDelivery: false };
  }

  const normalizedCode = couponCode.trim().toUpperCase();
  const coupon = await ordersRepository.findCouponByCode(normalizedCode);

  if (!coupon || !coupon.isActive) {
    throw AppError.badRequest(`Coupon "${normalizedCode}" is invalid or inactive`);
  }
  if (coupon.expiresAt && coupon.expiresAt < new Date()) {
    throw AppError.badRequest(`Coupon "${normalizedCode}" has expired`);
  }
  if (subtotal < coupon.minOrderValue) {
    throw AppError.badRequest(
      `Coupon "${normalizedCode}" requires a minimum order of ₹${Math.round(coupon.minOrderValue / 100)}`
    );
  }

  const { totalUses, userUses } = await ordersRepository.countCouponUsage(coupon.id, userId);
  if (coupon.usageLimit !== null && totalUses >= coupon.usageLimit) {
    throw AppError.badRequest(`Coupon "${normalizedCode}" has reached its usage limit`);
  }
  if (userUses >= coupon.perUserLimit) {
    throw AppError.badRequest(`You have already used coupon "${normalizedCode}"`);
  }
  if (coupon.isFirstOrderOnly) {
    const priorOrders = await ordersRepository.countCustomerOrders(userId);
    if (priorOrders > 0) {
      throw AppError.badRequest(`Coupon "${normalizedCode}" is valid only on your first order`);
    }
  }

  let discountAmount = 0;
  let freeDelivery = false;

  if (coupon.type === 'FLAT') {
    discountAmount = Math.min(subtotal, coupon.discountValue);
  } else if (coupon.type === 'PERCENT') {
    discountAmount = Math.floor((subtotal * coupon.discountValue) / 100);
    if (coupon.maxDiscount !== null) {
      discountAmount = Math.min(discountAmount, coupon.maxDiscount);
    }
    discountAmount = Math.min(subtotal, discountAmount);
  } else if (coupon.type === 'FREE_DELIVERY') {
    freeDelivery = true;
  }

  return {
    couponId: coupon.id,
    couponCode: coupon.code,
    discountAmount,
    freeDelivery,
  };
}

const ordersService = {
  async createOrder(payload, user) {
    if (!user?.userId) {
      throw AppError.unauthorized('Authentication required');
    }

    const {
      addressId,
      storeId: requestedStoreId,
      items: rawItems,
      paymentMethod = 'COD',
      couponCode,
      idempotencyKey,
    } = payload;

    const ALLOWED_PAYMENT_METHODS = new Set(['COD', 'UPI', 'CARD', 'WALLET', 'NET_BANKING']);
    if (!ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
      throw new AppError('Unsupported payment method.', 400, 'PAYMENT_METHOD_UNAVAILABLE');
    }

    // 2. Idempotency check before touching inventory
    const existingOrder = await ordersRepository.findByIdempotencyKey(idempotencyKey);
    if (existingOrder) {
      if (existingOrder.customerId !== user.userId) {
        throw AppError.conflict('Duplicate order request identifier.');
      }
      return { order: existingOrder, idempotent: true };
    }

    // 3. Verify delivery address exists and belongs to the authenticated customer
    const address = await ordersRepository.findAddressById(addressId);
    if (!address) {
      throw new AppError(
        'Selected delivery address was not found. Please pick a saved address.',
        404,
        'ADDRESS_NOT_FOUND'
      );
    }
    if (address.userId !== user.userId) {
      throw AppError.forbidden('You can only place orders using your own saved addresses.');
    }

    // 4. Normalize and sort items deterministically
    const mergedItems = mergeOrderItems(rawItems);
    const productIds = mergedItems.map((i) => i.productId);
    const products = await ordersRepository.findProductsByIds(productIds);
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of mergedItems) {
      const product = productMap.get(item.productId);
      if (!product) {
        throw new AppError('One or more products in your cart no longer exist.', 400, 'PRODUCT_NOT_FOUND');
      }
      if (!product.isActive) {
        throw new AppError(
          `"${product.name}" is currently unavailable. Please remove it from your cart before retrying.`,
          409,
          'PRODUCT_UNAVAILABLE',
          { productId: product.id }
        );
      }
      if (item.expectedUnitPrice !== undefined && product.price !== item.expectedUnitPrice) {
        throw new AppError(
          `Price for "${product.name}" changed from ₹${Math.round(item.expectedUnitPrice / 100)} to ₹${Math.round(product.price / 100)}. Please review your updated cart and retry.`,
          409,
          'PRICE_CHANGED',
          {
            productId: product.id,
            expectedUnitPrice: item.expectedUnitPrice,
            currentPrice: product.price,
          }
        );
      }
    }

    // 5. Resolve and verify store
    let resolvedStoreId = requestedStoreId || null;
    if (!resolvedStoreId) {
      const firstProduct = productMap.get(mergedItems[0].productId);
      const activeInv =
        firstProduct.inventory.find((inv) => inv.quantityOnHand - inv.quantityReserved > 0) ||
        firstProduct.inventory[0];
      if (!activeInv) {
        throw new AppError(
          `"${firstProduct.name}" is currently out of stock at all stores.`,
          409,
          'INSUFFICIENT_STOCK',
          { productId: firstProduct.id, available: 0, requested: mergedItems[0].quantity }
        );
      }
      resolvedStoreId = activeInv.storeId;
    }

    const store = await ordersRepository.findStoreById(resolvedStoreId);
    if (!store || !store.isActive) {
      throw AppError.badRequest('Selected fulfillment store is currently unavailable.');
    }

    // 6. Verify store inventory and build trusted line items (server-computed pricing)
    const trustedItems = [];
    let subtotal = 0;

    for (const item of mergedItems) {
      const product = productMap.get(item.productId);
      const inv = product.inventory.find((i) => i.storeId === resolvedStoreId);
      const available = inv ? Math.max(0, inv.quantityOnHand - inv.quantityReserved) : 0;

      if (!inv || available < item.quantity) {
        throw new AppError(
          available === 0
            ? `"${product.name}" is out of stock. Please remove it from your cart before retrying.`
            : `Only ${available} unit(s) of "${product.name}" available right now (you requested ${item.quantity}).`,
          409,
          'INSUFFICIENT_STOCK',
          { productId: product.id, available, requested: item.quantity }
        );
      }

      const unitPrice = product.price;
      const totalPrice = unitPrice * item.quantity;
      subtotal += totalPrice;

      trustedItems.push({
        productId: product.id,
        productName: product.name,
        productImage: product.images?.[0] || null,
        unitPrice,
        quantity: item.quantity,
        totalPrice,
        inventoryId: inv.id,
      });
    }

    // 7. Compute fees, coupon discount, and total on server
    const couponResult = await computeCouponDiscount(couponCode, subtotal, user.userId);
    const deliveryFee =
      couponResult.freeDelivery || subtotal >= FREE_DELIVERY_THRESHOLD_PAISE
        ? 0
        : DELIVERY_FEE_PAISE;
    const taxAmount = 0;
    const totalAmount = Math.max(0, subtotal - couponResult.discountAmount + deliveryFee + taxAmount);

    // 8. Persist order, items, history, payment, and inventory reservation in one transaction
    let orderNumber = generateOrderNumber();
    try {
      const existingByNum = await ordersRepository.findByOrderNumber(orderNumber);
      if (existingByNum) orderNumber = generateOrderNumber();

      const isCod = paymentMethod === 'COD';
      const paymentStatus = isCod ? 'PENDING' : 'SUCCESS';
      const gatewayPaymentId = isCod ? null : `sim_${paymentMethod.toLowerCase()}_${Date.now()}`;
      const initialNote = isCod
        ? 'Order confirmed (Cash on Delivery — payable on delivery)'
        : `Order confirmed — Paid via ${paymentMethod} (Simulated)`;

      const order = await ordersRepository.createOrderTransactional({
        customerId: user.userId,
        storeId: resolvedStoreId,
        addressId,
        orderNumber,
        idempotencyKey,
        subtotal,
        deliveryFee,
        discountAmount: couponResult.discountAmount,
        taxAmount,
        totalAmount,
        couponId: couponResult.couponId,
        couponCode: couponResult.couponCode,
        items: trustedItems,
        paymentMethod,
        paymentStatus,
        gatewayPaymentId,
        initialStatus: 'CONFIRMED',
        initialNote,
        onStockConflict: (item) => {
          throw new AppError(
            `"${item.productName}" does not have enough stock left to complete your order. Please refresh and try again.`,
            409,
            'INSUFFICIENT_STOCK',
            { productId: item.productId }
          );
        },
      });

      logger.info(`Order created (${paymentMethod})`, {
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerId: user.userId,
        totalAmount,
      });

      return { order, idempotent: false };
    } catch (err) {
      // Concurrent duplicate submission caught by unique idempotencyKey constraint
      if (err.code === 'P2002') {
        const replay = await ordersRepository.findByIdempotencyKey(idempotencyKey);
        if (replay && replay.customerId === user.userId) {
          return { order: replay, idempotent: true };
        }
      }
      throw err;
    }
  },

  async getMyOrders(user) {
    if (!user?.userId) throw AppError.unauthorized('Authentication required');
    const orders = await ordersRepository.findManyByCustomer(user.userId);
    return { orders };
  },

  async getOrderById(idOrNumber, user) {
    if (!user?.userId) throw AppError.unauthorized('Authentication required');
    const order = await resolveOrderWithAccess(idOrNumber, user);
    return { order };
  },

  async trackOrder(idOrNumber, user) {
    if (!user?.userId) throw AppError.unauthorized('Authentication required');
    const order = await resolveOrderWithAccess(idOrNumber, user);
    return { order };
  },

  async cancelOrder(idOrNumber, reason, user) {
    if (!user?.userId) throw AppError.unauthorized('Authentication required');
    const order = await resolveOrderWithAccess(idOrNumber, user);

    if (!CANCELLABLE_STATUSES.includes(order.status)) {
      throw AppError.badRequest(
        `Order #${order.orderNumber} cannot be cancelled because its status is ${order.status}.`
      );
    }

    const updated = await ordersRepository.updateStatusTransactional({
      orderId: order.id,
      storeId: order.storeId,
      items: order.items,
      nextStatus: 'CANCELLED',
      note: reason || 'Cancelled by customer',
      inventoryAction: 'RELEASE',
      markCodPaid: false,
    });

    logger.info('Order cancelled', { orderId: order.id, userId: user.userId });
    return { order: updated };
  },

  // ── Admin & Store Manager operations ─────────────────────────
  async getAllOrdersAdmin(query, user) {
    if (!user || user.role !== 'ADMIN') {
      throw AppError.forbidden('Only admins can view all orders');
    }
    const orders = await ordersRepository.findAllAdmin(query);
    return { orders };
  },

  async getStoreOrders(query, user) {
    if (!user || (user.role !== 'STORE_MANAGER' && user.role !== 'ADMIN')) {
      throw AppError.forbidden('Only store managers and admins can access store orders');
    }

    if (await canManageAllStores(user)) {
      const orders = await ordersRepository.findAllAdmin(query);
      return { orders, store: null, allStores: true };
    }

    const store = await ordersRepository.findStoreByManagerId(user.userId);
    if (!store) {
      throw AppError.forbidden('You are not assigned to any store.');
    }

    const orders = await ordersRepository.findAllByStore(store.id, query);
    return { orders, store, allStores: false };
  },

  async updateOrderStatus(idOrNumber, { status, note }, user) {
    if (!user || (user.role !== 'ADMIN' && user.role !== 'STORE_MANAGER')) {
      throw AppError.forbidden('Only store managers and admins can update order status');
    }

    const manageAll = await canManageAllStores(user);
    let managerStore = null;
    if (user.role === 'STORE_MANAGER' && !manageAll) {
      managerStore = await ordersRepository.findStoreByManagerId(user.userId);
      if (!managerStore) {
        throw AppError.forbidden('You are not assigned to any store.');
      }
    }

    let order = await ordersRepository.findById(idOrNumber);
    if (!order) {
      order = await ordersRepository.findByOrderNumber(idOrNumber);
    }
    if (!order) {
      throw AppError.notFound('Order not found');
    }

    if (user.role === 'STORE_MANAGER' && !manageAll && order.storeId !== managerStore.id) {
      throw AppError.forbidden('You can only update orders placed at your assigned store.');
    }

    const allowedNext = VALID_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(status)) {
      if (allowedNext.length === 0) {
        throw AppError.badRequest(
          `Order #${order.orderNumber} is already in terminal state ${order.status} and cannot be changed.`
        );
      }
      throw AppError.badRequest(
        `Invalid status transition from ${order.status} to ${status}. Allowed: ${allowedNext.join(', ')}`
      );
    }

    let inventoryAction = null;
    if (status === 'DELIVERED') inventoryAction = 'CONFIRM';
    if (status === 'CANCELLED') inventoryAction = 'RELEASE';

    const updated = await ordersRepository.updateStatusTransactional({
      orderId: order.id,
      storeId: order.storeId,
      items: order.items,
      nextStatus: status,
      note: note || `Status updated to ${status}`,
      inventoryAction,
      markCodPaid: status === 'DELIVERED' && order.payment?.method === 'COD',
    });

    logger.info('Order status updated', {
      orderId: order.id,
      storeId: order.storeId,
      from: order.status,
      to: status,
      actorId: user.userId,
      actorRole: user.role,
    });

    return { order: updated };
  },
};

module.exports = { ordersService, VALID_TRANSITIONS };

