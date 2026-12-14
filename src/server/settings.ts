import 'server-only';
import { cache } from 'react';
import { sql } from './db';
import { parseSettings, type BusinessSettings } from '@/lib/settings-schema';

export const getSettings = cache(async (): Promise<BusinessSettings> => {
  const rows = await sql<{ data: unknown }[]>`select data from business_settings where id = 1`;
  return parseSettings(rows[0]?.data);
});

export async function getSettingsUncached(): Promise<BusinessSettings> {
  const rows = await sql<{ data: unknown }[]>`select data from business_settings where id = 1`;
  return parseSettings(rows[0]?.data);
}
