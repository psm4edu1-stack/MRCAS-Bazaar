import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../services/supabaseClient';

import { observeSession } from './observeSession';

const Auth = createContext(null);
export const useCustomerAuth = () => useContext(Auth);

export function CustomerAuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(!supabase);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    if (!supabase) return;
    return observeSession(supabase.auth, (next, problem) => {
      setError(problem);
      setSession(next);
      setReady(true);
    });
  }, []);
  const requireLogin = () => {
    if (!ready) return false;
    if (session) return true;
    navigate('/login', { state:{ from:location.pathname + location.search, restricted:true } });
    return false;
  };
  return <Auth.Provider value={{ session, ready, error, requireLogin }}>{children}</Auth.Provider>;
}

export function CustomerOnly({ children }) {
  const { session, ready, error } = useCustomerAuth();
  const location = useLocation();
  if (!ready) return <p className="p-8">Checking your session…</p>;
  if (error) return <p role="alert" className="p-8">{error}</p>;
  return session ? children : <Navigate to="/login" replace state={{ from:location.pathname + location.search, restricted:true }} />;
}
