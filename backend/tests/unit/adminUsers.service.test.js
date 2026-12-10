'use strict';

/**
 * tests/unit/adminUsers.service.test.js
 *
 * Jest unit test suite (6 test cases) for Admin User Management (List, Add, Update, Delete).
 * Run with: npx jest tests/unit/adminUsers.service.test.js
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

const { adminService } = require('../../src/modules/admin/admin.service');
const { adminRepository } = require('../../src/modules/admin/admin.repository');

describe('Admin User Management Service (Jest Suite)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // Test Case 1: List users with role breakdown & pagination
  test('1. listUsers returns paginated users and role summary breakdown', async () => {
    adminRepository.findUsers.mockResolvedValue({
      users: [
        { id: 'u1', name: 'Hardik', email: 'hardik@quickkart.com', role: 'CUSTOMER', isActive: true },
        { id: 'u2', name: 'Admin', email: 'admin@quickkart.com', role: 'ADMIN', isActive: true },
      ],
      total: 2,
      roleBreakdown: [
        { role: 'CUSTOMER', _count: { _all: 1 } },
        { role: 'ADMIN', _count: { _all: 1 } },
      ],
    });

    const result = await adminService.listUsers({ page: 1, limit: 20 });

    expect(adminRepository.findUsers).toHaveBeenCalledWith({
      search: undefined,
      role: undefined,
      isActive: undefined,
      page: 1,
      limit: 20,
    });
    expect(result.users).toHaveLength(2);
    expect(result.summary.CUSTOMER).toBe(1);
    expect(result.summary.ADMIN).toBe(1);
    expect(result.pagination.total).toBe(2);
  });

  // Test Case 2: Add / create a new user with hashed password
  test('2. createUser hashes password and creates user in PostgreSQL repository', async () => {
    adminRepository.findByEmail.mockResolvedValue(null);
    adminRepository.findByPhone.mockResolvedValue(null);
    adminRepository.createUser.mockImplementation(async (data) => ({
      id: 'u-new',
      name: data.name,
      email: data.email,
      role: data.role,
      isActive: data.isActive,
    }));

    const created = await adminService.createUser({
      name: 'New Store Manager',
      email: 'Manager@QuickKart.com',
      phone: '+919999888877',
      password: 'Password123!',
      role: 'STORE_MANAGER',
    });

    const repoPayload = adminRepository.createUser.mock.calls[0][0];
    expect(repoPayload.email).toBe('manager@quickkart.com');
    expect(repoPayload.passwordHash).toBeDefined();
    expect(repoPayload.passwordHash).not.toBe('Password123!');
    expect(created.role).toBe('STORE_MANAGER');
  });

  // Test Case 3: Reject duplicate email when creating a user
  test('3. createUser throws 409 CONFLICT when email already exists', async () => {
    adminRepository.findByEmail.mockResolvedValue({ id: 'u1', email: 'dup@quickkart.com' });

    await expect(
      adminService.createUser({
        name: 'Duplicate User',
        email: 'dup@quickkart.com',
        password: 'Password123!',
      })
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(adminRepository.createUser).not.toHaveBeenCalled();
  });

  // Test Case 4: Update user role and active status
  test('4. updateUser updates user details and role when target exists', async () => {
    adminRepository.findUserById.mockResolvedValue({
      id: 'u3',
      name: 'Harprabh',
      email: 'harprabh@quickkart.com',
      phone: null,
      role: 'CUSTOMER',
      isActive: true,
    });
    adminRepository.updateUser.mockResolvedValue({
      id: 'u3',
      name: 'Harprabh Singh',
      email: 'harprabh@quickkart.com',
      role: 'STORE_MANAGER',
      isActive: true,
    });

    const updated = await adminService.updateUser(
      'u3',
      { name: 'Harprabh Singh', role: 'STORE_MANAGER' },
      'admin-1'
    );

    expect(adminRepository.updateUser).toHaveBeenCalledWith('u3', {
      name: 'Harprabh Singh',
      role: 'STORE_MANAGER',
    });
    expect(updated.role).toBe('STORE_MANAGER');
  });

  // Test Case 5: Delete a user with no order history
  test('5. deleteUser deletes user when target has zero order dependencies', async () => {
    adminRepository.findUserById.mockResolvedValue({
      id: 'u4',
      name: 'Temp Account',
      email: 'temp@quickkart.com',
      _count: { orders: 0 },
    });
    adminRepository.deleteUser.mockResolvedValue({
      id: 'u4',
      name: 'Temp Account',
      email: 'temp@quickkart.com',
      role: 'CUSTOMER',
    });

    const deleted = await adminService.deleteUser('u4', 'admin-1');

    expect(adminRepository.deleteUser).toHaveBeenCalledWith('u4');
    expect(deleted.id).toBe('u4');
  });

  // Test Case 6: Prevent admin from deleting their own account
  test('6. deleteUser blocks an admin from deleting their own active session account', async () => {
    await expect(adminService.deleteUser('admin-1', 'admin-1')).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(adminRepository.deleteUser).not.toHaveBeenCalled();
  });
});
