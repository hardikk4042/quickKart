'use strict';

/**
 * tests/integration/auth.routes.test.js
 *
 * Integration tests for authentication & Email OTP verification routes.
 * Uses a mocked Nodemailer transport (since live SMTP credentials are not configured in test env)
 * against the real PostgreSQL database.
 */

const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const prisma = require('../../src/config/database');
const { mailService } = require('../../src/modules/auth/mail.service');

const RUN_ID = Date.now();
const testEmail = (label) => `testuser_${label}_${RUN_ID}@quickkart-test.example`;

const sentEmails = [];
function extractOtpFromMail(mail) {
  const match = String(mail?.text || '').match(/\b(\d{6})\b/);
  return match ? match[1] : null;
}

async function cleanupUser(email) {
  try {
    await prisma.user.deleteMany({ where: { email } });
  } catch (_) {}
}

beforeAll(() => {
  mailService.setTransporter({
    sendMail: async (mailOptions) => {
      sentEmails.push(mailOptions);
      return { messageId: `mock_${sentEmails.length}` };
    },
  });
});

afterAll(() => {
  mailService.resetTransporter();
});

// ── POST /api/auth/register + OTP ─────────────────────────────

describe('POST /api/auth/register (Email OTP required)', () => {
  const email = testEmail('register');
  afterAll(() => cleanupUser(email));

  test('201 — creates unverified user, sends 6-digit OTP email, and does NOT return JWT', async () => {
    const beforeLen = sentEmails.length;
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Hardik Test', email, password: 'Password1!' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(email);
    expect(res.body.data.user.isEmailVerified).toBe(false);
    expect(res.body.data.token).toBeUndefined();
    expect(res.body.data.otpRequired).toBe(true);
    expect(res.body.data.challengeId).toBeDefined();

    // OTP was emailed, and never returned in API response
    expect(sentEmails.length).toBe(beforeLen + 1);
    const mailedCode = extractOtpFromMail(sentEmails[sentEmails.length - 1]);
    expect(mailedCode).toMatch(/^\d{6}$/);
    expect(JSON.stringify(res.body)).not.toContain(mailedCode);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');

    // Verify OTP completes sign-in and dispatches welcome email to the registered user's email
    const beforeVerifyMails = sentEmails.length;
    const verifyRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ challengeId: res.body.data.challengeId, code: mailedCode });

    expect(verifyRes.status).toBe(200);
    expect(typeof verifyRes.body.data.token).toBe('string');
    expect(verifyRes.body.data.user.isEmailVerified).toBe(true);
    expect(sentEmails.length).toBe(beforeVerifyMails + 1);
    const welcomeMail = sentEmails[sentEmails.length - 1];
    expect(welcomeMail.to).toBe(email);
    expect(welcomeMail.subject).toMatch(/Welcome to QuickKart/i);
  });

  test('409 — duplicate email', async () => {
    const dupEmail = testEmail('dup');
    await request(app).post('/api/auth/register')
      .send({ name: 'First', email: dupEmail, password: 'Password1!' });

    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Second', email: dupEmail, password: 'Password1!' });

    expect(res.status).toBe(409);
    await cleanupUser(dupEmail);
  });

  test('400 — rejects invalid email, missing fields, and weak password', async () => {
    const r1 = await request(app).post('/api/auth/register')
      .send({ name: 'Bad', email: 'not-an-email', password: 'Password1!' });
    expect(r1.status).toBe(400);

    const r2 = await request(app).post('/api/auth/register')
      .send({ email: testEmail('noname'), password: 'Password1!' });
    expect(r2.status).toBe(400);

    const r3 = await request(app).post('/api/auth/register')
      .send({ name: 'Weak', email: testEmail('weak'), password: 'password1!' });
    expect(r3.status).toBe(400);
  });

  test('password stored as bcrypt hash in database', async () => {
    const hashEmail = testEmail('hashcheck');
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Hash Check', email: hashEmail, password: 'Password1!' });

    const dbUser = await prisma.user.findUnique({
      where: { email: hashEmail },
      select: { passwordHash: true },
    });

    expect(dbUser.passwordHash).toBeDefined();
    expect(dbUser.passwordHash).not.toBe('Password1!');
    expect(await bcrypt.compare('Password1!', dbUser.passwordHash)).toBe(true);

    await cleanupUser(hashEmail);
  });
});

// ── POST /api/auth/login + /verify-otp + /resend-otp ──────────

