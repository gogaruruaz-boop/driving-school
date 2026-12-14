-- Simplified offer: "მოედანი" (training ground, priced per hour) and "ქალაქი" (city, priced per route).
-- Data updates only touch rows that still hold the original seeded values, so nothing edited in the
-- admin panel is overwritten.

alter table public.services add column if not exists billing_unit text not null default 'lesson'
  check (billing_unit in ('lesson', 'hour', 'route'));

update public.services set billing_unit = 'hour' where key = 'stage1' and billing_unit = 'lesson';
update public.services set billing_unit = 'route' where key = 'stage2' and billing_unit = 'lesson';

update public.services set
  name = '{"ka": "მოედანი", "en": "Training ground", "ru": "Площадка"}'::jsonb,
  short_description = '{"ka": "ვარჯიში დახურულ სასწავლო მოედანზე: დაძვრა, მანევრები, პარკირება.", "en": "Practice on a closed training ground: starting, manoeuvres, parking.", "ru": "Практика на закрытой учебной площадке: трогание, манёвры, парковка."}'::jsonb,
  description = '{"ka": "ვარჯიში ტარდება დახურულ სასწავლო მოედანზე, სადაც საგზაო მოძრაობა არ არის. ინსტრუქტორთან ერთად ივარჯიშებთ დაძვრასა და გაჩერებაზე, საჭის მართვაზე, უკუსვლაზე, აღმართზე დაძვრასა და პარკირებაზე — თქვენთვის კომფორტული ტემპით. გადახდა საათობრივია.", "en": "Lessons take place on a closed training ground with no traffic. Together with your instructor you practise starting and stopping, steering, reversing, hill starts and parking — at a pace that is comfortable for you. Priced by the hour.", "ru": "Занятия проходят на закрытой учебной площадке без движения транспорта. Вместе с инструктором вы отрабатываете трогание и остановку, работу рулём, движение задним ходом, трогание на подъёме и парковку — в комфортном для вас темпе. Оплата почасовая."}'::jsonb
where key = 'stage1' and name ->> 'en' = 'Stage 1 — training course';

update public.services set
  name = '{"ka": "ქალაქი", "en": "City", "ru": "Город"}'::jsonb,
  short_description = '{"ka": "მართვა ქალაქში მარშრუტების მიხედვით — სულ 4 მარშრუტი.", "en": "City driving by routes — 4 routes in total.", "ru": "Вождение в городе по маршрутам — всего 4 маршрута."}'::jsonb,
  description = '{"ka": "ქალაქში მართავთ ინსტრუქტორთან ერთად რეალურ საგზაო მოძრაობაში. გაკვეთილები ითვლება არა საათებით, არამედ მარშრუტებით: ერთი მარშრუტი — ერთი გაკვეთილი, სულ საჭიროა 4 მარშრუტის გავლა.", "en": "You drive in real traffic with your instructor. Lessons are counted in routes, not hours: one route is one lesson, and you complete 4 routes in total.", "ru": "Вы ездите с инструктором в реальном городском движении. Занятия считаются не часами, а маршрутами: один маршрут — одно занятие, всего нужно пройти 4 маршрута."}'::jsonb
where key = 'stage2' and name ->> 'en' = 'Stage 2 — city driving';

-- Prices from the school: training ground 70 ₾ per hour, city 50 ₾ per route.
update public.service_durations d set price_tetri = 7000
from public.services s
where s.id = d.service_id and s.key = 'stage1' and d.transmission is null and d.duration_minutes = 60 and d.price_tetri = 5000;
update public.service_durations d set is_active = false
from public.services s
where s.id = d.service_id and s.key = 'stage1' and d.transmission is null and d.duration_minutes = 90 and d.price_tetri = 7000;

update public.service_durations d set price_tetri = 5000
from public.services s
where s.id = d.service_id and s.key = 'stage2' and d.transmission is null and d.duration_minutes = 60 and d.price_tetri = 6000;
update public.service_durations d set is_active = false
from public.services s
where s.id = d.service_id and s.key = 'stage2' and d.transmission is null
  and ((d.duration_minutes = 90 and d.price_tetri = 8500) or (d.duration_minutes = 120 and d.price_tetri = 11000));

-- Replace the seeded demonstration packages (unchanged ones only) with the real city package.
update public.lesson_packages set is_active = false
where is_demo and (
  (slug = 'stage-1-five' and price_tetri = 22500) or
  (slug = 'stage-2-ten' and price_tetri = 54000) or
  (slug = 'exam-preparation' and price_tetri = 32000)
);

insert into public.lesson_packages (slug, name, description, service_id, lessons_count, duration_minutes, price_tetri, validity_days, is_demo, sort_order)
select 'city-four-routes',
  '{"ka": "ქალაქი — 4 მარშრუტი", "en": "City — 4 routes", "ru": "Город — 4 маршрута"}'::jsonb,
  '{"ka": "ქალაქის სრული კურსი ერთიანი გადახდით.", "en": "The full city course paid at once.", "ru": "Полный курс в городе одной оплатой."}'::jsonb,
  s.id, 4, 60, 20000, 180, false, 0
from public.services s
where s.key = 'stage2'
on conflict (slug) do nothing;

