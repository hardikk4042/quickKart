'use strict';

/**
 * tests/unit/team-hardik.authUsers.test.js
 *
 * Team Member 1: Hardik (hardikk4042)
 * Module: Authentication, Security & Admin User Management (5 Jest Test Cases)
 * Note: Every case asserts exact parameter transformations & status codes;
 * changing any input or expected parameter causes the test to fail.
 */

jest.mock('../../src/modules/admin/admin.repository', () => ({
  adminRepository: {
    findUsers: jest.fn(),
    findUserById: jest.fn(),
    findByEmail: jest.fn(),
    findByPhone: jest.fn(),
    createUser: jest.fn(),
    updateUser: jest.fn(),
    deleteUser: jest.fn(),
    getDashboardStats: jest.fn(),
  },
}));

jest.mock('../../src/modules/auth/auth.repository', () => ({
  authRepository: {
    findByEmailWithHash: jest.fn(),
    emailExists: jest.fn(),
    createUser: jest.fn(),
    invalidateActiveOtpChallenges: jest.fn(),
    createOtpChallenge: jest.fn(),
  },
}));

jest.mock('../../src/modules/auth/mail.service', () => ({
  mailService: {
    sendOtpEmail: jest.fn(),
    sendWelcomeEmail: jest.fn(),
  },
}));

const bcrypt = require('bcryptjs');
const { adminService } = require('../../src/modules/admin/admin.service');
const { adminRepository } = require('../../src/modules/admin/admin.repository');
const { authService } = require('../../src/modules/auth/auth.service');
const { authRepository } = require('../../src/modules/auth/auth.repository');
const { mailService } = require('../../src/modules/auth/mail.service');

describe('Team Suite — Hardik (hardikk4042): Auth & Admin User Management [5 Tests]', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('1. createUser normalizes email to lowercase, hashes password, and sets exact role', async () => {
    adminRepository.findByEmail.mockResolvedValue(null);
    adminRepository.findByPhone.mockResolvedValue(null);
    adminRepository.createUser.mockImplementation(async (data) => ({ id: 'u-101', ...data }));

    const result = await adminService.createUser({
      name: '  Hardik Kumar  ',
      email: 'HARDIK.ADMIN@QuickKart.COM',
      phone: '+919876543210',
      password: 'SecretPassword#1',
      role: 'STORE_MANAGER',
    });

    const saved = adminRepository.createUser.mock.calls[0][0];
    expect(saved.name).toBe('Hardik Kumar');
    expect(saved.email).toBe('hardik.admin@quickkart.com');
    expect(saved.role).toBe('STORE_MANAGER');
    expect(await bcrypt.compare('SecretPassword#1', saved.passwordHash)).toBe(true);
    expect(result.id).toBe('u-101');
  });

  test('2. listUsers forwards exact search, role, page & limit params and calculates totalPages', async () => {
    adminRepository.findUsers.mockResolvedValue({
      users: [{ id: 'u1' }, { id: 'u2' }],
      total: 11,
      roleBreakdown: [{ role: 'CUSTOMER', _count: { _all: 9 } }, { role: 'ADMIN', _count: { _all: 2 } }],
    });

    const res = await adminService.listUsers({
      search: 'hardik',
      role: 'CUSTOMER',
      isActive: 'true',
      page: 2,
      limit: 5,
    });

    expect(adminRepository.findUsers).toHaveBeenCalledWith({
      search: 'hardik',
      role: 'CUSTOMER',
      isActive: true,
      page: 2,
      limit: 5,
    });
    expect(res.pagination).toEqual({ page: 2, limit: 5, total: 11, totalPages: 3 });
    expect(res.summary.CUSTOMER).toBe(9);
  });

  test('3. updateUser forwards exact changed fields and rejects email collision (409)', async () => {
    adminRepository.findUserById.mockResolvedValue({
      id: 'u-target',
      name: 'Old Name',
      email: 'old@quickkart.com',
      phone: null,
      role: 'CUSTOMER',
    });
    adminRepository.findByEmail.mockResolvedValue({ id: 'u-other', email: 'taken@quickkart.com' });

    await expect(
      adminService.updateUser('u-target', { email: 'taken@quickkart.com' }, 'u-admin')
    ).rejects.toMatchObject({ statusCode: 409 });

    adminRepository.updateUser.mockResolvedValue({ id: 'u-target', role: 'ADMIN', isActive: false });
    const updated = await adminService.updateUser(
      'u-target',
      { name: 'Updated User', role: 'ADMIN', isActive: false },
      'u-admin'
    );
    expect(adminRepository.updateUser).toHaveBeenCalledWith('u-target', {
      name: 'Updated User',
      role: 'ADMIN',
      isActive: false,
    });
    expect(updated.role).toBe('ADMIN');
  });

  test('4. deleteUser throws 400 when actor tries to delete own account', async () => {
    await expect(adminService.deleteUser('admin-self-1', 'admin-self-1')).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(adminRepository.deleteUser).not.toHaveBeenCalled();
  });

  test('5. login throws 401 on wrong password and blocks OTP email dispatch', async () => {
    const validHash = await bcrypt.hash('CorrectPass123!', 4);
    authRepository.findByEmailWithHash.mockResolvedValue({
      id: 'u-auth',
      email: 'hardik@quickkart.com',
      passwordHash: validHash,
      isActive: true,
    });

    await expect(
      authService.login({ email: 'hardik@quickkart.com', password: 'WrongPassword!' })
    ).rejects.toMatchObject({ statusCode: 401 });
    expect(mailService.sendOtpEmail).not.toHaveBeenCalled();
  });
});
