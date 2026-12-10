'use strict';

/**
 * src/modules/ai/ai.routes.js
 *
 * AI feature routes:
 *   POST /api/ai/cart-suggestions — complementary products for cart ("Milk -> Bread & Eggs")
 *   GET  /api/ai/search?q=...     — natural-language / recipe search
 */

const { Router } = require('express');
const { aiController } = require('./ai.controller');

const router = Router();

router.post('/cart-suggestions', aiController.cartSuggestions);
router.get('/search', aiController.smartSearch);

module.exports = router;
