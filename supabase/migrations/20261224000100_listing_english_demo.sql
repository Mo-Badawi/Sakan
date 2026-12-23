-- English text for listings, and sample ("demo") listings.
--
-- 1. Owners can add an optional English version of the title, area,
--    description and rules. The English UI shows these; when they are
--    missing it builds an English title from the type and university.
-- 2. `is_demo` marks sample listings that show students what Sakan looks
--    like. Only admins can set it, and sample listings cannot be booked.
-- Requires 20261223000100_english_names.sql (run it first).

alter table public.listings
  add column if not exists title_en       text check (title_en is null or char_length(title_en) between 5 and 80),
  add column if not exists area_en        text check (area_en is null or char_length(area_en) between 2 and 60),
  add column if not exists description_en text not null default '' check (char_length(description_en) <= 2000),
  add column if not exists rules_en       text not null default '' check (char_length(rules_en) <= 1000),
  add column if not exists is_demo        boolean not null default false;

-- ---------------------------------------------------------------- demo flag guard
create or replace function private.guard_listing_demo()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not private.is_privileged() then
    new.is_demo := case when tg_op = 'INSERT' then false else old.is_demo end;
  end if;
  return new;
end $$;

drop trigger if exists listings_guard_demo on public.listings;
create trigger listings_guard_demo before insert or update on public.listings
  for each row execute function private.guard_listing_demo();

-- Sample listings cannot be booked (bookings are only created by request_booking()).
create or replace function private.block_demo_booking()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.listings where id = new.listing_id and is_demo) then
    raise exception 'DEMO_LISTING';
  end if;
  return new;
end $$;

drop trigger if exists bookings_block_demo on public.bookings;
create trigger bookings_block_demo before insert on public.bookings
  for each row execute function private.block_demo_booking();

revoke execute on function private.guard_listing_demo() from public, anon, authenticated;
revoke execute on function private.block_demo_booking() from public, anon, authenticated;

-- ---------------------------------------------------------------- cards view
-- New columns are appended at the end (required by `create or replace view`).
create or replace view public.listing_cards with (security_invoker = true) as
  select l.id, l.owner_id, l.title, l.type, l.gender, l.university_id, l.area, l.distance_m,
         l.capacity, l.price_night, l.price_week, l.min_nights, l.amenities, l.status,
         l.rating_avg, l.rating_count, l.created_at, l.updated_at,
         u.name_ar as university_name, u.city_ar as city,
         (select p.path from public.listing_photos p where p.listing_id = l.id
           order by p.position, p.created_at limit 1) as cover_path,
         pp.display_name as owner_name, pp.verified as owner_verified,
         u.name_en as university_name_en, u.city_en as city_en,
         l.title_en, l.area_en, l.is_demo
    from public.listings l
    join public.universities u on u.id = l.university_id
    left join public.public_profiles pp on pp.id = l.owner_id;

-- ---------------------------------------------------------------- search
-- Same as before, plus English text matching; sample listings come after real ones.
create or replace function public.search_listings(
  p_university_id smallint default null,
  p_check_in      date default null,
  p_check_out     date default null,
  p_gender        public.gender_policy default null,
  p_type          public.listing_type default null,
  p_min_price     numeric default null,
  p_max_price     numeric default null,
  p_amenities     text[] default null,
  p_query         text default null,
  p_sort          text default 'recommended'
) returns setof public.listing_cards
language sql stable security invoker set search_path = '' as $$
  select c.* from public.listing_cards c
   where c.status = 'published'
     and (p_university_id is null or c.university_id = p_university_id)
     and (p_gender is null or c.gender = p_gender or c.gender = 'any')
     and (p_type is null or c.type = p_type)
     and (p_min_price is null or c.price_night >= p_min_price)
     and (p_max_price is null or c.price_night <= p_max_price)
     and (p_amenities is null or c.amenities @> p_amenities)
     and (p_query is null or p_query = ''
          or c.title    ilike '%' || p_query || '%'
          or c.title_en ilike '%' || p_query || '%'
          or c.area     ilike '%' || p_query || '%'
          or c.area_en  ilike '%' || p_query || '%'
          or c.city     ilike '%' || p_query || '%'
          or c.city_en  ilike '%' || p_query || '%')
     and (p_check_in is null or p_check_out is null or p_check_out <= p_check_in
          or private.is_available(c.id, p_check_in, p_check_out))
   order by
     c.is_demo asc,
     case when p_sort = 'price_asc'  then c.price_night end asc nulls last,
     case when p_sort = 'price_desc' then c.price_night end desc nulls last,
     case when p_sort = 'distance'   then c.distance_m end asc nulls last,
     case when p_sort = 'rating'     then c.rating_avg end desc nulls last,
     case when p_sort = 'newest'     then c.created_at end desc nulls last,
     c.owner_verified desc, c.rating_avg desc, c.rating_count desc, c.created_at desc
$$;

-- ---------------------------------------------------------------- notifications
-- Notifications also carry the English title, so they read well in both languages.
create or replace function private.listing_notifications()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_data jsonb := jsonb_build_object('listing_id', new.id, 'title', new.title, 'title_en', new.title_en);
  a record;
begin
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;
  if new.status = 'pending' then
    for a in select id from public.profiles where role = 'admin' loop
      perform private.notify(a.id, 'listing_submitted', v_data, '/admin/listings');
    end loop;
  elsif new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'paused') then
    perform private.notify(new.owner_id, 'listing_published', v_data, '/listing/' || new.id);
  elsif new.status = 'rejected' then
    perform private.notify(new.owner_id, 'listing_rejected',
      v_data || jsonb_build_object('reason', new.rejection_reason), '/owner/listings/' || new.id || '/edit');
  end if;
  return new;
end $$;

create or replace function private.booking_notifications()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_title text;
  v_title_en text;
  v_data jsonb;
begin
  select title, title_en into v_title, v_title_en from public.listings where id = new.listing_id;
  v_data := jsonb_build_object('booking_id', new.id, 'title', v_title, 'title_en', v_title_en,
                               'check_in', new.check_in, 'check_out', new.check_out);
  if tg_op = 'INSERT' then
    perform private.notify(new.owner_id, 'booking_requested', v_data, '/owner/bookings');
    return new;
  end if;
  if old.status is not distinct from new.status then return new; end if;

  case new.status
    when 'accepted'  then perform private.notify(new.student_id, 'booking_accepted', v_data, '/bookings/' || new.id);
    when 'declined'  then perform private.notify(new.student_id, 'booking_declined',
                            v_data || jsonb_build_object('reason', new.decline_reason), '/bookings/' || new.id);
    when 'expired'   then perform private.notify(new.student_id, 'booking_expired', v_data, '/bookings/' || new.id);
    when 'completed' then perform private.notify(new.student_id, 'booking_completed', v_data, '/bookings/' || new.id);
    when 'cancelled' then
      if new.cancelled_by is distinct from 'student' then
        perform private.notify(new.student_id, 'booking_cancelled', v_data, '/bookings/' || new.id);
      end if;
      if new.cancelled_by is distinct from 'owner' then
        perform private.notify(new.owner_id, 'booking_cancelled', v_data, '/owner/bookings');
      end if;
    else null;
  end case;
  return new;
end $$;
