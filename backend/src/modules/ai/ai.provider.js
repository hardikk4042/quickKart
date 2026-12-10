'use strict';

/**
 * src/modules/ai/ai.provider.js
 *
 * Unified LLM client supporting:
 *   1. Google Gemini API (GEMINI_API_KEY)
 *   2. Hugging Face Inference Router (HF_API_KEY)
 *   3. Automatic fallback (returns null so callers use PostgreSQL logic)
 */

const env = require('../../config/env');
const logger = require('../../utils/logger');

const REQUEST_TIMEOUT_MS = 2500;
const AUTH_COOLDOWN_MS = 10 * 60 * 1000;

let geminiCooldownUntil = 0;
let hfCooldownUntil = 0;

function extractJson(text) {
  if (!text || typeof text !== 'string') return null;
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

async function callGemini(prompt) {
  if (Date.now() < geminiCooldownUntil) return null;
  const apiKey = env.GEMINI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = env.GEMINI_MODEL || process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      logger.warn('Gemini API returned non-OK status', { status: res.status });
      if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404) {
        geminiCooldownUntil = Date.now() + AUTH_COOLDOWN_MS;
      }
      return null;
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return extractJson(rawText);
  } catch (err) {
    logger.warn('Gemini API request failed — using fallback', { error: err.message });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function callHuggingFace(prompt) {
  if (Date.now() < hfCooldownUntil) return null;
  const apiKey = env.HF_API_KEY || process.env.HF_API_KEY;
  if (!apiKey) return null;

  const model = env.HF_MODEL || process.env.HF_MODEL || 'meta-llama/Llama-3.2-3B-Instruct';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch('https://router.huggingface.co/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 500,
        messages: [
          {
            role: 'system',
            content: 'You are a grocery & quick-commerce assistant. Always respond with valid JSON only.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (!res.ok) {
      logger.warn('Hugging Face API returned non-OK status', { model, status: res.status });
      if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404) {
        hfCooldownUntil = Date.now() + AUTH_COOLDOWN_MS;
      }
      return null;
    }

    const data = await res.json();
    const rawText = data?.choices?.[0]?.message?.content;
    return extractJson(rawText);
  } catch (err) {
    logger.warn('Hugging Face API request failed — using PostgreSQL fallback', { model, error: err.message });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const aiProvider = {
  getActiveProviderName() {
    if (env.GEMINI_API_KEY || process.env.GEMINI_API_KEY) return 'gemini';
    if (env.HF_API_KEY || process.env.HF_API_KEY) return 'huggingface';
    return 'postgres-fallback';
  },

  async generateJson(prompt) {
    if (env.GEMINI_API_KEY || process.env.GEMINI_API_KEY) {
      const result = await callGemini(prompt);
      if (result) return { provider: 'gemini', data: result };
    }

    if (env.HF_API_KEY || process.env.HF_API_KEY) {
      const result = await callHuggingFace(prompt);
      if (result) return { provider: 'huggingface', data: result };
    }

    return { provider: 'postgres-fallback', data: null };
  },
};

module.exports = { aiProvider };
