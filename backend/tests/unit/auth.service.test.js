'use strict';

/**
 * tests/unit/auth.service.test.js
 *
 * Unit tests for the auth service including 6-digit Email OTP challenge creation,
 * verification, attempt limits, expiry, resend cooldown, and atomic reuse protection.
 */

jest.mock('bcryptjs');
jest.mock('jsonwebtoken');

jest.mock('../../src/modules/auth/auth.repository', () => ({
  authRepository: {
    emailExists: jest.fn(),
    createUser: jest.fn(),
    findByEmailWithHash: jest.fn(),
    findById: jest.fn(),
    markEmailVerified: jest.fn(),
    updatePassword: jest.fn(),
    invalidateActiveOtpChallenges: jest.fn(),
    createOtpChallenge: jest.fn(),
    findOtpChallengeById: jest.fn(),
    incrementOtpAttempts: jest.fn(),
    consumeOtpChallenge: jest.fn(),
    markOtpChallengeUsed: jest.fn(),
  },
}));

jest.mock('../../src/modules/auth/mail.service', () => ({
  mailService: {
    sendOtpEmail: jest.fn(),
    sendWelcomeEmail: jest.fn(),
  },
}));

jest.mock('../../src/config/env', () => ({
  JWT_SECRET: 'test-secret-not-real',
  JWT_EXPIRES_IN: '15m',
  NODE_ENV: 'test',
  PORT: 3000,
  DATABASE_URL: 'postgresql://mock',
  CORS_ORIGIN: 'http://localhost:5173',
  OTP_DIGEST_KEY: 'unit-test-otp-hmac-key',
}));

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { authService, computeOtpDigest } = require('../../src/modules/auth/auth.service');
const { authRepository } = require('../../src/modules/auth/auth.repository');
const { mailService } = require('../../src/modules/auth/mail.service');

