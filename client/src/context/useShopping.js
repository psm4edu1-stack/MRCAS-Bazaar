import { loadShopping } from './loadShopping';
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../services/supabaseClient';
import { useCustomerAuth } from './CustomerAuth';
import { useToast } from './ToastContext';

const empty = { cart: [], wishlist: [] };
export default function useShopping() {
  const id = useCustomerAuth().session?.user.id;
  const { showToast } = useToast();
  const [state, setState] = useState(null);
  const [attempt, retry] = useState(0);
  const active = useRef(null);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    const identity = { id };
    active.current = identity;
    setState(null);
    if (id) {
      queue.current = queue.current.then(async () => {
        if (active.current !== identity) return;
        identity.data = await loadShopping(supabase, id, () => active.current === identity);
        if (active.current === identity) setState({ id, ...identity.data });
      }).catch(error => {
        if (active.current !== identity) return;
        setState({ id, ...empty, error: error.message });
        showToast('Could not load your shopping lists: ' + error.message, 'error');
      });
    }
    return () => { active.current = null; };
  }, [id, attempt, showToast]);

  function update(field, change) {
    const identity = active.current;
    if (!id || identity?.id !== id) return;
    if (!identity.data) {
      showToast('Shopping lists are not ready. Please try again.', 'error');
      return;
    }
    queue.current = queue.current.then(async () => {
      if (identity !== active.current || !identity.data) return;
      const next = change(identity.data[field]);
      const value = field === 'wishlist' ? [...new Set(next)] : next;
      const { data, error } = await supabase.from('customer_shopping')
        .update({ [field]: value }).eq('customer_id', id).select('cart,wishlist').single();
      if (error) throw error;
      identity.data = data;
      if (identity === active.current) setState({ id, ...data });
    }).catch(error => {
      if (identity !== active.current) return;
      // A lost response can mean the write committed. Reload before another edit.
      identity.data = null;
      setState(previous => ({ ...previous, id, error: error.message }));
      showToast(error.message, 'error');
    });
  }
  const current = id && state?.id === id ? state : null;
  return { ...(current || empty), update, shoppingLoading: Boolean(id && !current),
    shoppingError: current?.error, retryShopping: () => retry(n => n + 1) };
}
