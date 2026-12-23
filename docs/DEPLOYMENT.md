# Deploying Sakan

Sakan has two parts:

| Part | What | Where | Cost to start |
|---|---|---|---|
| **Backend** | Postgres database, auth, photo storage, business rules | [Supabase](https://supabase.com) | Free tier |
| **Frontend** | Static files (`index.html`, `css/`, `js/`, `assets/`) | GitHub Pages (or Netlify / Cloudflare Pages) | Free |

Total: **$0/month** until you outgrow the free tiers (Supabase free: 500 MB database, 1 GB file storage, 50k monthly active users). Note: free Supabase projects **pause after 1 week of inactivity**. Upgrade to Pro ($25/mo) before real launch.

---

## 1. Create the Supabase project

1. Sign up at supabase.com → **New project**. Region: **Frankfurt (eu-central-1)** is closest to Palestine.
2. Save the database password somewhere safe.
3. From **Project Settings → API**, copy the **Project URL** and the **publishable (anon) key**.
   Never put the `service_role` / secret key in the frontend or in git.

## 2. Push the database schema

From the project folder on your computer:

```bash
npm install
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-REF
npx supabase db push          # applies supabase/migrations/* (tables, rules, storage, grants)
```

**Without the CLI:** in **SQL Editor**, paste and run each file in `supabase/migrations/` in filename order (schema, logic, security, storage, explicit_grants). Enable the `pg_cron` and `btree_gist` extensions first (Database → Extensions).

Do **not** run `scripts/seed.mjs` against production. It refuses to by default; the demo accounts are for local development only.

Check that `pg_cron` is enabled (**Database → Extensions → pg_cron**). The migration schedules `sakan-sync-booking-states` every 10 minutes (expires unanswered requests, completes past stays). If it was not available during `db push`, enable the extension and run in the SQL editor:

```sql
select cron.schedule('sakan-sync-booking-states', '*/10 * * * *', 'select public.sync_booking_states()');
```

## 3. Configure authentication

**Authentication → URL Configuration**
- Site URL: `https://YOUR-GITHUB-USERNAME.github.io/sakan/` (or your custom domain)
- Redirect URLs: add the same URL.

**Authentication → Providers → Email**
- ✅ Confirm email: **on** (prevents fake sign-ups)
- Minimum password length: **8**

**Authentication → Emails → SMTP Settings** (important)
Supabase's built-in email sender is only for testing (a handful of emails per hour). Without a real sender, password-reset and confirmation emails silently stop arriving.

Sakan production currently sends through **Gmail** (`housingsakan@gmail.com`, about 500 emails/day), which needs no phone verification by SMS:

| Field | Value |
|---|---|
| Host / Port | `smtp.gmail.com` / `587` |
| Username | `housingsakan@gmail.com` |
| Password | a Google **app password** (myaccount.google.com/apppasswords; requires 2-Step Verification) |
| Sender | `housingsakan@gmail.com`, name `سكن` |

Then **Authentication → Rate Limits** → emails per hour ≈ 100. Once you own a domain, move to Resend or Brevo with the domain verified (better inbox placement, higher limits).

**Email templates** (Arabic first, English below) live in `supabase/templates/` (the local stack uses them too, and the E2E reset test checks the subject). In **Authentication → Emails → Templates**, for each type paste the file's content and set the subject:

| Template | File | Subject |
|---|---|---|
| Confirm signup | `confirmation.html` | أكّد بريدك في سكن | Confirm your Sakan email |
| Reset password | `recovery.html` | إعادة تعيين كلمة المرور في سكن | Reset your Sakan password |
| Change email address | `email_change.html` | تأكيد تغيير البريد في سكن | Confirm your new Sakan email |

**Sign in with Google** (optional; the "Continue with Google" button appears by itself once this is on)

1. Open **console.cloud.google.com** with the Sakan Google account → create a project named *Sakan*.
2. **APIs & Services → OAuth consent screen** (Google Auth Platform → Branding): app name `Sakan`, support email `housingsakan@gmail.com`, authorised domains `mo-badawi.github.io` and `supabase.co`. Audience: **External**, then **Publish app** (sign-in with name and email needs no Google review).
3. **Clients → Create client → Web application**
   - Authorised JavaScript origins: `https://mo-badawi.github.io`
   - Authorised redirect URIs: `https://oimqcbiuchuajzbmnqga.supabase.co/auth/v1/callback`
4. Copy the **Client ID** and **Client secret**. Paste them only into Supabase: **Authentication → Sign In / Providers → Google** → enable → paste → Save. (Never put the secret in the code or the repo.)
5. Check **Authentication → URL Configuration** lists `https://mo-badawi.github.io/Sakan/` as Site URL and Redirect URL.

A new Google account lands on *خطوة أخيرة / One more step* (`#/welcome`) to add a mobile number and choose student or owner. If someone already has an email account with the same Gmail address, Supabase links the two. Google's screen says "to continue to oimqcbiuchuajzbmnqga.supabase.co"; a custom auth domain (paid Supabase add-on) would show Sakan's own domain instead.

## 4. Create the first admin

1. Open the deployed app and sign up normally with your own email.
2. In Supabase **SQL Editor** run:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```

From then on, promote other admins from **Admin → المستخدمون** inside the app.

## 5. Point the frontend at production

Edit `js/config.js`:

```js
const PRODUCTION = {
  supabaseUrl: 'https://abcdefghijkl.supabase.co',
  supabaseKey: 'sb_publishable_xxxxxxxxxxxxxxxxxxxx',
};
```

Commit and push. The publishable key is safe to commit: security is enforced by the database's Row Level Security policies, and the test suite in `tests/api/` proves them.

## 6. Publish on GitHub Pages

1. GitHub repo → **Settings → Pages** → Source: **GitHub Actions**.
2. Every push to `main` deploys automatically (or **Actions → Deploy to GitHub Pages → Run workflow**).
3. The app is live at `https://mo-badawi.github.io/Sakan/`.

The workflow publishes only the app files (not tests, scripts or database files).

**Preview mode.** While `js/config.js` still has the placeholder production values, the deployed site runs in *preview mode*: a banner says so, browsing works on demo data from `preview/` (search, filters, listing pages, calendar, prices), and sign-in, sign-up and booking show a "not connected yet" message. Nothing is sent anywhere. Refresh the demo data with `npm run db:reset && node scripts/export-preview.mjs`. Once you fill in `js/config.js`, the same deploy becomes the real app automatically.

**Custom domain** (e.g. `sakan.ps`): Settings → Pages → Custom domain, then add the domain to Supabase Site URL / Redirect URLs.

**Netlify alternative:** drag the folder onto app.netlify.com/drop, or connect the repo with publish directory `.` and no build command.

## 7. Before you invite real users: checklist

- [ ] Email confirmation on, custom SMTP connected, Arabic templates pasted, test a password reset end to end
- [ ] pg_cron job present: `select * from cron.job;`
- [ ] First admin created; demo accounts **not** present in production
- [ ] Platform settings reviewed in **Admin → الإعدادات** (commission %, response window, support WhatsApp)
- [ ] Terms & privacy text in *كيف يعمل سكن* reviewed (ideally by a lawyer)
- [ ] Supabase plan upgraded to Pro (no auto-pause, daily backups)
- [ ] 20+ owners onboarded and verified before announcing to students (see docs/WORKFLOWS.md §9)

## Updating the database later

### Pending migrations to run in production

Run these in **SQL Editor** (paste the whole file, Run) if they are not applied yet. Each is safe to run once:

| File | What it does | If you skip it |
|---|---|---|
| `20261223000100_english_names.sql` | English city names for universities, English names in listing cards | English mode shows university/city names in Arabic |
| `20261224000100_listing_english_demo.sql` (after the one above) | Optional English title/area/description/rules for listings, sample-listing flag, sample listings can't be booked, English titles in notifications | The app fails to load listings (it now asks for these columns) |

### Sample studios (optional)

`supabase/demo/demo_studios.sql` adds 3 sample studios per university (24, in Arabic and English) so the app doesn't look empty while real owners join. They carry a *إعلان تجريبي / Sample listing* badge, appear after real listings and cannot be booked. Run it in the SQL Editor after the migrations above (running it again replaces them). Remove them all later with `supabase/demo/remove_demo_studios.sql`. Their pictures are illustrations in `assets/demo/` (`node scripts/make-demo-photos.mjs`).

Never edit tables by hand in production. Create a new migration:

```bash
npx supabase migration new add_something
# write SQL in the new file, test locally:
npm run db:reset && npm test
npx supabase db push
```
