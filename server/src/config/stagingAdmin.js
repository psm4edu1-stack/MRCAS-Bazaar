import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';

// Read the same project as the public preview, without loading the production .env.
export function stagingAdminConfig() {
  let project, secret;
  try {
    project = parse(readFileSync(new URL('../../.env.staging.local', import.meta.url)));
    secret = parse(readFileSync(new URL('../../.env.staging-admin.local', import.meta.url)));
  } catch {
    throw Error('Staging admin needs server/.env.staging.local and server/.env.staging-admin.local. See docs/publishing.md.');
  }
  const { SUPABASE_URL } = project;
  const publishable=project.SUPABASE_PUBLISHABLE_KEY||project.SUPABASE_ANON_KEY;
  const key = secret.SUPABASE_SECRET_KEY||secret.SUPABASE_SERVICE_ROLE_KEY;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(SUPABASE_URL) ||
      !/^sb_publishable_[\w-]+$/.test(publishable) || Object.keys(project).length!==2 ||
      !/^sb_secret_[\w-]+$/.test(key) || Object.keys(secret).length !== 1) {
    throw Error('Use the staging project URL and publishable key, with only its sb_secret_ key in the separate admin file.');
  }
  return { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY:publishable, SUPABASE_SECRET_KEY:key,
    PORT:5051, NODE_ENV:'development', ALLOW_DEMO_MODE:'false',
    CORS_ORIGIN:'http://localhost:5175,http://127.0.0.1:5175' };
}
