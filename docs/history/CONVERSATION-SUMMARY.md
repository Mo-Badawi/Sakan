# Sakan — Conversation Summary (May–July 2026)

A condensed record of the original chat where Sakan was designed and prototyped, so the work can continue elsewhere.

## 1. The idea (May 2026)

Students in Nablus struggle to find housing, and since classes fall on only one or two days a week, a monthly lease means paying for 30 days to use about 10. Sakan lets owners list rooms with full details and students book by the night or week.

## 2. Design work

- **Static mockups** (`archive/mockups-v0.html`): 6 screens — splash, home, listing detail, booking, my bookings, owner dashboard. Olive palette chosen for a local, trustworthy feel.
- **Figma request:** `.fig` can't be generated directly, so the screens were redrawn as **SVG** (`docs/design/`, 390×844 each) to drag into Figma. Plugins such as html.to.design were mentioned as an alternative.
- **Clickable prototype v1** (`archive/prototype-v1-single-file.html`): screens linked, but many controls were still decorative.
- **Fully functional prototype** (current root files): split into `index.html`, `style.css`, `app.js`, `README.md` for GitHub, with a mock database behind an async `DataService` layer so it can be connected to a real backend.

## 3. Building it as a real app — what was tried

- **Flutter (May 2026):** Flutter SDK installed on Windows at `C:\flutter`, PATH set, VS Code Flutter extension installed. Issues solved along the way: `flutter` not recognized (PATH), VS Code pointing to an old OneDrive SDK path (`dart.flutterSdkPath`), Windows desktop build failing (Visual Studio not installed — switched to running on Chrome). Android Studio was still pending. Starter Dart files are in `archive/flutter-starter/` — **incomplete**: `detail_screen.dart` imports `booking_screen.dart`, which was never written, so it won't compile as-is.
- **Learning estimate given:** Flutter from basics at one hour a day ≈ 6–9 months; FlutterFlow ≈ 3 weeks.
- **Tool comparison:** FlutterFlow recommended for a no-code native app; Replit and React Native judged a poor fit without coding experience (still require code; Replit doesn't publish to app stores).
- **Replit MVP:** an earlier MVP was built on Replit; it went to sleep/expired. Code should still be in the Replit dashboard.

## 4. Project plan (see `docs/project-plan.md`)

- Target: all Palestine (An-Najah, Birzeit, Polytechnic, Bethlehem, Al-Quds).
- Budget: $500–2,000. Launch timeline asked for: one month.
- MVP scope: student sign-up, browse/filter, listing detail, booking, my bookings, WhatsApp contact; owner sign-up, add listing, availability, accept/reject, dashboard. Deferred: payments, chat, reviews, map, push notifications, ID verification.
- Stack suggested: FlutterFlow + Firebase (free tiers); Google Play account $25.
- Biggest risk: launching with no listings — recruit ~20 owners before launch.

## 5. Accelerator application answers (July 2026)

- **Proof of concept:** problem observed among An-Najah students, informal student interviews, a 12-screen interactive prototype shared for feedback, and no existing Palestinian platform for nightly student housing. (Advice: state the real number of people spoken to.)
- **Business model:** B2C two-sided marketplace (owners = supply, students = demand), like Airbnb.
- **Revenue model:** transactional — 7–10% commission per completed booking; later featured listings and a premium owner tier. Key phrases: scalable, asset-light, network effects.
- **SDGs:** primary SDG 4 (Quality Education, target 4.1); secondary SDG 8 (economic growth for owners), SDG 10 (reduced inequalities), SDG 11 (efficient use of existing housing).
- **Milestones drafted:** M1 MVP on Google Play; M2 500 downloads, 50 listings, 100 bookings; M3 commission live, 500–1,000₪/month; M4 1,500 users, 150 listings, 300 bookings/month in 3 cities; M5–6 3,000₪+/month, premium tier, 2 university partnerships.
- **Prototype link:** deploy the HTML via Netlify Drop or GitHub Pages.

## 6. Where it stands now

The web prototype is the most complete artifact. `CLAUDE.md` lists exactly what works, the known gaps, and the recommended next steps.
