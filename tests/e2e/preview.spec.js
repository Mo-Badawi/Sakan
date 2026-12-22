// Preview mode: the app as GitHub Pages serves it before a database is linked.
// Runs in the "preview" project, which opens the app on a non-local hostname so
// js/config.js picks the (unconfigured) production settings.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Serve js/config.js with the placeholder production URL, as before go-live,
// so this test never touches the real production project.
const previewConfig = readFileSync(new URL('../../js/config.js', import.meta.url), 'utf8')
  .replace(/(const PRODUCTION = \{\s*supabaseUrl: )'[^']*'/, "$1'https://YOUR-PROJECT-REF.supabase.co'");

test('@preview browse-only demo works without a database', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));
  await page.route('**/js/config.js', (route) => route.fulfill({ contentType: 'text/javascript', body: previewConfig }));

  await page.goto('/');
  await expect(page.locator('.preview-banner')).toContainText('نسخة عرض');
  const cards = page.locator('.listing-card');
  await expect(cards).toHaveCount(5);
  await expect(cards.first().locator('img')).toHaveJSProperty('complete', true);

  await page.getByRole('button', { name: 'للطالبات' }).click();
  await expect(page.getByText('غرفة للطلاب في شارع عمّان')).toHaveCount(0);
  await page.getByRole('button', { name: 'للطالبات' }).click();
  await page.getByPlaceholder(/ابحث بالاسم أو المنطقة/).fill('بيرزيت');
  await expect(cards).toHaveCount(1);
  await page.getByPlaceholder(/ابحث بالاسم أو المنطقة/).fill('');
  await expect(cards).toHaveCount(5);

  await cards.first().locator('a').first().click();
  await expect(page.locator('#calendar .cal-day').first()).toBeVisible();
  await expect(page.locator('h1')).not.toBeEmpty();

  await page.goto('/#/login');
  await page.getByLabel('البريد الإلكتروني').fill('student@sakan.test');
  await page.getByLabel('كلمة المرور').fill('Sakan-demo-2026');
  await page.getByRole('button', { name: 'دخول' }).click();
  await expect(page.getByText('هذه نسخة عرض للتصفح فقط')).toBeVisible();
  expect(errors).toEqual([]);
});
