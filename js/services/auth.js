// Accounts & profiles. Only js/services/* talk to Supabase directly.
import { sb, unwrap } from '../lib/supabase.js';
import { reloadProfile } from '../lib/session.js';
import { config, isPreview } from '../config.js';
import { refuse } from './preview.js';

const appUrl = () => location.origin + location.pathname;

export async function signUp({ email, password, full_name, phone, role, university_id }) {
  if (isPreview) refuse();
  const data = unwrap(await sb.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: appUrl(),
      data: { full_name, phone, role, university_id: university_id || null },
    },
  }));
  // With email confirmation on (production), there is no session until the link is clicked.
  return { needsConfirmation: !data.session };
}

export async function signIn(email, password) {
  if (isPreview) refuse();
  unwrap(await sb.auth.signInWithPassword({ email, password }));
}

// ---------------------------------------------------------------- Google
// The button only shows once Google is switched on in Supabase (Auth → Providers).
let googleState = null;
export function googleEnabled() {
  if (isPreview) return Promise.resolve(false);
  googleState ??= fetch(`${config.supabaseUrl}/auth/v1/settings`, { headers: { apikey: config.supabaseKey } })
    .then((r) => (r.ok ? r.json() : {}))
    .then((s) => !!s.external?.google)
    .catch(() => false);
  return googleState;
}

const INTENT_KEY = 'sakan.oauth';

/** Leave for Google's sign-in page. `role` and `next` are remembered for the way back. */
export async function signInWithGoogle({ role = null, next = null } = {}) {
  if (isPreview) refuse();
  localStorage.setItem(INTENT_KEY, JSON.stringify({ role, next, at: Date.now() }));
  unwrap(await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: appUrl(), queryParams: { prompt: 'select_account' } },
  }));
}

/** After returning from Google: the remembered intent (or null) and any error. Clears both. */
export function takeOAuthReturn() {
  const q = new URLSearchParams(location.search);
  const error = q.get('error_description') || q.get('error');
  let intent = null;
  try { intent = JSON.parse(localStorage.getItem(INTENT_KEY) || 'null'); } catch { /* ignore */ }
  if (intent && Date.now() - intent.at > 30 * 60 * 1000) intent = null; // stale
  localStorage.removeItem(INTENT_KEY);
  if (q.has('code') || error) history.replaceState(null, '', location.pathname + location.hash);
  return { intent, error };
}

export async function signOut() {
  await sb.auth.signOut();
}

export async function sendPasswordReset(email) {
  if (isPreview) refuse();
  unwrap(await sb.auth.resetPasswordForEmail(email, { redirectTo: appUrl() }));
}

export async function updatePassword(password) {
  unwrap(await sb.auth.updateUser({ password }));
}

export async function updateProfile(id, patch) {
  const row = unwrap(await sb.from('profiles').update(patch).eq('id', id).select().single());
  await reloadProfile();
  return row;
}

export async function becomeOwner(id) {
  return updateProfile(id, { role: 'owner' });
}
