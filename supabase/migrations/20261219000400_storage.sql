-- =============================================================================
-- Sakan — photo storage
-- Bucket `listing-photos`, public read. Object path: {owner_id}/{listing_id}/{file}
-- Owners write only inside their own folder; admins can write anywhere
-- (used when an admin builds a listing on an owner's behalf).
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "listing photos: owners upload to own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'listing-photos'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin())
  );

create policy "listing photos: owners update own files"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'listing-photos'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin())
  );

create policy "listing photos: owners delete own files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'listing-photos'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin())
  );
