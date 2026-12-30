import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { withCatalogue } from '../store/catalogue.js';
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
    configured: provider !== 'none',
    provider,
    model: provider === 'none' ? null : model,
    mode: provider === 'none' ? 'faq_fallback' : 'ai',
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
  const result = await askAssistant({
    message: req.assistantInput.message,
    history: req.assistantInput.history,
    catalogueData: {
      products: pricedProducts,
      services: req.catalogue?.services || [],
      whatsappNumber: env.whatsappNumber || '',
    },
    config: process.env,
  });
  return res.json({ success: true, ...result });
});

export default router;
