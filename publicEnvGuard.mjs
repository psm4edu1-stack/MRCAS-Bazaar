// Run before either Vite app serves code or emits a browser bundle.
export const publicEnvGuard = {
  name: 'reject-private-supabase-keys',
  configResolved({ env }) {
    for (const [name, value] of Object.entries(env)) {
      if (!name.startsWith('VITE_')) continue;
      let role;
      try {
        role = JSON.parse(Buffer.from(value.split('.')[1], 'base64url').toString()).role;
      } catch {
        // Most settings are not legacy JWT keys.
      }
      if (/SERVICE_ROLE|SUPABASE_SECRET/i.test(name) || value.includes('sb_secret_') || role === 'service_role') {
        throw Error('Remove private credentials from ' + name + ' before running Vite.');
      }
    }
  },
};
