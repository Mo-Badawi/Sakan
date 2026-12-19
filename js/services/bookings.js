// Booking requests and their lifecycle. All state changes go through database
// functions (request_booking / respond_booking / cancel_booking), never raw updates.
import { sb, unwrap } from '../lib/supabase.js';

const WITH_LISTING = '*, listing:listings(id, title, area, type, university_id, owner_id, photos:listing_photos(path, position))';

function withCover(b) {
  const photos = [...(b.listing?.photos ?? [])].sort((x, y) => x.position - y.position);
  return { ...b, cover_path: photos[0]?.path ?? null };
}

async function attachNames(rows, key) {
  const ids = [...new Set(rows.map((r) => r[key]))];
  if (!ids.length) return rows;
  const names = unwrap(await sb.from('public_profiles').select('id, display_name, verified').in('id', ids));
  const byId = Object.fromEntries(names.map((n) => [n.id, n]));
  return rows.map((r) => ({ ...r, party: byId[r[key]] ?? null }));
}

/** Move time-based states (expired / completed) forward before reading. */
export async function sync() {
  const { error } = await sb.rpc('sync_booking_states');
  if (error) console.warn('sync_booking_states', error.message);
}

export async function request({ listingId, checkIn, checkOut, guests, message }) {
  return unwrap(await sb.rpc('request_booking', {
    p_listing_id: listingId, p_check_in: checkIn, p_check_out: checkOut,
    p_guests: guests, p_message: message || null,
  }));
}

export async function respond(id, accept, reason) {
  return unwrap(await sb.rpc('respond_booking', { p_booking_id: id, p_accept: accept, p_reason: reason || null }));
}

export async function cancel(id, reason) {
  return unwrap(await sb.rpc('cancel_booking', { p_booking_id: id, p_reason: reason || null }));
}

/** The other party's name (+ phone once accepted). */
export async function party(id) {
  return unwrap(await sb.rpc('booking_party', { p_booking_id: id }))[0] ?? null;
}

export async function forStudent(studentId) {
  await sync();
  const rows = unwrap(await sb.from('bookings').select(WITH_LISTING)
    .eq('student_id', studentId).order('check_in', { ascending: false }));
  return rows.map(withCover);
}

export async function forOwner(ownerId) {
  await sync();
  const rows = unwrap(await sb.from('bookings').select(WITH_LISTING)
    .eq('owner_id', ownerId).order('created_at', { ascending: false }));
  return attachNames(rows.map(withCover), 'student_id');
}

export async function forListing(listingId) {
  return unwrap(await sb.from('bookings').select('id, check_in, check_out, status, student_id')
    .eq('listing_id', listingId).in('status', ['accepted', 'completed', 'requested']).order('check_in'));
}

export async function get(id) {
  await sync();
  const b = unwrap(await sb.from('bookings').select(WITH_LISTING).eq('id', id).maybeSingle());
  if (!b) return null;
  const review = unwrap(await sb.from('reviews').select('*').eq('booking_id', id).maybeSingle());
  return { ...withCover(b), review };
}

export async function all(status) {
  await sync();
  let q = sb.from('bookings').select(WITH_LISTING).order('created_at', { ascending: false }).limit(300);
  if (status) q = q.eq('status', status);
  const rows = (unwrap(await q)).map(withCover);
  return attachNames(rows, 'student_id');
}

export async function addReview({ booking, rating, comment }) {
  return unwrap(await sb.from('reviews').insert({
    booking_id: booking.id, listing_id: booking.listing_id, student_id: booking.student_id,
    rating, comment: comment || '',
  }).select().single());
}

export async function ownerStats() {
  return unwrap(await sb.rpc('owner_stats'));
}
