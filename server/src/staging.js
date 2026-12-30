import {apiTransport} from './config/apiKeys.js';
﻿import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { previewApp } from './preview.js';

// Read only this file. Never inherit credentials from the full server or shell.
const file = new URL('../.env.staging.local', import.meta.url);
let config;
try {
  config = parse(readFileSync(file));
} catch {
  console.error('Create server/.env.staging.local as described in docs/staging.md.');
  process.exit(1);
}
const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key=config.SUPABASE_ANON_KEY } = config;
if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
    !/^sb_publishable_[\w-]+$/.test(key) ||
    Object.keys(config).length!==2 || Object.keys(config).some(k => !['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','SUPABASE_ANON_KEY'].includes(k))) {
  console.error('Expected only the hosted project URL and sb_publishable_ key. Check docs/staging.md.');
  process.exit(1);
}
const db = createClient(url, key, {
  global:{fetch:apiTransport(key)},
  auth: { persistSession:false, autoRefreshToken:false, detectSessionInUrl:false },
});
previewApp(db, url).listen(5050, '127.0.0.1', () =>
  console.log('Read-only catalogue at http://127.0.0.1:5050'));
