'use strict';

/**
 * src/modules/ai/ai.service.js
 *
 * AI-powered Cart Suggestions ("Milk -> Bread & Eggs") and Natural-Language / Recipe Search.
 * Uses Gemini or Hugging Face when configured, and falls back seamlessly to PostgreSQL
 * order co-occurrence + grocery pairing rules + keyword/budget matching.
 */

const { aiProvider } = require('./ai.provider');
const { aiRepository } = require('./ai.repository');

const FREE_DELIVERY_THRESHOLD_RUPEES = 399;

const GROCERY_FOOD_SLUGS = new Set([
  'dairy-breakfast',
  'bakery',
  'breakfast-sauces',
  'fruits-vegetables',
  'snacks',
  'snacks-munchies',
  'tea-coffee',
  'beverages',
  'instant-food',
  'packaged-food',
  'atta-rice-dals',
  'oil-ghee-masala',
  'biscuits-cookies',
  'chocolates-sweets',
  'ice-cream-frozen',
  'meat-seafood',
]);

function isFoodProduct(p) {
  if (!p || /^test\s/i.test(p.name || '')) return false;
  const slug = p.category?.slug || '';
  return !slug || GROCERY_FOOD_SLUGS.has(slug);
}

function hasWord(text, kw) {
  const escaped = String(kw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

// Grocery pairing graph for instant deterministic + PostgreSQL fallback
const GROCERY_PAIRINGS = [
  {
    triggers: ['milk', 'curd', 'dahi', 'paneer'],
    pairs: ['bread', 'eggs', 'butter', 'corn flakes', 'oats', 'coffee', 'tea', 'jam', 'biscuit'],
    reason: (name) => `Pairs well with ${name} for breakfast`,
  },
  {
    triggers: ['bread', 'bun', 'pav', 'toast'],
    pairs: ['butter', 'eggs', 'jam', 'cheese', 'milk', 'peanut butter', 'tea', 'coffee'],
    reason: (name) => `Great match with ${name}`,
  },
  {
    triggers: ['egg', 'eggs'],
    pairs: ['bread', 'milk', 'butter', 'cheese', 'onions', 'tomatoes', 'salt'],
    reason: (name) => `Frequently paired with ${name}`,
  },
  {
    triggers: ['tea', 'chai', 'coffee', 'nescafe', 'bru'],
    pairs: ['milk', 'sugar', 'biscuit', 'cookies', 'rusk', 'namkeen', 'ginger'],
    reason: (name) => `Complete your ${name} break`,
  },
  {
    triggers: ['pasta', 'macaroni', 'spaghetti', 'noodles', 'maggi'],
    pairs: ['cheese', 'butter', 'sauce', 'ketchup', 'tomatoes', 'onions', 'capsicum', 'corn'],
    reason: (name) => `Essential for cooking ${name}`,
  },
  {
    triggers: ['rice', 'basmati', 'atta', 'flour', 'roti', 'dal'],
    pairs: ['dal', 'ghee', 'oil', 'masala', 'salt', 'turmeric', 'curd'],
    reason: (name) => `Staple companion for ${name}`,
  },
  {
    triggers: ['chips', 'lays', 'kurkure', 'nachos', 'popcorn', 'snack'],
    pairs: ['cola', 'coke', 'pepsi', 'sprite', 'juice', 'soda', 'chocolate', 'biscuit'],
    reason: (name) => `Snack & drink combo with ${name}`,
  },
  {
    triggers: ['cereal', 'corn flakes', 'cornflakes', 'oats', 'muesli'],
    pairs: ['milk', 'honey', 'bananas', 'apples', 'almond', 'curd'],
    reason: (name) => `Healthy pairing with ${name}`,
  },
  {
    triggers: ['butter', 'cheese', 'jam'],
    pairs: ['bread', 'milk', 'eggs', 'ketchup', 'biscuit'],
    reason: (name) => `Goes great with ${name}`,
  },
];

// Culinary / intent dictionary for Natural-Language Search fallback
const INTENT_EXPANSIONS = [
  {
    match: ['pasta', 'spaghetti', 'italian', 'macaroni', 'penne'],
    keywords: ['pasta', 'penne', 'spaghetti', 'pasta sauce', 'oregano', 'cheese', 'butter', 'olive', 'garlic', 'capsicum', 'sweet corn', 'tomatoes'],
    summary: 'Pasta, sauce, cheese & Italian cooking essentials',
    foodOnly: true,
    excludeWords: ['peanut butter'],
  },
  {
    match: ['breakfast', 'morning', 'nashta'],
    keywords: ['milk', 'bread', 'eggs', 'butter', 'jam', 'corn flakes', 'oats', 'coffee', 'tea'],
    summary: 'Quick breakfast essentials',
    foodOnly: true,
  },
  {
    match: ['chai', 'tea time', 'evening snack', 'coffee break'],
    keywords: ['tea', 'coffee', 'milk', 'sugar', 'biscuit', 'cookies', 'namkeen', 'rusk'],
    summary: 'Tea-time snacks & beverages',
    foodOnly: true,
  },
  {
    match: ['movie', 'party', 'weekend', 'hangout', 'binge'],
    keywords: ['chips', 'popcorn', 'nachos', 'cola', 'pepsi', 'coke', 'chocolate', 'juice'],
    summary: 'Movie & party snack picks',
    foodOnly: true,
  },
  {
    match: ['healthy', 'fitness', 'protein', 'diet', 'gym'],
    keywords: ['oats', 'eggs', 'milk', 'curd', 'honey', 'apples', 'bananas', 'almond', 'green tea'],
    summary: 'Healthy & high-protein picks',
    foodOnly: true,
  },
  {
    match: ['cold', 'cough', 'flu', 'sore throat', 'sick'],
    keywords: ['tea', 'honey', 'ginger', 'lemons', 'soup', 'tissue', 'green tea'],
    summary: 'Soothing essentials for cold & throat relief',
    foodOnly: false,
  },
  {
    match: ['sandwich', 'toast', 'grilled'],
    keywords: ['bread', 'butter', 'cheese', 'jam', 'ketchup', 'mayonnaise', 'tomatoes', 'onions'],
    summary: 'Everything you need for sandwiches',
    foodOnly: true,
  },
  {
    match: ['maggi', 'noodles', 'midnight', 'late night'],
    keywords: ['maggi', 'noodles', 'eggs', 'cheese', 'butter', 'chips', 'coffee', 'cola'],
    summary: 'Quick late-night cravings',
    foodOnly: true,
  },
];

function isProductInStock(product) {
  if (!product || product.isActive === false) return false;
  if (!Array.isArray(product.inventory) || product.inventory.length === 0) return true;
  const inv = product.inventory[0];
  return (inv.quantityOnHand - inv.quantityReserved) > 0;
}

function buildCompactCatalog(products) {
  return products.filter(isProductInStock).slice(0, 120).map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category?.name || '',
    priceRs: Math.round(p.price / 100),
    tags: (p.tags || []).slice(0, 5),
  }));
}

