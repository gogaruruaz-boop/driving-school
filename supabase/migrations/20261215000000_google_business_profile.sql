-- The school's Google Business Profile is verified: map links now open the profile itself
-- (reviews, photos, directions) instead of a plain address search.

update public.business_settings
   set data = data || jsonb_build_object(
         'contact', coalesce(data->'contact', '{}'::jsonb)
                    || jsonb_build_object('mapUrl', 'https://maps.app.goo.gl/5SUGRsFDh9FmeBot5'))
 where id = 1;

update public.training_locations
   set map_url = 'https://maps.app.goo.gl/5SUGRsFDh9FmeBot5'
 where slug = 'training-ground';
