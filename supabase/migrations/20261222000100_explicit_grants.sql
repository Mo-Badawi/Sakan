-- Explicit table privileges for the Data API roles.
--
-- Newer Supabase projects do not grant anon/authenticated access to new tables
-- automatically (the local CLI stack still does). Relying on those defaults made
-- production refuse every request ("permission denied for table ..."). This
-- migration first removes all table privileges, so local behaves like
-- production, then grants exactly what the app uses. Row Level Security (see
-- *_security.sql) still decides WHICH rows each user can see or change.
--
-- Rule for future migrations: every new table or view needs its own grants here
-- or in its migration, plus RLS.

revoke all on all tables in schema public from anon, authenticated;

-- Reads: visitors browse listings, universities, settings, public profiles,
-- reviews; RLS hides everything else.
grant select on all tables in schema public to anon, authenticated;

-- Writes: signed-in users only, then narrowed below and by RLS.
grant insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Same narrowing as *_security.sql (state changes go through RPCs).
revoke insert, update, delete on public.bookings      from authenticated;
grant  update (commission_settled_at) on public.bookings to authenticated;  -- admins only, via RLS
revoke insert, update, delete on public.notifications from authenticated;
grant  update (read_at)               on public.notifications to authenticated;
revoke insert, delete         on public.profiles      from authenticated;
revoke update                 on public.reviews       from authenticated;
revoke insert, update, delete on public.public_profiles, public.listing_cards from authenticated;

-- Server-side tooling (admin scripts) keeps full access.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Helpers used inside RLS policies and invoker functions (e.g. search_listings
-- calls private.is_available as the visitor). The private schema is not exposed
-- through the API, so these are reachable only from policies and public RPCs.
grant execute on all functions in schema private to anon, authenticated;
revoke execute on function private.notify(uuid, text, jsonb, text) from public, anon, authenticated;
