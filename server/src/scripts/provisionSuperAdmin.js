export async function provisionSuperAdmin(supabaseAdmin, name, email, password) {
  const { data: authCreated, error: createAuthError } = await supabaseAdmin.auth.admin.createUser({
    email: email,
    password: password,
    email_confirm: true,
    user_metadata: {
      full_name: name,
    },
  });

  if (createAuthError || !authCreated?.user?.id) {
    throw new Error('Auth creation failed. No existing identity was removed.');
  }

  const id = authCreated.user.id;
  try {
    const { error } = await supabaseAdmin.from('admin_users').insert({
      id, full_name: name, email, department: 'CS', role: 'super_admin', is_active: true,
    });
    if (error) throw error;
  } catch {
    try {
      const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
      if (error) throw error;
    } catch {
      throw new Error('Admin insert failed. Auth cleanup unconfirmed. Reconcile manually before retrying.');
    }
    throw new Error('Admin insert failed. Newly created Auth user removed.');
  }
}
