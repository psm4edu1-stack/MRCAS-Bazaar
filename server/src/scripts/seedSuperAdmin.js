import {apiKey,apiTransport} from '../config/apiKeys.js';
import { provisionSuperAdmin } from './provisionSuperAdmin.js';
/**
 * Secure Initial Super Admin Bootstrap CLI Script.
 *
 * Public users can NEVER self-assign admin roles via the API or Supabase Auth signup.
 * An administrator with backend server access runs this script once after setting
 * SUPABASE_* and INITIAL_SUPER_ADMIN_* variables in server/.env.
 */
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

const {
  SUPABASE_URL,
  SUPABASE_SECRET_KEY, SUPABASE_SERVICE_ROLE_KEY,
  INITIAL_SUPER_ADMIN_NAME = 'CS Department Super Admin',
  INITIAL_SUPER_ADMIN_EMAIL,
  INITIAL_SUPER_ADMIN_PASSWORD,
} = process.env;

async function bootstrapSuperAdmin() {
  const key=apiKey(SUPABASE_SECRET_KEY||SUPABASE_SERVICE_ROLE_KEY,'service_role',!SUPABASE_SECRET_KEY);
  if (!SUPABASE_URL || !key) {
    console.error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY in server/.env');
    process.exit(1);
  }

  if (!INITIAL_SUPER_ADMIN_EMAIL || !INITIAL_SUPER_ADMIN_PASSWORD || INITIAL_SUPER_ADMIN_PASSWORD.length < 12) {
    console.error(
      'INITIAL_SUPER_ADMIN_EMAIL and a strong INITIAL_SUPER_ADMIN_PASSWORD (min 12 chars) are required.'
    );
    process.exit(1);
  }

  const supabaseAdmin = createClient(SUPABASE_URL, key, {
    global:{fetch:apiTransport(key)},
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Prevent overwriting or silently adding extra super admins if one already exists
  const { data: existingSuperAdmins, error: checkError } = await supabaseAdmin
    .from('admin_users')
    .select('id, email')
    .eq('role', 'super_admin')
    .limit(1);

  if (checkError) {
    console.error('Failed checking existing admin_users:', checkError.message);
    process.exit(1);
  }

  if (existingSuperAdmins && existingSuperAdmins.length > 0) {
    console.log(
      `A super_admin already exists (${existingSuperAdmins[0].email}). Aborting bootstrap.`
    );
    process.exit(0);
  }

  try {
    await provisionSuperAdmin(supabaseAdmin, INITIAL_SUPER_ADMIN_NAME,
      INITIAL_SUPER_ADMIN_EMAIL, INITIAL_SUPER_ADMIN_PASSWORD);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  console.log(`Initial Super Admin created successfully: ${INITIAL_SUPER_ADMIN_EMAIL}`);
}

bootstrapSuperAdmin();
