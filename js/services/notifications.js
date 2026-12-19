// In-app notifications, written by database triggers.
import { sb, unwrap } from '../lib/supabase.js';

export async function list() {
  return unwrap(await sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(100));
}

export async function unreadCount() {
  const { count, error } = await sb.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
  if (error) return 0;
  return count ?? 0;
}

export async function markAllRead() {
  unwrap(await sb.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null));
}

export async function markRead(id) {
  unwrap(await sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id));
}
