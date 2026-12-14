-- Owner-authorized local SEO copy. Preserve separately edited translations.
-- No booking, price, duration, payment or instructor data is changed.
update public.services set
  description = description || jsonb_build_object('ka', case when description->>'ka' = 'ქალაქში მართავთ ინსტრუქტორთან ერთად რეალურ საგზაო მოძრაობაში. გაკვეთილები ითვლება არა საათებით, არამედ მარშრუტებით: ერთი მარშრუტი — ერთი გაკვეთილი, სულ საჭიროა 4 მარშრუტის გავლა.' then 'ქალაქში მართავთ ინსტრუქტორთან ერთად რეალურ საგზაო მოძრაობაში. ერთი მარშრუტი — ერთი გაკვეთილი; შეგიძლიათ აირჩიოთ 1–4 მარშრუტი. რამდენიმე მარშრუტისა და მოედნის ქალაქთან ერთად დაგეგმვისთვის მოგვწერეთ WhatsApp-ზე.' else description->>'ka' end,
    'en', case when description->>'en' = 'You drive in real traffic with your instructor. Lessons are counted in routes, not hours: one route is one lesson, and you complete 4 routes in total.' then 'Drive in real city traffic with your instructor. One route is one lesson; choose 1–4 routes. To arrange several routes or combine the training ground with city practice, message us through WhatsApp.' else description->>'en' end,
    'ru', case when description->>'ru' = 'Вы ездите с инструктором в реальном городском движении. Занятия считаются не часами, а маршрутами: один маршрут — одно занятие, всего нужно пройти 4 маршрута.' then 'Вы ездите с инструктором в реальном городском движении. Один маршрут — одно занятие; можно выбрать 1–4 маршрута. Несколько маршрутов или площадку вместе с городом согласуйте через WhatsApp.' else description->>'ru' end),
  short_description = short_description || jsonb_build_object('ka', case when short_description->>'ka' = 'მართვა ქალაქში მარშრუტების მიხედვით — სულ 4 მარშრუტი.' then 'მართვის პრაქტიკა ფოთში — აირჩიეთ 1–4 მარშრუტი.' else short_description->>'ka' end,
    'en', case when short_description->>'en' = 'City driving by routes — 4 routes in total.' then 'Driving practice in Poti — choose 1–4 routes.' else short_description->>'en' end,
    'ru', case when short_description->>'ru' = 'Вождение в городе по маршрутам — всего 4 маршрута.' then 'Практика вождения в Поти — выберите 1–4 маршрута.' else short_description->>'ru' end), updated_at = now()
where key = 'stage2';

update public.content_entries set
  value = value || jsonb_build_object('ka', case when value->>'ka' = 'Drive School Poti — ავტოსკოლა ფოთში. ვატარებთ პრაქტიკულ მართვის გაკვეთილებს მექანიკურ და ავტომატურ მანქანებზე: სასწავლო მოედანზე — საათობრივად, ქალაქში — მარშრუტებით.

მოგვწერეთ WhatsApp-ზე ან Instagram-ზე და შევარჩევთ თქვენთვის მოსახერხებელ დროს.' then 'Drive School Poti — ავტოსკოლა ფოთში. ვატარებთ პრაქტიკულ მართვის გაკვეთილებს მექანიკურ და ავტომატურ მანქანებზე: სასწავლო მოედანზე — საათობრივად, ქალაქში — მარშრუტებით.

მოგვწერეთ WhatsApp-ზე, დაგვირეკეთ ან აირჩიეთ დრო კალენდარში. Instagram-ზე შეგიძლიათ ნახოთ ჩვენი გვერდი.' else value->>'ka' end,
    'en', case when value->>'en' = 'Drive School Poti is a driving school in Poti. We teach practical driving on manual and automatic cars: on the training ground by the hour and in the city by route.

Message us on WhatsApp or Instagram and we will find a time that suits you.' then 'Drive School Poti is a driving school in Poti. We teach practical driving on manual and automatic cars: on the training ground by the hour and in the city by route.

Message us through WhatsApp, call us or pick a time in the calendar. You can also visit our Instagram profile.' else value->>'en' end,
    'ru', case when value->>'ru' = 'Drive School Poti — автошкола в Поти. Мы проводим практические уроки вождения на механике и автомате: на учебной площадке — по часам, в городе — по маршрутам.

Напишите нам в WhatsApp или Instagram, и мы подберём удобное время.' then 'Drive School Poti — автошкола в Поти. Мы проводим практические уроки вождения на механике и автомате: на учебной площадке — по часам, в городе — по маршрутам.

Напишите в WhatsApp, позвоните или выберите время в календаре. В Instagram можно посмотреть наш профиль.' else value->>'ru' end), updated_at = now()
where key = 'about.body';

-- Retrieved from this school's Google Business Profile 'Get more reviews' UI on 2026-12-11.
update public.business_settings
set data = jsonb_set(data, '{contact}', coalesce(data->'contact', '{}'::jsonb) ||
  jsonb_build_object('googleReviewUrl', 'https://g.page/r/CWtfR0Fo80UUEAI/review'))
where id = 1 and coalesce(data#>>'{contact,googleReviewUrl}', '') = '';

-- Keep the matching FAQ consistent, preserving separately edited answers.
update public.faqs set answer = answer || jsonb_build_object('ka', case when answer->>'ka' = 'მოედანზე ვარჯიში ტარდება დახურულ სასწავლო მოედანზე: საბაზისო უნარები, მანევრები და პარკირება, გადახდა საათობრივია. ქალაქში მართავთ რეალურ საგზაო მოძრაობაში მარშრუტების მიხედვით — სულ 4 მარშრუტი. ქალაქის გაკვეთილზე ვხვდებით მომსახურების სააგენტოსთან (ჭავჭავაძის ქ. 146).' then 'მოედანზე ვარჯიში ტარდება დახურულ სასწავლო მოედანზე: საბაზისო უნარები, მანევრები და პარკირება, გადახდა საათობრივია. ქალაქში მართავთ რეალურ საგზაო მოძრაობაში მარშრუტების მიხედვით — შეგიძლიათ აირჩიოთ 1–4 მარშრუტი. ქალაქის გაკვეთილზე ვხვდებით მომსახურების სააგენტოსთან (ჭავჭავაძის ქ. 146).' else answer->>'ka' end,
  'en', case when answer->>'en' = 'The training ground is a closed course for core skills, manoeuvres and parking, paid by the hour. In the city you drive in real traffic by routes — 4 routes in total. City lessons start at the Service Agency (146 Chavchavadze St).' then 'The training ground is a closed course for core skills, manoeuvres and parking, paid by the hour. In the city you drive in real traffic by route — choose 1–4 routes. City lessons start at the Service Agency (146 Chavchavadze St).' else answer->>'en' end,
  'ru', case when answer->>'ru' = 'Площадка — это закрытая учебная площадка: базовые навыки, манёвры и парковка, оплата почасовая. В городе вы ездите в реальном движении по маршрутам — всего 4 маршрута. На занятия в городе встречаемся у Агентства услуг (ул. Чавчавадзе, 146).' then 'Площадка — это закрытая учебная площадка: базовые навыки, манёвры и парковка, оплата почасовая. В городе вы ездите в реальном движении по маршрутам — можно выбрать 1–4 маршрута. На занятия в городе встречаемся у Агентства услуг (ул. Чавчавадзе, 146).' else answer->>'ru' end), updated_at = now()
where question->>'en' = 'What is the difference between the training ground and the city?';
