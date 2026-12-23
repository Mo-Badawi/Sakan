// API & security suite: exercises the database exactly as a browser would,
// with the public anon key. Run: npm run test:api (local Supabase must be running).
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { service, anon, makeUser, publishedListing, backdate, day, errCode } from './helpers.mjs';

let admin, owner, owner2, student, student2;

before(async () => {
  [admin, owner, owner2, student, student2] = await Promise.all([
    makeUser('admin'), makeUser('owner'), makeUser('owner'), makeUser('student'), makeUser('student'),
  ]);
});

describe('accounts & roles', () => {
  test('sign-up creates a profile with the chosen role', async () => {
    const { data } = await owner.client.from('profiles').select('*').eq('id', owner.id).single();
    assert.equal(data.role, 'owner');
    assert.equal(data.phone, '0599000000');
    assert.equal(data.verified, false);
  });

  test('choosing "admin" at sign-up silently falls back to student', async () => {
    const u = await makeUser('admin-attempt', { role: 'admin' });
    // makeUser only promotes when role === 'admin'; here metadata says admin but we didn't promote.
    const { data } = await u.client.from('profiles').select('role').eq('id', u.id).single();
    assert.equal(data.role, 'student');
  });

  test('a user cannot promote themselves to admin', async () => {
    const r = await student.client.from('profiles').update({ role: 'admin' }).eq('id', student.id);
    assert.equal(errCode(r), 'ROLE_CHANGE_FORBIDDEN');
  });

  test('a user cannot mark themselves verified', async () => {
    await owner.client.from('profiles').update({ verified: true, full_name: 'Owner Renamed' }).eq('id', owner.id);
    const { data } = await service.from('profiles').select('verified, full_name').eq('id', owner.id).single();
    assert.equal(data.verified, false);
    assert.equal(data.full_name, 'Owner Renamed');
  });

  test('a student may upgrade to owner, but an owner cannot downgrade by themselves', async () => {
    const u = await makeUser('student');
    const up = await u.client.from('profiles').update({ role: 'owner' }).eq('id', u.id);
    assert.equal(up.error, null);
    const down = await u.client.from('profiles').update({ role: 'student' }).eq('id', u.id);
    assert.equal(errCode(down), 'ROLE_CHANGE_FORBIDDEN');
  });

  test('profiles are private; only first name is public', async () => {
    const other = await student.client.from('profiles').select('*').eq('id', owner.id);
    assert.deepEqual(other.data, []);
    const pub = await anon().from('public_profiles').select('*').eq('id', owner.id).single();
    assert.equal(pub.data.display_name, 'Owner');
    assert.equal(pub.data.phone, undefined);
  });

  test('admins can verify owners', async () => {
    const r = await admin.client.from('profiles').update({ verified: true }).eq('id', owner2.id).select().single();
    assert.equal(r.data.verified, true);
  });
});