function parseBudgetRupees(query) {
  const m = String(query).match(/(?:under|below|less than|within|max|upto|up to)\s*₹?\s*(\d+)/i);
  if (!m) return null;
  const val = parseInt(m[1], 10);
  return Number.isFinite(val) && val > 0 ? val : null;
}

function tokenizeQuery(query) {
  const stopWords = new Set([
    'i', 'want', 'need', 'for', 'to', 'make', 'buy', 'get', 'some', 'a', 'an', 'the',
    'with', 'and', 'or', 'of', 'in', 'under', 'below', 'less', 'than', 'rs', 'inr',
    'ingredients', 'items', 'things', 'combo', 'pack', 'suggest', 'me', 'good', 'best',
  ]);
  return String(query)
    .toLowerCase()
    .replace(/₹/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w) && !/^\d+$/.test(w));
}

const aiService = {
  /**
   * Smart Cart Suggestions ("Milk -> Bread & Eggs").
   */
  async getCartSuggestions({ productIds = [], productNames = [], subtotal = 0, limit = 6 } = {}) {
    const safeLimit = Math.min(Math.max(1, Number(limit) || 6), 12);
    const excludeSet = new Set(productIds);
    const freeDeliveryGap = Math.max(0, FREE_DELIVERY_THRESHOLD_RUPEES - Number(subtotal || 0));

    const catalog = await aiRepository.getCatalogSnapshot(350);
    const inStockCatalog = catalog.filter(
      (p) => !excludeSet.has(p.id) && isProductInStock(p) && !/^test\s/i.test(p.name || '')
    );
    const catalogById = new Map(inStockCatalog.map((p) => [p.id, p]));

    // Resolve cart item names from DB if caller only sent IDs
    const cartProducts = catalog.filter((p) => excludeSet.has(p.id));
    const resolvedNames = productNames.length
      ? productNames
      : cartProducts.map((p) => p.name);

    const suggestions = [];
    const addedIds = new Set();
    let providerUsed = 'postgres-fallback';

    const pushSuggestion = (product, reason) => {
      if (!product || excludeSet.has(product.id) || addedIds.has(product.id) || !isProductInStock(product)) {
        return;
      }
      addedIds.add(product.id);
      suggestions.push({ product, reason });
    };

    // 1) Try LLM (Gemini / Hugging Face) if configured
    if (resolvedNames.length > 0 && inStockCatalog.length > 0) {
      const compactCatalog = buildCompactCatalog(inStockCatalog);
      const prompt = [
        `A customer has these items in their grocery cart: ${JSON.stringify(resolvedNames)}.`,
        freeDeliveryGap > 0
          ? `Their subtotal is ₹${subtotal}. They need ₹${freeDeliveryGap} more for free delivery.`
          : 'They already qualify for free delivery.',
        `Pick up to ${safeLimit} complementary products from the catalog below that are NOT already in their cart (for example: Milk -> Bread, Eggs, Butter).`,
        'Return ONLY JSON in this exact format:',
        '{"suggestions":[{"id":"<product_id>","reason":"<short 3-6 word reason>"}]}',
        `Catalog: ${JSON.stringify(compactCatalog)}`,
      ].join('\n');

      const aiRes = await aiProvider.generateJson(prompt);
      if (aiRes?.data?.suggestions && Array.isArray(aiRes.data.suggestions)) {
        providerUsed = aiRes.provider;
        for (const item of aiRes.data.suggestions) {
          const product = catalogById.get(item?.id);
          if (product) {
            pushSuggestion(product, String(item.reason || 'Goes well with your cart').slice(0, 60));
          }
          if (suggestions.length >= safeLimit) break;
        }
      }
    }

    // 2) PostgreSQL Co-Purchase Fallback (OrderItem co-occurrence)
    if (suggestions.length < safeLimit && productIds.length > 0) {
      const coPurchased = await aiRepository.getCoPurchasedProductIds(productIds, safeLimit * 2);
      for (const row of coPurchased) {
        let product = catalogById.get(row.productId);
        if (!product) {
          const [fetched] = await aiRepository.findProductsByIds([row.productId]);
          product = fetched;
        }
        if (product) {
          pushSuggestion(product, 'Frequently bought together');
        }
        if (suggestions.length >= safeLimit) break;
      }
    }

    // 3) Smart Grocery Pairing Fallback (Milk -> Bread & Eggs, etc.) against PostgreSQL catalog
    //    Pick 1 best food-category match per pairing keyword so we return diverse items (Bread + Eggs + Butter + Oats)
    if (suggestions.length < safeLimit && resolvedNames.length > 0) {
      const foodCatalog = inStockCatalog.filter(isFoodProduct);
      const usedPairKeywords = new Set();

      for (const cartName of resolvedNames) {
        const lowerCartName = String(cartName).toLowerCase();
        for (const rule of GROCERY_PAIRINGS) {
          if (!rule.triggers.some((t) => hasWord(lowerCartName, t))) continue;

          for (const pairKw of rule.pairs) {
            if (usedPairKeywords.has(pairKw)) continue;
            const match = foodCatalog.find((p) => {
              if (addedIds.has(p.id)) return false;
              const hay = `${p.name} ${(p.tags || []).join(' ')}`;
              return hasWord(hay, pairKw);
            });

            if (match) {
              usedPairKeywords.add(pairKw);
              pushSuggestion(match, rule.reason(cartName.split(' ')[0]));
              if (suggestions.length >= safeLimit) break;
            }
          }
          if (suggestions.length >= safeLimit) break;
        }
        if (suggestions.length >= safeLimit) break;
      }
    }

    // 4) Final fill: top featured / popular food essentials (preferring items that help reach free delivery)
    if (suggestions.length < safeLimit) {
      const remaining = inStockCatalog.filter((p) => !addedIds.has(p.id) && isFoodProduct(p));
      if (freeDeliveryGap > 0) {
        remaining.sort((a, b) => {
          const aHelps = Math.round(a.price / 100) <= freeDeliveryGap + 50 ? 0 : 1;
          const bHelps = Math.round(b.price / 100) <= freeDeliveryGap + 50 ? 0 : 1;
          return aHelps - bHelps || (b.avgRating - a.avgRating);
        });
      }
      for (const p of remaining) {
        pushSuggestion(
          p,
          freeDeliveryGap > 0 && Math.round(p.price / 100) >= freeDeliveryGap
            ? 'Unlocks FREE delivery'
            : 'Popular quick-add essential',
        );
        if (suggestions.length >= safeLimit) break;
      }
    }

    return {
      provider: providerUsed,
      freeDeliveryGap,
      suggestions: suggestions.slice(0, safeLimit),
    };
  },

  /**
   * Natural-Language & Recipe Search ("ingredients for pasta", "snacks under ₹200").
   */
  async smartSearch({ query, limit = 16 } = {}) {
    const cleanQuery = String(query || '').trim();
    const safeLimit = Math.min(Math.max(1, Number(limit) || 16), 30);

    if (!cleanQuery) {
      return {
        provider: 'postgres-fallback',
        intentSummary: '',
        keywords: [],
        maxPriceRupees: null,
        products: [],
      };
    }

    const maxPriceRupees = parseBudgetRupees(cleanQuery);
    const maxPricePaise = maxPriceRupees ? maxPriceRupees * 100 : null;
    const lowerQuery = cleanQuery.toLowerCase();

    const catalog = await aiRepository.getCatalogSnapshot(350);
    const inStockCatalog = catalog.filter(
      (p) => isProductInStock(p) && !/^test\s/i.test(p.name || '')
    );
    const catalogById = new Map(inStockCatalog.map((p) => [p.id, p]));

    let providerUsed = 'postgres-fallback';
    let intentSummary = '';
    let keywords = [];
    const matchedProducts = [];
    const seenIds = new Set();

    const addProduct = (p) => {
      if (!p || seenIds.has(p.id) || !isProductInStock(p)) return;
      if (maxPricePaise !== null && p.price > maxPricePaise) return;
      seenIds.add(p.id);
      matchedProducts.push(p);
    };

    // 1) Try LLM (Gemini / Hugging Face) if configured
    if (inStockCatalog.length > 0) {
      const compactCatalog = buildCompactCatalog(inStockCatalog);
      const prompt = [
        `User search query: "${cleanQuery}"`,
        maxPriceRupees ? `Budget constraint: priceRs <= ${maxPriceRupees}.` : '',
        'Understand the user intent (recipe, meal, occasion, or product need) and pick the best matching product IDs from the catalog.',
        'Return ONLY JSON in this exact format:',
        '{"intentSummary":"<1 short sentence>","keywords":["kw1","kw2"],"productIds":["<id1>","<id2>"]}',
        `Catalog: ${JSON.stringify(compactCatalog)}`,
      ].filter(Boolean).join('\n');

      const aiRes = await aiProvider.generateJson(prompt);
      if (aiRes?.data) {
        providerUsed = aiRes.provider;
        intentSummary = String(aiRes.data.intentSummary || '').slice(0, 120);
        if (Array.isArray(aiRes.data.keywords)) {
          keywords = aiRes.data.keywords.map(String).slice(0, 8);
        }
        if (Array.isArray(aiRes.data.productIds)) {
          for (const id of aiRes.data.productIds) {
            addProduct(catalogById.get(id));
            if (matchedProducts.length >= safeLimit) break;
          }
        }
      }
    }

    // 2) PostgreSQL + Culinary Intent Fallback
    if (matchedProducts.length < safeLimit) {
      const intentRule = INTENT_EXPANSIONS.find((rule) =>
        rule.match.some((m) => lowerQuery.includes(m))
      );

      if (intentRule) {
        if (!intentSummary) intentSummary = intentRule.summary;
        keywords = [...new Set([...keywords, ...intentRule.keywords])];
      }

      const tokens = tokenizeQuery(cleanQuery);
      keywords = [...new Set([...keywords, ...tokens])];

      if (!intentSummary) {
        intentSummary = maxPriceRupees
          ? `Smart matches for "${cleanQuery}" under ₹${maxPriceRupees}`
          : `Smart matches for "${cleanQuery}"`;
      }

      const dbMatches = await aiRepository.searchByKeywords(keywords, {
        excludeIds: [...seenIds],
        maxPricePaise,
        limit: safeLimit * 3,
      });

      const filteredMatches = (intentRule?.foodOnly
        ? dbMatches.filter(isFoodProduct)
        : dbMatches.filter((p) => !/^test\s/i.test(p.name || '')))
        .filter((p) => !(intentRule?.excludeWords || []).some((ex) => (p.name || '').toLowerCase().includes(ex)));

      // Score results by how many keywords match name/tags/category (prioritizing exact word matches in name)
      const scored = filteredMatches.map((p) => {
        const nameLower = (p.name || '').toLowerCase();
        const hay = `${nameLower} ${p.description || ''} ${p.category?.name || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
        let score = p.avgRating || 0;
        for (const kw of keywords) {
          if (hasWord(nameLower, kw)) score += 20;
          else if (hasWord(hay, kw)) score += 10;
          else if (hay.includes(kw.toLowerCase())) score += 4;
        }
        return { product: p, score };
      });
      scored.sort((a, b) => b.score - a.score);

      for (const entry of scored) {
        addProduct(entry.product);
        if (matchedProducts.length >= safeLimit) break;
      }
    }

    return {
      provider: providerUsed,
      intentSummary,
      keywords: keywords.slice(0, 8),
      maxPriceRupees,
      products: matchedProducts.slice(0, safeLimit),
    };
  },
};

module.exports = { aiService };
