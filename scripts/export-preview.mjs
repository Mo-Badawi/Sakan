// Exports the public demo data from the LOCAL database into preview/, so the app
// can be shown on GitHub Pages before a production database exists ("preview
// mode": browse only, no accounts). Uses the public key only, so it exports
// exactly what an anonymous visitor can see.
// Run after `npm run db:reset`:  node scripts/export-preview.mjs
import { createClient } from '@supabase/supabase-js';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

const API_URL = 'http://127.0.0.1:54321';
const PUBLIC_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH'; // public default key of `supabase start`
const sb = createClient(API_URL, PUBLIC_KEY, { auth: { persistSession: false } });
const must = ({ data, error }) => { if (error) throw error; return data; };

const out = new URL('../preview/', import.meta.url).pathname;
rmSync(out, { recursive: true, force: true });
mkdirSync(out + 'photos', { recursive: true });

const universities = must(await sb.from('universities').select('*').eq('active', true).order('id'));
const settings = must(await sb.from('platform_settings').select('*').single());
const cards = must(await sb.rpc('search_listings', {}));

const listings = {};
for (const card of cards) {
  const listing = must(await sb.from('listings').select('*, university:universities(*)').eq('id', card.id).single());
  const photos = must(await sb.from('listing_photos').select('*').eq('listing_id', card.id).order('position'));
  const owner = must(await sb.from('public_profiles').select('*').eq('id', listing.owner_id).maybeSingle());
  const unavailable = must(await sb.rpc('listing_unavailable', { p_listing_id: card.id }));
  const rows = must(await sb.from('reviews').select('id, rating, comment, created_at, student_id')
    .eq('listing_id', card.id).order('created_at', { ascending: false }));
  const names = rows.length
    ? must(await sb.from('public_profiles').select('id, display_name').in('id', rows.map((r) => r.student_id)))
    : [];
  const reviews = rows.map((r) => ({ ...r, author: names.find((n) => n.id === r.student_id)?.display_name || 'طالب' }));
  for (const p of photos) {
    const url = sb.storage.from('listing-photos').getPublicUrl(p.path).data.publicUrl;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`photo ${p.path}: HTTP ${res.status}`);
    writeFileSync(out + 'photos/' + p.path.replaceAll('/', '_'), Buffer.from(await res.arrayBuffer()));
  }
  listings[card.id] = { listing, photos, owner, unavailable, reviews };
}

const exportedOn = new Date().toISOString().slice(0, 10);
writeFileSync(out + 'data.json', JSON.stringify({ exportedOn, universities, settings, cards, listings }));
console.log(`Preview data: ${cards.length} listings, exported ${exportedOn}.`);
