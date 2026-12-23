// Local demo data. Creates demo accounts, listings with photos, and bookings in
// every state. LOCAL DEVELOPMENT ONLY: refuses to run against a non-local URL.
// Run: npm run db:reset   (resets the database, then runs this script)
import { createClient } from '@supabase/supabase-js';
import { readFileSync, readdirSync } from 'node:fs';
import { localSecretKey } from './local-env.mjs';

const API_URL = process.env.SUPABASE_URL || 'http://127.0.0.1:54321';
const KEY = localSecretKey();
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(API_URL) && process.env.SEED_ALLOW_REMOTE !== 'yes') {
  console.error(`Refusing to seed ${API_URL}: demo data is for local development only.`);
  process.exit(1);
}

const sb = createClient(API_URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const PASSWORD = 'Sakan-demo-2026';
const must = ({ data, error }) => { if (error) throw error; return data; };

const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

async function user(email, meta) {
  const existing = must(await sb.auth.admin.listUsers({ perPage: 1000 })).users.find((u) => u.email === email);
  if (existing) return existing.id;
  return must(await sb.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: meta })).user.id;
}

const photosDir = new URL('../supabase/seed-photos/', import.meta.url).pathname;
const photoFiles = readdirSync(photosDir).filter((f) => f.endsWith('.jpg')).sort();

async function listing(ownerId, data, photoSet) {
  const row = must(await sb.from('listings').insert({ owner_id: ownerId, ...data }).select().single());
  for (const [i, f] of photoSet.entries()) {
    const path = `${ownerId}/${row.id}/${f}`;
    must(await sb.storage.from('listing-photos').upload(path, readFileSync(photosDir + f), { contentType: 'image/jpeg', upsert: true }));
    must(await sb.from('listing_photos').insert({ listing_id: row.id, path, position: i }));
  }
  return row;
}

async function booking(listingRow, studentId, checkIn, checkOut, status, extra = {}) {
  const nights = (new Date(checkOut) - new Date(checkIn)) / 86400000;
  const total = Number(listingRow.price_night) * nights;
  return must(await sb.from('bookings').insert({
    listing_id: listingRow.id, student_id: studentId, owner_id: listingRow.owner_id,
    check_in: checkIn, check_out: checkOut, guests: 1, price_night: listingRow.price_night,
    price_week: listingRow.price_week, total, commission_rate: 0.08, commission_amount: Math.round(total * 8) / 100,
    status, expires_at: new Date(Date.now() + 20 * 3600e3).toISOString(),
    responded_at: status === 'requested' ? null : new Date().toISOString(), ...extra,
  }).select().single());
}

const { count } = await sb.from('listings').select('id', { count: 'exact', head: true });
if (count > 0) {
  console.log('Database already has listings; run `npm run db:reset` for a fresh seed.');
  process.exit(0);
}

const admin = await user('admin@sakan.test', { role: 'student', full_name: 'مشرف سكن', phone: '0599000001' });
must(await sb.from('profiles').update({ role: 'admin' }).eq('id', admin));
const owner = await user('owner@sakan.test', { role: 'owner', full_name: 'أبو أحمد الخليلي', phone: '0599111222', university_id: 1 });
const owner2 = await user('owner2@sakan.test', { role: 'owner', full_name: 'سلمى عودة', phone: '0568333444', university_id: 1 });
const student = await user('student@sakan.test', { role: 'student', full_name: 'لين ناصر', phone: '0597555666', university_id: 1 });
const student2 = await user('student2@sakan.test', { role: 'student', full_name: 'محمد عمر', phone: '0597777888', university_id: 2 });
must(await sb.from('profiles').update({ verified: true }).eq('id', owner));

