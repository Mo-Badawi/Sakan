-- Removes every sample listing and the sample host account.
-- Run in the Supabase SQL Editor when real listings are enough.
begin;
delete from public.favorites where listing_id in (select id from public.listings where is_demo);
delete from public.listings where is_demo;
delete from auth.users where id = '00000000-0000-4000-8000-00000000d3e0';
commit;
