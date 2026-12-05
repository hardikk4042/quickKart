#!/usr/bin/env node
'use strict';

require('dotenv').config();
const prisma = require('../src/config/database');

async function checkUrl(url) {
  if (!url) return false;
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

async function main() {
  const categories = await prisma.category.findMany({
    include: { products: { select: { images: true } } },
  });
  const generic = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&q=80';

  let fixed = 0;
  for (const category of categories) {
    let imageUrl = null;
    for (const product of category.products) {
      const candidate = product.images?.[0];
      if (candidate && await checkUrl(candidate)) {
        imageUrl = candidate;
        break;
      }
    }

    if (!imageUrl && await checkUrl(generic)) imageUrl = generic;
    if (!imageUrl) continue;

    await prisma.category.update({
      where: { id: category.id },
      data: { imageUrl },
    });
    fixed++;
  }

  console.log(`Updated image URLs for ${fixed} categories.`);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
