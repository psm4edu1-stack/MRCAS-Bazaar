import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { withCatalogue } from '../store/catalogue.js';
import { pool } from '../store/postgres.js';
import { bookable } from '../store/slots.js';
import { approvedPolicy } from '../store/delivery.js';
import { isPurchasesDisabled, isSubmissionsDisabled } from '../middleware/previewGuard.js';
import { sellingProduct } from '../utils/productOffers.js';
import { askAssistant, detectProvider, SUGGESTED_QUESTIONS } from '../services/aiAssistant.js';

const router = Router();

const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many assistant questions. Please try again in a few minutes.',
  },
});

const chatSchema = z.object({
  message: z.string().trim().min(1).max(400),
  history: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    text: z.string().max(500),
  }).strict()).max(6).optional().default([]),
}).strict();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.get('/status', (req, res) => {
  const { provider, model } = detectProvider(process.env);
  res.json({
    success: true,
    configured: provider !== 'none' && Boolean(model),
    provider,
    model: provider === 'none' ? null : model,
    mode: provider === 'none' || !model ? 'faq_fallback' : 'ai',
    suggestions: SUGGESTED_QUESTIONS,
  });
});

router.post('/chat', chatLimiter, (req, res, next) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: 'Enter a question between 1 and 400 characters.',
    });
  }
  req.assistantInput = parsed.data;
  return next();
}, withCatalogue, async (req, res) => {
  const now = Date.now();
  const offers = req.catalogue?.offers || [];
  const pricedProducts = (req.catalogue?.products || []).map(p => sellingProduct(p, now, offers));
  let rates = null;
  if (pool && process.env.COD_CHECKOUT_ENABLED === 'true' && !isPurchasesDisabled() && !isSubmissionsDisabled()) {
    try {
      const {rows} = await pool.query('SELECT approved FROM bazaar.delivery_draft WHERE singleton AND active AND approved=draft');
      rates = approvedPolicy(rows[0]?.approved).rates;
    } catch {
      console.warn('[assistant] approved delivery policy unavailable');
    }
  }
  const result = await askAssistant({
    message: req.assistantInput.message,
    history: req.assistantInput.history,
    catalogueData: {
      products: pricedProducts,
      services: (req.catalogue?.services || []).map(s => ({...s, bookable: bookable(s)})),
      bookingsEnabled: Boolean(pool && !isSubmissionsDisabled()),
      checkoutEnabled: Boolean(rates),
      rates,
      whatsappNumber: !isPurchasesDisabled() && !isSubmissionsDisabled() ? env.whatsappNumber : '',
    },
    config: process.env,
  });
  return res.json({ success: true, ...result });
});

export default router;
