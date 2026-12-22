-- English names for the bilingual UI: universities get `city_en`, and the
-- listing cards view exposes the English university and city names.
-- New columns are appended at the end of the view (required by
-- `create or replace view`), so existing grants and RLS stay as they are.

alter table public.universities add column if not exists city_en text;

update public.universities set city_en = v.city_en
  from (values
    ('najah', 'Nablus'), ('birzeit', 'Birzeit'), ('ppu', 'Hebron'), ('hebron', 'Hebron'),
    ('bethlehem', 'Bethlehem'), ('alquds', 'Abu Dis'), ('aaup', 'Jenin'), ('ptuk', 'Tulkarm')
  ) as v(slug, city_en)
 where universities.slug = v.slug;

update public.universities set city_en = city_ar where city_en is null;
alter table public.universities alter column city_en set not null;

create or replace view public.listing_cards with (security_invoker = true) as
  select l.id, l.owner_id, l.title, l.type, l.gender, l.university_id, l.area, l.distance_m,
         l.capacity, l.price_night, l.price_week, l.min_nights, l.amenities, l.status,
         l.rating_avg, l.rating_count, l.created_at, l.updated_at,
         u.name_ar as university_name, u.city_ar as city,
         (select p.path from public.listing_photos p where p.listing_id = l.id
           order by p.position, p.created_at limit 1) as cover_path,
         pp.display_name as owner_name, pp.verified as owner_verified,
         u.name_en as university_name_en, u.city_en as city_en
    from public.listings l
    join public.universities u on u.id = l.university_id
    left join public.public_profiles pp on pp.id = l.owner_id;
