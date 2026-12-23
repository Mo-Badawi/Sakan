// Language purity, sample listings and Google sign-in.
import { test, expect } from '@playwright/test';
import { createPublishedListing, createUser, login, service, PASSWORD } from './helpers.js';

const visibleText = (page) => page.evaluate(() => document.getElementById('view').innerText);

test('English shows no Arabic, and Arabic shows no English, for a listing typed in Arabic', async ({ page }) => {
  const { listing } = await createPublishedListing({ title_en: null, description: 'غرفة هادئة قرب الجامعة', rules: 'ممنوع التدخين' });
  await page.addInitScript(() => localStorage.setItem('sakan.lang', 'en'));
  await page.goto(`/#/listing/${listing.id}`);
  // No English title: one is built from the type and university.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Private room near An-Najah National University');
  await expect(page.getByText('Rafidia, Nablus')).toBeVisible();
  // The Arabic description stays hidden until asked for.
  const show = page.getByRole('button', { name: 'Written in Arabic · Show text' }).first();
  await expect(show).toBeVisible();
  expect(await visibleText(page)).not.toMatch(/[\u0600-\u06FF]/);
  await show.click();
  await expect(page.getByText('غرفة هادئة قرب الجامعة')).toBeVisible();
});

test('a listing with an English version shows it in English and the Arabic one in Arabic', async ({ page }) => {
  const { listing } = await createPublishedListing({ title_en: 'Sunny room by the campus', area_en: 'Rafidia', description_en: 'Quiet and bright.' });
  await page.goto(`/#/listing/${listing.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(listing.title);
  expect(await visibleText(page)).not.toMatch(/[A-Za-z]{3,}/);
  await page.evaluate(() => localStorage.setItem('sakan.lang', 'en'));
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sunny room by the campus');
  await expect(page.getByText('Quiet and bright.')).toBeVisible();
  expect(await visibleText(page)).not.toMatch(/[\u0600-\u06FF]/);
});

test('sample listings are labelled and cannot be booked', async ({ page }) => {
  const { listing } = await createPublishedListing({ type: 'studio', is_demo: true });
  const student = await createUser('student');
  await login(page, student);
  await page.goto(`/#/listing/${listing.id}`);
  await expect(page.locator('.detail-title').getByText('إعلان تجريبي')).toBeVisible();
  await expect(page.locator('#demo-note')).toContainText('هذا إعلان تجريبي');
  await expect(page.getByRole('button', { name: /أرسل طلب الحجز|اختر التواريخ أولاً/ })).toHaveCount(0);
});

test('Google button appears once Google is enabled and starts the Google sign-in', async ({ page }) => {
  // Hidden while Google is off (the local stack has it off).
  await page.goto('/#/login');
  await expect(page.getByRole('heading', { name: 'تسجيل الدخول' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'المتابعة باستخدام Google' })).toHaveCount(0);

  await page.route('**/auth/v1/settings', (r) => r.fulfill({ json: { external: { google: true, email: true } } }));
  let authorizeUrl = null;
  await page.route('**/auth/v1/authorize**', (r) => { authorizeUrl = r.request().url(); return r.fulfill({ body: 'ok' }); });
  await page.goto('/#/signup');
  await page.reload(); // Google's status is read once per page load
  await page.getByText('أنا مالك سكن').click();
  await page.getByRole('button', { name: 'التسجيل باستخدام Google' }).click();
  await expect.poll(() => authorizeUrl).not.toBeNull();
  const u = new URL(authorizeUrl);
  expect(u.searchParams.get('provider')).toBe('google');
  expect(u.searchParams.get('redirect_to')).toMatch(/^http:\/\/127\.0\.0\.1:3000\//);
});

test('a new Google account finishes its details on the welcome step', async ({ page }) => {
  // A Google sign-up has a name and email but no phone yet.
  const email = `e2e-google-${Date.now()}@sakan.test`;
  const { error } = await service.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { full_name: 'Mohammad Badawi' } });
  if (error) throw error;
  await login(page, { email, password: PASSWORD });
  await page.goto('/#/welcome?role=owner');
  await page.reload(); // a fresh load, as when returning from Google
  await expect(page.getByRole('heading', { name: 'خطوة أخيرة' })).toBeVisible();
  await expect(page.getByLabel('الاسم الكامل')).toHaveValue('Mohammad Badawi');
  await expect(page.locator('input[name=role][value=owner]')).toBeChecked();
  await page.getByLabel('رقم الجوال (واتساب)').fill('0599 555 444');
  await page.locator('input[name=terms]').check();
  await page.getByRole('button', { name: 'متابعة' }).click();
  await expect(page).toHaveURL(/#\/owner$/);
  // The Latin name is written in Arabic letters in the Arabic interface.
  await expect(page.getByRole('heading', { name: /أهلاً محمد/ })).toBeVisible();
});

test('signed-in owners have a Home link in the top menu', async ({ page }) => {
  const owner = await createUser('owner');
  await login(page, owner);
  await page.goto('/#/owner');
  const home = page.locator('#topnav').getByRole('link', { name: 'الرئيسية' });
  await expect(home).toBeVisible();
  await home.click();
  await expect(page.getByRole('heading', { name: /أهلاً/ })).toBeVisible();
  await expect(page).toHaveURL(/#\/$/);
});