const P = (i) => photoFiles.slice(i * 3, i * 3 + 3);
const L = {};
L.rafidia = await listing(owner, {
  title_en: 'Furnished room near An-Najah University', area_en: 'Rafidia',
  description_en: 'A quiet, sunny room on the second floor, a 5-minute walk from the new campus.\nSingle bed, study desk, wardrobe and fast internet. The shared kitchen is clean.',
  rules_en: 'No smoking inside the apartment.\nQuiet after 11 pm.',
  title: 'غرفة مفروشة قرب جامعة النجاح', type: 'room', gender: 'any', university_id: 1, area: 'رفيديا', distance_m: 450,
  capacity: 1, price_night: 35, price_week: 200, min_nights: 1, status: 'published',
  amenities: ['wifi', 'heating', 'furnished', 'study_desk', 'water_heater', 'kitchen'],
  description: 'غرفة هادئة ومشمسة في الطابق الثاني، على بعد 5 دقائق مشياً من الحرم الجديد.\nسرير مفرد، مكتب دراسة، خزانة، وإنترنت سريع. المطبخ مشترك ونظيف.',
  rules: 'ممنوع التدخين داخل الشقة.\nالهدوء بعد الساعة 11 ليلاً.',
}, P(0));
L.girls = await listing(owner2, {
  title_en: 'Shared room for female students – Al-Maajeen', area_en: 'Al-Maajeen',
  description_en: 'A bed in a room for two in a female-only apartment. The owner lives in the same building.\nClose to transport to the university.',
  rules_en: 'Female students only. No overnight visitors.',
  title: 'سكن طالبات مشترك – المعاجين', type: 'shared_room', gender: 'female', university_id: 1, area: 'المعاجين', distance_m: 900,
  capacity: 2, price_night: 25, price_week: 150, min_nights: 1, status: 'published',
  amenities: ['wifi', 'ac', 'heating', 'kitchen', 'washer', 'furnished', 'water_heater'],
  description: 'سرير في غرفة لطالبتين داخل شقة طالبات فقط. المالكة تسكن في نفس العمارة.\nقريب من المواصلات إلى الجامعة.',
  rules: 'للطالبات فقط. لا يُسمح بالزيارات الليلية.',
}, P(1));
L.studio = await listing(owner, {
  title_en: 'Private studio with its own bathroom', area_en: 'Old Campus',
  description_en: 'A whole studio with a private entrance, small kitchen and private bathroom. Good for two students, or one who wants full privacy.',
  rules_en: 'Minimum stay is two nights.',
  title: 'استوديو مستقل بحمّام خاص', type: 'studio', gender: 'any', university_id: 1, area: 'الجامعة القديمة', distance_m: 300,
  capacity: 2, price_night: 60, price_week: 350, min_nights: 2, status: 'published',
  amenities: ['wifi', 'ac', 'heating', 'kitchen', 'private_bathroom', 'furnished', 'study_desk', 'balcony'],
  description: 'استوديو كامل بمدخل خاص ومطبخ صغير وحمام خاص. مناسب لطالبين أو لطالب يريد خصوصية تامة.',
  rules: 'أقل مدة ليلتان.',
}, P(2));
L.boys = await listing(owner2, {
  title_en: 'Room for male students on Amman Street', area_en: 'Amman Street',
  description_en: 'A private room in a student apartment, with parking. Transport runs all day.',
  title: 'غرفة للطلاب في شارع عمّان', type: 'room', gender: 'male', university_id: 1, area: 'شارع عمّان', distance_m: 1500,
  capacity: 1, price_night: 28, price_week: null, min_nights: 1, status: 'published',
  amenities: ['wifi', 'heating', 'furnished', 'parking'],
  description: 'غرفة خاصة في شقة طلاب، مع موقف سيارة. المواصلات متوفرة طوال اليوم.',
}, P(3));
L.birzeit = await listing(owner, {
  title_en: 'Small apartment near Birzeit University', area_en: 'Birzeit Old Town',
  description_en: 'Two bedrooms, a living room and a kitchen. Good for a group of students during exams.',
  title: 'شقة صغيرة قرب جامعة بيرزيت', type: 'apartment', gender: 'any', university_id: 2, area: 'بيرزيت البلد', distance_m: 1200,
  capacity: 3, price_night: 80, price_week: 450, min_nights: 1, status: 'published',
  amenities: ['wifi', 'heating', 'kitchen', 'washer', 'furnished', 'water_heater'],
  description: 'شقة بغرفتي نوم وصالة ومطبخ، مناسبة لمجموعة طلاب في أيام الامتحانات.',
}, P(4));
L.pending = await listing(owner2, {
  title: 'غرفة جديدة قرب مستشفى النجاح', type: 'room', gender: 'female', university_id: 1, area: 'الجنيد', distance_m: 700,
  capacity: 1, price_night: 30, min_nights: 1, status: 'pending',
  amenities: ['wifi', 'ac', 'furnished'], description: 'غرفة لطالبات الطب والتمريض قرب الحرم الطبي.',
}, P(5));

// Bookings in every state (inserted with the service role for realistic history).
const past = await booking(L.rafidia, student, day(-12), day(-10), 'completed');
must(await sb.from('reviews').insert({ booking_id: past.id, listing_id: L.rafidia.id, student_id: student, rating: 5, comment: 'الغرفة نظيفة جداً وقريبة من الجامعة، وأبو أحمد متعاون.' }));
const past2 = await booking(L.girls, student, day(-20), day(-18), 'completed');
must(await sb.from('reviews').insert({ booking_id: past2.id, listing_id: L.girls.id, student_id: student, rating: 4, comment: 'مكان آمن ومريح. الإنترنت كان بطيئاً أحياناً.' }));
await booking(L.rafidia, student, day(3), day(5), 'accepted');
await booking(L.studio, student2, day(6), day(8), 'requested', { message: 'مرحباً، عندي امتحانات يومي الأحد والإثنين.' });
await booking(L.boys, student2, day(-30), day(-28), 'completed', { commission_settled_at: new Date().toISOString() });
must(await sb.from('availability_blocks').insert({ listing_id: L.rafidia.id, start_date: day(14), end_date: day(18), note: 'زيارة عائلية' }));

// Historic rows above fired "new request" notifications; start the demo with a clean inbox
// except for what genuinely needs attention.
must(await sb.from('notifications').delete().neq('type', 'listing_submitted'));

console.log(`Seeded: 5 accounts, ${Object.keys(L).length} listings, bookings and reviews.
  admin@sakan.test · owner@sakan.test · owner2@sakan.test · student@sakan.test · student2@sakan.test
  password for all: ${PASSWORD}`);
