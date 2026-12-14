-- Launch data from the owner (December 2026): Drive School Poti.
-- Contacts, address, prices and the city meeting point come from the owner; the meeting-point address is the
-- Poti office of the MIA Service Agency as published on sa.gov.ge. Theory, mock exams, demo labels and the
-- online test payment are switched off. Text updates only touch rows that still hold the seeded wording.

-- Business settings ----------------------------------------------------------------------------------------
update public.business_settings set
  data = jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(jsonb_set(data,
    '{brand}', coalesce(data -> 'brand', '{}'::jsonb) || jsonb_build_object('name', jsonb_build_object('ka', 'Drive School Poti', 'en', 'Drive School Poti', 'ru', 'Drive School Poti'))),
    '{contact}', coalesce(data -> 'contact', '{}'::jsonb) || jsonb_build_object(
      'phone', '+995 557 40 54 41',
      'whatsapp', '+995557405441',
      'address', jsonb_build_object(
        'ka', 'გურიის ქ. 195, ფოთი (სოკარის ბენზინგასამართი სადგურის უკან)',
        'en', '195 Guria St, Poti (behind the SOCAR petrol station)',
        'ru', 'ул. Гурии, 195, Поти (за заправкой SOCAR)'),
      'mapUrl', 'https://www.google.com/maps/search/?api=1&query=%E1%83%92%E1%83%A3%E1%83%A0%E1%83%98%E1%83%98%E1%83%A1%20%E1%83%A5%E1%83%A3%E1%83%A9%E1%83%90%20195%2C%20%E1%83%A4%E1%83%9D%E1%83%97%E1%83%98')),
    '{social}', coalesce(data -> 'social', '{}'::jsonb) || jsonb_build_object('instagram', 'https://www.instagram.com/driveschoolpoti/')),
    '{theory}', coalesce(data -> 'theory', '{}'::jsonb) || jsonb_build_object('enabled', false)),
    '{payments}', coalesce(data -> 'payments', '{}'::jsonb) || jsonb_build_object('online', false, 'giftCertificates', false)),
    '{site}', coalesce(data -> 'site', '{}'::jsonb) || jsonb_build_object('demoMode', false)),
  updated_at = now()
where id = 1;

-- Prices and services --------------------------------------------------------------------------------------
-- Training ground: 45 ₾ per hour (was 70 ₾).
update public.service_durations d set price_tetri = 4500
from public.services s
where s.id = d.service_id and s.key = 'stage1' and d.transmission is null and d.duration_minutes = 60 and d.price_tetri = 7000;

-- No mock exams for now.
update public.services set is_active = false where key = 'mock_exam' and is_mock_exam;

-- Fleet: the cars are real (Škoda Octavia 2009, Volkswagen Jetta 2015).
update public.vehicles set year = 2009 where brand = 'Škoda' and model = 'Octavia' and code = '001';
update public.vehicles set is_demo = false where code in ('001', '002', '003') and brand in ('Škoda', 'Volkswagen');

-- Locations --------------------------------------------------------------------------------------------------
update public.training_locations set
  description = jsonb_build_object(
    'ka', 'დაძვრა, მანევრები, უკუსვლა და პარკირება — საგზაო მოძრაობის გარეშე.',
    'en', 'Starting, manoeuvres, reversing and parking — away from traffic.',
    'ru', 'Трогание, манёвры, задний ход и парковка — без городского движения.'),
  is_demo = false
where slug = 'training-ground' and description ->> 'en' = 'Closed training ground. The school will publish the exact address.';

update public.training_locations set
  name = jsonb_build_object('ka', 'შეხვედრის ადგილი — მომსახურების სააგენტო', 'en', 'Meeting point — Service Agency', 'ru', 'Место встречи — Агентство услуг'),
  address = jsonb_build_object(
    'ka', 'ჭავჭავაძის ქ. 146, ფოთი (შსს მომსახურების სააგენტო)',
    'en', '146 Chavchavadze St, Poti (MIA Service Agency)',
    'ru', 'ул. Чавчавадзе, 146, Поти (Агентство услуг МВД)'),
  description = jsonb_build_object(
    'ka', 'ქალაქის გაკვეთილები იწყება შსს მომსახურების სააგენტოს ფოთის განყოფილებასთან.',
    'en', 'City lessons start at the Poti office of the MIA Service Agency.',
    'ru', 'Занятия в городе начинаются у отделения Агентства услуг МВД в Поти.'),
  map_url = 'https://www.google.com/maps/search/?api=1&query=%E1%83%9B%E1%83%9D%E1%83%9B%E1%83%A1%E1%83%90%E1%83%AE%E1%83%A3%E1%83%A0%E1%83%94%E1%83%91%E1%83%98%E1%83%A1%20%E1%83%A1%E1%83%90%E1%83%90%E1%83%92%E1%83%94%E1%83%9C%E1%83%A2%E1%83%9D%2C%20%E1%83%AD%E1%83%90%E1%83%95%E1%83%AD%E1%83%90%E1%83%95%E1%83%90%E1%83%AB%E1%83%98%E1%83%A1%20%E1%83%A5%E1%83%A3%E1%83%A9%E1%83%90%20146%2C%20%E1%83%A4%E1%83%9D%E1%83%97%E1%83%98',
  is_demo = false
