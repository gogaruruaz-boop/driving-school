-- Owner-approved city price: 40 GEL per route, four city routes for 160 GEL.
-- Change the current catalogue only. Bookings, payments and purchased-package prices are historical snapshots.
-- Guards preserve any separately configured service/package prices instead of replacing them indiscriminately.

update public.service_durations d
set price_tetri = 4000
from public.services s
where s.id = d.service_id
  and s.key = 'stage2'
  and s.billing_unit = 'route'
  and d.price_tetri = 5000;

update public.lesson_packages p
set price_tetri = 16000,
  description = coalesce((
    select jsonb_object_agg(l.key, replace(l.value, '200 ₾', '160 ₾'))
    from jsonb_each_text(p.description) as l
  ), p.description),
  updated_at = now()
from public.services s
where s.id = p.service_id
  and s.key = 'stage2'
  and s.billing_unit = 'route'
  and p.slug = 'city-four-routes'
  and p.lessons_count = 4
  and p.price_tetri = 20000;

-- faqs has no stable slug: match the published question and each canonical old answer exactly.
-- Preserve any separately edited translation, extra locale, and unrelated FAQ (including other prices).
with replacements (locale, old_answer, new_answer) as (values
  ('ka',
   'მოედანი — 45 ₾ ერთი საათი. ქალაქი — 50 ₾ ერთი მარშრუტი, ან ოთხივე მარშრუტი ერთად — 200 ₾. გადახდა გაკვეთილის შემდეგ, ნაღდი ფულით ან საბანკო გადარიცხვით.',
   'მოედანი — 45 ₾ ერთი საათი. ქალაქი — 40 ₾ ერთი მარშრუტი, ან ოთხივე მარშრუტი ერთად — 160 ₾. გადახდა გაკვეთილის შემდეგ, ნაღდი ფულით ან საბანკო გადარიცხვით.'),
  ('en',
   'Training ground — 45 ₾ per hour. City — 50 ₾ per route, or all four routes together for 200 ₾. You pay after the lesson, in cash or by bank transfer.',
   'Training ground — 45 ₾ per hour. City — 40 ₾ per route, or all four routes together for 160 ₾. You pay after the lesson, in cash or by bank transfer.'),
  ('ru',
   'Площадка — 45 ₾ за час. Город — 50 ₾ за маршрут или все четыре маршрута вместе — 200 ₾. Оплата после занятия, наличными или банковским переводом.',
   'Площадка — 45 ₾ за час. Город — 40 ₾ за маршрут или все четыре маршрута вместе — 160 ₾. Оплата после занятия, наличными или банковским переводом.')
), updates as (
  select f.id, jsonb_object_agg(v.locale, v.new_answer) as answer
  from public.faqs f
  join replacements v on f.answer->>v.locale = v.old_answer
  where f.question->>'ka' = 'რა ღირს მართვის პრაქტიკა?'
  group by f.id
)
update public.faqs f
set answer = f.answer || u.answer
from updates u
where f.id = u.id;
