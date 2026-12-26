import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const DEMO_AUTH_SECRET_PLACEHOLDER = 'mrcas-bazaar-local-demo-secret-change-in-prod';

const envSchema = z.object({
  PRODUCT_IMAGE_MB: z.coerce.number().int().min(1).max(20).default(8),
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  PAYMENT_MODE: z.enum(['upi_manual', 'gateway']).default('upi_manual'),
  DISABLE_PURCHASES: z.enum(['true', 'false']).default('false'),
  DISABLE_SUBMISSIONS: z.enum(['true', 'false']).default('false'),
  // Presentation/demo store is strictly opt-out in development/test and is
  // NEVER allowed in production, regardless of this value.
  ALLOW_DEMO_MODE: z.enum(['true', 'false']).optional(),
  DEMO_AUTH_SECRET: z.string().optional().default(DEMO_AUTH_SECRET_PLACEHOLDER),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

const isPlaceholder = (val) =>
  !val ||
  val.includes('your-project-id') ||
  val.includes('your-supabase-');

const isSupabaseConfigured =
  !isPlaceholder(raw.SUPABASE_URL) &&
  !isPlaceholder(raw.SUPABASE_ANON_KEY) &&
  !isPlaceholder(raw.SUPABASE_SERVICE_ROLE_KEY);

const isProduction = raw.NODE_ENV === 'production';
const allowDemo = !isProduction && raw.ALLOW_DEMO_MODE !== 'false';

// Production must be Supabase-backed. Demo store/auth cannot be used there.
if (isProduction && !isSupabaseConfigured) {
  console.error(
    'Production startup blocked: SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY ' +
      'are required. The demo store and demo authentication are disabled in production.'
  );
  process.exit(1);
}

const dataMode = isSupabaseConfigured ? 'supabase' : allowDemo ? 'demo_store' : 'unconfigured';
const authMode = isSupabaseConfigured ? 'supabase' : allowDemo ? 'demo' : 'unconfigured';

export const env = {
  ...raw,
  isProduction,
  allowDemo,
  isSupabaseConfigured,
  purchasesDisabled: raw.DISABLE_PURCHASES === 'true',
  submissionsDisabled: raw.DISABLE_SUBMISSIONS === 'true',
  dataMode,
  authMode,
  corsOrigins: raw.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean),
};

// Honest runtime signal: Supabase Auth may be configured while the non-catalogue order
// data layer is still the development demo store. This is not production-ready.
if (isSupabaseConfigured && dataMode === 'supabase') {
  console.warn(
    '[MRCAS Bazaar] Supabase Auth and catalogue configured, but non-catalogue order persistence still uses ' +
      'the development demo store. A Supabase data-layer migration is required before production use.'
  );
}
