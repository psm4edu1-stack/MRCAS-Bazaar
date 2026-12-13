import { API_URL } from '../config/constants';
import { supabase } from './supabaseClient';

/**
 * Normalizes API requests to the Express backend and automatically attaches
 * the active admin Supabase JWT when available.
 */
export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers.set('Authorization', `Bearer ${session.access_token}`);
    }
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(payload.message || `Request failed with status ${response.status}`);
    error.status = response.status;
    error.details = payload.details || null;
    throw error;
  }

  return payload;
}

export function getHealthStatus() {
  return apiRequest('/health');
}
