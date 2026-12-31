import {X509Certificate} from 'node:crypto';
import {resolveKeys} from './apiKeys.js';
import { fileURLToPath } from 'node:url';
import { stagingAdminConfig } from './stagingAdmin.js';
import dotenv from 'dotenv';
import { z } from 'zod';

// Tests must never target a developer's configured project.
const localMarket = process.argv.includes('--marketplace') && process.env.NODE_ENV !== 'test';
const stagingAdmin = process.argv.includes('--staging-admin');
function blocked(reason) {
  console.error('Startup blocked: ' + reason);
  process.exit(1);
}
if (process.env.RENDER === 'true' && process.env.NODE_ENV !== 'production') {
  blocked('Render requires production mode.');
}
if (process.env.NODE_ENV === 'production' && (localMarket || stagingAdmin)) {
  blocked('Local modes are unavailable in production.');
}
if (!localMarket && !stagingAdmin && !['test', 'production'].includes(process.env.NODE_ENV)) {
  dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });
}

const DEMO_AUTH_SECRET_PLACEHOLDER = 'mrcas-bazaar-local-demo-secret-change-in-prod';

const envSchema = z.object({
  MARKET_DATA_DIR: z.string().optional(),
  PRODUCT_IMAGE_MB: z.coerce.number().int().min(1).max(20).default(8),
  PORT: z.coerce.number().int().positive().max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174'),
  SUPABASE_URL: z.string().optional().default(''),
  SUPABASE_PUBLISHABLE_KEY:z.string().optional(),
  SUPABASE_SECRET_KEY:z.string().optional(),
  SUPABASE_ANON_KEY: z.string().optional().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
  PAYMENT_MODE: z.enum(['cod', 'upi_manual', 'gateway']).default('cod'),
  WHATSAPP_NUMBER: z.string().optional().default(''),
  DISABLE_PURCHASES: z.enum(['true', 'false']).default('false'),
  DISABLE_SUBMISSIONS: z.enum(['true', 'false']).default('false'),
  // Local presentations require explicit opt-in.
  ALLOW_DEMO_MODE: z.enum(['true', 'false']).optional(),
  DEMO_AUTH_SECRET: z.string().optional().default(DEMO_AUTH_SECRET_PLACEHOLDER),
});

if (process.argv.includes('--isolated-dev')) {
  if (process.env.NODE_ENV !== 'development' || localMarket || stagingAdmin || process.env.RENDER === 'true')
    blocked('Isolated startup requires local development mode.');
  Object.assign(process.env, {
    PORT:'5080', DISABLE_PURCHASES:'true', DISABLE_SUBMISSIONS:'true',
    CORS_ORIGIN:'http://127.0.0.1:5183,http://127.0.0.1:5184',
    MARKET_POSTGRES:'false', MARKET_DATA_DIR:fileURLToPath(new URL('../../data/isolated-dev/',import.meta.url)),
    COD_CHECKOUT_ENABLED:'false', CUSTOMER_OTP_ENABLED:'false',
    RESET_TEST_ENABLED:'false', RAZORPAY_TEST_ENABLED:'false',
  });
}

const parsed = envSchema.safeParse(localMarket ? {
  ...stagingAdminConfig(), PORT:5052,
  MARKET_DATA_DIR:process.env.MARKET_DATA_DIR,
  CORS_ORIGIN:'http://localhost:5052,http://127.0.0.1:5052,http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174',
} : stagingAdmin ? stagingAdminConfig() : process.env.NODE_ENV === 'test' ? {
  NODE_ENV: 'test',
} : process.env);

if (!parsed.success) {
  blocked('Invalid settings: ' + Object.keys(parsed.error.flatten().fieldErrors).join(', '));
}

const raw = parsed.data;

const isPlaceholder = (val) =>
  !val.trim() ||
  val.includes('your-project-id') ||
  val.includes('your-supabase-');

const configured=[raw.SUPABASE_PUBLISHABLE_KEY,raw.SUPABASE_SECRET_KEY,
  raw.SUPABASE_ANON_KEY,raw.SUPABASE_SERVICE_ROLE_KEY].some(v=>v&&!isPlaceholder(v));
if(configured){
  try{Object.assign(raw,resolveKeys(raw))}
  catch{blocked('Invalid or ambiguous Supabase API key configuration.')}
}
delete raw.SUPABASE_ANON_KEY;
delete raw.SUPABASE_SERVICE_ROLE_KEY;
const isSupabaseConfigured=configured && !isPlaceholder(raw.SUPABASE_URL);

const isProduction = raw.NODE_ENV === 'production';
const corsOrigins = [...raw.CORS_ORIGIN.split(','), ...(process.env.RENDER_EXTERNAL_URL ? [process.env.RENDER_EXTERNAL_URL] : [])]
  .map(origin => origin.trim());

function secureOrigin(value) {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && url.origin === value && !url.hostname.includes('*');
}

