import { env } from '../config/env.js';

export function isPurchasesDisabled() {
  return process.env.DISABLE_PURCHASES !== undefined
    ? process.env.DISABLE_PURCHASES === 'true'
    : env.purchasesDisabled;
}

export function isSubmissionsDisabled() {
  return process.env.DISABLE_SUBMISSIONS !== undefined
    ? process.env.DISABLE_SUBMISSIONS === 'true'
    : env.submissionsDisabled;
}

export function blockPurchases(req, res, next) {
  if (isPurchasesDisabled()) {
    return res.status(503).json({
      success: false,
      code: 'PURCHASES_DISABLED',
      message:
        'Checkout, orders, payments, inventory changes, and order tracking are temporarily unavailable during this preview.',
    });
  }
  return next();
}

export function blockSubmissions(req, res, next) {
  if (isSubmissionsDisabled()) {
    return res.status(503).json({
      success: false,
      code: 'SUBMISSIONS_DISABLED',
      message:
        'Custom order requests, service bookings, and review submissions are temporarily unavailable during this preview.',
    });
  }
  return next();
}
