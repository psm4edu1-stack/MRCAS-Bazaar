export function observeSession(auth, publish) {
  let active = true;
  let receivedEvent = false;
  const { data } = auth.onAuthStateChange((_event, session) => {
    receivedEvent = true;
    if (active) publish(session, null);
  });
  async function restore() {
    try {
      const { data, error } = await auth.getSession();
      if (error) throw error;
      if (active && !receivedEvent) publish(data.session, null);
    } catch {
      if (active && !receivedEvent) publish(null, 'Could not restore your session. Please reload and try again.');
    }
  }
  restore();
  return () => {
    active = false;
    data.subscription.unsubscribe();
  };
}
