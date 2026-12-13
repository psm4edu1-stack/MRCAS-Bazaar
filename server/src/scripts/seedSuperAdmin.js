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
  SUPABASE_SERVICE_ROLE_KEY,
  INITIAL_SUPER_ADMIN_NAME = 'CS Department Super Admin',
  INITIAL_SUPER_ADMIN_EMAIL,
  INITIAL_SUPER_ADMIN_PASSWORD,
} = process.env;

async function bootstrapSuperAdmin() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server/.env');
    process.exit(1);
  }

  if (!INITIAL_SUPER_ADMIN_EMAIL || !INITIAL_SUPER_ADMIN_PASSWORD || INITIAL_SUPER_ADMIN_PASSWORD.length < 12) {
    console.error(
      'INITIAL_SUPER_ADMIN_EMAIL and a strong INITIAL_SUPER_ADMIN_PASSWORD (min 12 chars) are required.'
    );
    process.exit(1);
  }

  const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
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

  const { data: authCreated, error: createAuthError } = await supabaseAdmin.auth.admin.createUser({
    email: INITIAL_SUPER_ADMIN_EMAIL,
    password: INITIAL_SUPER_ADMIN_PASSWORD,
    email_confirm: true,
    user_metadata: {
      full_name: INITIAL_SUPER_ADMIN_NAME,
    },
  });

  if (createAuthError || !authCreated?.user) {
    console.error('Failed creating Supabase Auth user:', createAuthError?.message);
    process.exit(1);
  }

  const { error: insertError } = await supabaseAdmin.from('admin_users').insert({
    id: authCreated.user.id,
    full_name: INITIAL_SUPER_ADMIN_NAME,
    email: INITIAL_SUPER_ADMIN_EMAIL,
    department: 'CS',
    role: 'super_admin',
    is_active: true,
  });

  if (insertError) {
    // Roll back auth user if admin_users insert fails
    await supabaseAdmin.auth.admin.deleteUser(authCreated.user.id);
    console.error('Failed creating admin_users row:', insertError.message);
    process.exit(1);
  }

  console.log(`Initial Super Admin created successfully: ${INITIAL_SUPER_ADMIN_EMAIL}`);
}

bootstrapSuperAdmin();