describe('listing moderation', () => {
  test('students cannot create listings', async () => {
    const r = await student.client.from('listings').insert({
      owner_id: student.id, title: 'غرفة طالب', university_id: 1, area: 'رفيديا', price_night: 20,
    });
    assert.ok(r.error);
  });

  test('owners cannot publish their own listing directly', async () => {
    const ins = await owner.client.from('listings').insert({
      owner_id: owner.id, title: 'غرفة منشورة مباشرة', university_id: 1, area: 'رفيديا', price_night: 20, status: 'published',
    });
    assert.equal(errCode(ins), 'INVALID_STATUS_TRANSITION');

    const draft = await owner.client.from('listings').insert({
      owner_id: owner.id, title: 'مسودة غرفة', university_id: 1, area: 'رفيديا', price_night: 20,
    }).select().single();
    assert.equal(draft.data.status, 'draft');
    const pub = await owner.client.from('listings').update({ status: 'published' }).eq('id', draft.data.id);
    assert.equal(errCode(pub), 'INVALID_STATUS_TRANSITION');
  });

  test('owners cannot create listings for someone else', async () => {
    const r = await owner.client.from('listings').insert({
      owner_id: owner2.id, title: 'إعلان لمالك آخر', university_id: 1, area: 'رفيديا', price_night: 20,
    });
    assert.ok(r.error);
  });

  test('pending listings are hidden from the public until an admin approves', async () => {
    const { data: l } = await owner.client.from('listings').insert({
      owner_id: owner.id, title: 'شقة بانتظار المراجعة', university_id: 1, area: 'المعاجين', price_night: 40, status: 'pending',
    }).select().single();

    assert.deepEqual((await anon().from('listings').select('id').eq('id', l.id)).data, []);
    assert.deepEqual((await student.client.from('listings').select('id').eq('id', l.id)).data, []);

    // Admin got a notification about the submission.
    const n = await admin.client.from('notifications').select('type, data').eq('type', 'listing_submitted');
    assert.ok(n.data.some((x) => x.data.listing_id === l.id));

    const rej = await admin.client.from('listings')
      .update({ status: 'rejected', rejection_reason: 'الصور غير واضحة' }).eq('id', l.id).select().single();
    assert.equal(rej.data.rejection_reason, 'الصور غير واضحة');
    assert.equal(rej.data.reviewed_by, admin.id);

    const resub = await owner.client.from('listings').update({ status: 'pending' }).eq('id', l.id).select().single();
    assert.equal(resub.data.status, 'pending');
    assert.equal(resub.data.rejection_reason, null);

    await admin.client.from('listings').update({ status: 'published' }).eq('id', l.id);
    assert.equal((await anon().from('listings').select('id').eq('id', l.id)).data.length, 1);

    const notes = await owner.client.from('notifications').select('type').in('type', ['listing_rejected', 'listing_published']);
    assert.deepEqual(notes.data.map((x) => x.type).sort(), ['listing_published', 'listing_rejected']);
  });

  test('owners can pause and reactivate a published listing', async () => {
    const l = await publishedListing(owner, admin);
    const p = await owner.client.from('listings').update({ status: 'paused' }).eq('id', l.id).select().single();
    assert.equal(p.data.status, 'paused');
    const a = await owner.client.from('listings').update({ status: 'published' }).eq('id', l.id).select().single();
    assert.equal(a.data.status, 'published');
  });

  test('owners cannot tamper with ratings or reviewer fields', async () => {
    const l = await publishedListing(owner, admin);
    await owner.client.from('listings').update({ rating_avg: 5, rating_count: 99, reviewed_by: owner.id }).eq('id', l.id);
    const { data } = await service.from('listings').select('rating_avg, rating_count, reviewed_by').eq('id', l.id).single();
    assert.equal(Number(data.rating_avg), 0);
    assert.equal(data.rating_count, 0);
    assert.equal(data.reviewed_by, admin.id);
  });

  test('admins can create a listing on behalf of an owner', async () => {
    const r = await admin.client.from('listings').insert({
      owner_id: owner2.id, title: 'استوديو أضافه المشرف', university_id: 1, area: 'الجامعة القديمة',
      price_night: 50, status: 'published', type: 'studio',
    }).select().single();
    assert.equal(r.error, null);
    assert.equal(r.data.created_by, admin.id);
    const mine = await owner2.client.from('listings').select('id').eq('id', r.data.id);
    assert.equal(mine.data.length, 1);
  });

  test('search returns only published listings and respects filters', async () => {
    const l = await publishedListing(owner, admin, { title: 'سكن بنات فقط للبحث', gender: 'female', price_night: 22 });
    const all = await anon().rpc('search_listings', {});
    assert.ok(all.data.every((x) => x.status === 'published'));
    const males = await anon().rpc('search_listings', { p_gender: 'male' });
    assert.ok(!males.data.some((x) => x.id === l.id));
    const cheap = await anon().rpc('search_listings', { p_max_price: 25, p_query: 'للبحث' });
    assert.deepEqual(cheap.data.map((x) => x.id), [l.id]);
  });
});

