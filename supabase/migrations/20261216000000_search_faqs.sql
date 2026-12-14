-- FAQ entries for questions people search for (automatic gearbox, where lessons happen, prices).
-- Facts match the published site: Jetta = automatic, Škoda = manual; ground 45 ₾/hour, city 50 ₾/route,
-- 4 city routes 200 ₾. The owner can edit or remove them in the CMS. Inserted once, never duplicated.

insert into public.faqs (question, answer, category, sort_order, is_demo)
select q, a, 'general', o, false
from (values
  (jsonb_build_object(
     'ka', 'შემიძლია ვისწავლო ავტომატიკაზე?',
     'en', 'Can I learn on an automatic?',
     'ru', 'Можно учиться на автомате?'),
   jsonb_build_object(
     'ka', 'დიახ. ავტომატიკაზე ვასწავლით Volkswagen Jetta-ზე, მექანიკაზე — Škoda Octavia-ზე. კოლოფს ირჩევთ ჩაწერისას, მოედანზეც და ქალაქშიც.',
     'en', 'Yes. Automatic lessons are on a Volkswagen Jetta and manual lessons on a Škoda Octavia. You choose the gearbox when you sign up, for both the training ground and the city.',
     'ru', 'Да. На автомате учим на Volkswagen Jetta, на механике — на Škoda Octavia. Коробку выбираете при записи — и для площадки, и для города.'),
   4),
  (jsonb_build_object(
     'ka', 'სად ტარდება გაკვეთილები?',
     'en', 'Where do lessons take place?',
     'ru', 'Где проходят занятия?'),
   jsonb_build_object(
     'ka', 'მოედნის გაკვეთილები ტარდება სასწავლო მოედანზე: გურიის ქ. 195, ფოთი (სოკარის ბენზინგასამართი სადგურის უკან). ქალაქის გაკვეთილი იწყება შსს მომსახურების სააგენტოსთან, ჭავჭავაძის ქ. 146.',
     'en', 'Training-ground lessons take place at 195 Guria St, Poti (behind the SOCAR petrol station). City lessons start at the MIA Service Agency, 146 Chavchavadze St.',
     'ru', 'Занятия на площадке проходят по адресу: ул. Гурии, 195, Поти (за заправкой SOCAR). Занятия в городе начинаются у Агентства услуг МВД, ул. Чавчавадзе, 146.'),
   5),
  (jsonb_build_object(
     'ka', 'რა ღირს მართვის პრაქტიკა?',
     'en', 'How much do driving lessons cost?',
     'ru', 'Сколько стоит практика вождения?'),
   jsonb_build_object(
     'ka', 'მოედანი — 45 ₾ ერთი საათი. ქალაქი — 50 ₾ ერთი მარშრუტი, ან ოთხივე მარშრუტი ერთად — 200 ₾. გადახდა გაკვეთილის შემდეგ, ნაღდი ფულით ან საბანკო გადარიცხვით.',
     'en', 'Training ground — 45 ₾ per hour. City — 50 ₾ per route, or all four routes together for 200 ₾. You pay after the lesson, in cash or by bank transfer.',
     'ru', 'Площадка — 45 ₾ за час. Город — 50 ₾ за маршрут или все четыре маршрута вместе — 200 ₾. Оплата после занятия, наличными или банковским переводом.'),
   6)
) as v(q, a, o)
where not exists (select 1 from public.faqs f where f.question->>'ka' = v.q->>'ka');
