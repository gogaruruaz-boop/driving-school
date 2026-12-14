-- Owner-approved hero copy for the road-graphics design.
-- Keep both entries in the CMS so the school can continue editing them there.

update public.content_entries set
  value = jsonb_build_object(
    'ka', 'ისწავლე მართვა ფოთში.',
    'en', 'Learn to drive in Poti.',
    'ru', 'Учись водить в Поти.'),
  updated_at = now()
where key = 'home.hero.title';

update public.content_entries set
  value = jsonb_build_object(
    'ka', 'მექანიკა და ავტომატიკა. მოედანი და ქალაქი.',
    'en', 'Manual and automatic. Training ground and city.',
    'ru', 'Механика и автомат. Площадка и город.'),
  updated_at = now()
where key = 'home.hero.subtitle';
