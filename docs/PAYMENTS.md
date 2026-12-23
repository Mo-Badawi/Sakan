# Online payments for Sakan: options in Palestine

Research notes, December 2026. Goal: take Sakan's commission (default 8%) automatically online, instead of collecting it from owners by hand every month.

> Facts below come from public web pages (links at the end). Fees, split payments and onboarding rules are **not published** by the local gateways, so the "to confirm" items must be asked directly before building anything.

## 1. What is and isn't available

| Option | Available in Palestine? | What it is |
|---|---|---|
| **Stripe** | ❌ No | Not offered to Palestinian businesses. |
| **PayPal** | ❌ No | Palestine is on PayPal's "prohibited countries" list. |
| **Tap, HyperPay, Checkout.com** | ❌ Not listed | Their published coverage is GCC / Jordan / Egypt / Lebanon. |
| **Lahza** (lahza.io), Bank of Palestine | ✅ Yes | Online card gateway: Visa/Mastercard, ILS / USD / JOD, PCI-DSS Level 1, "800+ businesses across Palestine". Payment pages, transactions and refunds API. |
| **MEPS Palestine** (+ PayTabs) | ✅ Yes | Licensed by the Palestine Monetary Authority (2020), Visa/Mastercard acquirer; e-payment gateway launched Oct 2021. Owned with Al Quds Bank, The National Bank, Cairo Amman Bank, Bank of Jordan. PayTabs signed in 2023 to power MEPS's online payments. |
| **Jawwal Pay** | ✅ Yes (wallet) | PMA-licensed payment service provider and e-wallet, ILS only, pay merchants by QR code. No public online-checkout API found. |
| **PalPay** (Mahfazati) | ✅ Yes (wallet) | Domestic wallet from Bank of Palestine and partners; can receive e-commerce payments into the wallet; can't accept payments from abroad. No public API found. |

**Bottom line:** the realistic choices are **Lahza** (simplest, one bank, developer API) or **MEPS / PayTabs** (bank-neutral, PayTabs is a mature platform). Wallets (Jawwal Pay, PalPay) are good as a later extra for students without cards.

## 2. The catch: automatic splitting

The ideal is a **marketplace split**: the student pays, the gateway sends 92% to the owner and 8% to Sakan. Stripe calls this Connect; Paystack calls it subaccounts.

- Lahza's API documentation shows split fields (`subaccount`, `split_code`), but the page looks copied from Paystack (it mentions naira). A developer who integrated Lahza wrote that it has **no split payments, connected accounts or automatic payouts**, only transactions, payment pages and refunds.
- PayTabs supports marketplace-style payments in some of its other markets; whether that is offered through MEPS in Palestine is unknown.

So, for now, **assume no automatic split** and design for it.

## 3. Recommended model: students pay the commission online

Sakan doesn't need to touch the owner's money at all:

1. The student requests, and the owner accepts (as today).
2. To **confirm** the booking, the student pays a **booking fee online = Sakan's commission** (8% of the total). Example: 5 nights × 35 ₪ = 175 ₪, so the student pays **14 ₪ online** now.
3. The student pays the rest (**161 ₪**) to the owner in cash on arrival, as today.
4. The owner's phone number unlocks once the fee is paid (today it unlocks on acceptance).

Why this is the best first step:
- **You get your percentage directly and automatically**, which was the goal. No more chasing owners every month.
- **No payouts to owners**: no need for split payments, owner bank details, or holding other people's money (simpler legally and with the bank).
- The owner gets the same amount as now (total minus 8%).
- A paid fee also filters out students who book and don't show up.
- Small online amounts mean a lower risk of chargebacks and lower card fees.

Later, if the gateway confirms split payments, you can move to **full online payment** (student pays everything online, the owner receives 92% automatically).

