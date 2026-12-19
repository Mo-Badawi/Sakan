# 🏠 سكن | Sakan — Project Plan
**Version 1.0 | May 2026**

---

## 1. The Problem
University students in Palestine attend 1-2 days per week but are forced to rent full monthly apartments — paying for 30 days when they only need 8-10. There is no platform that offers flexible short-term student housing by the night or week.

## 2. The Solution
**Sakan** — A mobile app that connects property owners with university students looking for short-term accommodation (daily/weekly), with full availability calendar, instant booking, and transparent pricing.

---

## 3. Target Market

| Segment | Size | Priority |
|---------|------|----------|
| University students (Palestine) | ~200,000 students | 🔴 Primary |
| Property owners near universities | ~5,000+ units | 🔴 Primary |
| Exchange / visiting students | ~2,000/year | 🟡 Secondary |

**Launch target:** All major Palestinian universities
- An-Najah National University (Nablus)
- Birzeit University (Ramallah)
- Polytechnic University (Hebron)
- Bethlehem University
- Al-Quds University (Jerusalem)

---

## 4. MVP Features (Month 1)

### Student Side
- [ ] Sign up / Login (email + phone)
- [ ] Browse listings with filters (price, gender, location, dates)
- [ ] View listing details (photos, amenities, availability calendar)
- [ ] Book by selecting check-in / check-out dates
- [ ] View my bookings (upcoming / past)
- [ ] Contact owner via WhatsApp

### Owner Side
- [ ] Sign up as property owner
- [ ] Add listing (photos, description, price, amenities, rules)
- [ ] Set availability calendar
- [ ] View incoming booking requests
- [ ] Confirm or reject bookings
- [ ] Owner dashboard (stats, earnings overview)

### NOT in MVP (Phase 2)
- ❌ In-app payments
- ❌ In-app chat
- ❌ Reviews and ratings
- ❌ Map view
- ❌ Push notifications
- ❌ ID verification

---

## 5. Tech Stack

| Layer | Tool | Cost |
|-------|------|------|
| App Builder | FlutterFlow | Free plan |
| Database | Firebase Firestore | Free tier |
| Authentication | Firebase Auth | Free |
| Image Storage | Firebase Storage | Free tier |
| Hosting | Firebase | Free tier |
| Payments (Phase 2) | Stripe or PayPal | % per transaction |

**Total monthly cost to start: $0**

---

## 6. Budget Breakdown ($500-2000)

| Item | Min | Max | Priority |
|------|-----|-----|----------|
| FlutterFlow paid plan | $0 | $75/mo | Only if needed |
| Firebase (Blaze plan) | $0 | $25/mo | Only after growth |
| Google Play Developer Account | $25 | $25 | 🔴 Required |
| Apple Developer Account | $99 | $99 | 🟡 Optional Phase 2 |
| Domain (sakan.ps or sakan.app) | $15 | $40/yr | 🟡 Nice to have |
| Marketing (Instagram ads) | $100 | $500 | 🔴 Important |
| Logo & branding (if needed) | $0 | $150 | 🟡 Optional |
| Testing devices | $0 | $200 | 🟡 Optional |
| **TOTAL** | **~$140** | **~$1,114** | |

**Recommendation: Start with $200 — $25 Google Play + $100 marketing + $75 buffer**

---

## 7. 4-Week Launch Plan

### Week 1 — Build (Days 1-7)
```
Day 1-2   Set up FlutterFlow + Firebase project
Day 3-4   Build Splash + Login + Sign up screens
Day 5-6   Build Home screen + Search + Filters
Day 7     Build Listing Detail screen
```

### Week 2 — Build (Days 8-14)
```
Day 8-9   Build Booking flow screen
Day 10-11 Build My Bookings screen (student)
Day 12-13 Build Owner Dashboard + Add Listing
Day 14    Connect all screens to Firebase
```

### Week 3 — Test (Days 15-21)
```
Day 15-16 Internal testing — find bugs
Day 17-18 Fix bugs, polish UI
Day 19-20 Give app to 5 friends to test (beta)
Day 21    Fix feedback from beta testers
```

### Week 4 — Launch (Days 22-30)
```
Day 22-23 Publish to Google Play (takes 2-3 days to approve)
Day 24-25 Create Instagram + TikTok pages for Sakan
Day 26-27 Record demo video showing the app
Day 28-29 Post in Palestinian university student groups on Facebook
Day 30    🚀 Official launch announcement
```

---

## 8. Marketing Plan (Zero Budget First)

### Free Channels
1. **Facebook Groups** — Post in every Palestinian university student group
   - "طلاب جامعة النجاح", "طلاب بيرزيت", etc.
2. **Instagram** — Create @sakan.ps — post daily content:
   - "هل تدفع إيجار شهر كامل وأنت تحتاج أسبوع فقط؟"
3. **TikTok** — Short videos showing the problem + the solution
4. **WhatsApp** — Personal outreach to student contacts
5. **University notice boards** — Print simple A4 flyers

### Paid (when you have budget)
- Instagram ads targeting Palestinian university students
- Budget: $5-10/day is enough to start

---

## 9. Revenue Model

### Phase 1 (MVP — Free)
- Free for everyone — focus on growth and users

### Phase 2 (Month 3+)
| Model | How | Revenue |
|-------|-----|---------|
| Service fee | 5-10% per booking | Main revenue |
| Featured listings | Owner pays to appear at top | Extra revenue |
| Premium owner | Monthly subscription for analytics | Extra revenue |

**Example:** If 100 bookings/month at average 50₪ = 5,000₪ total → 5% fee = **250₪/month**
At 1,000 bookings/month = **2,500₪/month**

---

## 10. Success Metrics (Month 1)

| Metric | Target |
|--------|--------|
| App downloads | 500+ |
| Registered students | 200+ |
| Active listings | 50+ |
| Completed bookings | 20+ |
| Instagram followers | 300+ |

---

## 11. Risks & Solutions

| Risk | Likelihood | Solution |
|------|-----------|---------|
| Not enough listings at launch | 🔴 High | Manually recruit 20 owners before launch |
| Students don't trust the app | 🟡 Medium | Add owner verification badge |
| Payment issues | 🟡 Medium | Start with WhatsApp contact, no in-app payment |
| Competition copies idea | 🟢 Low | Move fast, build community |

---

## 12. Immediate Next Steps

1. ✅ Designs ready (done!)
2. ⬜ Create FlutterFlow account → flutterflow.io
3. ⬜ Create Firebase project → console.firebase.google.com
4. ⬜ Create Google Play Developer account → $25 one-time
5. ⬜ Create Instagram page @sakan.ps (or similar)
6. ⬜ Find 10 property owners willing to list before launch
7. ⬜ Start building on FlutterFlow

---

*Built with ❤️ for Palestinian students | سكن — لأن وقتك أغلى من أن تضيعه*
