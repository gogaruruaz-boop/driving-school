-- Approved public copy for the simpler guest booking flow.
-- Only the named CMS entry, city service/package descriptions and known FAQ answers are updated.
-- Booking records, prices, durations, credentials and existing business settings are left unchanged.

update public.content_entries set
  value = jsonb_build_object(
    'ka', 'კოლოფი და პრაქტიკის ტიპი აქვე აირჩიეთ, მოგვწერეთ WhatsApp-ზე ან დაჯავშნეთ დრო კალენდარში. ანგარიშის შექმნა საჭირო არ არის.',
    'en', 'Choose your gearbox and practice type here, then message us on WhatsApp or pick a time in the calendar. No account needed.',
    'ru', 'Выберите коробку и вид практики здесь, затем напишите в WhatsApp или выберите время в календаре. Аккаунт не нужен.'),
  updated_at = now()
where key = 'home.hero.subtitle';

update public.services set
  short_description = jsonb_build_object(
    'ka', 'მართვა ქალაქში მარშრუტების მიხედვით — სულ 4 მარშრუტი.',
    'en', 'City driving by routes — 4 routes in total.',
    'ru', 'Вождение в городе по маршрутам — всего 4 маршрута.'),
  updated_at = now()
where key = 'stage2';

update public.lesson_packages set
  description = jsonb_build_object(
    'ka', 'ქალაქში 4 მარშრუტი — 200 ₾. გადახდა ნაღდი ფულით ან საბანკო გადარიცხვით, გაკვეთილის შემდეგ.',
    'en', '4 city routes — 200 ₾. Pay in cash or by bank transfer after the lesson.',
    'ru', '4 маршрута в городе — 200 ₾. Оплата наличными или банковским переводом после занятия.'),
  updated_at = now()
where slug = 'city-four-routes';

update public.faqs set
  answer = jsonb_build_object(
    'ka', 'ჩაწერისთვის ანგარიშის შექმნა საჭირო არ არის. მოგვწერეთ WhatsApp-ზე ან აირჩიეთ კოლოფი და პრაქტიკის ტიპი, შემდეგ დაჯავშნეთ დრო კალენდარში. ასევე შეგიძლიათ დაგვირეკოთ.',
    'en', 'No account is needed to book. Message us on WhatsApp, or choose your gearbox and practice type and pick a time in the calendar. You can also call us.',
    'ru', 'Для записи аккаунт не нужен. Напишите в WhatsApp или выберите коробку и вид практики, затем удобное время в календаре. Можно и позвонить.'),
  updated_at = now()
where question ->> 'en' in ('How do I sign up?', 'How do I book a lesson?');

update public.faqs set
  answer = jsonb_build_object(
    'ka', 'მოედანზე ვარჯიში ტარდება დახურულ სასწავლო მოედანზე: საბაზისო უნარები, მანევრები და პარკირება, გადახდა საათობრივია. ქალაქში მართავთ რეალურ საგზაო მოძრაობაში მარშრუტების მიხედვით — სულ 4 მარშრუტი. ქალაქის გაკვეთილზე ვხვდებით მომსახურების სააგენტოსთან (ჭავჭავაძის ქ. 146).',
    'en', 'The training ground is a closed course for core skills, manoeuvres and parking, paid by the hour. In the city you drive in real traffic by routes — 4 routes in total. City lessons start at the Service Agency (146 Chavchavadze St).',
    'ru', 'Площадка — это закрытая учебная площадка: базовые навыки, манёвры и парковка, оплата почасовая. В городе вы ездите в реальном движении по маршрутам — всего 4 маршрута. На занятия в городе встречаемся у Агентства услуг (ул. Чавчавадзе, 146).'),
  updated_at = now()
where question ->> 'en' = 'What is the difference between the training ground and the city?';

update public.faqs set
  answer = jsonb_build_object(
    'ka', 'გადახდა ხდება ნაღდი ფულით ან საბანკო გადარიცხვით, გაკვეთილის შემდეგ. საიტზე ონლაინ გადახდა არ ხორციელდება.',
    'en', 'You pay in cash or by bank transfer after the lesson. No payments are taken online on the website.',
    'ru', 'Оплата наличными или банковским переводом после занятия. Онлайн-оплаты на сайте нет.'),
  updated_at = now()
where question ->> 'en' = 'How can I pay?';
