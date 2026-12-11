'use strict';

/**
 * src/modules/auth/auth.repository.js
 *
 * Data access layer for auth and email OTP challenge operations.
 * All database queries are here. Services never call Prisma directly.
 */

const prisma = require('../../config/database');

/** Fields returned when representing a user to the outside world */
const SAFE_USER_SELECT = {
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
  // passwordHash: false  ← intentionally excluded
};

const authRepository = {
  async findByEmailWithHash(email) {
    return prisma.user.findUnique({
      where: { email },
      select: {
        ...SAFE_USER_SELECT,
        passwordHash: true,
      },
    });
  },

  async findById(id) {
    return prisma.user.findUnique({
      where: { id },
      select: SAFE_USER_SELECT,
    });
  },

  async emailExists(email) {
    const count = await prisma.user.count({ where: { email } });
    return count > 0;
  },

  async createUser({ name, email, passwordHash, phone }) {
    return prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        phone: phone ?? null,
        role: 'CUSTOMER',
        isEmailVerified: false,
      },
      select: SAFE_USER_SELECT,
    });
  },

  async markEmailVerified(userId) {
    return prisma.user.update({
      where: { id: userId },
      data: { isEmailVerified: true },
      select: SAFE_USER_SELECT,
    });
  },

  async updatePassword(userId, passwordHash) {
    return prisma.$transaction(async (tx) => {
      await tx.refreshToken.deleteMany({ where: { userId } });
      return tx.user.update({
        where: { id: userId },
        data: { passwordHash, isEmailVerified: true },
        select: SAFE_USER_SELECT,
      });
    });
  },

  // ── Email OTP Challenge Queries ──────────────────────────────

  async invalidateActiveOtpChallenges(userId, purpose) {
    return prisma.emailOtpChallenge.updateMany({
      where: {
        userId,
        purpose,
        usedAt: null,
      },
      data: { usedAt: new Date() },
    });
  },

  async createOtpChallenge({ id, userId, purpose, codeDigest, expiresAt, maxAttempts = 5, lastSentAt }) {
    return prisma.emailOtpChallenge.create({
      data: {
        id,
        userId,
        purpose,
        codeDigest,
        expiresAt,
        maxAttempts,
        lastSentAt: lastSentAt || new Date(),
      },
    });
  },

  async findOtpChallengeById(challengeId) {
    return prisma.emailOtpChallenge.findUnique({
      where: { id: challengeId },
      include: {
        user: { select: SAFE_USER_SELECT },
      },
    });
  },

  async incrementOtpAttempts(challengeId, maxAttempts) {
    const result = await prisma.emailOtpChallenge.updateMany({
      where: {
        id: challengeId,
        usedAt: null,
        attempts: { lt: maxAttempts },
      },
      data: {
        attempts: { increment: 1 },
      },
    });
    return result.count;
  },

  async consumeOtpChallenge(challengeId, maxAttempts) {
    const now = new Date();
    const result = await prisma.emailOtpChallenge.updateMany({
      where: {
        id: challengeId,
        usedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: maxAttempts },
      },
      data: {
        usedAt: now,
      },
    });
    return result.count;
  },

  async markOtpChallengeUsed(challengeId) {
    return prisma.emailOtpChallenge.updateMany({
      where: { id: challengeId, usedAt: null },
      data: { usedAt: new Date() },
    });
  },
};

module.exports = { authRepository, SAFE_USER_SELECT };
