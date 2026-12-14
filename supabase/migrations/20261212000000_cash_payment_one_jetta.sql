-- Drive School Poti, owner decisions of 2026-12-09:
--  * no online payment: lessons are paid in cash or by bank transfer after the lesson;
--  * the fleet is one Volkswagen Jetta (automatic) and the Škoda Octavia (manual);
--  * the school assigns instructors; students do not see or choose them (site.showInstructors, default false).

update public.business_settings
set data = data
  || jsonb_build_object('payments', coalesce(data -> 'payments', '{}') || '{"online": false, "depositEnabled": false}')
  || jsonb_build_object('site', coalesce(data -> 'site', '{}') || '{"showInstructors": false}')
where id = 1;

-- Second Jetta is retired from the public site and from new bookings. Existing bookings on it are left
-- untouched (staff reassign them explicitly from the admin calendar if any exist).
update public.vehicles set is_active = false, is_bookable = false, updated_at = now()
where code = '003' and brand = 'Volkswagen' and model = 'Jetta';

do $$
declare n int;
begin
  select count(*) into n from public.bookings b join public.vehicles v on v.id = b.vehicle_id
  where v.code = '003' and b.status in ('pending', 'confirmed') and b.starts_at > now();
  if n > 0 then
    raise notice 'Retired vehicle 003 still has % upcoming booking(s); reassign them from the admin calendar.', n;
  end if;
end $$;

update public.faqs set answer = jsonb_build_object(
    'ka', 'გადახდა ხდება ნაღდი ფულით ან საბანკო გადარიცხვით, გაკვეთილის შემდეგ — საიტზე ონლაინ გადახდა არ არის. შეგიძლიათ გადაიხადოთ ყოველი გაკვეთილისთვის ცალ-ცალკე, ქალაქის 4 მარშრუტისთვის კი — პაკეტით.',
    'en', 'You pay in cash or by bank transfer after the lesson — there is no online payment on the website. You can pay for each lesson separately, or take the city course of 4 routes as a package.',
    'ru', 'Оплата наличными или банковским переводом после занятия — онлайн-оплаты на сайте нет. Можно платить за каждое занятие отдельно, а за 4 маршрута в городе — пакетом.'),
  updated_at = now()
where question ->> 'en' = 'How can I pay?';

update public.legal_documents set body = jsonb_build_object(
  'ka', replace(body ->> 'ka', 'ფასები მითითებულია ლარში (₾). საბოლოო ფასი, ფასდაკლებების ჩათვლით, ნაჩვენებია დადასტურებამდე.',
    'ფასები მითითებულია ლარში (₾). გადახდა ხდება ნაღდი ფულით ან საბანკო გადარიცხვით, გაკვეთილის შემდეგ. ვებგვერდზე ონლაინ გადახდა არ ხორციელდება.'),
  'en', replace(body ->> 'en', 'Prices are in Georgian Lari (₾). The final price, including any discounts, is shown before you confirm.',
    'Prices are in Georgian Lari (₾). Payment is made in cash or by bank transfer after the lesson. No payments are taken online on the website.'),
  'ru', replace(body ->> 'ru', 'Цены указаны в грузинских лари (₾). Итоговая цена с учётом скидок показывается до подтверждения.',
    'Цены указаны в грузинских лари (₾). Оплата производится наличными или банковским переводом после занятия. Онлайн-оплата на сайте не принимается.')),
  updated_at = now()
where key = 'terms';
