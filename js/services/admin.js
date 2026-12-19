// Admin-only operations. The database rejects these for non-admins (ADMIN_ONLY / RLS).
import { sb, unwrap } from '../lib/supabase.js';

export const stats = async () => unwrap(await sb.rpc('admin_stats'));
export const users = async () => unwrap(await sb.rpc('admin_list_users'));
export const commissions = async () => unwrap(await sb.rpc('admin_commissions'));
export const settleCommissions = async (ownerId) => unwrap(await sb.rpc('admin_settle_commissions', { p_owner_id: ownerId }));

export async function updateUser(id, patch) {
  return unwrap(await sb.from('profiles').update(patch).eq('id', id).select().single());
}

export async function owners() {
  return unwrap(await sb.from('profiles').select('id, full_name, phone, verified')
    .in('role', ['owner', 'admin']).order('full_name'));
}
