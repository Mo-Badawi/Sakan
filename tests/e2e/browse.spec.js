import { test, expect } from '@playwright/test';
import { createPublishedListing, createUser, login, day } from './helpers.js';

test.describe('browsing as a guest', () => {
  test('home lists published listings only, with working filters and search', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    const cards = page.locator('.listing-card');
    await expect(cards.first()).toBeVisible();
    // The seeded pending listing must not be visible to the public.
    await expect(page.getByText('غرفة جديدة قرب مستشفى النجاح')).toHaveCount(0);

    await page.getByRole('button', { name: 'للطالبات' }).click();
    await expect(page.getByText('سكن طالبات مشترك – المعاجين')).toBeVisible();
    await expect(page.getByText('غرفة للطلاب في شارع عمّان')).toHaveCount(0);
    await expect(page).toHaveURL(/gender=female/);
    await page.getByRole('button', { name: 'للطالبات' }).click();

    await page.getByPlaceholder(/ابحث بالاسم أو المنطقة/).fill('بيرزيت');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText('شقة صغيرة قرب جامعة بيرزيت');

    await page.getByPlaceholder(/ابحث بالاسم أو المنطقة/).fill('لا يوجد شيء كهذا');
    await expect(page.getByText('لا توجد نتائج')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('price filter dialog narrows results', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.listing-card').first()).toBeVisible();
    await page.getByRole('button', { name: 'فلاتر' }).click();
    await page.getByLabel('أعلى سعر لليلة').fill('30');
    await page.getByRole('button', { name: 'عرض النتائج' }).click();
    await expect(page).toHaveURL(/max=30/);
    // Results reload after the dialog closes; wait until only cheap listings remain.
    await expect.poll(async () => {
      const prices = await page.locator('.listing-card .price').allInnerTexts();
      return prices.length > 0 && prices.every((p) => Number(p.match(/[\d.]+/)[0]) <= 30);
    }).toBe(true);
  });

  test('date search hides listings that are booked for those nights', async ({ page }) => {
    // Seed: "غرفة مفروشة قرب جامعة النجاح" is booked from day+3 to day+5.
    await page.goto(`/#/?in=${day(3)}&out=${day(4)}`);
    await expect(page.locator('.listing-card').first()).toBeVisible();
    await expect(page.getByText('غرفة مفروشة قرب جامعة النجاح')).toHaveCount(0);
    await page.goto(`/#/?in=${day(40)}&out=${day(41)}`);
    await expect(page.getByText('غرفة مفروشة قرب جامعة النجاح')).toBeVisible();
  });

  test('listing detail shows availability and asks guests to sign in to book', async ({ page }) => {
    const { listing } = await createPublishedListing();
    await page.goto(`/#/listing/${listing.id}`);
    await expect(page.getByRole('heading', { name: listing.title })).toBeVisible();
    await expect(page.locator('#calendar .cal-day').first()).toBeVisible();
    // Past days are disabled.
    await expect(page.locator(`#calendar .cal-day[data-date="${day(-1)}"]`)).toBeDisabled();
    await page.locator(`#calendar .cal-day[data-date="${day(7)}"]`).click();
    await page.locator(`#calendar .cal-day[data-date="${day(16)}"]`).click();
    // 9 nights = 1 week (210) + 2 nights (80) = 290
    await expect(page.locator('#total')).toHaveText('290 ₪');
    await expect(page.getByText('خصم السعر الأسبوعي')).toBeVisible();
    await page.getByRole('link', { name: 'سجّل الدخول لإرسال طلب الحجز' }).click();
    await expect(page).toHaveURL(/#\/login\?next=/);
  });

  test('unknown routes and missing listings show friendly pages', async ({ page }) => {
    await page.goto('/#/does-not-exist');
    await expect(page.getByText('الصفحة غير موجودة')).toBeVisible();
    await page.goto('/#/listing/00000000-0000-0000-0000-000000000000');
    await expect(page.getByText('السكن غير موجود')).toBeVisible();
  });
});

test.describe('route guards', () => {
  test('protected pages redirect to login, then continue after signing in', async ({ page }) => {
    const student = await createUser('student');
    await page.goto('/#/bookings');
    await expect(page).toHaveURL(/#\/login\?next=%2Fbookings/);
    await page.getByLabel('البريد الإلكتروني').fill(student.email);
    await page.getByLabel('كلمة المرور').fill(student.password);
    await page.getByRole('button', { name: 'دخول' }).click();
    await expect(page).toHaveURL(/#\/bookings$/);
    await expect(page.getByRole('heading', { name: 'حجوزاتي' })).toBeVisible();
  });

  test('students cannot open owner or admin pages', async ({ page }) => {
    const student = await createUser('student');
    await login(page, student);
    await page.goto('/#/admin');
    await expect(page).toHaveURL(/#\/$/);
    await page.goto('/#/owner/listings/new');
    await expect(page).toHaveURL(/#\/$/);
  });
});

test('@mobile app works on a phone: tab bar, browse, detail', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#tabbar')).toBeVisible();
  await expect(page.locator('#topnav')).toBeHidden();
  await page.locator('.listing-card a').first().click();
  await expect(page.locator('.mobile-book-bar')).toBeVisible();
  await page.locator('.mobile-book-bar button').click();
  await expect(page.locator('#dates')).toBeInViewport();
  await page.locator('#tabbar a[href="#/how-it-works"]').click();
  await expect(page.getByRole('heading', { name: 'كيف يعمل سكن؟' })).toBeVisible();
  await expect(page.locator('a[href="mailto:housingsakan@gmail.com"]')).toHaveCount(2);
});

test('@mobile no page is wider than the phone screen', async ({ page }) => {
  for (const path of ['/', '/#/how-it-works', '/#/owners', '/#/login', '/#/signup', '/#/signup?role=owner']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const { sw, vw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }));
    expect(sw, `horizontal overflow on ${path}`).toBeLessThanOrEqual(vw);
  }
  await page.goto('/');
  await page.locator('.listing-card a').first().click();
  await expect(page.locator('#calendar .cal-day').first()).toBeVisible();
  const w = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(w, 'horizontal overflow on listing page').toBeLessThanOrEqual(0);
});
