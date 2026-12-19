// Saved listings ("المفضلة").
import { sb, unwrap } from '../lib/supabase.js';

let cache = null; // Set of listing ids for the signed-in user

export async function favoriteIds(userId) {
  if (!userId) return new Set();
  if (!cache) {
    const rows = unwrap(await sb.from('favorites').select('listing_id').eq('user_id', userId));
    cache = new Set(rows.map((r) => r.listing_id));
  }
  return cache;
}

export const resetFavorites = () => { cache = null; };

export async function toggleFavorite(userId, listingId, on) {
  const ids = await favoriteIds(userId);
  if (on) {
    unwrap(await sb.from('favorites').upsert({ user_id: userId, listing_id: listingId }));
    ids.add(listingId);
  } else {
    unwrap(await sb.from('favorites').delete().eq('user_id', userId).eq('listing_id', listingId));
    ids.delete(listingId);
  }
  return on;
}

export async function favoriteListings(userId) {
  const ids = [...(await favoriteIds(userId))];
  if (!ids.length) return [];
  return unwrap(await sb.from('listing_cards').select('*').in('id', ids));
}
