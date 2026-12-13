import { env } from '../config/env.js';
import { checkDatabaseConnection } from '../config/supabase.js';

export async function getHealth(req, res, next) {
  try {
    const database = await checkDatabaseConnection();
    const isDegraded = database.configured && database.status === 'error';

    res.status(isDegraded ? 503 : 200).json({
      success: !isDegraded,
      service: 'mrcas-bazaar-api',
      environment: env.NODE_ENV,
      paymentMode: env.PAYMENT_MODE,
      dataMode: env.isSupabaseConfigured ? 'supabase' : 'demo_store',
      isDemoOnly: !env.isSupabaseConfigured,
      timestamp: new Date().toISOString(),
      database,
    });
  } catch (err) {
    next(err);
  }
}
