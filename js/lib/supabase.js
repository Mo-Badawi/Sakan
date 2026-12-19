// The single Supabase client. Only files in js/services/ should import it:
// pages and UI components go through the services (the "DataService" rule).
import { config } from '../config.js';

if (!window.supabase?.createClient) {
  throw new Error('supabase-js failed to load (js/vendor/supabase.js)');
}

export const sb = window.supabase.createClient(config.supabaseUrl, config.supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    // PKCE puts ?code= in the query string, which keeps the #/hash routes free.
    flowType: 'pkce',
  },
});

/** Unwrap a Supabase response: return data or throw the error. */
export function unwrap({ data, error }) {
  if (error) throw error;
  return data;
}
