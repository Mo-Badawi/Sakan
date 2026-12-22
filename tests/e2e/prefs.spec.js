import { test, expect } from '@playwright/test';
import { createPublishedListing, day } from './helpers.js';

test('a visitor switches to English: text, direction and choice persist', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByRole('button', { name: 'اللغة والمظهر' }).click();
  await page.getByRole('button', { name: 'English' }).click();
  // The page reloads in English, left to right.
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'A room near your university' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Search' })).toBeVisible();
  // English university names come from the database.
  await expect(page.getByLabel('University').locator('option', { hasText: 'An-Najah' }).first()).toHaveCount(1);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  // And back to Arabic.
  await page.getByRole('button', { name: 'Language and appearance' }).click();
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('a listing reads fully in English, with prices and nights', async ({ page }) => {
  const { listing } = await createPublishedListing();
  await page.addInitScript(() => localStorage.setItem('sakan.lang', 'en'));
  await page.goto(`/#/listing/${listing.id}?in=${day(7)}&out=${day(16)}`);
  await expect(page.getByRole('heading', { name: 'Availability' })).toBeVisible();
  await expect(page.getByText('Weekly price discount')).toBeVisible();
  await expect(page.locator('#total')).toHaveText('290 ₪');
  await expect(page.getByRole('link', { name: 'Log in to request this place' })).toBeVisible();
});

test('dark mode applies at once and survives a reload; system follows the OS', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'اللغة والمظهر' }).click();
  await page.getByRole('button', { name: 'داكن' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // The background fades between themes, so wait for the final colour.
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(17, 22, 17)');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'اللغة والمظهر' }).click();
  await page.getByRole('button', { name: 'تلقائي' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('home date picker filters by the chosen nights and keeps them in the URL', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /متى؟/ }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('button', { name: 'تم' })).toBeDisabled();
  // Seed: "غرفة مفروشة قرب جامعة النجاح" is booked from day+3 to day+5.
  await sheet.locator(`.cal-day[data-date="${day(3)}"]`).click();
  await sheet.locator(`.cal-day[data-date="${day(4)}"]`).click();
  await sheet.getByRole('button', { name: 'تم' }).click();
  await expect(page).toHaveURL(new RegExp(`in=${day(3)}&out=${day(4)}`));
  await expect(page.getByRole('button', { name: /متى؟/ })).toContainText('ليلة واحدة');
  await expect(page.locator('.listing-card').first()).toBeVisible();
  await expect(page.getByText('غرفة مفروشة قرب جامعة النجاح')).toHaveCount(0);
  await page.getByRole('button', { name: 'مسح الكل' }).click();
  await expect(page.getByText('غرفة مفروشة قرب جامعة النجاح')).toBeVisible();
});
