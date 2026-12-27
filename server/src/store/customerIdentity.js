// Offline contract for Stage 9B. Not mounted by Express.
// Inject a dedicated, non-persistent server Supabase client per request.
export function customerIdentity(auth, redirect) {
  const callback = new URL(redirect);
  if (callback.protocol !== 'https:' || callback.username || callback.password ||
      callback.search || callback.hash || callback.pathname !== '/auth/callback') {
    throw new Error('Invalid configured callback');
  }
  return {
    async verifiedUser(token) {
      if (!token) return null;
      const { data, error } = await auth.getUser(token);
      const user = data?.user;
      if (error || !user?.email_confirmed_at || !user.email || !user.id) return null;
      return { id: user.id, email: user.email.trim().toLowerCase() };
    },
    async recover(email) {
      // The route must validate, rate-limit and use a fixed server-side callback.
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo: callback.href });
      if (error && error.status >= 500) throw new Error('Recovery service unavailable');
      return { accepted: true };
    }
  };
}
