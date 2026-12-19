// Test helpers for the API/security suite. Runs against the local Supabase stack
// (`npx supabase start`). Override with SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_KEY.
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { localSecretKey } from '../../scripts/local-env.mjs';

export const API_URL = process.env.SUPABASE_URL || 'http://127.0.0.1:54321';
export const ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
export const SERVICE_KEY = localSecretKey();

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
export const service = createClient(API_URL, SERVICE_KEY, opts);
export const anon = () => createClient(API_URL, ANON_KEY, opts);

/** Create a confirmed user via the admin API and return a signed-in client. */
export async function makeUser(role = 'student', extra = {}) {
  const email = `t-${randomUUID().slice(0, 8)}@sakan.test`;
  const password = 'Test-pass-123';
  const meta = { role, full_name: `${role} Tester`, phone: '0599000000', university_id: 1, ...extra };
  const { data, error } = await service.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: meta,
  });
  if (error) throw error;
  if (role === 'admin') {
    const r = await service.from('profiles').update({ role: 'admin' }).eq('id', data.user.id);
    if (r.error) throw r.error;
  }
  const client = createClient(API_URL, ANON_KEY, opts);
  const s = await client.auth.signInWithPassword({ email, password });
  if (s.error) throw s.error;
  return { client, id: data.user.id, email };
}

export const day = (offset) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

/** An owner with one published listing (approved by an admin). */
export async function publishedListing(owner, admin, overrides = {}) {
  const { data, error } = await owner.client.from('listings').insert({
    owner_id: owner.id, title: 'غرفة اختبار قرب الجامعة', type: 'room', university_id: 1,
    area: 'رفيديا', price_night: 30, capacity: 2, status: 'pending', ...overrides,
  }).select().single();
  if (error) throw error;
  const r = await admin.client.from('listings').update({ status: 'published' }).eq('id', data.id).select().single();
  if (r.error) throw r.error;
  return r.data;
}

/** Force a booking into the past (simulates time passing) — service role only. */
export async function backdate(bookingId, checkIn, checkOut, extra = {}) {
  const r = await service.from('bookings').update({ check_in: checkIn, check_out: checkOut, ...extra }).eq('id', bookingId);
  if (r.error) throw r.error;
}

export const errCode = (res) => res.error?.message;
