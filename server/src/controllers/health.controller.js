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
      dataMode: env.dataMode,
      authMode: env.authMode,
      allowDemo: env.allowDemo,
      isDemoOnly: !env.isSupabaseConfigured && env.allowDemo,
      timestamp: new Date().toISOString(),
      database,
    });
  } catch (err) {
    next(err);
  }
}
