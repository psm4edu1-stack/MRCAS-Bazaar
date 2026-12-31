import {apiTransport} from './apiKeys.js';
import { createClient } from '@supabase/supabase-js';
import { env } from './env.js';

const clientOptions = key=>({
  global:{fetch:apiTransport(key)},
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

/**
 * Service-role Supabase client — strictly backend-only.
 * Only invoked after Express verifies caller identity/RBAC or for controlled server-side workflows.
 */
export const supabaseAdmin = env.isSupabaseConfigured
  ? createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, clientOptions(env.SUPABASE_SECRET_KEY))
  : null;

// Never share a refresh lock or signed-in SDK state across administrators.
export function isolatedAdminAuth() {
  return createClient(env.SUPABASE_URL,env.SUPABASE_PUBLISHABLE_KEY,clientOptions(env.SUPABASE_PUBLISHABLE_KEY)).auth;
}

export const supabasePublic = env.isSupabaseConfigured
  ? createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, clientOptions(env.SUPABASE_PUBLISHABLE_KEY))
  : null;

/**
 * Verifies live connectivity against Supabase PostgreSQL without masking failures.
 */
export async function checkDatabaseConnection() {
  if (!supabaseAdmin) {
    return {
      configured: false,
      status: 'not_configured',
      message: 'Supabase environment variables are not configured yet.',
    };
  }

  const startedAt = Date.now();
  const { error } = await supabaseAdmin.from('categories').select('id').limit(1);
  const latencyMs = Date.now() - startedAt;

  if (error) {
    return {
      configured: true,
      status: 'error',
      latencyMs,
      message: 'Catalogue connection failed.',
    };
  }

  return {
    configured: true,
    status: 'connected',
    latencyMs,
  };
}
