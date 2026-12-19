// Current user + profile, kept in sync with Supabase auth events.
import { sb } from './supabase.js';

const state = { user: null, profile: null, ready: false };
const listeners = new Set();

export const session = {
  get user() { return state.user; },
  get profile() { return state.profile; },
  get role() { return state.profile?.role ?? null; },
  get signedIn() { return !!state.user; },
  is(...roles) { return roles.includes(state.profile?.role); },
};

export const onSessionChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (event) => listeners.forEach((fn) => fn(session, event));

async function loadProfile(user) {
  if (!user) return null;
  const { data, error } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (error) console.error(error);
  return data;
}

export async function reloadProfile() {
  state.profile = await loadProfile(state.user);
  emit('PROFILE_UPDATED');
  return state.profile;
}

export async function initSession() {
  // Subscribe BEFORE reading the session: when the page opens from an email link
  // (password recovery / confirmation), supabase-js exchanges the ?code= during
  // initialisation and emits PASSWORD_RECOVERY then. A late subscriber misses it.
  let recovery = false;
  sb.auth.onAuthStateChange((event, s) => {
    if (event === 'PASSWORD_RECOVERY') recovery = true;
    if (!state.ready) return; // initial state is loaded below
    const uid = s?.user?.id ?? null;
    if (event === 'TOKEN_REFRESHED' && uid === state.user?.id) return;
    // Defer: Supabase recommends not awaiting other calls inside this callback.
    setTimeout(async () => {
      const changed = uid !== (state.user?.id ?? null);
      state.user = s?.user ?? null;
      if (changed || event === 'USER_UPDATED' || event === 'SIGNED_IN') state.profile = await loadProfile(state.user);
      emit(event);
    }, 0);
  });

  const { data } = await sb.auth.getSession();
  state.user = data.session?.user ?? null;
  state.profile = await loadProfile(state.user);
  state.ready = true;
  return { session, recovery };
}
