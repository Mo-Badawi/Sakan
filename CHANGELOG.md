# Changelog

## 1.1.0 · December 2026

**Languages and look**
- Full Arabic and English versions (RTL/LTR), switchable from the globe button. Each version shows only its own script, also for what people type: optional English listing text, names spelled in the other alphabet, other text behind "Show text".
- Light, dark (GitHub-style) and system theme. New teal and coral palette, new logo.
- Cleaner home search (calendar picker, filters sheet), listing cards, listing page, dashboards and owner page. "Home" in the top menu for every role.

**Accounts**
- Sign up and log in with Google; new Google accounts add their phone and role on a short "One more step" page.
- Bilingual sign-up, password-reset and email-change emails (Gmail SMTP).

**Listings**
- 24 sample studios (3 per university), marked "Sample listing", listed after real places, cannot be booked (`supabase/demo/`).
- Owners can add an English version of the title, area, description and rules.

**Database** (run in production in this order): `20261223000100_english_names.sql`, `20261224000100_listing_english_demo.sql`.

**Docs:** online payment research and plan in `docs/PAYMENTS.md`.

**Tests:** 36 API, 35 end-to-end (desktop, mobile, English, dark mode, Google, sample listings).

## 1.0.0 · December 2026

First MVP: students search by university and dates and request to book; owners list places with photos, accept or decline, close dates; admins moderate listings, verify owners and track commission. Supabase (Postgres, Auth, Storage) with row-level security, GitHub Pages hosting, CI with API and browser tests.