-- Website texts that mentioned "Stage 1 / Stage 2" (only where still unchanged).
update public.training_locations set description = jsonb_build_object('ka', 'დახურული სასწავლო მოედანი. ზუსტ მისამართს მიუთითებს ავტოსკოლა.', 'en', 'Closed training ground. The school will publish the exact address.', 'ru', 'Закрытая учебная площадка. Точный адрес укажет автошкола.') where slug = 'training-ground' and description ->> 'en' = 'Closed course for Stage 1 practice. The school will publish the exact address.';
update public.training_locations set description = jsonb_build_object('ka', 'ქალაქში გაკვეთილებისა და საცდელი გამოცდის დაწყების ადგილი. ზუსტ მისამართს მიუთითებს ავტოსკოლა.', 'en', 'Starting point for city lessons and mock exams. The school will publish the exact address.', 'ru', 'Место начала занятий в городе и пробного экзамена. Точный адрес укажет автошкола.') where slug = 'city-meeting-point' and description ->> 'en' = 'Starting point for Stage 2 lessons and mock exams. The school will publish the exact address.';
update public.faqs set question = jsonb_build_object('ka', 'რა განსხვავებაა მოედანსა და ქალაქს შორის?', 'en', 'What is the difference between the training ground and the city?', 'ru', 'Чем отличаются площадка и город?'), answer = jsonb_build_object('ka', 'მოედანზე ვარჯიში ტარდება დახურულ სასწავლო მოედანზე: საბაზისო უნარები, მანევრები და პარკირება, გადახდა საათობრივია. ქალაქში მართავთ რეალურ საგზაო მოძრაობაში მარშრუტების მიხედვით — სულ 4 მარშრუტი.', 'en', 'The training ground is a closed course for core skills, manoeuvres and parking, paid by the hour. In the city you drive in real traffic by routes — 4 routes in total.', 'ru', 'Площадка — это закрытая учебная площадка: базовые навыки, манёвры и парковка, оплата почасовая. В городе вы ездите в реальном движении по маршрутам — всего 4 маршрута.') where question ->> 'en' = 'What is the difference between Stage 1 and Stage 2?' and answer ->> 'en' = 'Stage 1 takes place on a closed training course and covers core skills, manoeuvres and parking. Stage 2 is practice in real city traffic.';
update public.content_entries set value = jsonb_build_object('ka', 'მართვის გაკვეთილები მექანიკაზე და ავტომატიკაზე', 'en', 'Driving lessons, manual or automatic', 'ru', 'Уроки вождения на механике и автомате') where key = 'home.hero.title' and value ->> 'en' = 'Practical driving lessons, booked in minutes';
update public.content_entries set value = jsonb_build_object('ka', 'აირჩიეთ სასურველი სამ ნაბიჯში და მოგვწერეთ WhatsApp-ზე, Instagram-ზე ან Facebook-ზე.', 'en', 'Choose what you need in three steps and message us on WhatsApp, Instagram or Facebook.', 'ru', 'Выберите нужное в три шага и напишите нам в WhatsApp, Instagram или Facebook.') where key = 'home.hero.subtitle' and value ->> 'en' = 'Choose the car, the instructor and a time that suits you. Stage 1, Stage 2 and mock exams in one place.';
update public.content_entries set value = jsonb_build_object('ka', replace(value ->> 'ka', 'ჩვენ ვატარებთ მხოლოდ პრაქტიკულ გაკვეთილებს: სასწავლო მოედანზე, ქალაქში და საცდელი გამოცდის ფორმატში.', 'ვატარებთ გაკვეთილებს მოედანზე და ქალაქში, საცდელ გამოცდებს და თეორიის გაკვეთილებს.'), 'en', replace(value ->> 'en', 'We provide practical lessons only: on the training course, in the city and in mock-exam format.', 'We teach on the training ground and in the city, run mock exams and offer theory lessons.'), 'ru', replace(value ->> 'ru', 'Мы проводим только практические занятия: на учебной площадке, в городе и в формате пробного экзамена.', 'Мы проводим занятия на площадке и в городе, пробные экзамены и занятия по теории.')) where key = 'about.body';
update public.legal_documents set body = jsonb_build_object('ka', replace(body ->> 'ka', 'ავტოსკოლა გთავაზობთ მხოლოდ პრაქტიკულ სასწავლო გაკვეთილებს: I ეტაპი (სასწავლო მოედანი), II ეტაპი (ქალაქში მართვა) და საცდელ პრაქტიკულ გამოცდას.', 'ავტოსკოლა გთავაზობთ პრაქტიკულ გაკვეთილებს (მოედანი და ქალაქი), საცდელ პრაქტიკულ გამოცდას და თეორიის გაკვეთილებს.'), 'en', replace(body ->> 'en', 'The school provides practical driving lessons only: Stage 1 (training course), Stage 2 (city driving) and mock practical exams.', 'The school provides practical driving lessons (training ground and city), mock practical exams and theory lessons.'), 'ru', replace(body ->> 'ru', 'Автошкола проводит только практические занятия: I этап (учебная площадка), II этап (вождение в городе) и пробный практический экзамен.', 'Автошкола проводит практические занятия (площадка и город), пробный практический экзамен и занятия по теории.')) where key = 'terms' and is_template;

-- The school's Jettas are 2015 models (year was unknown before).
update public.vehicles set year = 2015 where brand = 'Volkswagen' and model = 'Jetta' and code in ('002', '003') and year is null;