describe('bookings', () => {
  let listing;
  before(async () => {
    listing = await publishedListing(owner, admin, { price_night: 30, price_week: 180 });
  });

  test('price is computed on the server (weekly rate applied)', async () => {
    // 9 nights = 1 week (180) + 2 nights (60) = 240
    const r = await student.client.rpc('request_booking', {
      p_listing_id: listing.id, p_check_in: day(10), p_check_out: day(19), p_guests: 1, p_message: 'مرحبا',
    });
    assert.equal(r.error, null);
    assert.equal(Number(r.data.total), 240);
    assert.equal(Number(r.data.commission_amount), 19.2); // 8% default
    assert.equal(r.data.status, 'requested');
  });

  test('bookings cannot be inserted directly, bypassing the rules', async () => {
    const r = await student.client.from('bookings').insert({
      listing_id: listing.id, student_id: student.id, owner_id: owner.id,
      check_in: day(40), check_out: day(41), price_night: 1, total: 1, commission_rate: 0,
      commission_amount: 0, expires_at: new Date().toISOString(), status: 'accepted',
    });
    assert.ok(r.error);
  });

  test('only students can request, and not on their own listing', async () => {
    const r = await owner2.client.rpc('request_booking', { p_listing_id: listing.id, p_check_in: day(30), p_check_out: day(31) });
    assert.equal(errCode(r), 'STUDENTS_ONLY');
  });

  test('validation: past dates, minimum nights, guests', async () => {
    const past = await student.client.rpc('request_booking', { p_listing_id: listing.id, p_check_in: day(-2), p_check_out: day(1) });
    assert.equal(errCode(past), 'DATE_IN_PAST');
    const guests = await student.client.rpc('request_booking', { p_listing_id: listing.id, p_check_in: day(50), p_check_out: day(51), p_guests: 5 });
    assert.equal(errCode(guests), 'TOO_MANY_GUESTS');
    const l2 = await publishedListing(owner, admin, { min_nights: 3 });
    const short = await student.client.rpc('request_booking', { p_listing_id: l2.id, p_check_in: day(5), p_check_out: day(6) });
    assert.equal(errCode(short), 'MIN_NIGHTS');
  });

  test('a phone number is required before requesting', async () => {
    const s = await makeUser('student', { phone: '' });
    const r = await s.client.rpc('request_booking', { p_listing_id: listing.id, p_check_in: day(60), p_check_out: day(61) });
    assert.equal(errCode(r), 'PHONE_REQUIRED');
  });

  test('accepting one request declines overlapping ones and blocks those dates for good', async () => {
    const a = await student.client.rpc('request_booking', { p_listing_id: listing.id, p_check_in: day(20), p_check_out: day(23) });
    const b = await student2.client.rpc('request_booking', { p_listing_id: listing.id, p_check_in: day(22), p_check_out: day(24) });
    assert.equal(a.error, null);
    assert.equal(b.error, null);

    // The other student can't see someone else's booking, and can't answer it.
    assert.deepEqual((await student2.client.from('bookings').select('id').eq('id', a.data.id)).data, []);
    assert.equal(errCode(await student2.client.rpc('respond_booking', { p_booking_id: a.data.id, p_accept: true })), 'NOT_FOUND');

    // Phone stays hidden until the owner accepts.
    const before = await student.client.rpc('booking_party', { p_booking_id: a.data.id });
    assert.equal(before.data[0].phone, null);

    const acc = await owner.client.rpc('respond_booking', { p_booking_id: a.data.id, p_accept: true });
    assert.equal(acc.data.status, 'accepted');

    const after = await student.client.rpc('booking_party', { p_booking_id: a.data.id });
    assert.equal(after.data[0].phone, '0599000000');

    const bNow = await student2.client.from('bookings').select('status, decline_reason').eq('id', b.data.id).single();
    assert.equal(bNow.data.status, 'declined');
    assert.equal(bNow.data.decline_reason, 'DATES_TAKEN');

    const again = await student2.client.rpc('request_booking', { p_listing_id: listing.id, p_check_in: day(21), p_check_out: day(22) });
    assert.equal(errCode(again), 'DATES_UNAVAILABLE');

    const un = await anon().rpc('listing_unavailable', { p_listing_id: listing.id });
    assert.ok(un.data.some((x) => x.kind === 'booked' && x.start_date === day(20)));

    const notes = await student.client.from('notifications').select('type').eq('type', 'booking_accepted');
    assert.ok(notes.data.length >= 1);
  });

  test('the database rejects a double booking even if the RPC checks are bypassed', async () => {
    const a = await student.client.rpc('request_booking', { p_listing_id: listing.id, p_check_in: day(70), p_check_out: day(72) });
    await owner.client.rpc('respond_booking', { p_booking_id: a.data.id, p_accept: true });
    const clash = await service.from('bookings').insert({
      listing_id: listing.id, student_id: student2.id, owner_id: owner.id, check_in: day(71), check_out: day(73),
      price_night: 30, total: 60, commission_rate: 0.08, commission_amount: 4.8,
      expires_at: new Date().toISOString(), status: 'accepted',
    });
    assert.match(clash.error.message, /no_double_booking/);
  });

  test('owner-blocked dates cannot be requested', async () => {
    const blk = await owner.client.from('availability_blocks').insert({ listing_id: listing.id, start_date: day(80), end_date: day(85) });
    assert.equal(blk.error, null);
    const r = await student.client.rpc('request_booking', { p_listing_id: listing.id, p_check_in: day(84), p_check_out: day(86) });
    assert.equal(errCode(r), 'DATES_UNAVAILABLE');
    const other = await owner2.client.from('availability_blocks').insert({ listing_id: listing.id, start_date: day(90), end_date: day(91) });
    assert.ok(other.error);
    const search = await anon().rpc('search_listings', { p_check_in: day(81), p_check_out: day(82) });
    assert.ok(!search.data.some((x) => x.id === listing.id));
  });

  test('cancellation rules', async () => {
    const req = await student.client.rpc('request_booking', { p_listing_id: listing.id, p_check_in: day(100), p_check_out: day(101) });
    assert.equal(errCode(await owner.client.rpc('cancel_booking', { p_booking_id: req.data.id })), 'CANNOT_CANCEL');
    const c = await student.client.rpc('cancel_booking', { p_booking_id: req.data.id, p_reason: 'تغيّر موعد المحاضرة' });
    assert.equal(c.data.status, 'cancelled');
    assert.equal(c.data.cancelled_by, 'student');
    const n = await owner.client.from('notifications').select('data').eq('type', 'booking_cancelled');
    assert.ok(n.data.some((x) => x.data.booking_id === req.data.id));
  });

  test('requests expire when the owner does not answer in time', async () => {
    const r = await student.client.rpc('request_booking', { p_listing_id: listing.id, p_check_in: day(110), p_check_out: day(111) });
    await service.from('bookings').update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq('id', r.data.id);
    await student.client.rpc('sync_booking_states');
    const { data } = await student.client.from('bookings').select('status').eq('id', r.data.id).single();
    assert.equal(data.status, 'expired');
    const late = await owner.client.rpc('respond_booking', { p_booking_id: r.data.id, p_accept: true });
    assert.equal(errCode(late), 'INVALID_STATUS_TRANSITION');
  });

  test('completed stays can be reviewed once, which updates the listing rating', async () => {
    const r = await student.client.rpc('request_booking', { p_listing_id: listing.id, p_check_in: day(120), p_check_out: day(122) });
    const early = await student.client.from('reviews').insert({ booking_id: r.data.id, listing_id: listing.id, student_id: student.id, rating: 5 });
    assert.ok(early.error, 'cannot review before the stay');

    await owner.client.rpc('respond_booking', { p_booking_id: r.data.id, p_accept: true });
    await backdate(r.data.id, day(-5), day(-3));
    await student.client.rpc('sync_booking_states');
    const b = await student.client.from('bookings').select('status').eq('id', r.data.id).single();
    assert.equal(b.data.status, 'completed');

    const other = await student2.client.from('reviews').insert({ booking_id: r.data.id, listing_id: listing.id, student_id: student2.id, rating: 1 });
    assert.ok(other.error, 'cannot review someone else’s stay');

    const rev = await student.client.from('reviews').insert({ booking_id: r.data.id, listing_id: listing.id, student_id: student.id, rating: 4, comment: 'نظيف وقريب' });
    assert.equal(rev.error, null);
    const dup = await student.client.from('reviews').insert({ booking_id: r.data.id, listing_id: listing.id, student_id: student.id, rating: 1 });
    assert.ok(dup.error, 'only one review per stay');

    const l = await anon().from('listings').select('rating_avg, rating_count').eq('id', listing.id).single();
    assert.equal(Number(l.data.rating_avg), 4);
    assert.equal(l.data.rating_count, 1);
  });

  test('commission is tracked per owner and settled by admins only', async () => {
    const stats = await owner.client.rpc('owner_stats');
    assert.ok(Number(stats.data.commission_due) > 0);

    assert.equal(errCode(await owner.client.rpc('admin_commissions')), 'ADMIN_ONLY');
    assert.equal(errCode(await owner.client.rpc('admin_stats')), 'ADMIN_ONLY');
    assert.equal(errCode(await student.client.rpc('admin_list_users')), 'ADMIN_ONLY');

    const own = await owner.client.from('bookings').update({ commission_settled_at: new Date().toISOString() }).eq('owner_id', owner.id).select();
    assert.deepEqual(own.data ?? [], [], 'owners cannot mark their own commission as paid');

    const rows = await admin.client.rpc('admin_commissions');
    const mine = rows.data.find((x) => x.owner_id === owner.id);
    assert.ok(Number(mine.commission_due) > 0);
    const n = await admin.client.rpc('admin_settle_commissions', { p_owner_id: owner.id });
    assert.ok(n.data >= 1);
    const after = await owner.client.rpc('owner_stats');
    assert.equal(Number(after.data.commission_due), 0);
  });
});

