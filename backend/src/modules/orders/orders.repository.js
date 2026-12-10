'use strict';

/**
 * src/modules/orders/orders.repository.js
 *
 * Database access layer for Orders, OrderItems, OrderStatusHistory, and transactional Inventory locking.
 */

const prisma = require('../../config/database');

const ORDER_INCLUDE = {
  items: {
    orderBy: { createdAt: 'asc' },
  },
  address: {
    select: {
      id: true,
      label: true,
      line1: true,
      line2: true,
      city: true,
      state: true,
      pincode: true,
      country: true,
    },
  },
  store: {
    select: {
      id: true,
      name: true,
      addressLine: true,
      city: true,
      state: true,
      pincode: true,
    },
  },
  payment: {
    select: {
      id: true,
      method: true,
      status: true,
      amount: true,
      gatewayOrderId: true,
      gatewayPaymentId: true,
      paidAt: true,
      createdAt: true,
    },
  },
  statusHistory: {
    orderBy: { changedAt: 'asc' },
  },
  delivery: {
    include: {
      partner: {
        include: {
          user: { select: { name: true, phone: true, avatarUrl: true } },
        },
      },
    },
  },
};

const ORDER_WITH_CUSTOMER_INCLUDE = {
  ...ORDER_INCLUDE,
  customer: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
    },
  },
};

function buildOrderListWhere({ storeId, status, q } = {}) {
  const where = {};
  if (storeId) where.storeId = storeId;
  if (status) where.status = status;
  if (q && q.trim()) {
    const term = q.trim();
    where.OR = [
      { orderNumber: { contains: term, mode: 'insensitive' } },
      { id: { contains: term, mode: 'insensitive' } },
      { customer: { name: { contains: term, mode: 'insensitive' } } },
      { customer: { email: { contains: term, mode: 'insensitive' } } },
      { items: { some: { productName: { contains: term, mode: 'insensitive' } } } },
    ];
  }
  return where;
}

