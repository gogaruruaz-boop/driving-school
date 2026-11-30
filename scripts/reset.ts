import postgres from 'postgres';
import { isLocalDatabase, requireDatabaseUrl, wantDemoUsers } from './_env';
import { runMigrations } from './migrate-lib';
import { seed } from './seed-lib';
import { cleanDatabaseUrl, sslOption } from '../src/lib/database-url';

async function main() {
  const url = requireDatabaseUrl();
  if ((process.env.NODE_ENV === 'production' || !isLocalDatabase(url)) && !process.argv.includes('--force')) {
    console.error('Refusing to reset: this deletes all data and is meant for local databases only (use --force if you really mean it).');
    process.exit(1);
  }
  const sql = postgres(cleanDatabaseUrl(url), { max: 1, onnotice: () => {}, ssl: sslOption(url) });
  await sql.unsafe(`
    drop schema if exists public cascade;
    create schema public;
    grant usage on schema public to anon, authenticated, service_role;
    drop schema if exists supabase_migrations cascade;
  `).catch(async (err) => {
    // roles may not exist yet on a brand-new local database
    if (String(err.message).includes('does not exist')) {
      await sql.unsafe('drop schema if exists public cascade; create schema public; drop schema if exists supabase_migrations cascade;');
    } else throw err;
  });
  await sql.end();
  await runMigrations(url);
  await seed(url, { demoUsers: wantDemoUsers(url) });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
