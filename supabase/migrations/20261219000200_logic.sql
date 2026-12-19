-- =============================================================================
-- Sakan — business logic
-- Helpers, guard triggers, booking state machine (RPCs), notifications, views.
-- Error messages are stable UPPER_SNAKE codes; the UI maps them to Arabic text.
-- =============================================================================

-- Helpers live in a schema that the API does not expose.
create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

create or replace function private.my_role()
returns public.user_role language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

-- True for admins and for trusted server-side contexts: the service role, migrations,
-- seed scripts and SECURITY DEFINER functions (which run as `postgres`).
-- Deliberately SECURITY INVOKER so current_user is the caller's database role;
-- API requests run as `anon` or `authenticated` and are never privileged by role.
create or replace function private.is_privileged()
returns boolean language sql stable security invoker set search_path = '' as $$
  select current_user in ('postgres', 'service_role', 'supabase_admin') or private.is_admin()
$$;

-- Weekly price applies per full week when it is cheaper than 7 nights.
create or replace function private.calc_total(p_night numeric, p_week numeric, p_nights integer)
returns numeric language sql immutable set search_path = '' as $$
  select case
    when p_week is null then p_nights * p_night
    else least(p_nights * p_night, (p_nights / 7) * p_week + (p_nights % 7) * p_night)
  end
$$;

create or replace function private.notify(p_user uuid, p_type text, p_data jsonb, p_link text)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, data, link) values (p_user, p_type, p_data, p_link)
$$;

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch          before update on public.profiles          for each row execute function private.touch_updated_at();
create trigger listings_touch          before update on public.listings          for each row execute function private.touch_updated_at();
create trigger bookings_touch          before update on public.bookings          for each row execute function private.touch_updated_at();
create trigger platform_settings_touch before update on public.platform_settings for each row execute function private.touch_updated_at();

-- ---------------------------------------------------------------- sign-up
-- Creates the profile. Only 'student' or 'owner' can be chosen at sign-up;
-- admins are promoted manually (see docs/DEPLOYMENT.md).
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role public.user_role := case when meta->>'role' = 'owner' then 'owner' else 'student' end;
  v_phone text := nullif(regexp_replace(coalesce(meta->>'phone', ''), '[^0-9+]', '', 'g'), '');
  v_uni smallint;