where slug = 'city-meeting-point' and description ->> 'en' = 'Starting point for city lessons and mock exams. The school will publish the exact address.';

-- FAQ ---------------------------------------------------------------------------------------------------------
update public.faqs set
  question = jsonb_build_object('ka', 'როგორ ჩავეწერო?', 'en', 'How do I sign up?', 'ru', 'Как записаться?'),
  answer = jsonb_build_object(
    'ka', 'აირჩიეთ მექანიკა ან ავტომატიკა, შემდეგ მოედანი, ქალაქი ან ორივე და მოგვწერეთ WhatsApp-ზე ან Instagram-ზე — შეტყობინება ავტომატურად მომზადდება. ასევე შეგიძლიათ დაგვირეკოთ.',
    'en', 'Choose manual or automatic, then the training ground, the city or both, and message us on WhatsApp or Instagram — the message is prepared for you. You can also call us.',
    'ru', 'Выберите механику или автомат, затем площадку, город или всё вместе и напишите нам в WhatsApp или Instagram — сообщение подготовится автоматически. Можно и позвонить.'),
  is_demo = false
where question ->> 'en' = 'How do I book a lesson?';

update public.faqs set
  answer = jsonb_build_object(
    'ka', 'მოედანზე ვარჯიში ტარდება დახურულ სასწავლო მოედანზე: საბაზისო უნარები, მანევრები და პარკირება, გადახდა საათობრივია. ქალაქში მართავთ რეალურ საგზაო მოძრაობაში მარშრუტების მიხედვით — სულ 4 მარშრუტი. ქალაქის გაკვეთილზე ვხვდებით მომსახურების სააგენტოსთან (ჭავჭავაძის ქ. 146).',
    'en', 'The training ground is a closed course for core skills, manoeuvres and parking, paid by the hour. In the city you drive in real traffic by routes — 4 routes in total. City lessons start at the Service Agency (146 Chavchavadze St).',
    'ru', 'Площадка — это закрытая учебная площадка: базовые навыки, манёвры и парковка, оплата почасовая. В городе вы ездите в реальном движении по маршрутам — всего 4 маршрута. На занятия в городе встречаемся у Агентства услуг (ул. Чавчавадзе, 146).'),
  is_demo = false
where question ->> 'en' = 'What is the difference between the training ground and the city?';

update public.faqs set
  answer = jsonb_build_object(
    'ka', 'მოგვწერეთ WhatsApp-ზე ან დაგვირეკეთ რაც შეიძლება ადრე — ერთად შევარჩევთ ახალ დროს.',
    'en', 'Message us on WhatsApp or call us as early as you can — we will find a new time together.',
    'ru', 'Напишите нам в WhatsApp или позвоните как можно раньше — вместе подберём новое время.'),
  is_demo = false
where question ->> 'en' = 'How do I cancel or reschedule?';

update public.faqs set
  answer = jsonb_build_object(
    'ka', 'შეგიძლიათ გადაიხადოთ ყოველი გაკვეთილისთვის ცალ-ცალკე, ქალაქის 4 მარშრუტისთვის კი — პაკეტით. გადახდის დეტალებს ჩაწერისას გეტყვით.',
    'en', 'You can pay for each lesson separately, or take the city course of 4 routes as a package. We will explain the payment details when you sign up.',
    'ru', 'Можно платить за каждое занятие отдельно, а за 4 маршрута в городе — пакетом. Детали оплаты расскажем при записи.'),
  is_demo = false
where question ->> 'en' = 'How can I pay?';

update public.faqs set is_active = false
where question ->> 'en' in ('Can I choose a specific car or instructor?', 'What is a mock exam?', 'Can I book several lessons at once?', 'What if my preferred time is taken?');

-- Website texts -------------------------------------------------------------------------------------------------
update public.content_entries set value = jsonb_build_object('ka', 'მართვის გაკვეთილები ფოთში — მექანიკა და ავტომატიკა', 'en', 'Driving lessons in Poti — manual and automatic', 'ru', 'Уроки вождения в Поти — механика и автомат')
where key = 'home.hero.title' and value ->> 'en' = 'Driving lessons, manual or automatic';

