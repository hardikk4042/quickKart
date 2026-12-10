'use strict';

/**
 * src/modules/admin/admin.repository.js
 *
 * Prisma database access for Admin User Management and Live Dashboard Metrics.
 */

const prisma = require('../../config/database');

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  avatarUrl: true,
  isActive: true,
  isEmailVerified: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      orders: true,
      addresses: true,
    },
  },
};

const adminRepository = {
  async findUsers({ search, role, isActive, page = 1, limit = 50 }) {
    const where = {};
    if (role) where.role = role;
    if (typeof isActive === 'boolean') where.isActive = isActive;
    if (search && search.trim()) {
      const term = search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { phone: { contains: term, mode: 'insensitive' } },
      ];
    }

    const skip = (page - 1) * limit;
    const [users, total, roleBreakdown] = await Promise.all([
      prisma.user.findMany({
        where,
        select: USER_PUBLIC_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.user.count({ where }),
      prisma.user.groupBy({
        by: ['role'],
        _count: { _all: true },
      }),
    ]);

    return { users, total, roleBreakdown };
  },

  async findUserById(id) {
    return prisma.user.findUnique({
      where: { id },
      select: USER_PUBLIC_SELECT,
    });
  },

  async findByEmail(email) {
    return prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  },

  async findByPhone(phone) {
    if (!phone) return null;
    return prisma.user.findUnique({ where: { phone } });
  },

  async createUser(data) {
    return prisma.user.create({
      data,
      select: USER_PUBLIC_SELECT,
    });
  },

  async updateUser(id, data) {
    return prisma.user.update({
      where: { id },
      data,
      select: USER_PUBLIC_SELECT,
    });
  },

  async deleteUser(id) {
    return prisma.$transaction(async (tx) => {
      await tx.store.updateMany({
        where: { managerId: id },
        data: { managerId: null },
      });
      await tx.deliveryPartner.deleteMany({ where: { userId: id } });
      await tx.notification.deleteMany({ where: { userId: id } });
      await tx.review.deleteMany({ where: { userId: id } });
      await tx.wishlist.deleteMany({ where: { userId: id } });
      await tx.cart.deleteMany({ where: { userId: id } });
      await tx.address.deleteMany({ where: { userId: id } });
      return tx.user.delete({
        where: { id },
        select: { id: true, name: true, email: true, role: true },
      });
    });
  },

  async getDashboardStats() {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const [
      totalOrders,
      activeUsers,
      totalProducts,
      lowStockItems,
      recentOrders,
      weeklyOrders,
      categories,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.product.count({ where: { isActive: true } }),
      prisma.inventory.count({
        where: {
          quantityOnHand: { lte: 10 },
          store: { isActive: true },
        },
      }),
      prisma.order.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          totalAmount: true,
          createdAt: true,
          customer: { select: { name: true, email: true } },
        },
      }),
      prisma.order.findMany({
        where: { createdAt: { gte: sevenDaysAgo }, status: { not: 'CANCELLED' } },
        select: { totalAmount: true, createdAt: true },
      }),
      prisma.category.findMany({
        where: { isActive: true, parentId: null },
        select: {
          name: true,
          _count: { select: { products: true } },
        },
        orderBy: { products: { _count: 'desc' } },
        take: 5,
      }),
    ]);

    const todayRevenuePaise = weeklyOrders
      .filter((o) => new Date(o.createdAt) >= startOfToday)
      .reduce((sum, o) => sum + o.totalAmount, 0);

    const totalRevenuePaise = weeklyOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    const dayBuckets = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { weekday: 'short' });
      dayBuckets.set(key, { day: label, revenue: 0, orders: 0 });
    }
    for (const ord of weeklyOrders) {
      const key = new Date(ord.createdAt).toISOString().slice(0, 10);
      const bucket = dayBuckets.get(key);
      if (bucket) {
        bucket.revenue += Math.round(ord.totalAmount / 100);
        bucket.orders += 1;
      }
    }

    const CHART_COLORS = ['#3B82F6', '#F59E0B', '#22C55E', '#8B5CF6', '#0D0D0D'];
    const categoryBreakdown = categories.map((c, idx) => ({
      name: c.name,
      value: c._count.products,
      color: CHART_COLORS[idx % CHART_COLORS.length],
    }));

    return {
      stats: {
        totalOrders,
        todayRevenueRupees: Math.round(todayRevenuePaise / 100),
        weeklyRevenueRupees: Math.round(totalRevenuePaise / 100),
        activeUsers,
        totalProducts,
        lowStockItems,
      },
      revenueSeries: Array.from(dayBuckets.values()),
      categoryBreakdown,
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customer?.name || o.customer?.email || 'Customer',
        amountRupees: Math.round(o.totalAmount / 100),
        status: o.status,
        createdAt: o.createdAt,
      })),
    };
  },
};

module.exports = { adminRepository };
