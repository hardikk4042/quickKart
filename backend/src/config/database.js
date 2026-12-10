'use strict';

/**
 * src/config/database.js
 *
 * Prisma client singleton for Prisma 7.
 * Uses @prisma/adapter-pg with pg Pool for Neon PostgreSQL connections.
 */

const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaNeon } = require('@prisma/adapter-neon');
const { neonConfig } = require('@neondatabase/serverless');
const { Pool } = require('pg');
const ws = require('ws');
const env = require('./env');

const isNeonUrl = /neon\.tech/i.test(env.DATABASE_URL);

let adapter;
if (isNeonUrl) {
  // Connect over WebSockets on port 443 (works even when TCP port 5432 is blocked)
  neonConfig.webSocketConstructor = ws;
  adapter = globalThis.__quickkartNeonAdapter || new PrismaNeon({
    connectionString: env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 20000,
  });
  if (process.env.NODE_ENV !== 'production' || process.env.VERCEL) {
    globalThis.__quickkartNeonAdapter = adapter;
  }
} else {
  const pool = globalThis.__quickkartPgPool || new Pool({
    connectionString: env.DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 25000,
  });
  adapter = new PrismaPg(pool);
  if (process.env.NODE_ENV !== 'production' || process.env.VERCEL) {
    globalThis.__quickkartPgPool = pool;
  }
}

const prisma = globalThis.__quickkartPrisma || new PrismaClient({
  adapter,
  transactionOptions: {
    maxWait: 20000,
    timeout: 30000,
  },
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

if (process.env.NODE_ENV !== 'production' || process.env.VERCEL) {
  globalThis.__quickkartPrisma = prisma;
}

module.exports = prisma;