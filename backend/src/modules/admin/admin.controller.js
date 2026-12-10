'use strict';

/**
 * src/modules/admin/admin.controller.js
 *
 * Express handlers for Admin Dashboard & User Management endpoints.
 */

const { adminService } = require('./admin.service');
const { sendSuccess } = require('../../utils/response');

const adminController = {
  async getDashboardStats(req, res, next) {
    try {
      const data = await adminService.getDashboardStats();
      return sendSuccess(res, { message: 'Welcome to Admin Dashboard', ...data, user: req.user }, 'Admin dashboard metrics loaded');
    } catch (err) {
      return next(err);
    }
  },

  async listUsers(req, res, next) {
    try {
      const { search, role, isActive, page, limit } = req.query;
      const data = await adminService.listUsers({ search, role, isActive, page, limit });
      return sendSuccess(res, data, 'Users retrieved successfully');
    } catch (err) {
      return next(err);
    }
  },

  async createUser(req, res, next) {
    try {
      const user = await adminService.createUser(req.body);
      return sendSuccess(res, { user }, 'User created successfully', 201);
    } catch (err) {
      return next(err);
    }
  },

  async updateUser(req, res, next) {
    try {
      const user = await adminService.updateUser(req.params.id, req.body, req.user.userId);
      return sendSuccess(res, { user }, 'User updated successfully');
    } catch (err) {
      return next(err);
    }
  },

  async deleteUser(req, res, next) {
    try {
      const deleted = await adminService.deleteUser(req.params.id, req.user.userId);
      return sendSuccess(res, { deleted }, 'User deleted successfully');
    } catch (err) {
      return next(err);
    }
  },
};

module.exports = { adminController };