### Refund rules to decide (shown to students before paying)
- Owner cancels → full fee refund (automatic, through the gateway's refund API).
- Student cancels more than 48 h before check-in → refund (or credit for the next booking).
- Student cancels later / doesn't show → no refund.

## 4. How it would work in the app (technical plan)

Stays vanilla JS + Supabase. The gateway's **secret key lives only in Supabase Edge Function secrets**, never in the frontend or the repo.

```
student taps "Pay booking fee"
  → Edge Function create-payment   (checks the booking is accepted and unpaid; amount from the DB, never from the browser)
  → gateway payment page (card)    → back to #/bookings/<id>?paid=1
gateway → Edge Function payment-webhook (verifies the signature, re-checks the transaction with the gateway API)
  → booking becomes confirmed, commission marked as settled, owner and student notified
```

Database changes (new migration):
- `payments` table: booking, amount, currency, gateway reference, status (`pending` / `paid` / `refunded` / `failed`), raw event. RLS: the student and the admin read it; nobody writes from the browser.
- Booking flow: `accepted` → payment window (e.g. 12 h, configurable in admin settings) → `confirmed`. Unpaid bookings go back to `expired` and the dates free up.
- `booking_party()` reveals the phone only after payment.
- Admin → Commissions shows online fees as already collected.

Tests: API tests for "can't mark paid from the browser", the webhook signature check, and the amount computed server-side; E2E with the gateway's test keys.

## 5. What you need before applying

- A **registered business** (commercial registration in Palestine) or a company; gateways onboard businesses, not individuals.
- A **business bank account** (Bank of Palestine for Lahza; for MEPS, one of its partner banks).
- The website live with **terms of use, privacy policy and a refund policy** (Sakan has a page for terms; add the refund rules above).
- Ideally your **own domain** (e.g. sakan.ps), which banks trust more than a github.io address.

## 6. Questions to ask (copy into the email or call)

**To Lahza (Bank of Palestine):**
1. Do you support split payments or subaccounts for marketplaces (paying part of a payment to a third party)?
2. What is the fee per card transaction (local and foreign cards), and is there a monthly or setup fee?
3. How soon are funds settled to our account?
4. Do you have test (sandbox) keys, webhooks with signatures, and a refund API?
5. Which currencies can we charge in (ILS / USD / JOD), and do you support Apple Pay / Google Pay?
6. What documents do you need to open a merchant account?

**To MEPS Palestine / PayTabs:** the same questions, plus: which banks can settle the money, and is the PayTabs marketplace (split payout) feature available in Palestine?

**To Jawwal Pay / PalPay (later):** do you have an online checkout API or payment link for websites?

## 7. Suggested order

1. Register the business and open the bank account (if not done).
2. Ask Lahza and MEPS the questions above; compare fees.
3. Get test keys and send them to the Supabase Edge Function secrets (never in chat or the repo).
4. Build the booking-fee flow (section 4) with tests, behind an admin switch "online booking fee on/off".
5. Launch in Nablus first, watch for a few weeks, then make it the default.

## Sources

- Lahza (Bank of Palestine): https://lahza.io/en · API docs: https://api-docs.lahza.io/api-endpoints/transactions
- Integrator notes on Lahza's API (no split / payouts): https://github.com/hlmlmnfngh-source/sarat-connect-plus/pull/36
- Lahza listing (currencies, settlement reports): https://payatlas.com/company/lahza-2797 · https://www.alshayebco.com/modules-showcase/payment_bop · https://waslni.app/launch-ride-hailing-palestine
- MEPS licence and gateway launch (Palestine Monetary Authority): https://www.pma.ps/en/Media/Press-Releases/the-governor-of-palestine-monetary-authority-congratulates-middle-east-payment-services-meps-on-launching-operations-in-palestine · https://www.pma.ps/en/Media/Press-Releases/under-the-auspices-and-participation-of-the-governor-of-palestine-monetary-authority-meps-launches-electronic-payment-gateway
- PayTabs and MEPS: https://thefintechtimes.com/digital-payments-accelerated-in-palestine-by-paytabs-group-and-meps-palestine/ · https://www.zawya.com/en/press-release/companies-news/paytabs-partners-with-meps-to-enter-palestines-emerging-web-commerce-market-h24ldxb3
- Jawwal Pay: https://www.jawwalpay.ps/en/about-us · https://www.jawwalpay.ps/en/business/jawwal-pay-merchants
- PalPay: https://www.palpay.ps/en/who-we-are · https://apps.apple.com/us/app/palpay-mahfazati/id1509672300
- Digital payments in Palestine, PayPal ban, cash-based startups (7amleh): https://7amleh.org/storage/posts/pdf/7617f280-48ed-4881-80bf-b9d215efdb8a.pdf
- Regional gateways' coverage: https://dodopayments.com/blogs/tap-payments-alternatives