const ordersRepository = {
  async findByIdempotencyKey(idempotencyKey) {
    return prisma.order.findUnique({
      where: { idempotencyKey },
      include: ORDER_INCLUDE,
    });
  },

  async findById(id) {
    return prisma.order.findUnique({
      where: { id },
      include: ORDER_INCLUDE,
    });
  },

  async findByOrderNumber(orderNumber) {
    return prisma.order.findUnique({
      where: { orderNumber },
      include: ORDER_INCLUDE,
    });
  },

  async findManyByCustomer(customerId) {
    return prisma.order.findMany({
      where: { customerId },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  },

  async findAllAdmin({ storeId, status, q } = {}) {
    const where = buildOrderListWhere({ storeId, status, q });

    return prisma.order.findMany({
      where,
      include: ORDER_WITH_CUSTOMER_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  },

  async findAllByStore(storeId, { status, q } = {}) {
    const where = buildOrderListWhere({ storeId, status, q });

    return prisma.order.findMany({
      where,
      include: ORDER_WITH_CUSTOMER_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  },

  async findStoreByManagerId(managerId) {
    return prisma.store.findUnique({
      where: { managerId },
      select: { id: true, name: true, city: true, isActive: true },
    });
  },

  async findUserById(userId) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true },
    });
  },

  async findAddressById(addressId) {
    return prisma.address.findUnique({
      where: { id: addressId },
    });
  },

  async findStoreById(storeId) {
    return prisma.store.findUnique({
      where: { id: storeId },
    });
  },

  async findProductsByIds(productIds) {
    return prisma.product.findMany({
      where: { id: { in: productIds } },
      include: {
        inventory: true,
      },
    });
  },

  async findCouponByCode(code) {
    return prisma.coupon.findUnique({
      where: { code },
    });
  },

  async countCouponUsage(couponId, userId) {
    const [totalUses, userUses] = await Promise.all([
      prisma.couponUsage.count({ where: { couponId } }),
      prisma.couponUsage.count({ where: { couponId, userId } }),
    ]);
    return { totalUses, userUses };
  },

  async countCustomerOrders(customerId) {
    return prisma.order.count({
      where: {
        customerId,
        status: { notIn: ['CANCELLED', 'PAYMENT_FAILED'] },
      },
    });
  },

  /**
   * Execute order creation, order items, status history, payment record,
   * and atomic inventory reservation inside a single database transaction.
   */
  async createOrderTransactional({
    customerId,
    storeId,
    addressId,
    orderNumber,
    idempotencyKey,
    subtotal,
    deliveryFee,
    discountAmount,
    taxAmount,
    totalAmount,
    couponId,
    couponCode,
    items, // sorted by productId: [{ productId, productName, productImage, unitPrice, quantity, totalPrice, inventoryId }]
    paymentMethod,
    paymentStatus = 'PENDING',
    gatewayPaymentId = null,
    initialStatus,
    initialNote,
    onStockConflict,
  }) {
    return prisma.$transaction(
      async (tx) => {
        // 1. Atomically reserve inventory for every item (ordered by productId to avoid deadlocks)
        for (const item of items) {
          const updatedRows = await tx.$executeRaw`
            UPDATE "inventory"
            SET "quantityReserved" = "quantityReserved" + ${item.quantity},
                "version" = "version" + 1,
                "updatedAt" = NOW()
            WHERE "id" = ${item.inventoryId}
              AND "storeId" = ${storeId}
              AND ("quantityOnHand" - "quantityReserved") >= ${item.quantity}
          `;

          if (Number(updatedRows) !== 1) {
            onStockConflict(item);
          }
        }

        // 2. Create Order + OrderItems + initial OrderStatusHistory + Payment
        const now = new Date();
        const order = await tx.order.create({
          data: {
            orderNumber,
            customerId,
            storeId,
            addressId,
            status: initialStatus,
            subtotal,
            deliveryFee,
            discountAmount,
            taxAmount,
            totalAmount,
            couponId: couponId || null,
            couponCode: couponCode || null,
            idempotencyKey,
            confirmedAt: initialStatus === 'CONFIRMED' ? now : null,
            items: {
              create: items.map((item) => ({
                productId: item.productId,
                productName: item.productName,
                productImage: item.productImage,
                unitPrice: item.unitPrice,
                quantity: item.quantity,
                totalPrice: item.totalPrice,
              })),
            },
            payment: {
              create: {
                method: paymentMethod,
                status: paymentStatus,
                amount: totalAmount,
                gatewayPaymentId,
                paidAt: paymentStatus === 'SUCCESS' ? now : null,
              },
            },
            statusHistory: {
              create: [
                {
                  status: initialStatus,
                  note: initialNote,
                  changedAt: now,
                },
              ],
            },
          },
          include: ORDER_INCLUDE,
        });

        // 3. Log InventoryTransaction entries linked to this order
        await tx.inventoryTransaction.createMany({
          data: items.map((item) => ({
            inventoryId: item.inventoryId,
            type: 'RESERVE',
            quantityDelta: item.quantity,
            reason: `Reserved for order ${orderNumber}`,
            orderId: order.id,
          })),
        });

        // 4. Record coupon usage if applied
        if (couponId) {
          await tx.couponUsage.create({
            data: {
              couponId,
              userId: customerId,
              orderId: order.id,
            },
          });
        }

        return order;
      },
      { maxWait: 10000, timeout: 15000 }
    );
  },

  /**
   * Update order status, append OrderStatusHistory, and reconcile inventory/payment atomically.
   */
  async updateStatusTransactional({
    orderId,
    storeId,
    items,
    nextStatus,
    note,
    inventoryAction, // 'CONFIRM' | 'RELEASE' | null
    markCodPaid,
  }) {
    return prisma.$transaction(
      async (tx) => {
        const now = new Date();
        const data = { status: nextStatus };

        if (nextStatus === 'CONFIRMED') data.confirmedAt = now;
        if (nextStatus === 'PACKING') data.packedAt = now;
        if (nextStatus === 'READY_FOR_PICKUP') data.readyAt = now;
        if (nextStatus === 'DELIVERED') data.deliveredAt = now;
        if (nextStatus === 'CANCELLED') {
          data.cancelledAt = now;
          if (note) data.cancelReason = note;
        }

        // Reconcile inventory if transitioning to DELIVERED or CANCELLED
        if (inventoryAction && items.length > 0) {
          const sortedItems = [...items].sort((a, b) => a.productId.localeCompare(b.productId));
          for (const item of sortedItems) {
            const inv = await tx.inventory.findUnique({
              where: {
                storeId_productId: { storeId, productId: item.productId },
              },
            });
            if (!inv) continue;

            if (inventoryAction === 'CONFIRM') {
              await tx.$executeRaw`
                UPDATE "inventory"
                SET "quantityReserved" = GREATEST(0, "quantityReserved" - ${item.quantity}),
                    "quantityOnHand" = GREATEST(0, "quantityOnHand" - ${item.quantity}),
                    "version" = "version" + 1,
                    "updatedAt" = NOW()
                WHERE "id" = ${inv.id}
              `;
              await tx.inventoryTransaction.create({
                data: {
                  inventoryId: inv.id,
                  type: 'CONFIRM_RESERVATION',
                  quantityDelta: item.quantity,
                  reason: `Order delivered`,
                  orderId,
                },
              });
            } else if (inventoryAction === 'RELEASE') {
              await tx.$executeRaw`
                UPDATE "inventory"
                SET "quantityReserved" = GREATEST(0, "quantityReserved" - ${item.quantity}),
                    "version" = "version" + 1,
                    "updatedAt" = NOW()
                WHERE "id" = ${inv.id}
              `;
              await tx.inventoryTransaction.create({
                data: {
                  inventoryId: inv.id,
                  type: 'RELEASE',
                  quantityDelta: item.quantity,
                  reason: `Order cancelled`,
                  orderId,
                },
              });
            }
          }
        }

        if (markCodPaid) {
          await tx.payment.updateMany({
            where: { orderId, method: 'COD', status: 'PENDING' },
            data: { status: 'SUCCESS', paidAt: now },
          });
        }

        return tx.order.update({
          where: { id: orderId },
          data: {
            ...data,
            statusHistory: {
              create: {
                status: nextStatus,
                note: note || null,
                changedAt: now,
              },
            },
          },
          include: ORDER_WITH_CUSTOMER_INCLUDE,
        });
      },
      { maxWait: 10000, timeout: 15000 }
    );
  },
};

module.exports = { ordersRepository, ORDER_INCLUDE };

