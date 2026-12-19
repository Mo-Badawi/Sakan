-- =============================================================================
-- Sakan — core schema
-- Tables, enums, reference data. Business rules live in *_logic.sql,
-- access control in *_security.sql, file storage in *_storage.sql.
-- =============================================================================

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------- enums
create type public.user_role      as enum ('student', 'owner', 'admin');
create type public.listing_status as enum ('draft', 'pending', 'published', 'rejected', 'paused');
create type public.listing_type   as enum ('room', 'shared_room', 'studio', 'apartment');
create type public.gender_policy  as enum ('female', 'male', 'any');
create type public.booking_status as enum ('requested', 'accepted', 'declined', 'cancelled', 'expired', 'completed');

-- ---------------------------------------------------------------- settings
-- Single-row table holding platform-wide business settings (editable by admins).
create table public.platform_settings (
  id                boolean primary key default true check (id),
  commission_rate   numeric(4,3) not null default 0.080 check (commission_rate between 0 and 0.5),
  request_ttl_hours integer      not null default 24    check (request_ttl_hours between 1 and 168),
  max_nights        integer      not null default 60    check (max_nights between 1 and 365),
  max_open_requests integer      not null default 5     check (max_open_requests between 1 and 50),
  support_whatsapp  text,
  updated_at        timestamptz  not null default now()
);
insert into public.platform_settings (id) values (true);

-- ---------------------------------------------------------------- universities
create table public.universities (
  id      smallint generated always as identity primary key,
  slug    text not null unique,
  name_ar text not null,
  name_en text not null,
  city_ar text not null,
  active  boolean not null default true
);

insert into public.universities (slug, name_ar, name_en, city_ar) values
  ('najah',     'جامعة النجاح الوطنية',              'An-Najah National University',            'نابلس'),
  ('birzeit',   'جامعة بيرزيت',                      'Birzeit University',                      'بيرزيت'),
  ('ppu',       'جامعة بوليتكنك فلسطين',             'Palestine Polytechnic University',        'الخليل'),
  ('hebron',    'جامعة الخليل',                      'Hebron University',                       'الخليل'),
  ('bethlehem', 'جامعة بيت لحم',                     'Bethlehem University',                    'بيت لحم'),
  ('alquds',    'جامعة القدس',                       'Al-Quds University',                      'أبو ديس'),
  ('aaup',      'الجامعة العربية الأمريكية',          'Arab American University',                'جنين'),
  ('ptuk',      'جامعة فلسطين التقنية – خضوري',       'Palestine Technical University – Kadoorie', 'طولكرم');

-- ---------------------------------------------------------------- profiles
-- One row per auth user, created by trigger on sign-up.
-- Private (self + admin only). Public-facing fields are exposed via the
-- `public_profiles` view; contact details via `booking_party()` after acceptance.
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  role          public.user_role not null default 'student',
  full_name     text not null default '' check (char_length(full_name) <= 80),
  phone         text check (phone is null or phone ~ '^\+?[0-9]{9,15}$'),
  university_id smallint references public.universities (id),
  verified      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------- listings
create table public.listings (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null references public.profiles (id) on delete restrict,
  created_by       uuid references public.profiles (id) on delete set null,
  title            text not null check (char_length(title) between 5 and 80),
  description      text not null default '' check (char_length(description) <= 2000),
  type             public.listing_type  not null default 'room',
  gender           public.gender_policy not null default 'any',
  university_id    smallint not null references public.universities (id),
  area             text not null check (char_length(area) between 2 and 60),
  distance_m       integer check (distance_m is null or distance_m between 0 and 50000),
  capacity         smallint not null default 1 check (capacity between 1 and 20),
  price_night      numeric(8,2) not null check (price_night between 5 and 2000),
  price_week       numeric(8,2) check (price_week is null or price_week between 5 and 10000),
  min_nights       smallint not null default 1 check (min_nights between 1 and 30),
  amenities        text[] not null default '{}',
  rules            text not null default '' check (char_length(rules) <= 1000),
  status           public.listing_status not null default 'draft',
  rejection_reason text check (char_length(rejection_reason) <= 500),
  reviewed_by      uuid references public.profiles (id) on delete set null,
  reviewed_at      timestamptz,
  rating_avg       numeric(2,1) not null default 0,
  rating_count     integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint amenities_known check (amenities <@ array[
    'wifi','ac','heating','kitchen','washer','parking','furnished',
    'private_bathroom','study_desk','water_heater','balcony','elevator'
  ]::text[])
);
create index listings_status_idx     on public.listings (status);
create index listings_owner_idx      on public.listings (owner_id);
create index listings_university_idx on public.listings (university_id) where status = 'published';

create table public.listing_photos (
  id         uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  path       text not null unique,
  position   smallint not null default 0,
  created_at timestamptz not null default now()
);
create index listing_photos_listing_idx on public.listing_photos (listing_id, position);

-- Dates the owner has closed manually. end_date is exclusive (like check_out).
create table public.availability_blocks (
  id         uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  start_date date not null,
  end_date   date not null,
  note       text check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  check (end_date > start_date)
);
create index availability_blocks_listing_idx on public.availability_blocks (listing_id);

-- ---------------------------------------------------------------- bookings
-- check_out is exclusive: a stay from the 3rd to the 5th is 2 nights.
-- Prices are snapshotted at request time so later listing edits never change a booking.
create table public.bookings (
  id                    uuid primary key default gen_random_uuid(),
  listing_id            uuid not null references public.listings (id) on delete restrict,
  student_id            uuid not null references public.profiles (id) on delete restrict,
  owner_id              uuid not null references public.profiles (id) on delete restrict,
  check_in              date not null,
  check_out             date not null,
  nights                integer generated always as (check_out - check_in) stored,
  guests                smallint not null default 1 check (guests between 1 and 20),
  price_night           numeric(8,2)  not null,
  price_week            numeric(8,2),
  total                 numeric(10,2) not null,
  commission_rate       numeric(4,3)  not null,
  commission_amount     numeric(10,2) not null,
  status                public.booking_status not null default 'requested',
  message               text check (char_length(message) <= 500),
  decline_reason        text check (char_length(decline_reason) <= 300),
  cancel_reason         text check (char_length(cancel_reason) <= 300),
  cancelled_by          public.user_role,
  expires_at            timestamptz not null,
  responded_at          timestamptz,
  cancelled_at          timestamptz,
  commission_settled_at timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  check (check_out > check_in),
  -- The database itself guarantees a listing can never be double-booked.
  constraint no_double_booking exclude using gist (
    listing_id with =,
    daterange(check_in, check_out, '[)') with &&
  ) where (status in ('accepted', 'completed'))
);
create index bookings_student_idx on public.bookings (student_id, created_at desc);
create index bookings_owner_idx   on public.bookings (owner_id, created_at desc);
create index bookings_listing_idx on public.bookings (listing_id, status);

-- ---------------------------------------------------------------- reviews
create table public.reviews (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  rating     smallint not null check (rating between 1 and 5),
  comment    text not null default '' check (char_length(comment) <= 1000),
  created_at timestamptz not null default now()
);
create index reviews_listing_idx on public.reviews (listing_id, created_at desc);

-- ---------------------------------------------------------------- favorites
create table public.favorites (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

-- ---------------------------------------------------------------- notifications
-- Written only by triggers. The UI renders the Arabic text from `type` + `data`.
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  type       text not null,
  data       jsonb not null default '{}',
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
