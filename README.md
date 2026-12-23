# سكن · Sakan

**Short-term student housing for Palestinian universities.** Book a room by the night or the week, near campus, without a monthly lease.

**Live app:** https://mo-badawi.github.io/Sakan/ (production database, sign-up with email or Google, 24 sample studios marked "Sample listing")

> Students attend campus 1–3 days a week but are forced into monthly contracts, paying for 30 days to use 8–10. Sakan connects them with local owners who rent by the night.

Sakan is a working MVP: real accounts, a real database, photo uploads, a moderated listing workflow, booking requests with a 24-hour response window, double-booking prevention, notifications, reviews, and an admin panel with commission tracking. Arabic and English (RTL/LTR, switchable from the globe button), light, dark or automatic theme, mobile-first, installable as an app.

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="Home page" width="66%">
  <img src="docs/screenshots/mobile-home.jpg" alt="Home on a phone" width="22%">
</p>
<p align="center">
  <img src="docs/screenshots/listing.jpg" alt="Listing page" width="44%">
  <img src="docs/screenshots/owner-dashboard.jpg" alt="Owner dashboard" width="44%">
</p>
<p align="center">
  <img src="docs/screenshots/english-dark.jpg" alt="English version in dark mode, with sample studios" width="66%">
  <img src="docs/screenshots/sample-studio.jpg" alt="A sample studio on a phone, in English" width="22%">
</p>

---

## Features

**Students**
- Search by university and dates (only listings free on those nights appear); filter by gender policy, type, price and amenities; sort by price, distance or rating
- Listing page with photo gallery, a real availability calendar (booked and closed nights blocked), and live price with automatic weekly discount
- Request to book with a message to the owner. No payment up front.
- Owner's phone and WhatsApp unlock once the request is accepted
- My bookings (upcoming, past, cancelled), cancel, review a completed stay, favorites, notifications

- Sign up with email or **Google** (new Google accounts add their mobile number in one short step)
- Arabic or English (each version shows only its own script: English titles from the owner, names spelled in the other alphabet, other text behind "Show text"), light/dark/system theme

**Owners**
- Self-service sign-up; add listings with photos, with an optional English version of the title, area, description and rules, (resized in the browser), set a nightly and weekly price, minimum nights, amenities and rules
- Submit for review → admin approves or rejects with a reason → fix and resubmit
- Accept or decline requests (overlapping requests are auto-declined on accept); close dates in a calendar; pause a listing
- Dashboard: open requests, upcoming stays, monthly income, commission due

**Admins**
- Moderation queue; verify owners (badge + ranked first); manage roles
- Create listings **on behalf of** owners (concierge onboarding)
- Optional sample studios (3 per university) that can't be booked: `supabase/demo/demo_studios.sql`
- All bookings; commission owed per owner with a "collected" action; platform settings (commission %, response window…)

**Why these workflows?** See **[docs/WORKFLOWS.md](docs/WORKFLOWS.md)**: owner self-service with admin approval, request-to-book, contact after acceptance, pay-on-arrival with monthly commission collection.

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | Vanilla HTML, CSS, JavaScript (ES modules) | No build step, no framework to learn; every line is readable. Deploys to any static host. |
| Backend | [Supabase](https://supabase.com): Postgres, Auth, Storage | Free to start; real SQL with constraints; security enforced in the database |
| Security | Postgres Row Level Security + `SECURITY DEFINER` functions | The browser talks to the DB directly, so the **database** enforces every rule (roles, moderation, pricing, double-booking) |
| Tests | `node:test` API/security suite + Playwright E2E | Run against a real local Supabase stack |
| CI/CD | GitHub Actions | Tests on every push; deploys to GitHub Pages on push to `main` |

```
Browser (index.html + js/)
   pages/*  ──►  services/*  ──►  supabase-js  ──►  Supabase (Postgres + RLS, Auth, Storage)
   UI only       the ONLY layer                    rules live here: supabase/migrations/*.sql
                 that talks to the backend
```

---

## Run it locally

**Requirements:** Node.js 20+, Docker (for the local Supabase stack).

```bash
npm install
npm run db:start     # starts Postgres, Auth, Storage locally (first run downloads images)
npm run db:reset     # applies migrations + loads demo data
npm start            # http://127.0.0.1:3000
```

**Demo accounts** (local only), password `Sakan-demo-2026`:

| Email | Role |
|---|---|
| `student@sakan.test` | Student with a confirmed upcoming booking and past stays |
| `owner@sakan.test` | Verified owner with a pending request to answer |
| `owner2@sakan.test` | Unverified owner with a listing under review |
| `admin@sakan.test` | Admin |

Local emails (sign-up confirmation, password reset) arrive in Mailpit: http://127.0.0.1:54324

## Tests

```bash
npm run test:api     # 36 API & security tests: roles, RLS isolation, moderation, pricing, double booking, storage
npm run test:e2e     # 35 Playwright tests: every user journey in a real browser (desktop + mobile), in both languages and themes
npm test             # both
```

The API suite talks to the database exactly as an attacker's browser could (with the public key), so it proves, among other things, that a user can't make themselves admin, an owner can't self-publish, nobody can read another user's bookings or phone number, prices can't be forged, and a night can't be booked twice.

## Deploy

See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**: create a Supabase project, `supabase db push`, set the URL and key in `js/config.js`, push. Before that, the site deploys in browse-only *preview mode* with demo data.

---

## Project structure

```
index.html                 app shell (sets language, direction and theme before first paint)
css/tokens.css             design tokens (teal & coral palette, light + dark, Cairo font)
css/app.css                components and layouts
js/main.js                 routes and access guards
js/config.js               Supabase URL + publishable key (local / production)
js/lib/                    router, safe HTML templating, session, i18n (t), theme, formatting, error messages
js/services/               ALL data access (auth, listings, bookings, favorites, notifications, admin)
js/ui/                     shell/navigation, calendar, listing card, dialogs, toasts, icons
js/pages/                  one module per screen (student, owner/, admin/)
supabase/migrations/       schema · business logic · security (RLS) · storage
scripts/                   local static server, demo seed data, preview export
preview/                   demo data for preview mode (no database connected yet)
tests/api/                 API & security tests
tests/e2e/                 Playwright end-to-end tests
docs/                      workflows, deployment, payments research, project history
```

## Roadmap

- [ ] Email / WhatsApp notification for new requests (owners must answer within 24h)
- [ ] Map view of listings
- [ ] In-app messaging before booking
- [ ] Online payment through a local gateway: the student pays Sakan's commission online to confirm (plan and gateway research: [docs/PAYMENTS.md](docs/PAYMENTS.md))
- [ ] Student verification with university email
- [ ] Instant booking for verified owners
- [ ] Featured listings and a premium owner plan
- [x] Arabic and English UI, each in its own script
- [x] Light / dark / system theme
- [x] Sign in with Google
- [x] Sample studios for every university

## License

MIT. See [LICENSE](LICENSE).