describe('notifications & favorites', () => {
  test('users only see and update their own notifications', async () => {
    const mine = await owner.client.from('notifications').select('id, user_id');
    assert.ok(mine.data.length > 0);
    assert.ok(mine.data.every((x) => x.user_id === owner.id));
    const steal = await student.client.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', owner.id).select();
    assert.deepEqual(steal.data, []);
    const forge = await student.client.from('notifications').insert({ user_id: owner.id, type: 'x' });
    assert.ok(forge.error);
  });

  test('favorites are private to each user', async () => {
    const l = await publishedListing(owner, admin);
    assert.equal((await student.client.from('favorites').insert({ user_id: student.id, listing_id: l.id })).error, null);
    assert.ok((await student.client.from('favorites').insert({ user_id: student2.id, listing_id: l.id })).error);
    assert.deepEqual((await student2.client.from('favorites').select('*').eq('user_id', student.id)).data, []);
  });
});

describe('photo storage', () => {
  const png = new Blob([Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex')], { type: 'image/png' });

  test('owners upload only into their own folder', async () => {
    const ok = await owner.client.storage.from('listing-photos').upload(`${owner.id}/x/a.png`, png);
    assert.equal(ok.error, null);
    const bad = await owner.client.storage.from('listing-photos').upload(`${owner2.id}/x/a.png`, png);
    assert.ok(bad.error);
    const anonUp = await anon().storage.from('listing-photos').upload(`${owner.id}/x/b.png`, png);
    assert.ok(anonUp.error);
  });

  test('a photo row can only reference a file in that listing’s own folder', async () => {
    const mine = await publishedListing(owner, admin);
    const theirs = await publishedListing(owner2, admin);
    const ok = await owner.client.from('listing_photos').insert({ listing_id: mine.id, path: `${owner.id}/${mine.id}/p1.jpg` });
    assert.equal(ok.error, null);
    const steal = await owner.client.from('listing_photos').insert({ listing_id: mine.id, path: `${owner2.id}/${theirs.id}/p1.jpg` });
    assert.ok(steal.error, 'cannot attach another owner’s file');
  });

  test('admins can upload on an owner’s behalf', async () => {
    const r = await admin.client.storage.from('listing-photos').upload(`${owner2.id}/y/a.png`, png);
    assert.equal(r.error, null);
  });
});

describe('English text & sample listings', () => {
  test('owners can save an English title, area and description, and search finds it', async () => {
    const tag = Math.random().toString(36).slice(2, 8);
    const l = await publishedListing(owner, admin, {
      title_en: `Bright room ${tag}`, area_en: 'Rafidia', description_en: 'Near campus.', rules_en: 'No smoking.',
    });
    assert.equal(l.title_en, `Bright room ${tag}`);
    const r = await anon().rpc('search_listings', { p_query: tag });
    assert.equal(r.error, null);
    assert.deepEqual(r.data.map((c) => c.id), [l.id]);
    assert.equal(r.data[0].area_en, 'Rafidia');
    assert.equal(r.data[0].is_demo, false);
  });

  test('notifications carry the English title', async () => {
    const tag = Math.random().toString(36).slice(2, 8);
    const l = await publishedListing(owner, admin, { title_en: `Notify me ${tag}` });
    const n = await owner.client.from('notifications').select('data').eq('type', 'listing_published').eq('data->>listing_id', l.id);
    assert.equal(n.data[0].data.title_en, `Notify me ${tag}`);
  });

  test('owners cannot mark their listing as a sample', async () => {
    const ins = await owner.client.from('listings').insert({
      owner_id: owner.id, title: 'غرفة اختبار عينة', type: 'studio', university_id: 1, area: 'رفيديا',
      price_night: 30, status: 'draft', is_demo: true,
    }).select().single();
    assert.equal(ins.error, null);
    assert.equal(ins.data.is_demo, false);
    const upd = await owner.client.from('listings').update({ is_demo: true }).eq('id', ins.data.id).select().single();
    assert.equal(upd.data.is_demo, false);
  });

  test('sample listings cannot be booked', async () => {
    const l = await publishedListing(owner, admin);
    const mark = await admin.client.from('listings').update({ is_demo: true }).eq('id', l.id).select().single();
    assert.equal(mark.data.is_demo, true);
    const r = await student.client.rpc('request_booking', { p_listing_id: l.id, p_check_in: day(5), p_check_out: day(6) });
    assert.equal(errCode(r), 'DEMO_LISTING');
  });
});
