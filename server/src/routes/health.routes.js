import {googleReadiness} from '../store/googleReadiness.js';
import { Router } from 'express';
import { getHealth } from '../controllers/health.controller.js';
import { env } from '../config/env.js';
import { supabaseAdmin } from '../config/supabase.js';
import { runtimeProbe } from '../store/runtimeProbe.js';
import { pool } from '../store/postgres.js';

const router = Router();

// Verify access to the private schema without fetching any customer records.
// The catalogue probe alone cannot establish shopper database readiness.
async function checkPrivateSchema(signal) {
  const client = await pool.connect();
  // Pool acquisition can finish after the HTTP deadline.
  if (signal.aborted) {
    client.release();
    return false;
  }
  let released = false;
  const discard = () => {
    if (released) return;
    released = true;
    client.release(true);
  };
  // pg-pool handles idle errors only while the client is in the pool.
  client.once('error', discard);
  signal.addEventListener('abort', discard, { once: true });
  try {
    const {rows}=await client.query(runtimeProbe);
    if(released || rows[0]?.restricted!==true)return false;
    await client.query(`SELECT s.id, t.digest, i.stock, c.qty, a.service, d.shopper,
        p.shopper, w.product, b.date, y.data, o.items, o.status, o.collected_at, f.approved, f.active
      FROM bazaar.shoppers s, bazaar.sessions t, bazaar.inventory i,
           bazaar.cart_lines c, bazaar.appointments a, bazaar.design_requests d,
           bazaar.shopper_profiles p, bazaar.wishes w, bazaar.unavailable_dates b,
           bazaar.styling y, bazaar.cod_orders o, bazaar.delivery_draft f LIMIT 0`);
    if(process.env.CUSTOMER_GOOGLE_ENABLED==='true'){
      if(process.env.BAZAAR_SITE!=='client'||!process.env.GOOGLE_CLIENT_ID||!process.env.GOOGLE_CLIENT_SECRET||
          !env.corsOrigins.includes('https://mrcasbazaar.com'))return false;
      if((await client.query(googleReadiness)).rows[0]?.ready!==true)return false;
    }
    return !released;
  } finally {
    signal.removeEventListener('abort', discard);
    client.removeListener('error', discard);
    if (!released) client.release();
  }
}

async function probe() {
  const controller = new AbortController();
  const { signal } = controller;
  let timer;
  try {
    const deadline = new Promise(resolve => {
      timer = setTimeout(() => resolve(false), 3500);
    });
    const checks = Promise.all([
      checkPrivateSchema(signal),
      supabaseAdmin.from('categories').select('id').limit(1).abortSignal(signal),
    ]).then(([ready, result]) => ready && !result.error && Array.isArray(result.data));
    return await Promise.race([checks, deadline]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

// Concurrent health requests share a single pair of probes.
let pending;
export function productionReady() {
  if (!pool || !supabaseAdmin || !env.isSupabaseConfigured) return Promise.resolve(false);
  pending ??= probe().finally(() => { pending = undefined; });
  return pending;
}

router.get('/', async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!env.isProduction) return getHealth(req, res, next);
  // Suppress upstream error messages, environment flags and database details.
  const ready = await productionReady();
  res.status(ready ? 200 : 503).json({ success: ready, service: 'mrcas-bazaar-api' });
});

export default router;
