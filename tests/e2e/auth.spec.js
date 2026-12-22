import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { createUser, latestEmail, logout } from './helpers.js';

test('a student signs up and lands on the home page', async ({ page }) => {
  const email = `e2e-signup-${randomUUID().slice(0, 8)}@sakan.test`;
  await page.goto('/#/signup');
  await page.getByLabel('الاسم الكامل').fill('ريم خالد');
  await page.getByLabel('رقم الجوال (واتساب)').fill('0599 111 333');
  await page.getByLabel('جامعتك').selectOption({ label: 'جامعة النجاح الوطنية' });
  await page.getByLabel('البريد الإلكتروني').fill(email);
  await page.getByLabel('كلمة المرور').fill('Strong-pass-1');
  await page.getByRole('checkbox', { name: /أوافق على/ }).check();
  await page.getByRole('button', { name: 'إنشاء الحساب' }).click();
  await expect(page.getByRole('heading', { name: /أهلاً ريم/ })).toBeVisible();
  await expect(page.locator('#tabbar a[href="#/bookings"], #topnav a[href="#/bookings"]').first()).toBeAttached();
});

test('an owner signs up and lands on the owner dashboard', async ({ page }) => {
  await page.goto('/#/signup?role=owner');
  await expect(page.getByLabel('أقرب جامعة لسكنك')).toBeVisible();
  await page.getByLabel('الاسم الكامل').fill('أبو سامر');
  await page.getByLabel('رقم الجوال (واتساب)').fill('0568123456');
  await page.getByLabel('البريد الإلكتروني').fill(`e2e-owner-${randomUUID().slice(0, 8)}@sakan.test`);
  await page.getByLabel('كلمة المرور').fill('Strong-pass-1');
  await page.getByRole('checkbox', { name: /أوافق على/ }).check();
  await page.getByRole('button', { name: 'إنشاء الحساب' }).click();
  await expect(page).toHaveURL(/#\/owner$/);
  await expect(page.getByText('حسابك غير موثّق بعد')).toBeVisible();
  await expect(page.getByText('لم تضف أي سكن بعد')).toBeVisible();
});

test('sign-up validates input before calling the server', async ({ page }) => {
  await page.goto('/#/signup');
  await page.getByRole('button', { name: 'إنشاء الحساب' }).click();
  await expect(page.getByText('أدخل اسمك الكامل.')).toBeVisible();
  await expect(page.getByText('أدخل رقم جوال صحيحاً.')).toBeVisible();
  await expect(page.getByText('يجب الموافقة على شروط الاستخدام.')).toBeVisible();
});

test('wrong password shows a clear Arabic error', async ({ page }) => {
  const u = await createUser('student');
  await page.goto('/#/login');
  await page.getByLabel('البريد الإلكتروني').fill(u.email);
  await page.getByLabel('كلمة المرور').fill('wrong-password');
  await page.getByRole('button', { name: 'دخول' }).click();
  await expect(page.getByText('البريد الإلكتروني أو كلمة المرور غير صحيحة.')).toBeVisible();
});

test('password reset by email works end to end', async ({ page }) => {
  const u = await createUser('student');
  await page.goto('/#/forgot-password');
  await page.getByLabel('البريد الإلكتروني').fill(u.email);
  await page.getByRole('button', { name: 'أرسل الرابط' }).click();
  await expect(page.getByText(/ستصلك رسالة/)).toBeVisible();

  const msg = await latestEmail(u.email);
  expect(msg.Subject).toBe('إعادة تعيين كلمة المرور في سكن | Reset your Sakan password'); // supabase/templates/recovery.html
  const link = (msg.HTML || msg.Text).match(/https?:\/\/[^\s"'<>]+verify[^\s"'<>]+/)[0].replace(/&amp;/g, '&');
  await page.goto(link);
  await expect(page).toHaveURL(/#\/reset-password/);
  await page.getByLabel('كلمة المرور الجديدة').fill('Brand-new-pass-9');
  await page.getByLabel('تأكيد كلمة المرور').fill('Brand-new-pass-9');
  await page.getByRole('button', { name: 'حفظ كلمة المرور' }).click();
  await expect(page.getByText('تم تغيير كلمة المرور')).toBeVisible();

  await logout(page);
  await page.goto('/#/login');
  await page.getByLabel('البريد الإلكتروني').fill(u.email);
  await page.getByLabel('كلمة المرور').fill('Brand-new-pass-9');
  await page.getByRole('button', { name: 'دخول' }).click();
  await expect(page.locator('#topbar-actions .avatar')).toBeVisible();
});
