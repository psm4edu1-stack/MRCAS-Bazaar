import { fileURLToPath } from 'node:url';
import { stagingAdminConfig } from './stagingAdmin.js';
import dotenv from 'dotenv';
import { z } from 'zod';

// Tests must never target a developer's configured project.
const localMarket = process.argv.includes('--marketplace') && process.env.NODE_ENV !== 'test';
const stagingAdmin = process.argv.includes('--staging-admin');
if (!localMarket && !stagingAdmin && process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });
}

const DEMO_AUTH_SECRET_PLACEHOLDER = 'mrcas-bazaar-local-demo-secret-change-in-prod';

const envSchema = z.object({
  MARKET_DATA_DIR: z.string().optional(),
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
  // Local presentations require explicit opt-in.
  ALLOW_DEMO_MODE: z.enum(['true', 'false']).optional(),
  DEMO_AUTH_SECRET: z.string().optional().default(DEMO_AUTH_SECRET_PLACEHOLDER),
});

const parsed = envSchema.safeParse(localMarket ? {
  ...stagingAdminConfig(), PORT:5052,
  MARKET_DATA_DIR:process.env.MARKET_DATA_DIR,
  CORS_ORIGIN:'http://localhost:5052,http://127.0.0.1:5052,http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174',
} : stagingAdmin ? stagingAdminConfig() : process.env.NODE_ENV === 'test' ? {
  NODE_ENV: 'test',
} : process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

const isPlaceholder = (val) =>
  !val.trim() ||
  val.includes('your-project-id') ||
  val.includes('your-supabase-');

const isSupabaseConfigured =
  !isPlaceholder(raw.SUPABASE_URL) &&
  !isPlaceholder(raw.SUPABASE_ANON_KEY) &&
  !isPlaceholder(raw.SUPABASE_SERVICE_ROLE_KEY);

const isProduction = raw.NODE_ENV === 'production';
const allowDemo = raw.NODE_ENV === 'test' || (
  !isProduction && raw.ALLOW_DEMO_MODE === 'true' &&
  [raw.SUPABASE_URL, raw.SUPABASE_ANON_KEY, raw.SUPABASE_SERVICE_ROLE_KEY].every(isPlaceholder)
);

// Production must be Supabase-backed. Demo store/auth cannot be used there.
if (!allowDemo && !isSupabaseConfigured) {
  console.error(
    'Startup blocked: incomplete Supabase configuration. Use npm run staging for read-only preview.'
  );
  process.exit(1);
}

const dataMode = isSupabaseConfigured ? 'supabase' : allowDemo ? 'demo_store' : 'unconfigured';
const authMode = isSupabaseConfigured ? 'supabase' : allowDemo ? 'demo' : 'unconfigured';

export const env = {
  ...raw,
  stagingAdmin, localMarket,
  isProduction,
  allowDemo,
  isSupabaseConfigured,
  purchasesDisabled: raw.DISABLE_PURCHASES === 'true' || (isProduction && process.env.DISABLE_PURCHASES === undefined),
  submissionsDisabled: raw.DISABLE_SUBMISSIONS === 'true' || (isProduction && process.env.DISABLE_SUBMISSIONS === undefined),
  dataMode,
  authMode,
  corsOrigins: [...(isProduction && !process.env.CORS_ORIGIN ? '' : raw.CORS_ORIGIN).split(','),process.env.RENDER_EXTERNAL_URL || ''].map((origin) => origin.trim()).filter(Boolean),
};

if (isSupabaseConfigured) {
  console.warn('[MRCAS Bazaar] Supabase catalogue enabled. JSON-only features including checkout are unavailable.');
}
