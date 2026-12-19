// Reference data: universities and platform settings (cached per page load).
import { sb, unwrap } from '../lib/supabase.js';
import { isPreview } from '../config.js';
import * as preview from './preview.js';

let universities = null;
let settings = null;

export async function getUniversities() {
  if (isPreview) return preview.universities();
  if (!universities) {
    universities = unwrap(await sb.from('universities').select('*').eq('active', true).order('id'));
  }
  return universities;
}

export async function getUniversity(id) {
  return (await getUniversities()).find((u) => u.id === Number(id)) ?? null;
}

export async function getSettings({ fresh = false } = {}) {
  if (isPreview) return preview.settings();
  if (!settings || fresh) settings = unwrap(await sb.from('platform_settings').select('*').single());
  return settings;
}

export async function updateSettings(patch) {
  if (isPreview) preview.refuse();
  settings = unwrap(await sb.from('platform_settings').update(patch).eq('id', true).select().single());
  return settings;
}
