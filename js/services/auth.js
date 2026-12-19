// Accounts & profiles. Only js/services/* talk to Supabase directly.
import { sb, unwrap } from '../lib/supabase.js';
import { reloadProfile } from '../lib/session.js';
import { isPreview } from '../config.js';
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
