-- City for structured data (schema.org addressLocality / areaServed), so search engines tie the school to Poti.
-- Only filled when the owner has not set it already.

update public.business_settings
   set data = data || jsonb_build_object(
         'contact', coalesce(data->'contact', '{}'::jsonb)
                    || jsonb_build_object('city', jsonb_build_object('ka', 'ფოთი', 'en', 'Poti', 'ru', 'Поти')))
 where id = 1
   and coalesce(data->'contact'->'city'->>'ka', '') = '';
