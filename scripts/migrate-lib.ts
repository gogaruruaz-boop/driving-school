import fs from 'node:fs';
import path from 'node:path';
import postgres from 'postgres';
import { cleanDatabaseUrl, sslOption } from '../src/lib/database-url';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'supabase/migrations');

/**
 * Applies supabase/migrations/*.sql in filename order. Applied versions are recorded in
 * supabase_migrations.schema_migrations — the same table the Supabase CLI uses — so
 * `npm run db:migrate` and `supabase db push` agree on what has been applied.
 */
export async function runMigrations(databaseUrl: string, log: (msg: string) => void = console.log) {
  const sql = postgres(cleanDatabaseUrl(databaseUrl), { max: 1, onnotice: () => {}, prepare: false, ssl: sslOption(databaseUrl) });
  try {
    await sql.unsafe(`
      create schema if not exists supabase_migrations;
      create table if not exists supabase_migrations.schema_migrations (
        version text primary key,
        statements text[],
        name text
      );
    `);
    const applied = new Set(
      (await sql<{ version: string }[]>`select version from supabase_migrations.schema_migrations`).map((r) => r.version),
    );
    const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
    let count = 0;
    for (const file of files) {
      const [version, ...rest] = file.replace(/\.sql$/, '').split('_');
      if (applied.has(version)) continue;
      const body = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      log(`applying ${file}`);
      await sql.begin(async (tx) => {
        await tx.unsafe(body);
        await tx`insert into supabase_migrations.schema_migrations (version, name) values (${version}, ${rest.join('_')})`;
      });
      count++;
    }
    log(count ? `applied ${count} migration(s)` : 'database is up to date');
  } finally {
    await sql.end();
  }
}
