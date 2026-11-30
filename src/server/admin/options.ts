import 'server-only';
import { cache } from 'react';
import { sql } from '../db';
import type { I18nText } from '@/lib/i18n-text';

export const adminOptions = cache(async () => {
  const [vehicles, instructors, services, locations] = await Promise.all([
    sql<{ id: string; code: string; label: string; transmission: 'manual' | 'automatic'; calendar_color: string; is_active: boolean }[]>`
      select id, code, brand || ' ' || model || ' #' || code as label, transmission, calendar_color, is_active from vehicles order by sort_order, code
    `,
    sql<{ id: string; name: I18nText; calendar_color: string; transmissions: string[]; is_active: boolean }[]>`
      select id, display_name as name, calendar_color, transmissions, is_active from instructors order by sort_order
    `,
    sql<{ id: string; key: string; name: I18nText; durations: { minutes: number; price: number; transmission: string | null }[] }[]>`
      select s.id, s.key, s.name,
        coalesce((select json_agg(json_build_object('minutes', d.duration_minutes, 'price', d.price_tetri, 'transmission', d.transmission) order by d.duration_minutes)
          from service_durations d where d.service_id = s.id and d.is_active), '[]') as durations
      from services s where s.is_active order by s.sort_order
    `,
    sql<{ id: string; name: I18nText; capacity: number }[]>`select id, name, capacity from training_locations where is_active order by sort_order`,
  ]);
  return { vehicles, instructors, services, locations };
});
