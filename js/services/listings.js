// Listings, photos, availability and reviews.
import { sb, unwrap } from '../lib/supabase.js';
import { config, isPreview } from '../config.js';
import * as preview from './preview.js';
import { resizeImage } from '../lib/image.js';
import { t } from '../lib/i18n.js';

const LISTING_FIELDS = [
  'title', 'description', 'type', 'gender', 'university_id', 'area', 'distance_m', 'capacity',
  'price_night', 'price_week', 'min_nights', 'amenities', 'rules',
  'title_en', 'area_en', 'description_en', 'rules_en',
];

export function photoUrl(path) {
  if (!path) return null;
  // Sample listings use pictures shipped with the app (assets/demo/).
  if (path.startsWith('demo/')) return new URL(`assets/demo/${path.split('/').pop()}`, location.href).href;
  if (isPreview) return preview.photoUrl(path);
  return sb.storage.from(config.photoBucket).getPublicUrl(path).data.publicUrl;
}

// ---------------------------------------------------------------- browse
export async function search(f = {}) {
  const args = {
    p_university_id: f.uni ? Number(f.uni) : null,
    p_check_in: f.in || null,
    p_check_out: f.out || null,
    p_gender: f.gender || null,
    p_type: f.type || null,
    p_min_price: f.min ? Number(f.min) : null,
    p_max_price: f.max ? Number(f.max) : null,
    p_amenities: f.amenities?.length ? f.amenities : null,
    p_query: f.q || null,
    p_sort: f.sort || 'recommended',
  };
  if (isPreview) return preview.search(args);
  return unwrap(await sb.rpc('search_listings', args).limit(60));
}

/** Full listing for the detail page. Returns null when not visible to the caller. */
export async function getListing(id) {
  if (isPreview) return preview.listing(id);
  const listing = unwrap(await sb.from('listings').select('*, university:universities(*)').eq('id', id).maybeSingle());
  if (!listing) return null;
  const [photos, owner] = await Promise.all([
    getPhotos(id),
    sb.from('public_profiles').select('*').eq('id', listing.owner_id).maybeSingle().then(unwrap),
  ]);
  return { ...listing, photos, owner };
}

export async function getUnavailable(id) {
  if (isPreview) return preview.unavailable(id);
  return unwrap(await sb.rpc('listing_unavailable', { p_listing_id: id }));
}

export async function getReviews(listingId) {
  if (isPreview) return preview.reviews(listingId);
  const rows = unwrap(await sb.from('reviews').select('id, rating, comment, created_at, student_id')
    .eq('listing_id', listingId).order('created_at', { ascending: false }).limit(50));
  if (!rows.length) return [];
  const ids = [...new Set(rows.map((r) => r.student_id))];
  const names = unwrap(await sb.from('public_profiles').select('id, display_name').in('id', ids));
  const byId = Object.fromEntries(names.map((n) => [n.id, n.display_name]));
  return rows.map((r) => ({ ...r, author: byId[r.student_id] || t('طالب', 'Student') }));
}

// ---------------------------------------------------------------- owner
export async function getMyListings(ownerId) {
  return unwrap(await sb.from('listing_cards').select('*').eq('owner_id', ownerId).order('created_at', { ascending: false }));
}

export async function getListingForEdit(id) {
  const listing = unwrap(await sb.from('listings').select('*').eq('id', id).maybeSingle());
  if (!listing) return null;
  return { ...listing, photos: await getPhotos(id) };
}

function pick(data) {
  const out = {};
  for (const k of LISTING_FIELDS) if (k in data) out[k] = data[k];
  return out;
}

// Until migration 20261224000100 is applied the English columns don't exist:
// save without them instead of failing.
async function saveListing(run, data) {
  const res = await run(pick(data));
  if (res.error && /_en\b|column/i.test(res.error.message || '')) {
    const v1 = pick(data);
    for (const k of Object.keys(v1)) if (k.endsWith('_en')) delete v1[k];
    return unwrap(await run(v1));
  }
  return unwrap(res);
}

export async function createListing(ownerId, data, status = 'draft') {
  return saveListing((row) => sb.from('listings').insert({ ...row, owner_id: ownerId, status }).select().single(), data);
}

export async function updateListing(id, data) {
  return saveListing((row) => sb.from('listings').update(row).eq('id', id).select().single(), data);
}

export async function setStatus(id, status, extra = {}) {
  return unwrap(await sb.from('listings').update({ status, ...extra }).eq('id', id).select().single());
}

export async function deleteListing(listing) {
  const photos = await getPhotos(listing.id);
  if (photos.length) await sb.storage.from(config.photoBucket).remove(photos.map((p) => p.path));
  unwrap(await sb.from('listings').delete().eq('id', listing.id));
}

// ---------------------------------------------------------------- photos
export async function getPhotos(listingId) {
  return unwrap(await sb.from('listing_photos').select('*').eq('listing_id', listingId)
    .order('position').order('created_at'));
}

/** Resize, upload to {owner_id}/{listing_id}/..., and register the photo row. */
export async function uploadPhoto(listing, file, position) {
  const blob = await resizeImage(file);
  const path = `${listing.owner_id}/${listing.id}/${crypto.randomUUID()}.jpg`;
  unwrap(await sb.storage.from(config.photoBucket).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }));
  try {
    return unwrap(await sb.from('listing_photos').insert({ listing_id: listing.id, path, position }).select().single());
  } catch (e) {
    await sb.storage.from(config.photoBucket).remove([path]);
    throw e;
  }
}

export async function deletePhoto(photo) {
  unwrap(await sb.from('listing_photos').delete().eq('id', photo.id));
  await sb.storage.from(config.photoBucket).remove([photo.path]);
}

/** Persist a new order: array of photo ids, first = cover. */
export async function reorderPhotos(ids) {
  await Promise.all(ids.map((id, i) => sb.from('listing_photos').update({ position: i }).eq('id', id).then(unwrap)));
}

// ---------------------------------------------------------------- availability blocks
export async function getBlocks(listingId) {
  return unwrap(await sb.from('availability_blocks').select('*').eq('listing_id', listingId).order('start_date'));
}

export async function addBlock(listingId, start, end, note) {
  return unwrap(await sb.from('availability_blocks')
    .insert({ listing_id: listingId, start_date: start, end_date: end, note: note || null }).select().single());
}

export async function removeBlock(id) {
  unwrap(await sb.from('availability_blocks').delete().eq('id', id));
}

// ---------------------------------------------------------------- admin moderation
export async function adminListings(status) {
  let q = sb.from('listing_cards').select('*').order('updated_at', { ascending: status === 'pending' });
  if (status) q = q.eq('status', status);
  return unwrap(await q.limit(200));
}

export async function adminStatusCounts() {
  const rows = unwrap(await sb.from('listings').select('status'));
  return rows.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {});
}

export const approve = (id) => setStatus(id, 'published');
export const reject = (id, reason) => setStatus(id, 'rejected', { rejection_reason: reason });
