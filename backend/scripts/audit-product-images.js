#!/usr/bin/env node
'use strict';

require('dotenv').config();
const prisma = require('../src/config/database');

async function checkUrl(url) {
  if (!url || typeof url !== 'string') return { ok: false, status: 0 };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: controller.signal });
    clearTimeout(timer);
    return { ok: response.ok, status: response.status };
  } catch (error) {
    return { ok: false, status: 0, error: error.name };
  }
}

async function findOpenFoodFactsImage(productName) {
  const query = encodeURIComponent(productName);
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${query}&search_simple=1&action=process&json=1&page_size=10&fields=product_name,image_front_url`;

  try {
    const response = await fetch(url, { headers: { 'User-Agent': 'QuickKart-ImageAudit/1.0' } });
    if (!response.ok) return null;
    const data = await response.json();

    for (const product of data.products || []) {
      const image = product.image_front_url;
      if (!image) continue;
      const check = await checkUrl(image);
      if (check.ok) return image;
    }
  } catch (_) {}

  return null;
}

async function mapConcurrent(items, limit, worker) {
  const results = new Array(items.length);
  let index = 0;

  async function run() {
    while (true) {
      const current = index++;
      if (current >= items.length) return;
      results[current] = await worker(items[current], current);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

async function main() {
  const products = await prisma.product.findMany({
    select: { id: true, name: true, images: true },
  });

  const broken = [];
  const missing = [];

  const checks = await mapConcurrent(products, 10, async (product) => {
    const image = product.images?.[0];
    if (!image) {
      missing.push({ id: product.id, name: product.name });
      return;
    }

    const check = await checkUrl(image);
    if (!check.ok) broken.push({ id: product.id, name: product.name, image, status: check.status });
  });

  console.log(`Audited ${products.length} products: ${broken.length} broken, ${missing.length} missing.`);

  let fixed = 0;
  for (const item of broken) {
    const replacement = await findOpenFoodFactsImage(item.name);
    if (!replacement) {
      console.log(`NO_REPLACEMENT | ${item.name} | ${item.image}`);
      continue;
    }

    await prisma.product.update({
      where: { id: item.id },
      data: { images: [replacement] },
    });
    fixed++;
    console.log(`FIXED | ${item.name} | ${replacement}`);
  }

  for (const item of missing) {
    const replacement = await findOpenFoodFactsImage(item.name);
    if (!replacement) {
      console.log(`NO_REPLACEMENT | ${item.name} | missing`);
      continue;
    }

    await prisma.product.update({
      where: { id: item.id },
      data: { images: [replacement] },
    });
    fixed++;
    console.log(`FIXED_MISSING | ${item.name} | ${replacement}`);
  }

  console.log(`Fixed ${fixed} product records.`);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
