# CLAUDE.md — Sakan (سكن)

Context for Claude Code. Read this first. Product decisions are in `docs/WORKFLOWS.md`; the history of the project (original prototype, plan, accelerator answers) is in `docs/history/`.

## What this project is

Sakan is a two-sided marketplace for **short-term student housing in Palestine**. Students attend campus 1–3 days a week but are forced into monthly leases; Sakan lets them book a room **by the night or week** from local owners. Launch focus: Nablus / An-Najah, then all Palestinian universities.

Business model: B2C marketplace, **commission per completed booking** (default 8%, configurable 0–50% in admin settings; plan 7–10%). MVP has no online payments: students pay owners on arrival; admin collects commission monthly.

## Owner

Badawi — QA engineer in Nablus, MIS background, front-end and UI/UX training. Founder and sole builder. Writes in Levantine Arabic mixed with English technical terms. When replying in Arabic he prefers Modern Standard Arabic (فصحى) in pure Arabic prose, with English technical terms collected in a short glossary at the end rather than mixed inline. English replies are fine too. Wants practical, no-fluff guidance with clear reasoning.

## Current state (v1.1, Dec 2026; see CHANGELOG.md)

A working web app: vanilla HTML/CSS/JS (ES modules, **no build step**) + **Supabase** (Postgres, Auth, Storage). Roles: student, owner, admin.

```
index.html, css/, js/          the app (hash router, Arabic/English UI, light/dark theme)
js/services/*                  the ONLY code that talks to Supabase
js/pages/{owner,admin}/*       one module per screen
supabase/migrations/*.sql      schema → logic (RPCs, triggers) → security (RLS) → storage
scripts/seed.mjs               local demo data (refuses non-local URLs)
tests/api/                     node:test security suite (36 tests)
tests/e2e/                     Playwright suite (35 tests: desktop, @mobile, @preview)
supabase/demo/                 optional sample studios (is_demo, not bookable) + removal script
assets/demo/                   sample-studio illustrations (scripts/make-demo-photos.mjs)
docs/WORKFLOWS.md              why the workflows are designed this way
docs/DEPLOYMENT.md             Supabase + GitHub Pages go-live steps (+ Google sign-in, pending migrations)
docs/PAYMENTS.md               payment gateways in Palestine + the planned booking-fee flow
CHANGELOG.md                   what changed, by version
preview/                       demo data for preview mode (js/services/preview.js), used while js/config.js has no production DB
```

Run: `npm install && npm run db:start && npm run db:reset && npm start` → http://127.0.0.1:3000 (demo logins in README).
Test: `npm test` (needs the local Supabase stack running; Docker required).

## Architecture rules (keep them)

