# Sakan — Product Workflows & Decisions

This document explains **how Sakan works as a business** and **why** each workflow was designed this way. The code enforces every rule here; where it matters, the enforcing database function is named.

---

## 1. The big decision: who creates listings?

**Answer: owners create their own listings, an admin approves every listing before it goes live, and at launch the admin also creates listings *on behalf of* owners who are not comfortable with apps.**

| Option | Verdict | Why |
|---|---|---|
| Admin creates every listing | ❌ | You become the bottleneck. A marketplace can't grow faster than one person can type. Owners also can't update prices or close dates without calling you. |
| Owners self-publish instantly | ❌ | Students (and their parents) must trust what they see. One fake or misleading listing in a small market like Nablus damages the brand for everyone. |
| **Owners self-serve + admin approval** | ✅ | Scales like Airbnb, while you keep quality control. This is the standard for trust-sensitive marketplaces. |
| **+ Concierge onboarding at launch** | ✅ | Your first 20–50 owners are older landlords. You visit, take good photos, and build the listing *for* them from the admin panel. They still own and manage it from their own account. |

### How concierge onboarding works in the app
1. Help the owner create an account **on their own phone** (2 minutes: name, phone, email, password, "أنا مالك سكن").
2. On your laptop as admin: **Admin → إعلان لمالك** → pick the owner → fill in details → upload photos → **نشر مباشرة**.
3. The listing belongs to the owner. They receive requests, accept/decline, and close dates themselves. You can still edit it if they ask.

Why the owner needs their own account (instead of you managing it forever): booking requests and the student's phone number must reach the owner directly and immediately, and the 24-hour response window only works if the owner is notified.

---

## 2. Roles

| Role | How you get it | Can do |
|---|---|---|
| **Student** (طالب) | Default at sign-up | Search, favorite, request bookings, cancel, review completed stays |
| **Owner** (مالك سكن) | Chosen at sign-up, or a student upgrades from *حسابي* | Create/edit listings, upload photos, close dates, accept/decline requests, see earnings and commission due |
| **Admin** (مشرف) | **Only** promoted by another admin (or via SQL for the first one) | Everything: moderation, verification, users, all bookings, commissions, settings |

Accounts can be created with email + password or with Google. Google gives a name and email but no phone, so a new Google account first sees a short *One more step* page (mobile number, student or owner) before it can book or list.

Rules enforced in the database (`private.guard_profile`): nobody can make themselves admin, and nobody can mark themselves verified. A student may upgrade to owner by themselves; everything else needs an admin.

---

## 3. Listing lifecycle (moderation)

```mermaid
stateDiagram-v2
    [*] --> draft: owner saves
    draft --> pending: owner submits (3+ photos)
    pending --> draft: owner withdraws to edit
    pending --> published: admin approves
    pending --> rejected: admin rejects (with reason)
    rejected --> pending: owner fixes & resubmits
    published --> paused: owner or admin pauses
    paused --> published: owner reactivates
```

- Owners **cannot** publish directly. The database rejects it (`INVALID_STATUS_TRANSITION`), even through a hand-crafted API request.
- A rejection must include a reason. The owner sees it on the listing and gets a notification.
- After the first approval, owners can edit and pause/reactivate freely (low friction for trusted owners). The admin can always pause a listing that breaks the rules.
- Published listings are **paused, not deleted**, so booking history stays intact.

**What the admin checks before approving:** real photos (not from the internet), price in a sensible range, correct gender policy, area that matches the university, no phone numbers or external links in the description (to keep bookings on the platform).

---

## 4. Booking lifecycle

**Request-to-book, not instant booking.** Early on, owners won't keep calendars perfectly up to date, and many want to know who is staying (especially for girls-only housing). Instant booking can be added later as an option for verified owners with accurate calendars.

```mermaid
stateDiagram-v2
    [*] --> requested: student requests
    requested --> accepted: owner accepts (within 24h)
    requested --> declined: owner declines / dates taken
    requested --> expired: no answer in 24h
    requested --> cancelled: student cancels
    accepted --> cancelled: either side, before check-in
    accepted --> completed: after check-out
    completed --> [*]: student reviews
```

