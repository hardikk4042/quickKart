'use strict';

/**
 * CLI Tool to inspect local MongoDB database directly from terminal
 * Run: node check-mongo.js
 */

const mongoose = require('mongoose');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/quickkart_reviews';

async function main() {
  console.log('\n🔍 Connecting to local MongoDB at:', MONGODB_URI);
  await mongoose.connect(MONGODB_URI);

  const db = mongoose.connection.db;
  console.log('✅ Connected successfully! Database name:', mongoose.connection.name);

  // 1. Database Stats
  const stats = await db.stats();
  console.log('\n📊 Database Statistics:');
  console.log(` - Collections: ${stats.collections}`);
  console.log(` - Objects (documents): ${stats.objects}`);
  console.log(` - Data Size: ${(stats.dataSize / 1024).toFixed(2)} KB`);
  console.log(` - Storage Size: ${(stats.storageSize / 1024).toFixed(2)} KB`);

  // 2. Collections
  const collections = await db.listCollections().toArray();
  console.log('\n📁 Collections:');
  collections.forEach(c => console.log(` - ${c.name}`));

  // 3. Documents in 'reviews'
  const reviewsCollection = db.collection('reviews');
  const total = await reviewsCollection.countDocuments();
  console.log(`\n📝 Total Reviews Stored: ${total}\n`);

  const documents = await reviewsCollection.find({}).sort({ createdAt: -1 }).toArray();

  documents.forEach((doc, idx) => {
    console.log(`--- [Review #${idx + 1}] ID: ${doc._id} ---`);
    console.log(`Product ID : ${doc.productId}`);
    console.log(`User       : ${doc.userName} (ID: ${doc.userId})`);
    console.log(`Rating     : ${'⭐'.repeat(doc.rating)} (${doc.rating}/5)`);
    console.log(`Title      : ${doc.title}`);
    console.log(`Body       : "${doc.body}"`);
    console.log(`Verified   : ${doc.verified ? '✅ Yes' : '❌ No'}`);
    console.log(`Created At : ${new Date(doc.createdAt).toLocaleString()}\n`);
  });

  await mongoose.disconnect();
  console.log('🔌 Disconnected from MongoDB cleanly.\n');
}

main().catch(err => {
  console.error('❌ MongoDB Connection Error:', err.message);
  process.exit(1);
});
