'use strict';

/**
 * src/modules/admin/admin.service.js
 *
 * Business logic for Admin User CRUD and Live Dashboard Analytics.
 */

const bcrypt = require('bcryptjs');
const AppError = require('../../utils/errors');
const { adminRepository } = require('./admin.repository');

const BCRYPT_SALT_ROUNDS = 10;

const adminService = {
  async getDashboardStats() {
    return adminRepository.getDashboardStats();
  },

  async listUsers({ search, role, isActive, page = 1, limit = 50 } = {}) {
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const safePage = Math.max(Number(page) || 1, 1);

    const parsedActive =
      isActive === 'true' || isActive === true ? true
        : isActive === 'false' || isActive === false ? false
          : undefined;

    const { users, total, roleBreakdown } = await adminRepository.findUsers({
      search,
      role: role || undefined,
      isActive: parsedActive,
      page: safePage,
      limit: safeLimit,
    });

    const summary = { CUSTOMER: 0, STORE_MANAGER: 0, DELIVERY_PARTNER: 0, ADMIN: 0 };
    for (const item of roleBreakdown || []) {
      summary[item.role] = item._count?._all ?? 0;
    }

    return {
      users,
      summary,
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  },

  async createUser(payload) {
    const email = payload.email.trim().toLowerCase();
    const existingEmail = await adminRepository.findByEmail(email);
    if (existingEmail) {
      throw AppError.conflict('A user with this email already exists');
    }

    if (payload.phone) {
      const existingPhone = await adminRepository.findByPhone(payload.phone);
      if (existingPhone) {
        throw AppError.conflict('A user with this phone number already exists');
      }
    }

    const passwordHash = await bcrypt.hash(payload.password, BCRYPT_SALT_ROUNDS);

    return adminRepository.createUser({
      name: payload.name.trim(),
      email,
      phone: payload.phone || null,
      passwordHash,
      role: payload.role || 'CUSTOMER',
      isActive: payload.isActive ?? true,
      isEmailVerified: payload.isEmailVerified ?? true,
    });
  },

  async updateUser(targetUserId, payload, actorUserId) {
    const existing = await adminRepository.findUserById(targetUserId);
    if (!existing) {
      throw AppError.notFound('User not found');
    }

    if (targetUserId === actorUserId) {
      if (payload.isActive === false) {
        throw AppError.badRequest('You cannot deactivate your own admin account');
      }
      if (payload.role && payload.role !== 'ADMIN') {
        throw AppError.badRequest('You cannot remove your own ADMIN role');
      }
    }

    const updateData = {};

    if (payload.name !== undefined) {
      updateData.name = payload.name.trim();
    }

    if (payload.email !== undefined) {
      const nextEmail = payload.email.trim().toLowerCase();
      if (nextEmail !== existing.email) {
        const duplicate = await adminRepository.findByEmail(nextEmail);
        if (duplicate && duplicate.id !== targetUserId) {
          throw AppError.conflict('Another user already uses this email');
        }
      }
      updateData.email = nextEmail;
    }

    if (payload.phone !== undefined) {
      if (payload.phone && payload.phone !== existing.phone) {
        const duplicatePhone = await adminRepository.findByPhone(payload.phone);
        if (duplicatePhone && duplicatePhone.id !== targetUserId) {
          throw AppError.conflict('Another user already uses this phone number');
        }
      }
      updateData.phone = payload.phone;
    }

    if (payload.role !== undefined) {
      updateData.role = payload.role;
    }

    if (payload.isActive !== undefined) {
      updateData.isActive = payload.isActive;
    }

    if (payload.isEmailVerified !== undefined) {
      updateData.isEmailVerified = payload.isEmailVerified;
    }

    if (payload.password) {
      updateData.passwordHash = await bcrypt.hash(payload.password, BCRYPT_SALT_ROUNDS);
    }

    return adminRepository.updateUser(targetUserId, updateData);
  },

  async deleteUser(targetUserId, actorUserId) {
    if (targetUserId === actorUserId) {
      throw AppError.badRequest('You cannot delete your own admin account');
    }

    const existing = await adminRepository.findUserById(targetUserId);
    if (!existing) {
      throw AppError.notFound('User not found');
    }

    if ((existing._count?.orders || 0) > 0) {
      throw AppError.conflict(
        'User has placed orders in history and cannot be permanently deleted. Deactivate the account instead.'
      );
    }

    return adminRepository.deleteUser(targetUserId);
  },
};

module.exports = { adminService };
