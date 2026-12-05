#!/usr/bin/env node
'use strict';

require('dotenv').config();
const prisma = require('../src/config/database');

async function checkUrl(url) {
  if (!url || typeof url !== 'string') return false;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const response = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: controller.signal });
    clearTimeout(timer);
    return response.ok;
  } catch (_) {
    return false;
  }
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

async function findOffImage(name) {
  const terms = name
    .replace(/\b(fresh|organic|premium|pure|classic|original|adult|new born|cleaned|curry cut|breast|wings|keema|kebab|prawns|mutton|chicken|fish)\b/gi, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  for (const queryText of [name, terms].filter(Boolean)) {
    try {
      const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(queryText)}&search_simple=1&action=process&json=1&page_size=20&fields=product_name,image_front_url`;
      const response = await fetch(url, { headers: { 'User-Agent': 'QuickKart-ImageFix/1.0' } });
      if (!response.ok) continue;
      const data = await response.json();
      for (const product of data.products || []) {
        if (await checkUrl(product.image_front_url)) return product.image_front_url;
      }
    } catch (_) {}
  }
  return null;
}

async function main() {
  const products = await prisma.product.findMany({
    select: {
      id: true,
      name: true,
      images: true,
      category: { select: { name: true, slug: true } },
    },
  });

  const broken = [];
  await mapConcurrent(products, 10, async (product) => {
    const image = product.images?.[0];
    if (!image) {
      broken.push({ product, missing: true });
      return;
    }
    if (!(await checkUrl(image))) broken.push({ product, missing: false });
  });

  const categoryFallbacks = {};
  for (const product of products) {
    const key = product.category?.slug;
    const image = product.images?.[0];
    if (!key || !image || categoryFallbacks[key]) continue;
    if (await checkUrl(image)) categoryFallbacks[key] = image;
  }

  const genericFallback = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&q=80';
  const genericWorks = await checkUrl(genericFallback);

  let fixed = 0;
  for (const item of broken) {
    const product = item.product;
    const replacement = await findOffImage(product.name)
      || categoryFallbacks[product.category?.slug]
      || (genericWorks ? genericFallback : null);

    if (!replacement) {
      console.log(`NO_FALLBACK | ${product.name}`);
      continue;
    }

    await prisma.product.update({
      where: { id: product.id },
      data: { images: [replacement] },
    });
    fixed++;
    console.log(`FIXED | ${product.name}`);
  }

  console.log(`Audited and repaired ${broken.length} broken/missing product records; fixed ${fixed}.`);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
