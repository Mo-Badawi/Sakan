-- =============================================================================
-- Sakan — access control (Row Level Security)
-- The browser talks to the database directly with the public anon key, so these
-- policies ARE the security model. Every table has RLS enabled.
-- =============================================================================

alter table public.platform_settings   enable row level security;
alter table public.universities        enable row level security;
alter table public.profiles            enable row level security;
alter table public.listings            enable row level security;
alter table public.listing_photos      enable row level security;
alter table public.availability_blocks enable row level security;
alter table public.bookings            enable row level security;
alter table public.reviews             enable row level security;
alter table public.favorites           enable row level security;
alter table public.notifications       enable row level security;

-- ---------------------------------------------------------------- reference data
create policy "settings readable by all" on public.platform_settings
  for select using (true);
create policy "settings editable by admins" on public.platform_settings
  for update to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "universities readable by all" on public.universities
  for select using (true);
create policy "universities managed by admins" on public.universities
  for all to authenticated using (private.is_admin()) with check (private.is_admin());

-- ---------------------------------------------------------------- profiles
-- Private: yourself and admins. Others see `public_profiles` / `booking_party()`.
create policy "own profile or admin" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or private.is_admin());
create policy "update own profile or admin" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or private.is_admin())
  with check (id = (select auth.uid()) or private.is_admin());

-- ---------------------------------------------------------------- listings
create policy "published listings are public" on public.listings
  for select using (status = 'published');
create policy "owners see own listings" on public.listings
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "admins see all listings" on public.listings
  for select to authenticated using (private.is_admin());
-- A student keeps access to a listing they booked, even if it is paused later.
create policy "students see listings they booked" on public.listings
  for select to authenticated using (exists (
    select 1 from public.bookings b where b.listing_id = listings.id and b.student_id = (select auth.uid())
  ));

create policy "owners create own listings" on public.listings
  for insert to authenticated
  with check (
    (owner_id = (select auth.uid()) and private.my_role() = 'owner')
    or private.is_admin()
  );
create policy "owners edit own listings" on public.listings
  for update to authenticated
  using (owner_id = (select auth.uid()) or private.is_admin())
  with check (owner_id = (select auth.uid()) or private.is_admin());
-- Live listings are paused, not deleted, so booking history stays intact.
create policy "owners delete unpublished listings" on public.listings
  for delete to authenticated
  using (
    private.is_admin()
    or (owner_id = (select auth.uid()) and status in ('draft', 'rejected', 'pending'))
  );

-- ---------------------------------------------------------------- photos & availability
-- Visible whenever the parent listing is visible to the caller.
create policy "photos follow listing visibility" on public.listing_photos
  for select using (exists (select 1 from public.listings l where l.id = listing_id));
-- A photo row must point at a file inside that listing's own folder
-- ({owner_id}/{listing_id}/...), so nobody can attach someone else's image.
create policy "owners manage photos" on public.listing_photos
  for all to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id
                  and (l.owner_id = (select auth.uid()) or private.is_admin())))
  with check (exists (select 1 from public.listings l where l.id = listing_id
                  and (l.owner_id = (select auth.uid()) or private.is_admin())
                  and path like l.owner_id::text || '/' || l.id::text || '/%'));

-- Public callers use listing_unavailable() instead; the blocks themselves
-- (with the owner's notes) are for the owner and admins.
create policy "owners manage blocks" on public.availability_blocks
  for all to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id
                  and (l.owner_id = (select auth.uid()) or private.is_admin())))
  with check (exists (select 1 from public.listings l where l.id = listing_id
                  and (l.owner_id = (select auth.uid()) or private.is_admin())));

-- ---------------------------------------------------------------- bookings
-- Read by the two parties and admins. All writes go through the RPCs
-- (request_booking / respond_booking / cancel_booking), never direct inserts.
create policy "booking parties and admins read" on public.bookings
  for select to authenticated
  using (student_id = (select auth.uid()) or owner_id = (select auth.uid()) or private.is_admin());
create policy "admins update bookings" on public.bookings
  for update to authenticated using (private.is_admin()) with check (private.is_admin());

-- ---------------------------------------------------------------- reviews
create policy "reviews are public" on public.reviews
  for select using (true);
create policy "students review completed stays" on public.reviews
  for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and exists (
      select 1 from public.bookings b
       where b.id = booking_id and b.student_id = (select auth.uid())
         and b.listing_id = reviews.listing_id and b.status = 'completed'
    )
  );
create policy "admins remove reviews" on public.reviews
  for delete to authenticated using (private.is_admin());

-- ---------------------------------------------------------------- favorites & notifications
create policy "own favorites" on public.favorites
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "mark own notifications read" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- privileges
-- Belt and braces on top of RLS: remove write privileges the app never needs.
revoke insert, update, delete on public.bookings      from anon, authenticated;
grant  update (commission_settled_at)  on public.bookings to authenticated;  -- admins only, via RLS
revoke insert, delete         on public.notifications from anon, authenticated;
revoke update                 on public.notifications from anon, authenticated;
grant  update (read_at)       on public.notifications to authenticated;
revoke insert, delete         on public.profiles      from anon, authenticated;
revoke insert, update, delete on public.reviews       from anon;
revoke update                 on public.reviews       from authenticated;

grant select on public.public_profiles to anon, authenticated;
grant select on public.listing_cards   to anon, authenticated;

-- RPCs: only what each audience needs.
revoke execute on all functions in schema public from public, anon;
grant execute on function public.search_listings(smallint, date, date, public.gender_policy, public.listing_type, numeric, numeric, text[], text, text) to anon, authenticated;
grant execute on function public.listing_unavailable(uuid) to anon, authenticated;
grant execute on function public.sync_booking_states()      to authenticated;
grant execute on function public.request_booking(uuid, date, date, integer, text) to authenticated;
grant execute on function public.respond_booking(uuid, boolean, text) to authenticated;
grant execute on function public.cancel_booking(uuid, text) to authenticated;
grant execute on function public.booking_party(uuid)        to authenticated;
grant execute on function public.owner_stats()              to authenticated;
grant execute on function public.admin_stats()              to authenticated;
grant execute on function public.admin_list_users()         to authenticated;
grant execute on function public.admin_commissions()        to authenticated;
grant execute on function public.admin_settle_commissions(uuid) to authenticated;

-- Internal helpers are not reachable through the API (schema not exposed), but
-- keep notify() strictly internal anyway.
revoke execute on function private.notify(uuid, text, jsonb, text) from public, anon, authenticated;
