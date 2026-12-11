'use strict';

/**
 * src/modules/auth/auth.service.js
 *
 * Business logic for authentication and 6-digit Email OTP verification.
 */

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../../config/env');
const AppError = require('../../utils/errors');
const logger = require('../../utils/logger');
const { authRepository } = require('./auth.repository');
const { mailService } = require('./mail.service');

const BCRYPT_SALT_ROUNDS = 12;
const OTP_EXPIRY_MS = 5 * 60 * 1000;          // 5 minutes
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;     // 60 seconds

function safeUser(user) {
  if (!user) return null;
  // eslint-disable-next-line no-unused-vars
  const { passwordHash, ...safe } = user;
  return safe;
}

function generateToken(user) {
  return jwt.sign(
    { userId: user.id, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

function getOtpDigestKey() {
  const key = env.OTP_DIGEST_KEY || process.env.OTP_DIGEST_KEY;
  if (key) return key;
  if ((env.NODE_ENV || process.env.NODE_ENV) === 'test') {
    return 'test-otp-digest-key';
  }
  throw AppError.internal('OTP_DIGEST_KEY is not configured');
}

function generateOtpCode() {
  // Preserves leading zeros (e.g. "004219")
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

function computeOtpDigest(challengeId, code) {
  return crypto
    .createHmac('sha256', getOtpDigestKey())
    .update(`${challengeId}:${code}`)
    .digest('hex');
}

function digestsMatch(expectedHex, actualHex) {
  const a = Buffer.from(expectedHex, 'hex');
  const b = Buffer.from(actualHex, 'hex');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function maskEmail(email) {
  const [local = '', domain = ''] = String(email).split('@');
  if (!domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

async function createAndSendOtpChallenge(user, purpose) {
  // Invalidate any older unconsumed OTPs for this user and purpose
  await authRepository.invalidateActiveOtpChallenges(user.id, purpose);

  const challengeId = crypto.randomBytes(16).toString('hex');
  const code = generateOtpCode();
  const codeDigest = computeOtpDigest(challengeId, code);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS);

  await authRepository.createOtpChallenge({
    id: challengeId,
    userId: user.id,
    purpose,
    codeDigest,
    expiresAt,
    maxAttempts: OTP_MAX_ATTEMPTS,
    lastSentAt: now,
  });

  try {
    await mailService.sendOtpEmail({
      to: user.email,
      name: user.name,
      code,
      purpose,
    });
  } catch (err) {
    await authRepository.markOtpChallengeUsed(challengeId).catch(() => {});
    throw err;
  }

  return {
    otpRequired: true,
    challengeId,
    emailMasked: maskEmail(user.email),
    expiresInSeconds: Math.floor(OTP_EXPIRY_MS / 1000),
    resendCooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
  };
}

async function verifyAndConsumeChallenge({ challengeId, code, allowedPurposes }) {
  const challenge = await authRepository.findOtpChallengeById(challengeId);

  if (!challenge) {
    throw new AppError('Invalid verification challenge. Please try again.', 401, 'OTP_CHALLENGE_NOT_FOUND');
  }

  if (Array.isArray(allowedPurposes) && !allowedPurposes.includes(challenge.purpose)) {
    throw new AppError('This verification code cannot be used for this action.', 400, 'OTP_INVALID_PURPOSE');
  }

  if (challenge.usedAt) {
    throw new AppError(
      'This verification code has already been used or replaced. Please request a new code.',
      401,
      'OTP_ALREADY_USED'
    );
  }

  if (new Date(challenge.expiresAt) <= new Date()) {
    throw new AppError(
      'This verification code has expired. Please request a new code.',
      401,
      'OTP_EXPIRED'
    );
  }

  if (challenge.attempts >= challenge.maxAttempts) {
    throw new AppError(
      'Too many incorrect verification attempts. Please request a new code or try again.',
      429,
      'OTP_MAX_ATTEMPTS'
    );
  }

  if (!challenge.user || !challenge.user.isActive) {
    throw AppError.unauthorized('This account has been suspended. Please contact support.');
  }

  const candidateDigest = computeOtpDigest(challenge.id, code);
  const isValid = digestsMatch(challenge.codeDigest, candidateDigest);

  if (!isValid) {
    await authRepository.incrementOtpAttempts(challenge.id, challenge.maxAttempts);
    const nextAttempts = challenge.attempts + 1;
    const remaining = Math.max(0, challenge.maxAttempts - nextAttempts);

    if (remaining === 0) {
      throw new AppError(
        'Maximum verification attempts reached. Please start again to get a new code.',
        429,
        'OTP_MAX_ATTEMPTS',
        { attemptsRemaining: 0 }
      );
    }

    throw new AppError(
      `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      401,
      'OTP_INVALID',
      { attemptsRemaining: remaining }
    );
  }

  // Consume challenge atomically so it can never be used twice
  const consumedCount = await authRepository.consumeOtpChallenge(challenge.id, challenge.maxAttempts);
  if (consumedCount !== 1) {
    throw new AppError(
      'This verification code has already been used or expired. Please request a new code.',
      401,
      'OTP_ALREADY_USED'
    );
  }

  return challenge;
}

const authService = {
  /**
   * Register a new customer and initiate Email OTP verification.
   * Does NOT issue a JWT until the OTP challenge is verified.
   */
  async register({ name, email, password, phone }) {
    const exists = await authRepository.emailExists(email);
    if (exists) {
      throw AppError.conflict('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const user = await authRepository.createUser({ name, email, passwordHash, phone });

    logger.info('User registered, dispatching verification OTP', { userId: user.id });

    const challenge = await createAndSendOtpChallenge(user, 'REGISTER');

    return {
      user: safeUser(user),
      ...challenge,
    };
  },

  /**
   * Step 1 of Login: verify email + password and issue an Email OTP challenge.
   * Does NOT return a JWT until Step 2 (verifyOtp) succeeds.
   */
  async login({ email, password }) {
    const userWithHash = await authRepository.findByEmailWithHash(email);

    if (!userWithHash) {
      throw AppError.unauthorized('Invalid email or password');
    }

    if (!userWithHash.isActive) {
      throw AppError.unauthorized('This account has been suspended. Please contact support.');
    }

    const passwordMatches = await bcrypt.compare(password, userWithHash.passwordHash);
    if (!passwordMatches) {
      throw AppError.unauthorized('Invalid email or password');
    }

    const challenge = await createAndSendOtpChallenge(userWithHash, 'LOGIN');

    logger.info('Login password verified, OTP challenge created', { userId: userWithHash.id });

    return challenge;
  },

  /**
   * Step 2 of Login / Registration: verify the 6-digit OTP code atomically
   * and issue the authenticated JWT + safe user object.
   */
  async verifyOtp({ challengeId, code }) {
    const challenge = await verifyAndConsumeChallenge({
      challengeId,
      code,
      allowedPurposes: ['LOGIN', 'REGISTER'],
    });

    let finalUser = challenge.user;
    if (!finalUser.isEmailVerified) {
      finalUser = await authRepository.markEmailVerified(challenge.userId);
    }

    if (challenge.purpose === 'REGISTER' && typeof mailService.sendWelcomeEmail === 'function') {
      await mailService.sendWelcomeEmail({
        to: finalUser.email,
        name: finalUser.name,
      });
    }

    const token = generateToken(finalUser);

    logger.info('User authenticated via Email OTP', {
      userId: finalUser.id,
      purpose: challenge.purpose,
    });

    return {
      user: safeUser(finalUser),
      token,
    };
  },

  /**
   * Step 1 of Forgot Password: verify account exists and send a 6-digit PASSWORD_RESET Email OTP.
   */
  async forgotPassword({ email }) {
    const user = await authRepository.findByEmailWithHash(email);

    if (!user) {
      throw new AppError('No account found with this email address.', 404, 'USER_NOT_FOUND');
    }

    if (!user.isActive) {
      throw AppError.unauthorized('This account has been suspended. Please contact support.');
    }

    const challenge = await createAndSendOtpChallenge(user, 'PASSWORD_RESET');

    logger.info('Password reset OTP challenge created', { userId: user.id });

    return challenge;
  },

  /**
   * Step 2 of Forgot Password: verify the PASSWORD_RESET OTP atomically and update password.
   */
  async resetPassword({ challengeId, code, newPassword }) {
    const challenge = await verifyAndConsumeChallenge({
      challengeId,
      code,
      allowedPurposes: ['PASSWORD_RESET'],
    });

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
    const updatedUser = await authRepository.updatePassword(challenge.userId, passwordHash);

    logger.info('Password reset completed via Email OTP', { userId: challenge.userId });

    return {
      reset: true,
      emailMasked: maskEmail(updatedUser.email),
    };
  },

  /**
   * Resend a fresh 6-digit OTP after enforcing the 60-second cooldown.
   * Invalidates the previous challenge so the old code cannot be used.
   */
  async resendOtp({ challengeId }) {
    const challenge = await authRepository.findOtpChallengeById(challengeId);

    if (!challenge) {
      throw new AppError('Verification session not found. Please sign in again.', 404, 'OTP_CHALLENGE_NOT_FOUND');
    }

    if (challenge.usedAt) {
      throw new AppError('This verification session is no longer active. Please sign in again.', 400, 'OTP_ALREADY_USED');
    }

    if (!challenge.user || !challenge.user.isActive) {
      throw AppError.unauthorized('This account has been suspended. Please contact support.');
    }

    const elapsedMs = Date.now() - new Date(challenge.lastSentAt).getTime();
    if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.max(1, Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000));
      throw new AppError(
        `Please wait ${retryAfterSeconds} seconds before requesting another code.`,
        429,
        'OTP_COOLDOWN',
        { retryAfterSeconds }
      );
    }

    const nextChallenge = await createAndSendOtpChallenge(challenge.user, challenge.purpose);

    logger.info('OTP code resent', { userId: challenge.userId, purpose: challenge.purpose });

    return nextChallenge;
  },

  async getMe(userId) {
    const user = await authRepository.findById(userId);
    if (!user) {
      throw AppError.unauthorized('User account no longer exists');
    }
    if (!user.isActive) {
      throw AppError.unauthorized('This account has been suspended');
    }
    return { user: safeUser(user) };
  },
};

module.exports = {
  authService,
  generateToken,
  computeOtpDigest,
  OTP_EXPIRY_MS,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
};