begin
  if meta->>'university_id' ~ '^[0-9]+$' then
    select id into v_uni from public.universities where id = (meta->>'university_id')::smallint;
  end if;
  insert into public.profiles (id, role, full_name, phone, university_id)
  values (
    new.id,
    v_role,
    left(trim(coalesce(meta->>'full_name', '')), 80),
    case when v_phone ~ '^\+?[0-9]{9,15}$' then v_phone end,
    v_uni
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function private.handle_new_user();

-- Users may edit their own name/phone/university, and may upgrade student -> owner.
-- Only admins change roles otherwise, or set `verified`.
create or replace function private.guard_profile()
returns trigger language plpgsql set search_path = '' as $$
begin
  if private.is_privileged() then
    return new;
  end if;
  new.verified := old.verified;
  new.created_at := old.created_at;
  if new.role is distinct from old.role
     and not (old.role = 'student' and new.role = 'owner') then
    raise exception 'ROLE_CHANGE_FORBIDDEN';
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function private.guard_profile();

-- ---------------------------------------------------------------- listings
-- Moderation workflow. Owners can never publish directly:
--   draft -> pending (submit)      pending -> draft (withdraw)
--   rejected -> pending | draft    published <-> paused
-- Admins can move a listing to any status (approve / reject / unpublish).
create or replace function private.guard_listing()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_owner_role public.user_role;
begin
  -- Rating aggregates are maintained by the reviews trigger only.
  if current_setting('sakan.updating_rating', true) = 'on' then
    return new;
  end if;

  select role into v_owner_role from public.profiles where id = new.owner_id;
  if v_owner_role is distinct from 'owner' and v_owner_role is distinct from 'admin' then
    raise exception 'OWNER_REQUIRED';
  end if;

  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
    new.rating_avg := 0;
    new.rating_count := 0;
    if not private.is_privileged() then
      if new.status not in ('draft', 'pending') then
        raise exception 'INVALID_STATUS_TRANSITION';
      end if;
      new.reviewed_by := null;
      new.reviewed_at := null;
      new.rejection_reason := null;
    end if;
  else
    new.rating_avg := old.rating_avg;
    new.rating_count := old.rating_count;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    if not private.is_privileged() then
      new.owner_id := old.owner_id;
      new.reviewed_by := old.reviewed_by;
      new.reviewed_at := old.reviewed_at;
      new.rejection_reason := old.rejection_reason;
      if new.status is distinct from old.status and not (
           (old.status = 'draft'     and new.status = 'pending')
        or (old.status = 'pending'   and new.status = 'draft')
        or (old.status = 'rejected'  and new.status in ('pending', 'draft'))
        or (old.status = 'published' and new.status = 'paused')
        or (old.status = 'paused'    and new.status = 'published')
      ) then
        raise exception 'INVALID_STATUS_TRANSITION';
      end if;
      if new.status = 'pending' then
        new.rejection_reason := null;
      end if;
    end if;
  end if;

  -- Record who reviewed the listing when an admin approves or rejects it.
  if new.status in ('published', 'rejected')
     and (tg_op = 'INSERT' or old.status is distinct from new.status)
     and private.is_privileged()
     and (tg_op = 'INSERT' or old.status <> 'paused') then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  if new.status <> 'rejected' then
    new.rejection_reason := null;
  end if;
  return new;
end $$;

create trigger listings_guard before insert or update on public.listings
  for each row execute function private.guard_listing();

create or replace function private.listing_notifications()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_data jsonb := jsonb_build_object('listing_id', new.id, 'title', new.title);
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

create trigger listings_notify after insert or update of status on public.listings
  for each row execute function private.listing_notifications();

-- ---------------------------------------------------------------- availability
-- Booked (accepted/completed) and owner-blocked ranges, without revealing who booked.
create or replace function public.listing_unavailable(p_listing_id uuid)
returns table (start_date date, end_date date, kind text)
language sql stable security definer set search_path = '' as $$
  select b.check_in, b.check_out, 'booked'
    from public.bookings b
   where b.listing_id = p_listing_id
     and b.status in ('accepted', 'completed')
     and b.check_out > current_date
  union all
  select a.start_date, a.end_date, 'blocked'
    from public.availability_blocks a
   where a.listing_id = p_listing_id
     and a.end_date > current_date
  order by 1
$$;

create or replace function private.is_available(p_listing_id uuid, p_in date, p_out date, p_ignore uuid default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.bookings b
     where b.listing_id = p_listing_id
       and b.status in ('accepted', 'completed')
       and b.id is distinct from p_ignore
       and daterange(b.check_in, b.check_out, '[)') && daterange(p_in, p_out, '[)')
  ) and not exists (
    select 1 from public.availability_blocks a
     where a.listing_id = p_listing_id
       and daterange(a.start_date, a.end_date, '[)') && daterange(p_in, p_out, '[)')
  )
$$;

-- ---------------------------------------------------------------- booking state machine
-- requested -> accepted | declined | expired | cancelled
-- accepted  -> completed (after check-out) | cancelled (before check-in)

-- Moves time-based states forward. Idempotent; called by RPCs, by the app on load,
-- and every 10 minutes by pg_cron where available.
create or replace function public.sync_booking_states()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.bookings set status = 'expired'
   where status = 'requested' and expires_at < now();
  update public.bookings set status = 'completed'
   where status = 'accepted' and check_out <= current_date;
end $$;

create or replace function public.request_booking(
  p_listing_id uuid,
  p_check_in   date,
  p_check_out  date,
  p_guests     integer default 1,
  p_message    text default null
) returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid := auth.uid();
  v_me   public.profiles;
  v_l    public.listings;
  v_s    public.platform_settings;
  v_n    integer := p_check_out - p_check_in;
  v_total numeric;
  v_row  public.bookings;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  perform public.sync_booking_states();

  select * into v_me from public.profiles where id = v_uid;
  if v_me.role <> 'student' then raise exception 'STUDENTS_ONLY'; end if;
  if v_me.phone is null then raise exception 'PHONE_REQUIRED'; end if;

  select * into v_l from public.listings where id = p_listing_id;
  if not found or v_l.status <> 'published' then raise exception 'LISTING_UNAVAILABLE'; end if;
  if v_l.owner_id = v_uid then raise exception 'OWN_LISTING'; end if;

  select * into v_s from public.platform_settings where id;
  if p_check_in is null or p_check_out is null or p_check_out <= p_check_in then raise exception 'INVALID_DATES'; end if;
  if p_check_in < current_date then raise exception 'DATE_IN_PAST'; end if;
  if p_check_in > current_date + 365 then raise exception 'DATE_TOO_FAR'; end if;
  if v_n < v_l.min_nights then raise exception 'MIN_NIGHTS'; end if;
  if v_n > v_s.max_nights then raise exception 'MAX_NIGHTS'; end if;
  if p_guests < 1 or p_guests > v_l.capacity then raise exception 'TOO_MANY_GUESTS'; end if;
  if not private.is_available(p_listing_id, p_check_in, p_check_out) then raise exception 'DATES_UNAVAILABLE'; end if;

  if exists (
    select 1 from public.bookings
     where student_id = v_uid and listing_id = p_listing_id and status = 'requested'
       and daterange(check_in, check_out, '[)') && daterange(p_check_in, p_check_out, '[)')
  ) then raise exception 'DUPLICATE_REQUEST'; end if;

  if (select count(*) from public.bookings where student_id = v_uid and status = 'requested') >= v_s.max_open_requests then
    raise exception 'TOO_MANY_REQUESTS';
  end if;

  v_total := private.calc_total(v_l.price_night, v_l.price_week, v_n);

  insert into public.bookings (
    listing_id, student_id, owner_id, check_in, check_out, guests,
    price_night, price_week, total, commission_rate, commission_amount,
    message, expires_at
  ) values (
    v_l.id, v_uid, v_l.owner_id, p_check_in, p_check_out, p_guests,
    v_l.price_night, v_l.price_week, v_total, v_s.commission_rate, round(v_total * v_s.commission_rate, 2),
    nullif(left(trim(coalesce(p_message, '')), 500), ''),
    now() + make_interval(hours => v_s.request_ttl_hours)
  ) returning * into v_row;
  return v_row;
end $$;

create or replace function public.respond_booking(p_booking_id uuid, p_accept boolean, p_reason text default null)
returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare
  v_b public.bookings;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  perform public.sync_booking_states();

  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found or (v_b.owner_id <> auth.uid() and not private.is_admin()) then raise exception 'NOT_FOUND'; end if;
  if v_b.status <> 'requested' then raise exception 'INVALID_STATUS_TRANSITION'; end if;

  if p_accept then
    if not private.is_available(v_b.listing_id, v_b.check_in, v_b.check_out, v_b.id) then
      raise exception 'DATES_UNAVAILABLE';
    end if;
    begin
      update public.bookings set status = 'accepted', responded_at = now()
       where id = v_b.id returning * into v_b;
    exception when exclusion_violation then
      raise exception 'DATES_UNAVAILABLE';
    end;
    -- Other pending requests for the same nights can no longer be honoured.
    update public.bookings set status = 'declined', responded_at = now(), decline_reason = 'DATES_TAKEN'
     where listing_id = v_b.listing_id and status = 'requested' and id <> v_b.id
       and daterange(check_in, check_out, '[)') && daterange(v_b.check_in, v_b.check_out, '[)');
  else
    update public.bookings
       set status = 'declined', responded_at = now(),
           decline_reason = nullif(left(trim(coalesce(p_reason, '')), 300), '')
     where id = v_b.id returning * into v_b;
  end if;
  return v_b;
end $$;

create or replace function public.cancel_booking(p_booking_id uuid, p_reason text default null)
returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare
  v_b public.bookings;
  v_by public.user_role;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  perform public.sync_booking_states();

  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_b.student_id = auth.uid() then v_by := 'student';
  elsif v_b.owner_id = auth.uid() then v_by := 'owner';
  elsif private.is_admin() then v_by := 'admin';
  else raise exception 'NOT_FOUND';
  end if;

  if not (
       v_b.status = 'requested' and v_by in ('student', 'admin')
    or v_b.status = 'accepted' and (v_b.check_in > current_date or v_by = 'admin')
  ) then
    raise exception 'CANNOT_CANCEL';
  end if;

  update public.bookings
     set status = 'cancelled', cancelled_at = now(), cancelled_by = v_by,
         cancel_reason = nullif(left(trim(coalesce(p_reason, '')), 300), '')
   where id = v_b.id returning * into v_b;
  return v_b;
end $$;

-- Name and phone of the other side of a booking. The phone is only revealed
-- once the booking is accepted, so deals can't be moved off the platform early.
create or replace function public.booking_party(p_booking_id uuid)
returns table (full_name text, phone text, role public.user_role, verified boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_b public.bookings;
  v_other uuid;
begin
  select * into v_b from public.bookings where id = p_booking_id;
  if not found then return; end if;
  if v_b.student_id = auth.uid() then v_other := v_b.owner_id;
  elsif v_b.owner_id = auth.uid() then v_other := v_b.student_id;
  elsif private.is_admin() then v_other := v_b.owner_id;
  else return;
  end if;
  return query
    select p.full_name,
           case when v_b.status in ('accepted', 'completed') or private.is_admin() then p.phone end,
           p.role, p.verified
      from public.profiles p where p.id = v_other;
end $$;

create or replace function private.booking_notifications()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_title text;
  v_data jsonb;
begin
  select title into v_title from public.listings where id = new.listing_id;
  v_data := jsonb_build_object('booking_id', new.id, 'title', v_title,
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

create trigger bookings_notify after insert or update of status on public.bookings
  for each row execute function private.booking_notifications();

-- ---------------------------------------------------------------- reviews
create or replace function private.refresh_listing_rating()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_listing uuid := coalesce(new.listing_id, old.listing_id);
begin
  perform set_config('sakan.updating_rating', 'on', true);
  update public.listings l
     set rating_avg   = coalesce((select round(avg(rating)::numeric, 1) from public.reviews where listing_id = v_listing), 0),
         rating_count = (select count(*) from public.reviews where listing_id = v_listing)
   where l.id = v_listing;
  perform set_config('sakan.updating_rating', 'off', true);
  return null;
end $$;

create trigger reviews_rating after insert or update or delete on public.reviews
  for each row execute function private.refresh_listing_rating();

-- ---------------------------------------------------------------- public views
-- Safe, public subset of a profile: first name only (two words for a kunya such
-- as "أبو أحمد" / "أم محمد"), never the phone number.
create view public.public_profiles with (security_barrier) as
  select id,
         case when split_part(trim(full_name), ' ', 1) in ('أبو', 'ابو', 'أم', 'ام')
              then trim(split_part(trim(full_name), ' ', 1) || ' ' || split_part(trim(full_name), ' ', 2))
              else split_part(trim(full_name), ' ', 1) end as display_name,
         role, verified, created_at
    from public.profiles;

-- Card data for browsing. security_invoker keeps the listings RLS in force.
create view public.listing_cards with (security_invoker = true) as
  select l.id, l.owner_id, l.title, l.type, l.gender, l.university_id, l.area, l.distance_m,
         l.capacity, l.price_night, l.price_week, l.min_nights, l.amenities, l.status,
         l.rating_avg, l.rating_count, l.created_at, l.updated_at,
         u.name_ar as university_name, u.city_ar as city,
         (select p.path from public.listing_photos p where p.listing_id = l.id
           order by p.position, p.created_at limit 1) as cover_path,
         pp.display_name as owner_name, pp.verified as owner_verified
    from public.listings l
    join public.universities u on u.id = l.university_id
    left join public.public_profiles pp on pp.id = l.owner_id;

-- ---------------------------------------------------------------- search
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
          or c.title ilike '%' || p_query || '%'
          or c.area  ilike '%' || p_query || '%'
          or c.city  ilike '%' || p_query || '%')
     and (p_check_in is null or p_check_out is null or p_check_out <= p_check_in
          or private.is_available(c.id, p_check_in, p_check_out))
   order by
     case when p_sort = 'price_asc'  then c.price_night end asc nulls last,
     case when p_sort = 'price_desc' then c.price_night end desc nulls last,
     case when p_sort = 'distance'   then c.distance_m end asc nulls last,
     case when p_sort = 'rating'     then c.rating_avg end desc nulls last,
     case when p_sort = 'newest'     then c.created_at end desc nulls last,
     c.owner_verified desc, c.rating_avg desc, c.rating_count desc, c.created_at desc
$$;

-- ---------------------------------------------------------------- dashboards
create or replace function public.owner_stats()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'listings_published', (select count(*) from public.listings where owner_id = auth.uid() and status = 'published'),
    'listings_pending',   (select count(*) from public.listings where owner_id = auth.uid() and status = 'pending'),
    'requests_open',      (select count(*) from public.bookings where owner_id = auth.uid() and status = 'requested' and expires_at > now()),
    'upcoming_stays',     (select count(*) from public.bookings where owner_id = auth.uid() and status = 'accepted'),
    'earnings_month',     (select coalesce(sum(total), 0) from public.bookings
                            where owner_id = auth.uid() and status in ('accepted', 'completed')
                              and date_trunc('month', check_in) = date_trunc('month', current_date)),
    'earnings_total',     (select coalesce(sum(total), 0) from public.bookings where owner_id = auth.uid() and status = 'completed'),
    'commission_due',     (select coalesce(sum(commission_amount), 0) from public.bookings
                            where owner_id = auth.uid() and status = 'completed' and commission_settled_at is null)
  )
$$;

create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'ADMIN_ONLY'; end if;
  return jsonb_build_object(
    'students',          (select count(*) from public.profiles where role = 'student'),
    'owners',            (select count(*) from public.profiles where role = 'owner'),
    'owners_unverified', (select count(*) from public.profiles where role = 'owner' and not verified),
    'listings_pending',  (select count(*) from public.listings where status = 'pending'),
    'listings_published',(select count(*) from public.listings where status = 'published'),
    'bookings_open',     (select count(*) from public.bookings where status = 'requested' and expires_at > now()),
    'bookings_upcoming', (select count(*) from public.bookings where status = 'accepted'),
    'bookings_completed',(select count(*) from public.bookings where status = 'completed'),
    'gmv',               (select coalesce(sum(total), 0) from public.bookings where status = 'completed'),
    'commission_earned', (select coalesce(sum(commission_amount), 0) from public.bookings where status = 'completed'),
    'commission_unsettled', (select coalesce(sum(commission_amount), 0) from public.bookings
                              where status = 'completed' and commission_settled_at is null)
  );
end $$;

-- Users with their sign-in email (auth.users is not reachable from the API).
create or replace function public.admin_list_users()
returns table (id uuid, email text, full_name text, phone text, role public.user_role,
               verified boolean, university_id smallint, created_at timestamptz, listings_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'ADMIN_ONLY'; end if;
  return query
    select p.id, u.email::text, p.full_name, p.phone, p.role, p.verified, p.university_id, p.created_at,
           (select count(*) from public.listings l where l.owner_id = p.id)
      from public.profiles p join auth.users u on u.id = p.id
     order by p.created_at desc;
end $$;

-- Commission owed per owner, for monthly collection.
create or replace function public.admin_commissions()
returns table (owner_id uuid, full_name text, phone text, bookings_count bigint,
               gross numeric, commission_due numeric, commission_settled numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'ADMIN_ONLY'; end if;
  return query
    select p.id, p.full_name, p.phone, count(b.id),
           coalesce(sum(b.total), 0),
           coalesce(sum(b.commission_amount) filter (where b.commission_settled_at is null), 0),
           coalesce(sum(b.commission_amount) filter (where b.commission_settled_at is not null), 0)
      from public.bookings b join public.profiles p on p.id = b.owner_id
     where b.status = 'completed'
     group by p.id, p.full_name, p.phone
     order by 6 desc;
end $$;

create or replace function public.admin_settle_commissions(p_owner_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if not private.is_admin() then raise exception 'ADMIN_ONLY'; end if;
  update public.bookings set commission_settled_at = now()
   where owner_id = p_owner_id and status = 'completed' and commission_settled_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ---------------------------------------------------------------- scheduling
-- Run the time-based transitions every 10 minutes where pg_cron is available
-- (it is on Supabase; enable it under Database > Extensions if this was skipped).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('sakan-sync-booking-states', '*/10 * * * *', 'select public.sync_booking_states()');
  end if;
exception when others then
  raise notice 'pg_cron not scheduled: %', sqlerrm;
end $$;