1. **The database is the security boundary.** The browser uses the public key, so every rule must hold in Postgres: RLS policies, guard triggers (`private.guard_profile`, `private.guard_listing`) and `SECURITY DEFINER` RPCs (`request_booking`, `respond_booking`, `cancel_booking`, `booking_party`…). Never rely on hiding a button.
2. **State changes go through RPCs**, not direct table writes, for bookings. Prices are computed server-side (`private.calc_total`, mirrored in `js/lib/format.js#calcTotal`).
3. **All data access lives in `js/services/`.** Pages and UI components never import `lib/supabase.js`.
4. **Templating uses `html```** from `js/lib/html.js`, which escapes every value (XSS defence). Never build markup by string concatenation of user data. Booleans render as "true"/"false"; for conditional markup use a ternary.
5. Each page gets a fresh container from the router, so attaching listeners to `el` is safe.
6. DB errors are UPPER_SNAKE codes (`DATES_UNAVAILABLE`…) mapped to Arabic and English in `js/lib/errors.js`. Add the mapping when you add a code.
7. Schema changes = **new migration file**, never edits to applied migrations once deployed.
8. **Grant privileges explicitly.** Production Supabase does not give `anon`/`authenticated` access to new tables automatically; `*_explicit_grants.sql` makes local behave the same. A new table or view needs its own `grant` statements (plus RLS) in its migration, or the API returns "permission denied".
9. **Every UI string is bilingual:** `t('عربي', 'English')` from `js/lib/i18n.js`, the two side by side at the call site. Don't name a local variable `t`. Data with two names uses the helpers in `format.js` (`uniName`, `uniCity`, `cardUniName`, `cardCity`); `pick()` falls back to Arabic. The language is fixed per page load (switching saves `sakan.lang` and reloads); Arabic is the default. Directional icons (chevrons, arrows) get the `icon-dir` class and flip in LTR.
   **Each language shows only its own script**, also for typed data (`js/lib/l10n.js`): listing text via `listingTitle` / `listingArea` / `listingText` (owner's `*_en` fields, else a title built from type + university); names of people and places via `nameL` (transliteration, dictionary first); free text (reviews, messages, reasons) via `userText()` in `ui/common.js`, which hides other-language text behind "Show text". Never print `title`, `area`, a name or a message directly. Exceptions: the language button's own name (العربية / English) and the brand name "Google" (Google's brand rules). `tests/e2e/language-google-demo.spec.js` checks this.
10. **Colours come from tokens.** Never hard-code `#fff` or a hex in components: use `--on-primary`, `--on-accent`, `--glass`, `--ink-*` etc. so `[data-theme="dark"]` in `tokens.css` can override them. Theme choice is `sakan.theme` = light | dark | system.

## Design system (keep consistent)

RTL Arabic by default, LTR English on request, **Cairo** font (covers both). Tokens in `css/tokens.css` (light values below; dark values in the `[data-theme="dark"]` block):

| Token | Light | Dark | Use |
|---|---|---|---|
| `--primary` | `#0F766E` teal | `#4493F8` blue | links, text, outlines, active states |
| `--primary-fill` | `#0F766E` | `#1F6FEB` | filled buttons, chips, selected days (text: `--on-primary`) |
| `--primary-pale` | `#E3F4F1` | `#15233A` | selected backgrounds, tags |
| `--accent` | `#E8604F` coral | `#F78166` | main calls to action (Search, Sign up), ratings, highlights |
| `--surface` / `--surface2` | `#F1F5F9` / `#E2E8F0` | `#21262D` / `#30363D` | inputs, placeholders, segmented controls |
| `--bg` | `#F8FAFC` | `#0D1117` | page background |
| `--white` | `#FFFFFF` | `#161B22` | cards (it is the card colour, not literally white) |
| `--text` / `--text-2` | `#0F172A` / `#475569` | `#E6EDF3` / `#9198A1` | text |
| `--red` | `#DC2626` | `#F85149` | booked, cancel, errors |
| `--border` | `#E2E8F0` | `#30363D` | dividers |

Dark mode follows GitHub's dark theme: neutral charcoal greys, blue for links and fills, coral highlights. Text on coloured backgrounds uses `--on-primary` / `--on-accent`. The same teal and coral are hard-coded in `index.html` (theme-color), `js/lib/theme.js`, `manifest.webmanifest`, `assets/icon.svg` (PNG icons are rendered from it) and `supabase/templates/*.html`; change them together.

Rounded cards (14–18px), soft shadows. Mobile: bottom tab bar; ≥900px: top nav. Icons are inline SVG (`js/ui/icons.js`), not emoji.

## Conventions

- Stay vanilla JS + Supabase unless Badawi decides otherwise; ask before adding a framework or build step. (npm is used only for dev tooling: Supabase CLI, tests.)
- UI copy in Arabic and English (rule 9); code, identifiers, comments and docs in English. E2E tests select by the Arabic text (the default); `tests/e2e/prefs.spec.js` covers English and the theme.
- After changes run `npm test`; add API tests for new rules and E2E tests for new flows (he's a QA engineer — tests are welcome, not overhead).
- Keep `README.md`, `docs/WORKFLOWS.md` and this file accurate when features change.

## Known limitations / next steps

0. Sign-in: email + password, or Google (Supabase OAuth, PKCE). The Google button shows only when `/auth/v1/settings` reports Google on. New Google accounts finish on `#/welcome` (phone, role). Setup steps in `docs/DEPLOYMENT.md`.
1. Notifications are in-app only. Next: email or WhatsApp for "new request" (owners have 24h). Option: Supabase Edge Function + Resend, or a database webhook.
2. No online payment yet (no Stripe/PayPal in Palestine); commission collected manually via Admin → العمولات. Plan in `docs/PAYMENTS.md`: Lahza (Bank of Palestine) or MEPS/PayTabs; first step = student pays the commission online as a booking fee via a Supabase Edge Function (secret key only in function secrets) + signed webhook.
3. No map view, no in-app chat before booking (contact via WhatsApp after acceptance).
4. Photos: client-side resize to JPEG ≤1600px; no moderation beyond admin review.
5. Admin tables scroll horizontally on phones (admin is mainly a desktop tool).
6. Production (live at https://mo-badawi.github.io/Sakan/): SMTP via Gmail app password (500/day; move to a domain + Resend/Brevo later), pg_cron job present. Still to consider: Supabase Pro (free tier pauses after a week idle). Arabic auth emails in `supabase/templates/` must be pasted into the dashboard when changed. See `docs/DEPLOYMENT.md`.