if (isProduction) {
  // No file-backed storage or opt-in features on the initial hosted release.
  delete raw.MARKET_DATA_DIR;
  const required = {
    MARKET_POSTGRES: 'true', DISABLE_PURCHASES: 'true', DISABLE_SUBMISSIONS: 'true',
    ALLOW_DEMO_MODE: 'false',
    RESET_TEST_ENABLED: 'false', PRIVATE_PHOTOS_ENABLED: 'false',
  };
  for (const [name, expected] of Object.entries(required)) {
    if (process.env[name] !== expected) blocked('Missing or unsafe ' + name);
  }
  if (!/^\d+$/.test(process.env.PORT || '')) blocked('Invalid PORT.');
  if (!process.env.CORS_ORIGIN || !corsOrigins.every(secureOrigin)) blocked('Invalid HTTPS origin list.');
  if (!secureOrigin(raw.SUPABASE_URL)) blocked('Invalid Supabase settings.');
  if (raw.PAYMENT_MODE!=='cod' || process.env.COD_CHECKOUT_ENABLED!=='false' ||
      process.env.ALLOW_COD_CANCELLATION!==undefined) blocked('Invalid COD release settings.');

  if(process.env.MRCAS_VPS_PEER==='true'){
    if(process.env.RENDER==='true'||process.env.MARKET_DATABASE_URL||process.env.PORT!=='5050'||
       process.env.CORS_ORIGIN.includes('<'))blocked('Invalid VPS configuration.');
  }else{
    // Validate before importing postgres.js so malformed URLs never reach error logs.
    const connection = process.env.MARKET_DATABASE_URL;
    if (!connection || !URL.canParse(connection) || /[?#\s\\]/.test(connection)) blocked('Invalid MARKET_DATABASE_URL.');
    const db = new URL(connection);
    if (!['postgres:', 'postgresql:'].includes(db.protocol) || !db.hostname || !db.username ||
        !db.password || !/^\/[^/]+$/.test(db.pathname) || db.port === '0') blocked('Invalid MARKET_DATABASE_URL.');
    let login;
    try {
      login = decodeURIComponent(db.username);
      decodeURIComponent(db.password);
    } catch {
      blocked('Invalid credential encoding in MARKET_DATABASE_URL.');
    }
    const [role, suffix, ...extra] = login.split('.');
    if (!role || /[\s\x00]/.test(login) ||
        /^(postgres|supabase_admin|service_role|anon|authenticated)$/i.test(role)) {
      blocked('Invalid runtime login in MARKET_DATABASE_URL.');
    }
    if (/\.pooler\.supabase\.com\.?$/i.test(db.hostname)) {
      // A shared session pooler routes by login suffix. The backup role is never an API account.
      try{
        const pem=process.env.MARKET_CA_PEM?.replace(/\\n/g,'\n');
        if(!pem || pem.includes('PRIVATE KEY') || !new X509Certificate(pem).ca)throw Error();
      }catch{blocked('Invalid MARKET_CA_PEM.')}
      const project = /^https:\/\/([a-z0-9]{20})\.supabase\.co$/.exec(raw.SUPABASE_URL)?.[1];
      if (!project || suffix !== project || extra.length ||
          db.port !== '5432' || db.pathname !== '/postgres' || db.hostname.endsWith('.')) {
        blocked('Invalid Supabase session pooler settings in MARKET_DATABASE_URL.');
      }
    }
  }
}
const allowDemo = raw.NODE_ENV === 'test' || (
  !isProduction && raw.ALLOW_DEMO_MODE === 'true' &&
  !configured && isPlaceholder(raw.SUPABASE_URL)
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
  isolatedDev:process.argv.includes('--isolated-dev'),
  stagingAdmin, localMarket,
  isProduction,
  vpsPeer:isProduction && process.env.MRCAS_VPS_PEER==='true',
  allowDemo,
  isSupabaseConfigured,
  purchasesDisabled: raw.DISABLE_PURCHASES === 'true' || (isProduction && process.env.DISABLE_PURCHASES === undefined),
  submissionsDisabled: raw.DISABLE_SUBMISSIONS === 'true' || (isProduction && process.env.DISABLE_SUBMISSIONS === undefined),
  dataMode,
  authMode,
  corsOrigins: corsOrigins.filter(Boolean),
  whatsappNumber: process.env.WHATSAPP_ORDERING_APPROVED==='true' && /^[1-9]\d{7,14}$/.test(String(raw.WHATSAPP_NUMBER || '').trim().replace(/^\+/, '')) ? String(raw.WHATSAPP_NUMBER || '').trim().replace(/^\+/, '') : '',
};

if (isSupabaseConfigured) {
  console.warn('[MRCAS Bazaar] Supabase catalogue enabled. Database-backed COD checkout requires COD_CHECKOUT_ENABLED and approved delivery policy.');
}
