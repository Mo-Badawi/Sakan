-- Sample studios: 3 per university (24 in total), in Arabic and English.
--
-- They show visitors what Sakan looks like while real owners join. They are
-- marked `is_demo`, carry a "Sample listing" badge, appear after real listings
-- and cannot be booked (the database refuses with DEMO_LISTING).
-- Pictures are illustrations shipped with the app (assets/demo/).
--
-- Run in the Supabase SQL Editor (production) or locally with psql.
-- Needs migrations 20261223000100 and 20261224000100.
-- Safe to run again: it replaces the previous sample listings.
-- Remove them all with supabase/demo/remove_demo_studios.sql.

begin;

-- 1. A host account for the samples ("سكن" / "Sakan"). It has no password and cannot sign in.
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, reauthentication_token
) values (
  '00000000-0000-4000-8000-00000000d3e0', '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'sample-host@sakan.invalid', '',
  '{"provider":"email","providers":["email"]}', '{"full_name":"سكن","role":"owner"}', now(), now(),
  '', '', '', '', '', ''
) on conflict (id) do nothing;

update public.profiles set role = 'owner', full_name = 'سكن', verified = false
 where id = '00000000-0000-4000-8000-00000000d3e0';

-- 2. Replace earlier samples.
delete from public.favorites where listing_id in (select id from public.listings where is_demo);
delete from public.listings where is_demo;

-- 3. The studios.
create temp table demo_rows on commit drop as
with d (uni, area, area_en, kind, gender, price, week, dist, cap, min_n, amen, pics) as (values
  -- An-Najah, Nablus
  ('najah', 'رفيديا', 'Rafidia', 1, 'any', 55, 320, 400, 2, 1, '{wifi,heating,kitchen,private_bathroom,furnished,study_desk,water_heater}', '{1,2,4}'),
  ('najah', 'المخفية', 'Al-Makhfiya', 2, 'female', 48, 280, 900, 1, 2, '{wifi,ac,heating,private_bathroom,furnished,study_desk}', '{9,8,10}'),
  ('najah', 'الضاحية', 'Al-Dahiya', 3, 'male', 45, 260, 1300, 1, 1, '{wifi,heating,kitchen,furnished,parking,balcony}', '{6,2,5}'),
  -- Birzeit
  ('birzeit', 'بيرزيت البلد', 'Birzeit Old Town', 1, 'any', 60, 350, 1100, 2, 1, '{wifi,heating,kitchen,private_bathroom,furnished,water_heater}', '{7,8,4}'),
  ('birzeit', 'سردا', 'Surda', 2, 'female', 50, 290, 1500, 1, 2, '{wifi,ac,heating,private_bathroom,furnished,study_desk,washer}', '{3,2,10}'),
  ('birzeit', 'أبو قش', 'Abu Qash', 3, 'any', 52, 300, 2200, 2, 1, '{wifi,heating,kitchen,furnished,parking,balcony}', '{12,1,5}'),
  -- Palestine Polytechnic, Hebron
  ('ppu', 'وادي الهرية', 'Wadi Al-Hariya', 1, 'male', 45, 260, 500, 1, 1, '{wifi,heating,kitchen,private_bathroom,furnished}', '{1,8,4}'),
  ('ppu', 'عين سارة', 'Ein Sara', 2, 'any', 58, 340, 1800, 2, 2, '{wifi,ac,heating,private_bathroom,furnished,study_desk,elevator}', '{9,2,10}'),
  ('ppu', 'الحاووز', 'Al-Hawooz', 3, 'female', 50, 290, 1200, 1, 1, '{wifi,heating,kitchen,furnished,balcony,water_heater}', '{6,8,11}'),
  -- Hebron University
  ('hebron', 'رأس الجورة', 'Ras Al-Joura', 1, 'any', 55, 320, 900, 2, 1, '{wifi,heating,kitchen,private_bathroom,furnished,parking}', '{7,2,4}'),
  ('hebron', 'الحرس', 'Al-Haras', 2, 'female', 47, 270, 600, 1, 2, '{wifi,ac,heating,private_bathroom,furnished,study_desk}', '{3,8,10}'),
  ('hebron', 'وادي التفاح', 'Wadi Al-Tuffah', 3, 'male', 44, 250, 1400, 1, 1, '{wifi,heating,kitchen,furnished,balcony}', '{12,2,5}'),
  -- Bethlehem University
  ('bethlehem', 'بيت ساحور', 'Beit Sahour', 1, 'any', 65, 380, 1600, 2, 1, '{wifi,ac,heating,kitchen,private_bathroom,furnished,water_heater}', '{1,8,4}'),
  ('bethlehem', 'بيت جالا', 'Beit Jala', 2, 'female', 55, 320, 2500, 1, 2, '{wifi,heating,private_bathroom,furnished,study_desk,balcony}', '{9,2,10}'),
  ('bethlehem', 'شارع المهد', 'Manger Street', 3, 'any', 60, 350, 700, 2, 1, '{wifi,ac,heating,kitchen,furnished,elevator}', '{6,8,11}'),
  -- Al-Quds University, Abu Dis
  ('alquds', 'أبو ديس', 'Abu Dis', 1, 'any', 50, 290, 450, 2, 1, '{wifi,heating,kitchen,private_bathroom,furnished,study_desk}', '{7,2,4}'),
  ('alquds', 'العيزرية', 'Al-Eizariya', 2, 'female', 48, 280, 1700, 1, 2, '{wifi,ac,heating,private_bathroom,furnished,water_heater}', '{3,8,10}'),
  ('alquds', 'السواحرة الشرقية', 'Al-Sawahra Al-Sharqiya', 3, 'male', 42, 240, 2100, 1, 1, '{wifi,heating,kitchen,furnished,parking,balcony}', '{12,2,5}'),
  -- Arab American University, Jenin
  ('aaup', 'الزبابدة', 'Zababdeh', 1, 'any', 50, 290, 1200, 2, 1, '{wifi,heating,kitchen,private_bathroom,furnished,parking}', '{1,8,4}'),
  ('aaup', 'وسط جنين', 'Jenin City Centre', 2, 'female', 45, 260, 9000, 1, 2, '{wifi,ac,heating,private_bathroom,furnished,study_desk,elevator}', '{9,2,10}'),
  ('aaup', 'الجابريات', 'Al-Jabriyat', 3, 'male', 40, 230, 8000, 1, 1, '{wifi,heating,kitchen,furnished,balcony}', '{6,8,11}'),
  -- Palestine Technical University – Kadoorie, Tulkarm
  ('ptuk', 'ارتاح', 'Irtah', 1, 'any', 45, 260, 600, 2, 1, '{wifi,heating,kitchen,private_bathroom,furnished,water_heater}', '{7,2,4}'),
  ('ptuk', 'شويكة', 'Shweikeh', 2, 'female', 42, 240, 2600, 1, 2, '{wifi,ac,heating,private_bathroom,furnished,study_desk}', '{3,8,10}'),
  ('ptuk', 'ذنابة', 'Thinnaba', 3, 'male', 40, 230, 2000, 1, 1, '{wifi,heating,kitchen,furnished,parking,balcony}', '{12,2,5}')
),
short (slug, ar, en) as (values
  ('najah', 'جامعة النجاح', 'An-Najah University'), ('birzeit', 'جامعة بيرزيت', 'Birzeit University'),
  ('ppu', 'جامعة البوليتكنك', 'Palestine Polytechnic'), ('hebron', 'جامعة الخليل', 'Hebron University'),
  ('bethlehem', 'جامعة بيت لحم', 'Bethlehem University'), ('alquds', 'جامعة القدس', 'Al-Quds University'),
  ('aaup', 'الجامعة العربية الأمريكية', 'the Arab American University'), ('ptuk', 'جامعة خضوري', 'Kadoorie University')
),
rows as (
  select d.*, u.id as university_id, s.ar as uni_ar, s.en as uni_en,
         gen_random_uuid() as lid, row_number() over () as n
    from d
    join public.universities u on u.slug = d.uni
    join short s on s.slug = d.uni
)
select * from rows;