| Rule | Where it's enforced |
|---|---|
| Price is computed on the server from the listing (weekly rate applied per 7 nights). The browser can't set it. | `request_booking()` |
| A listing can **never** be double-booked: two accepted bookings on the same night are physically impossible. | `no_double_booking` exclusion constraint |
| Accepting one request auto-declines overlapping pending requests ("تم حجز هذه التواريخ لطالب آخر"). | `respond_booking()` |
| Owner-closed dates can't be requested and are hidden from date searches. | `availability_blocks` + `private.is_available()` |
| Owner has 24h (configurable) to answer, then the request expires and the student is told to try elsewhere. | `sync_booking_states()` (pg_cron every 10 min + on every read) |
| Max 5 open requests per student (stops spam requests). | `request_booking()` |
| A phone number is required to request. | `request_booking()` → `PHONE_REQUIRED` |
| Check-out is exclusive: a stay 3→5 is 2 nights, and the 5th is free for the next guest. | everywhere |

### Contact details are revealed only after acceptance
Before acceptance, each side sees only the other's first name. After acceptance, `booking_party()` reveals the full name and phone, and the app shows **WhatsApp** and **Call** buttons. This:
- protects students' privacy (important for female students),
- stops owners and students from taking the deal off-platform before it's recorded (which would lose your commission and any record if something goes wrong).

---

## 5. Payments & commission (MVP)

**No online payments in the MVP.** The student pays the owner in cash or by transfer on arrival.

Why:
- Stripe and PayPal don't support merchants in Palestine. Local gateways (bank cards via local acquirers, PalPay, Jawwal Pay) need a registered company and integration work. That's a Phase 2 project, not something to block the launch on.
- Students and owners are already used to paying in person.

How Sakan still earns:
1. Every booking stores a **commission snapshot** (default 8%, configurable 7–10% in *Admin → الإعدادات*). Changing the rate never changes existing bookings.
2. Commission is owed only for **completed** stays. Cancelled or declined bookings cost the owner nothing, which keeps the offer attractive ("you pay only when you earn").
3. Owners see **"عمولة مستحقة لسكن"** on their dashboard.
4. Monthly, the admin opens **العمولات**, contacts each owner (WhatsApp link with the amount pre-filled), collects, and clicks **تم التحصيل**.

**Next: online payment.** Research and a plan are in **[PAYMENTS.md](PAYMENTS.md)**. In short: Stripe and PayPal are unavailable; Lahza (Bank of Palestine) or MEPS/PayTabs can take cards. Automatic splitting is unconfirmed, so the first step is for the student to pay **Sakan's commission online as a booking fee** to confirm, and the rest to the owner on arrival.

**Risk:** owners skipping the platform for repeat guests. Mitigations: contact details are revealed only after acceptance, reviews and the "verified" badge only come from on-platform stays, and later online payment with the commission deducted automatically.

---

## 6. Trust & safety

- **Owner verification** (manual, by admin): a phone call, an ID check, and ideally a visit. Verified owners get a badge and rank first in search.
- **Gender policy** on each listing (girls only / boys only / anyone), with quick filters. This is critical in the local market.
- **Reviews only from real stays:** a review requires a completed booking by that student, one per booking (enforced by RLS + unique constraint).
- **Exact address hidden** until the owner and student talk after acceptance. Listings show the area and distance to campus only.
- **Privacy by default:** profiles are private, and the public view exposes the first name only.

---

## 7. Notifications

Created automatically by database triggers, so they can't be forgotten or faked:

| Event | Who is notified |
|---|---|
| New booking request | Owner |
| Request accepted / declined / expired | Student |
| Booking cancelled | The other party |
| Stay completed (please review) | Student |
| Listing submitted for review | All admins |
| Listing published / rejected (with reason) | Owner |

Shown in the bell icon and *الإشعارات* page. **Next step:** email or WhatsApp delivery for "new request", since owners must respond within 24h (see Roadmap in README).

---

## 8. Admin daily routine

1. **الإعلانات → قيد المراجعة**: approve or reject new listings (target: within 1 working day).
2. **المستخدمون → غير موثّق فقط**: call new owners and verify them.
3. **الحجوزات → بانتظار ردّ المالك**: nudge owners whose requests are about to expire.
4. **Monthly → العمولات**: collect and mark as settled.

---

## 9. Launch playbook (Nablus / An-Najah first)

1. **Supply first.** Recruit 20–30 owners around Rafidia, Al-Ma'ajeen and the old/new campuses *before* telling students. An empty marketplace kills demand.
2. Use **concierge onboarding** (section 1) for every early owner: good photos are the biggest driver of bookings.
3. Verify all launch owners so every listing carries the badge.
4. Launch to students through university Facebook/WhatsApp groups and student councils.
5. Track weekly: listings published, requests, **acceptance rate**, **owner response time**, completed stays, commission collected.
6. Expand university by university (Birzeit, Hebron, Bethlehem…). The data model already supports all of them.
