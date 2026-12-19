// Reference data: universities and platform settings (cached per page load).
import { sb, unwrap } from '../lib/supabase.js';

let universities = null;
let settings = null;

export async function getUniversities() {
  if (!universities) {
    universities = unwrap(await sb.from('universities').select('*').eq('active', true).order('id'));
  }
  return universities;
}

export async function getUniversity(id) {
  return (await getUniversities()).find((u) => u.id === Number(id)) ?? null;
}

export async function getSettings({ fresh = false } = {}) {
  if (!settings || fresh) settings = unwrap(await sb.from('platform_settings').select('*').single());
  return settings;
}

export async function updateSettings(patch) {
  settings = unwrap(await sb.from('platform_settings').update(patch).eq('id', true).select().single());
  return settings;
}
