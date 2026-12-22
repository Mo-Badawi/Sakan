// Preview mode: used when js/config.js has no production database yet (e.g. the
// first GitHub Pages deploy). Serves the demo data exported to preview/ by
// scripts/export-preview.mjs. Browsing works; accounts and bookings do not.

const DAY = 86400000;
let data = null;
let shift = 0; // days between the export and today, so demo bookings stay in the future

async function load() {
  if (!data) {
    const res = await fetch('preview/data.json');
    if (!res.ok) throw new Error('failed to fetch preview data');
    data = await res.json();
    shift = Math.max(0, Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(data.exportedOn)) / DAY));
  }
  return data;
}

const shiftDate = (d) => new Date(Date.parse(d) + shift * DAY).toISOString().slice(0, 10);
const overlaps = (a, b, inn, out) => a < out && inn < b;

export const photoUrl = (path) => (path ? `preview/photos/${path.replaceAll('/', '_')}` : null);
export const universities = async () => (await load()).universities;
export const settings = async () => (await load()).settings;

export async function unavailable(id) {
  const l = (await load()).listings[id];
  return (l?.unavailable ?? []).map((u) => ({ ...u, start_date: shiftDate(u.start_date), end_date: shiftDate(u.end_date) }));
}

export async function listing(id) {
  const l = (await load()).listings[id];
  return l ? { ...l.listing, photos: l.photos, owner: l.owner } : null;
}

export const reviews = async (id) => (await load()).listings[id]?.reviews ?? [];

/** Client-side copy of public.search_listings (supabase/migrations/*_logic.sql). */
export async function search(a) {
  const { cards } = await load();
  const q = (a.p_query || '').trim();
  const checkDates = a.p_check_in && a.p_check_out && a.p_check_out > a.p_check_in;
  const rows = [];
  for (const c of cards) {
    if (a.p_university_id && c.university_id !== a.p_university_id) continue;
    if (a.p_gender && c.gender !== a.p_gender && c.gender !== 'any') continue;
    if (a.p_type && c.type !== a.p_type) continue;
    if (a.p_min_price != null && c.price_night < a.p_min_price) continue;
    if (a.p_max_price != null && c.price_night > a.p_max_price) continue;
    if (a.p_amenities && !a.p_amenities.every((x) => c.amenities.includes(x))) continue;
    if (q && ![c.title, c.area, c.city, c.city_en].some((s) => s?.toLowerCase().includes(q.toLowerCase()))) continue;
    if (checkDates && (await unavailable(c.id)).some((u) => overlaps(u.start_date, u.end_date, a.p_check_in, a.p_check_out))) continue;
    rows.push(c);
  }
  const by = {
    price_asc: (x, y) => x.price_night - y.price_night,
    price_desc: (x, y) => y.price_night - x.price_night,
    distance: (x, y) => (x.distance_m ?? Infinity) - (y.distance_m ?? Infinity),
    rating: (x, y) => (y.rating_avg ?? -1) - (x.rating_avg ?? -1),
    newest: (x, y) => y.created_at.localeCompare(x.created_at),
  }[a.p_sort];
  const recommended = (x, y) => (y.owner_verified - x.owner_verified) || (y.rating_avg - x.rating_avg)
    || (y.rating_count - x.rating_count) || y.created_at.localeCompare(x.created_at);
  return rows.sort((x, y) => (by ? by(x, y) : 0) || recommended(x, y));
}

/** Any write (sign in, sign up, booking...) is refused with a clear message. */
export function refuse() {
  throw new Error('PREVIEW_MODE');
}
