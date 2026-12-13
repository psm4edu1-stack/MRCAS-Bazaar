import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  PAYMENT_MODE: z.enum(['upi_manual', 'gateway']).default('upi_manual'),
  DEMO_AUTH_SECRET: z
    .string()
    .optional()
    .default('mrcas-bazaar-local-demo-secret-change-in-prod'),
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

export const env = {
  ...raw,
  corsOrigins: raw.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean),
  isSupabaseConfigured:
    !isPlaceholder(raw.SUPABASE_URL) &&
    !isPlaceholder(raw.SUPABASE_ANON_KEY) &&
    !isPlaceholder(raw.SUPABASE_SERVICE_ROLE_KEY),
};