describe('POST /api/auth/login + Email OTP verification', () => {
  const loginEmail = testEmail('login');

  beforeAll(async () => {
    await request(app).post('/api/auth/register')
      .send({ name: 'Login User', email: loginEmail, password: 'Password1!' });
  });

  afterAll(() => cleanupUser(loginEmail));

  test('valid credentials return challengeId (no JWT), and valid OTP issues JWT once', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: loginEmail, password: 'Password1!' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.otpRequired).toBe(true);
    expect(loginRes.body.data.challengeId).toBeDefined();
    expect(loginRes.body.data.token).toBeUndefined();

    const code = extractOtpFromMail(sentEmails[sentEmails.length - 1]);
    expect(code).toMatch(/^\d{6}$/);

    const verifyRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ challengeId: loginRes.body.data.challengeId, code });

    expect(verifyRes.status).toBe(200);
    expect(typeof verifyRes.body.data.token).toBe('string');
    expect(verifyRes.body.data.token.split('.').length).toBe(3);
    expect(verifyRes.body.data.user.email).toBe(loginEmail);

    const env = require('../../src/config/env');
    const payload = jwt.verify(verifyRes.body.data.token, env.JWT_SECRET);
    expect(payload.userId).toBeDefined();
    expect(payload.role).toBe('CUSTOMER');

    // Previously used code cannot authenticate twice
    const reuseRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ challengeId: loginRes.body.data.challengeId, code });
    expect(reuseRes.status).toBe(401);
  });

  test('wrong code increments attempts and locks after 5 failed tries', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: loginEmail, password: 'Password1!' });
    const challengeId = loginRes.body.data.challengeId;
    const realCode = extractOtpFromMail(sentEmails[sentEmails.length - 1]);
    const wrongCode = realCode === '000000' ? '111111' : '000000';

    for (let i = 1; i <= 4; i++) {
      const failRes = await request(app)
        .post('/api/auth/verify-otp')
        .send({ challengeId, code: wrongCode });
      expect(failRes.status).toBe(401);
    }

    const fifthRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ challengeId, code: wrongCode });
    expect(fifthRes.status).toBe(429);

    // Real code can no longer be used once max attempts reached
    const afterLockRes = await request(app)
      .post('/api/auth/verify-otp')
      .send({ challengeId, code: realCode });
    expect(afterLockRes.status).toBe(429);
  });

  test('expired OTP cannot sign in', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: loginEmail, password: 'Password1!' });
    const challengeId = loginRes.body.data.challengeId;
    const realCode = extractOtpFromMail(sentEmails[sentEmails.length - 1]);

    // Backdate expiry in DB to simulate expired code
    await prisma.emailOtpChallenge.update({
      where: { id: challengeId },
      data: { expiresAt: new Date(Date.now() - 5000) },
    });

    const res = await request(app)
      .post('/api/auth/verify-otp')
      .send({ challengeId, code: realCode });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('OTP_EXPIRED');
  });

  test('resend enforces 60s cooldown and invalidates previous OTP', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: loginEmail, password: 'Password1!' });
    const oldChallengeId = loginRes.body.data.challengeId;
    const oldCode = extractOtpFromMail(sentEmails[sentEmails.length - 1]);

    // Immediate resend hits 60s cooldown
    const tooSoon = await request(app)
      .post('/api/auth/resend-otp')
      .send({ challengeId: oldChallengeId });
    expect(tooSoon.status).toBe(429);

    // Advance lastSentAt back 65s in DB so resend is allowed
    await prisma.emailOtpChallenge.update({
      where: { id: oldChallengeId },
      data: { lastSentAt: new Date(Date.now() - 65_000) },
    });

    const resendRes = await request(app)
      .post('/api/auth/resend-otp')
      .send({ challengeId: oldChallengeId });
    expect(resendRes.status).toBe(200);
    const newChallengeId = resendRes.body.data.challengeId;
    const newCode = extractOtpFromMail(sentEmails[sentEmails.length - 1]);

    // Old challenge/code is invalidated
    const oldVerify = await request(app)
      .post('/api/auth/verify-otp')
      .send({ challengeId: oldChallengeId, code: oldCode });
    expect(oldVerify.status).toBe(401);

    // New challenge/code signs in cleanly
    const newVerify = await request(app)
      .post('/api/auth/verify-otp')
      .send({ challengeId: newChallengeId, code: newCode });
    expect(newVerify.status).toBe(200);
    expect(typeof newVerify.body.data.token).toBe('string');
  });

  test('401 — same generic error message for unknown email and wrong password', async () => {
    const r1 = await request(app).post('/api/auth/login')
      .send({ email: 'nobody@quickkart-test.example', password: 'Password1!' });
    const r2 = await request(app).post('/api/auth/login')
      .send({ email: loginEmail, password: 'WrongPass1!' });

    expect(r1.status).toBe(401);
    expect(r2.status).toBe(401);
    expect(r1.body.message).toBe(r2.body.message);
  });
});

// ── GET /api/auth/me ──────────────────────────────────────────

describe('GET /api/auth/me', () => {
  const meEmail = testEmail('me');
  let validToken;

  beforeAll(async () => {
    await request(app).post('/api/auth/register')
      .send({ name: 'Me User', email: meEmail, password: 'Password1!' });

    const regOtp = extractOtpFromMail(sentEmails[sentEmails.length - 1]);
    const loginRes = await request(app).post('/api/auth/login')
      .send({ email: meEmail, password: 'Password1!' });
    const loginOtp = extractOtpFromMail(sentEmails[sentEmails.length - 1]);
    expect(regOtp).toBeDefined();

    const verifyRes = await request(app).post('/api/auth/verify-otp')
      .send({ challengeId: loginRes.body.data.challengeId, code: loginOtp });
    validToken = verifyRes.body.data.token;
  });

  afterAll(() => cleanupUser(meEmail));

  test('200 — authenticated user is returned without passwordHash', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${validToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(meEmail);
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  test('401 — missing, invalid, and expired tokens rejected', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect(
      (await request(app).get('/api/auth/me').set('Authorization', 'Bearer bad.token')).status
    ).toBe(401);

    const env = require('../../src/config/env');
    const expiredToken = jwt.sign(
      { userId: 'fake_user_id', role: 'CUSTOMER' },
      env.JWT_SECRET,
      { expiresIn: '0s' }
    );
    await new Promise((r) => setTimeout(r, 15));
    expect(
      (await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expiredToken}`)).status
    ).toBe(401);
  });
});
