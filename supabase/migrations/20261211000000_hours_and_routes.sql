-- Owner data (December 2026): the training ground is at the school's address (195 Guria St), the school works every
-- day 08:00–20:00, and for now the 4 city routes take about 2 hours in total (30 minutes per route).

-- Working hours shown on the site.
update public.business_settings set
  data = jsonb_set(data, '{contact}', coalesce(data -> 'contact', '{}'::jsonb) || jsonb_build_object('workingHours', jsonb_build_object(
    'ka', 'ყოველდღე, 08:00–20:00', 'en', 'Every day, 8:00–20:00', 'ru', 'Ежедневно, 8:00–20:00'))),
  updated_at = now()
where id = 1;

-- Opening hours used by the booking engine: every day 08:00–20:00 (weekday 1 = Monday … 7 = Sunday).
delete from public.availability_schedules where resource_type = 'business' and valid_from is null and valid_to is null;
insert into public.availability_schedules (resource_type, resource_id, weekday, start_time, end_time)
select 'business', null, wd, '08:00', '20:00' from generate_series(1, 7) wd;

-- Placeholder instructor profiles follow the school's hours until the real instructors and their hours are entered.
delete from public.availability_schedules a using public.instructors i
where a.resource_type = 'instructor' and a.resource_id = i.id and i.is_demo and a.valid_from is null and a.valid_to is null;
insert into public.availability_schedules (resource_type, resource_id, weekday, start_time, end_time)
select 'instructor', i.id, wd, '08:00', '20:00' from public.instructors i cross join generate_series(1, 7) wd where i.is_demo;

-- Training ground address.
update public.training_locations set
  address = jsonb_build_object(
    'ka', 'გურიის ქ. 195, ფოთი (სოკარის ბენზინგასამართი სადგურის უკან)',
    'en', '195 Guria St, Poti (behind the SOCAR petrol station)',
    'ru', 'ул. Гурии, 195, Поти (за заправкой SOCAR)'),
  map_url = 'https://www.google.com/maps/search/?api=1&query=%E1%83%92%E1%83%A3%E1%83%A0%E1%83%98%E1%83%98%E1%83%A1%20%E1%83%A5%E1%83%A3%E1%83%A9%E1%83%90%20195%2C%20%E1%83%A4%E1%83%9D%E1%83%97%E1%83%98'
where slug = 'training-ground';

-- City routes: 30 minutes each in the calendar (4 routes ≈ 2 hours).
update public.service_durations d set duration_minutes = 30
from public.services s
where s.id = d.service_id and s.key = 'stage2' and d.transmission is null and d.duration_minutes = 60 and d.price_tetri = 5000 and d.is_active
  and not exists (select 1 from public.service_durations x where x.service_id = d.service_id and x.transmission is null and x.duration_minutes = 30);
update public.lesson_packages set
  duration_minutes = 30,
  description = jsonb_build_object(
    'ka', 'ქალაქის სრული კურსი ერთიანი გადახდით: 4 მარშრუტი, სულ დაახლოებით 2 საათი.',
    'en', 'The full city course in one payment: 4 routes, about 2 hours in total.',
    'ru', 'Полный курс в городе одной оплатой: 4 маршрута, всего около 2 часов.')
where slug = 'city-four-routes' and duration_minutes = 60;

update public.services set short_description = jsonb_build_object(
    'ka', 'მართვა ქალაქში მარშრუტების მიხედვით — სულ 4 მარშრუტი, დაახლოებით 2 საათი.',
    'en', 'City driving by routes — 4 routes, about 2 hours in total.',
    'ru', 'Вождение в городе по маршрутам — всего 4 маршрута, около 2 часов.')
where key = 'stage2' and short_description ->> 'en' = 'City driving by routes — 4 routes in total.';

update public.faqs set answer = jsonb_build_object(
    'ka', replace(answer ->> 'ka', 'სულ 4 მარშრუტი.', 'სულ 4 მარშრუტი, დაახლოებით 2 საათი.'),
    'en', replace(answer ->> 'en', '4 routes in total.', '4 routes, about 2 hours in total.'),
    'ru', replace(answer ->> 'ru', 'всего 4 маршрута.', 'всего 4 маршрута, около 2 часов.'))
where question ->> 'en' = 'What is the difference between the training ground and the city?' and answer ->> 'en' like '%4 routes in total.%';