const mockUser = {
  id: 'user_abc123',
  name: 'Test User',
  email: 'test@example.com',
  phone: null,
  role: 'CUSTOMER',
  avatarUrl: null,
  isActive: true,
  isEmailVerified: false,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('authService.register', () => {
  beforeEach(() => jest.clearAllMocks());

  test('creates a user, sends OTP challenge, and does NOT issue JWT before verification', async () => {
    authRepository.emailExists.mockResolvedValue(false);
    bcrypt.hash.mockResolvedValue('hashed_password_not_real');
    authRepository.createUser.mockResolvedValue(mockUser);
    authRepository.invalidateActiveOtpChallenges.mockResolvedValue({ count: 0 });
    authRepository.createOtpChallenge.mockResolvedValue({});
    mailService.sendOtpEmail.mockResolvedValue();

    const result = await authService.register({
      name: 'Test User',
      email: 'test@example.com',
      password: 'Password1!',
    });

    expect(result.user).toBeDefined();
    expect(result.user.passwordHash).toBeUndefined();
    expect(result.token).toBeUndefined();
    expect(result.otpRequired).toBe(true);
    expect(result.challengeId).toBeDefined();
    expect(mailService.sendOtpEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'test@example.com',
        purpose: 'REGISTER',
        code: expect.stringMatching(/^\d{6}$/),
      })
    );
  });

  test('throws 409 conflict when email already exists', async () => {
    authRepository.emailExists.mockResolvedValue(true);

    await expect(
      authService.register({ name: 'T', email: 'exists@example.com', password: 'Password1!' })
    ).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe('authService.login', () => {
  beforeEach(() => jest.clearAllMocks());

  test('verifies password, dispatches 6-digit OTP email, and returns challengeId without JWT', async () => {
    authRepository.findByEmailWithHash.mockResolvedValue({
      ...mockUser,
      passwordHash: 'hashed_password',
    });
    bcrypt.compare.mockResolvedValue(true);
    authRepository.invalidateActiveOtpChallenges.mockResolvedValue({ count: 0 });
    authRepository.createOtpChallenge.mockResolvedValue({});
    mailService.sendOtpEmail.mockResolvedValue();

    const result = await authService.login({
      email: 'test@example.com',
      password: 'Password1!',
    });

    expect(result.otpRequired).toBe(true);
    expect(result.challengeId).toBeDefined();
    expect(result.token).toBeUndefined();
    expect(mailService.sendOtpEmail).toHaveBeenCalledTimes(1);
  });

  test('throws 401 when email is not found or password does not match (enumeration protection)', async () => {
    authRepository.findByEmailWithHash.mockResolvedValue(null);
    let notFoundErr;
    try {
      await authService.login({ email: 'noone@example.com', password: 'Password1!' });
    } catch (e) {
      notFoundErr = e;
    }

    authRepository.findByEmailWithHash.mockResolvedValue({ ...mockUser, passwordHash: 'hash' });
    bcrypt.compare.mockResolvedValue(false);
    let wrongPassErr;
    try {
      await authService.login({ email: 'test@example.com', password: 'Wrong1!' });
    } catch (e) {
      wrongPassErr = e;
    }

    expect(notFoundErr.statusCode).toBe(401);
    expect(wrongPassErr.statusCode).toBe(401);
    expect(notFoundErr.message).toBe(wrongPassErr.message);
  });

  test('throws 401 when account is inactive', async () => {
    authRepository.findByEmailWithHash.mockResolvedValue({
      ...mockUser,
      isActive: false,
      passwordHash: 'hashed_password',
    });

    await expect(
      authService.login({ email: 'test@example.com', password: 'Password1!' })
    ).rejects.toMatchObject({ statusCode: 401 });
  });
});

describe('authService.verifyOtp & authService.resendOtp', () => {
  beforeEach(() => jest.clearAllMocks());

  test('verifies valid 6-digit string code (including leading zero), marks verified, and issues JWT', async () => {
    const challengeId = 'chal_leading_zero';
    const code = '004219';
    const digest = computeOtpDigest(challengeId, code);

    authRepository.findOtpChallengeById.mockResolvedValue({
      id: challengeId,
      userId: mockUser.id,
      purpose: 'LOGIN',
      codeDigest: digest,
      expiresAt: new Date(Date.now() + 60_000),
      attempts: 0,
      maxAttempts: 5,
      usedAt: null,
      lastSentAt: new Date(),
      user: mockUser,
    });
    authRepository.consumeOtpChallenge.mockResolvedValue(1);
    authRepository.markEmailVerified.mockResolvedValue({ ...mockUser, isEmailVerified: true });
    jwt.sign.mockReturnValue('signed.jwt.token');

    const result = await authService.verifyOtp({ challengeId, code });

    expect(result.token).toBe('signed.jwt.token');
    expect(result.user.isEmailVerified).toBe(true);
    expect(authRepository.consumeOtpChallenge).toHaveBeenCalledWith(challengeId, 5);
  });

  test('dispatches welcome email when verifying a REGISTER challenge', async () => {
    const challengeId = 'chal_reg_welcome';
    const code = '123456';
    const digest = computeOtpDigest(challengeId, code);

    authRepository.findOtpChallengeById.mockResolvedValue({
      id: challengeId,
      userId: mockUser.id,
      purpose: 'REGISTER',
      codeDigest: digest,
      expiresAt: new Date(Date.now() + 60_000),
      attempts: 0,
      maxAttempts: 5,
      usedAt: null,
      lastSentAt: new Date(),
      user: mockUser,
    });
    authRepository.consumeOtpChallenge.mockResolvedValue(1);
    authRepository.markEmailVerified.mockResolvedValue({ ...mockUser, isEmailVerified: true });
    jwt.sign.mockReturnValue('signed.jwt.token');
    mailService.sendWelcomeEmail.mockResolvedValue();

    await authService.verifyOtp({ challengeId, code });

    expect(mailService.sendWelcomeEmail).toHaveBeenCalledWith({
      to: mockUser.email,
      name: mockUser.name,
    });
  });

  test('rejects wrong code and increments attempt counter', async () => {
    const challengeId = 'chal_wrong';
    const digest = computeOtpDigest(challengeId, '123456');

    authRepository.findOtpChallengeById.mockResolvedValue({
      id: challengeId,
      userId: mockUser.id,
      purpose: 'LOGIN',
      codeDigest: digest,
      expiresAt: new Date(Date.now() + 60_000),
      attempts: 1,
      maxAttempts: 5,
      usedAt: null,
      lastSentAt: new Date(),
      user: mockUser,
    });
    authRepository.incrementOtpAttempts.mockResolvedValue(1);

    await expect(
      authService.verifyOtp({ challengeId, code: '999999' })
    ).rejects.toMatchObject({ statusCode: 401, code: 'OTP_INVALID' });

    expect(authRepository.incrementOtpAttempts).toHaveBeenCalledWith(challengeId, 5);
    expect(authRepository.consumeOtpChallenge).not.toHaveBeenCalled();
  });

  test('rejects expired code', async () => {
    const challengeId = 'chal_expired';
    const code = '123456';
    authRepository.findOtpChallengeById.mockResolvedValue({
      id: challengeId,
      userId: mockUser.id,
      purpose: 'LOGIN',
      codeDigest: computeOtpDigest(challengeId, code),
      expiresAt: new Date(Date.now() - 1000),
      attempts: 0,
      maxAttempts: 5,
      usedAt: null,
      lastSentAt: new Date(Date.now() - 360_000),
      user: mockUser,
    });

    await expect(
      authService.verifyOtp({ challengeId, code })
    ).rejects.toMatchObject({ statusCode: 401, code: 'OTP_EXPIRED' });
  });

  test('rejects already-used code', async () => {
    const challengeId = 'chal_used';
    const code = '123456';
    authRepository.findOtpChallengeById.mockResolvedValue({
      id: challengeId,
      userId: mockUser.id,
      purpose: 'LOGIN',
      codeDigest: computeOtpDigest(challengeId, code),
      expiresAt: new Date(Date.now() + 60_000),
      attempts: 0,
      maxAttempts: 5,
      usedAt: new Date(),
      lastSentAt: new Date(),
      user: mockUser,
    });

    await expect(
      authService.verifyOtp({ challengeId, code })
    ).rejects.toMatchObject({ statusCode: 401, code: 'OTP_ALREADY_USED' });
  });

  test('enforces 60s resend cooldown and allows resend after cooldown', async () => {
    const challengeId = 'chal_resend';
    authRepository.findOtpChallengeById.mockResolvedValue({
      id: challengeId,
      userId: mockUser.id,
      purpose: 'LOGIN',
      codeDigest: 'abc',
      expiresAt: new Date(Date.now() + 60_000),
      attempts: 0,
      maxAttempts: 5,
      usedAt: null,
      lastSentAt: new Date(Date.now() - 15_000), // only 15s elapsed
      user: mockUser,
    });

    await expect(authService.resendOtp({ challengeId })).rejects.toMatchObject({
      statusCode: 429,
      code: 'OTP_COOLDOWN',
    });

    authRepository.findOtpChallengeById.mockResolvedValue({
      id: challengeId,
      userId: mockUser.id,
      purpose: 'LOGIN',
      codeDigest: 'abc',
      expiresAt: new Date(Date.now() + 60_000),
      attempts: 0,
      maxAttempts: 5,
      usedAt: null,
      lastSentAt: new Date(Date.now() - 65_000), // 65s elapsed
      user: mockUser,
    });
    authRepository.invalidateActiveOtpChallenges.mockResolvedValue({ count: 1 });
    authRepository.createOtpChallenge.mockResolvedValue({});
    mailService.sendOtpEmail.mockResolvedValue();

    const res = await authService.resendOtp({ challengeId });
    expect(res.otpRequired).toBe(true);
    expect(res.challengeId).not.toBe(challengeId);
    expect(authRepository.invalidateActiveOtpChallenges).toHaveBeenCalledWith(mockUser.id, 'LOGIN');
  });
});

describe('authService.getMe', () => {
  beforeEach(() => jest.clearAllMocks());

  test('returns safe user for valid userId', async () => {
    authRepository.findById.mockResolvedValue(mockUser);

    const result = await authService.getMe('user_abc123');
    expect(result.user.id).toBe('user_abc123');
    expect(result.user.passwordHash).toBeUndefined();
  });

  test('throws 401 when user does not exist', async () => {
    authRepository.findById.mockResolvedValue(null);
    await expect(authService.getMe('nonexistent')).rejects.toMatchObject({ statusCode: 401 });
  });

  test('throws 401 when account is inactive', async () => {
    authRepository.findById.mockResolvedValue({ ...mockUser, isActive: false });
    await expect(authService.getMe('user_abc123')).rejects.toMatchObject({ statusCode: 401 });
  });
});

describe('authService.forgotPassword & authService.resetPassword', () => {
  beforeEach(() => jest.clearAllMocks());

  test('dispatches PASSWORD_RESET OTP challenge when email exists', async () => {
    authRepository.findByEmailWithHash.mockResolvedValue({ ...mockUser, passwordHash: 'hashed' });
    authRepository.invalidateActiveOtpChallenges.mockResolvedValue({ count: 0 });
    authRepository.createOtpChallenge.mockResolvedValue({});
    mailService.sendOtpEmail.mockResolvedValue();

    const res = await authService.forgotPassword({ email: mockUser.email });

    expect(res.otpRequired).toBe(true);
    expect(authRepository.createOtpChallenge).toHaveBeenCalledWith(
      expect.objectContaining({ userId: mockUser.id, purpose: 'PASSWORD_RESET' })
    );
    expect(mailService.sendOtpEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: mockUser.email, purpose: 'PASSWORD_RESET' })
    );
  });

  test('throws 404 when forgotPassword is called for non-existent email', async () => {
    authRepository.findByEmailWithHash.mockResolvedValue(null);
    await expect(authService.forgotPassword({ email: 'missing@example.com' })).rejects.toMatchObject({
      statusCode: 404,
      code: 'USER_NOT_FOUND',
    });
  });

  test('rejects LOGIN OTP challenge when submitted to resetPassword', async () => {
    const challengeId = 'ch_login_1';
    authRepository.findOtpChallengeById.mockResolvedValue({
      id: challengeId,
      userId: mockUser.id,
      purpose: 'LOGIN',
      codeDigest: computeOtpDigest(challengeId, '123456'),
      expiresAt: new Date(Date.now() + 300_000),
      attempts: 0,
      maxAttempts: 5,
      usedAt: null,
      user: mockUser,
    });

    await expect(
      authService.resetPassword({ challengeId, code: '123456', newPassword: 'NewPassword1!' })
    ).rejects.toMatchObject({ statusCode: 400, code: 'OTP_INVALID_PURPOSE' });
  });

  test('verifies PASSWORD_RESET OTP atomically, hashes new password, and saves it', async () => {
    const challengeId = 'ch_reset_1';
    authRepository.findOtpChallengeById.mockResolvedValue({
      id: challengeId,
      userId: mockUser.id,
      purpose: 'PASSWORD_RESET',
      codeDigest: computeOtpDigest(challengeId, '004219'),
      expiresAt: new Date(Date.now() + 300_000),
      attempts: 0,
      maxAttempts: 5,
      usedAt: null,
      user: mockUser,
    });
    authRepository.consumeOtpChallenge.mockResolvedValue(1);
    bcrypt.hash.mockResolvedValue('$2b$12$newhash');
    authRepository.updatePassword.mockResolvedValue(mockUser);

    const res = await authService.resetPassword({
      challengeId,
      code: '004219',
      newPassword: 'ResetPass123!',
    });

    expect(res.reset).toBe(true);
    expect(bcrypt.hash).toHaveBeenCalledWith('ResetPass123!', 12);
    expect(authRepository.updatePassword).toHaveBeenCalledWith(mockUser.id, '$2b$12$newhash');
  });
});