insert into public.listings (
  id, owner_id, title, title_en, type, gender, university_id, area, area_en, distance_m, capacity,
  price_night, price_week, min_nights, amenities, description, description_en, rules, rules_en,
  status, is_demo, created_at
)
select lid, '00000000-0000-4000-8000-00000000d3e0',
  case kind
    when 1 then 'استوديو مفروش بمطبخ صغير – ' || area
    when 2 then 'استوديو هادئ بحمّام خاص قرب ' || uni_ar
    else 'استوديو بشرفة للدراسة – ' || area end,
  case kind
    when 1 then 'Furnished studio with kitchenette – ' || area_en
    when 2 then 'Quiet studio with private bathroom near ' || uni_en
    else 'Studio with a balcony for studying – ' || area_en end,
  'studio', gender::public.gender_policy, university_id, area, area_en, dist, cap,
  price, week, min_n, amen::text[],
  case kind
    when 1 then 'استوديو مستقل في ' || area || '، فيه سرير ومطبخ صغير وحمّام خاص. مناسب للطالب الذي يداوم يومين أو ثلاثة في الأسبوع ويريد مكاناً مرتباً وقريباً من ' || uni_ar || '.'
    when 2 then 'استوديو هادئ في ' || area || ' بإضاءة جيدة ومكتب دراسة، على بعد دقائق من ' || uni_ar || '. مناسب لأيام الامتحانات والمحاضرات المتأخرة.'
    else 'استوديو مريح في ' || area || ' مع شرفة صغيرة وزاوية دراسة. المواصلات إلى ' || uni_ar || ' متوفرة طوال اليوم.' end,
  case kind
    when 1 then 'A self-contained studio in ' || area_en || ' with a bed, a small kitchen and a private bathroom. Good for students on campus two or three days a week who want a tidy place close to ' || uni_en || '.'
    when 2 then 'A quiet, bright studio in ' || area_en || ' with a study desk, a few minutes from ' || uni_en || '. Good for exam days and late lectures.'
    else 'A comfortable studio in ' || area_en || ' with a small balcony and a study corner. Transport to ' || uni_en || ' runs all day.' end,
  'ممنوع التدخين داخل الاستوديو.' || chr(10) || 'الهدوء بعد الساعة 11 ليلاً.',
  'No smoking inside the studio.' || chr(10) || 'Quiet after 11 pm.',
  'published', true, now() - (n || ' hours')::interval
from demo_rows;

insert into public.listing_photos (listing_id, path, position)
select r.lid, 'demo/' || r.lid || '/studio-' || p.pic || '.jpg', p.pos - 1
  from demo_rows r
  cross join lateral unnest(r.pics::int[]) with ordinality as p(pic, pos);

commit;

-- Check: should list 8 universities with 3 sample studios each.
select u.name_en, count(*) as sample_studios
  from public.listings l join public.universities u on u.id = l.university_id
 where l.is_demo group by u.name_en order by u.name_en;