update public.content_entries set value = jsonb_build_object('ka', 'აირჩიეთ სასურველი სამ ნაბიჯში და მოგვწერეთ WhatsApp-ზე ან Instagram-ზე.', 'en', 'Choose what you need in three steps and message us on WhatsApp or Instagram.', 'ru', 'Выберите нужное в три шага и напишите нам в WhatsApp или Instagram.')
where key = 'home.hero.subtitle' and value ->> 'en' = 'Choose what you need in three steps and message us on WhatsApp, Instagram or Facebook.';

update public.content_entries set value = jsonb_build_object(
  'ka', E'Drive School Poti — ავტოსკოლა ფოთში. ვატარებთ პრაქტიკულ მართვის გაკვეთილებს მექანიკურ და ავტომატურ მანქანებზე: სასწავლო მოედანზე — საათობრივად, ქალაქში — მარშრუტებით.\n\nმოგვწერეთ WhatsApp-ზე ან Instagram-ზე და შევარჩევთ თქვენთვის მოსახერხებელ დროს.',
  'en', E'Drive School Poti is a driving school in Poti. We teach practical driving on manual and automatic cars: on the training ground by the hour and in the city by route.\n\nMessage us on WhatsApp or Instagram and we will find a time that suits you.',
  'ru', E'Drive School Poti — автошкола в Поти. Мы проводим практические уроки вождения на механике и автомате: на учебной площадке — по часам, в городе — по маршрутам.\n\nНапишите нам в WhatsApp или Instagram, и мы подберём удобное время.')
where key = 'about.body' and value ->> 'en' like 'This page contains demonstration text.%';

-- Legal documents: drop the "demonstration template" banner and the mock-exam / theory wording.
-- The rows stay flagged is_template so the admin panel keeps reminding the owner to have them reviewed.
update public.legal_documents set body = jsonb_build_object(
  'ka', regexp_replace(body ->> 'ka', '^> \*\*[^*\n]+\*\*[^\n]*\n+', ''),
  'en', regexp_replace(body ->> 'en', '^> \*\*[^*\n]+\*\*[^\n]*\n+', ''),
  'ru', regexp_replace(body ->> 'ru', '^> \*\*[^*\n]+\*\*[^\n]*\n+', ''))
where body ->> 'en' like '> **Template.**%';

update public.legal_documents set body = jsonb_build_object(
  'ka', regexp_replace(replace(body ->> 'ka', 'ავტოსკოლა გთავაზობთ პრაქტიკულ გაკვეთილებს (მოედანი და ქალაქი), საცდელ პრაქტიკულ გამოცდას და თეორიის გაკვეთილებს.', 'ავტოსკოლა გთავაზობთ პრაქტიკულ მართვის გაკვეთილებს: სასწავლო მოედანზე და ქალაქში.'), '\n+## 5\. [^\n]*\n[^\n]*\s*$', E'\n'),
  'en', regexp_replace(replace(body ->> 'en', 'The school provides practical driving lessons (training ground and city), mock practical exams and theory lessons.', 'The school provides practical driving lessons on the training ground and in the city.'), '\n+## 5\. [^\n]*\n[^\n]*\s*$', E'\n'),
  'ru', regexp_replace(replace(body ->> 'ru', 'Автошкола проводит практические занятия (площадка и город), пробный практический экзамен и занятия по теории.', 'Автошкола проводит практические занятия по вождению на учебной площадке и в городе.'), '\n+## 5\. [^\n]*\n[^\n]*\s*$', E'\n'))
where key = 'terms' and is_template;

-- Databases seeded before the 2015 model year was known.
update public.vehicles set year = 2015 where brand = 'Volkswagen' and model = 'Jetta' and code in ('002', '003') and year is null;

-- Vehicle descriptions: drop the "added from the admin panel" placeholder sentence.
update public.vehicles set description = jsonb_build_object(
  'ka', replace(replace(description ->> 'ka', ' ფერი, ნომერი და ფოტოები დაემატება ადმინისტრირების პანელიდან.', ''), ' წელი, ფერი და ფოტოები დაემატება ადმინისტრირების პანელიდან.', ''),
  'en', replace(replace(description ->> 'en', ' Colour, plate and photos are added from the admin panel.', ''), ' Year, colour and photos are added from the admin panel.', ''),
  'ru', replace(replace(description ->> 'ru', ' Цвет, номер и фотографии добавляются в панели администратора.', ''), ' Год, цвет и фотографии добавляются в панели администратора.', ''))
where description ->> 'en' like '%added from the admin panel.';

-- Upcoming bookings made by the automated website tests are not real customers: free their time slots.
update public.bookings b set
  status = 'cancelled',
  cancelled_at = now(),
  cancelled_by_role = 'system',
  cancellation_reason = 'Automated website test booking (not a real customer)'
from public.students s
where s.id = b.student_id and s.full_name = 'E2E Student' and b.status in ('pending', 'confirmed') and b.starts_at > now();
