// Shared helpers for the E2E suite. Each test creates its own users so tests are
// independent and can run in parallel against the same seeded database.
import { expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { localSecretKey } from '../../scripts/local-env.mjs';

const API_URL = process.env.SUPABASE_URL || 'http://127.0.0.1:54321';
const SERVICE_KEY = localSecretKey();
export const service = createClient(API_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
export const PASSWORD = 'E2e-pass-2026';
export const DEMO_PASSWORD = 'Sakan-demo-2026';

export const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dd}`;
};

export async function createUser(role, { name, phone = '0599123456', admin = false } = {}) {
  const email = `e2e-${role}-${randomUUID().slice(0, 8)}@sakan.test`;
  const full_name = name || (role === 'owner' ? 'مالك تجريبي' : 'طالب تجريبي');
  const { data, error } = await service.auth.admin.createUser({
    email, password: PASSWORD, email_confirm: true,
    user_metadata: { role, full_name, phone, university_id: 1 },
  });
  if (error) throw error;
  if (admin) await service.from('profiles').update({ role: 'admin' }).eq('id', data.user.id);
  return { id: data.user.id, email, password: PASSWORD, full_name };
}

/** A published listing with 3 photos, owned by a fresh owner. */
export async function createPublishedListing(overrides = {}) {
  const owner = await createUser('owner', { name: 'سامي المالك', phone: '0599888777' });
  const title = overrides.title || `غرفة اختبار ${randomUUID().slice(0, 6)}`;
  const { data: listing, error } = await service.from('listings').insert({
    owner_id: owner.id, title, type: 'room', gender: 'any', university_id: 1, area: 'رفيديا',
    price_night: 40, price_week: 210, capacity: 2, min_nights: 1, status: 'published',
    amenities: ['wifi'], description: 'وصف تجريبي', ...overrides,
  }).select().single();
  if (error) throw error;
  return { owner, listing };
}

export async function login(page, user) {
  await page.goto('/#/login');
  await page.getByLabel('البريد الإلكتروني').fill(user.email);
  await page.getByLabel('كلمة المرور').fill(user.password);
  await page.getByRole('button', { name: 'دخول' }).click();
  await expect(page.locator('#topbar-actions .avatar, #tabbar a[href="#/profile"]').first()).toBeVisible();
}

/** Sign out the way a user would (account menu), and wait for the guest UI. */
export async function logout(page) {
  await page.goto('/#/');
  await page.getByRole('button', { name: 'قائمة الحساب' }).click();
  await page.getByRole('menuitem', { name: 'تسجيل الخروج' }).click();
  await expect(page.getByRole('link', { name: 'إنشاء حساب' })).toBeVisible();
}

export const seedPhoto = (name) => ({
  name, mimeType: 'image/jpeg',
  buffer: readFileSync(new URL(`../../supabase/seed-photos/${name}`, import.meta.url)),
});

/** Pick a stay in the availability calendar (dates as YYYY-MM-DD). */
export async function pickDates(page, checkIn, checkOut) {
  await page.locator(`#calendar .cal-day[data-date="${checkIn}"]`).click();
  await page.locator(`#calendar .cal-day[data-date="${checkOut}"]`).click();
}

/** Latest email in the local Mailpit inbox for an address. */
export async function latestEmail(to) {
  for (let i = 0; i < 20; i++) {
    const res = await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
    const json = await res.json();
    if (json.messages?.length) {
      const msg = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${json.messages[0].ID}`)).json();
      return msg;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no email for ${to}`);
}
