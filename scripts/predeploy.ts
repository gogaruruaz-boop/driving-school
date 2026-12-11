/**
 * Runs on Vercel before `next build` (package.json "vercel-build"):
 *  1. applies database migrations (idempotent, tracked);
 *  2. if DEPLOY_SEED is set and the database is still empty, loads the catalogue
 *     (DEPLOY_SEED=catalog) or the catalogue plus demo accounts (DEPLOY_SEED=demo).
 *
 * Demo accounts on a deployed database require a private SEED_DEMO_PASSWORD (the default one is published
 * in the README). Without any database configured the step is skipped so the build still succeeds.
 */
import postgres from 'postgres';
import { loadEnv } from './_env';
import { runMigrations } from './migrate-lib';
import { seed } from './seed-lib';
import { cleanDatabaseUrl, resolveDatabaseUrl, sslOption } from '../src/lib/database-url';
import { isStrongPassword } from '../src/server/auth/password';

const log = (m: string) => console.log(`[predeploy] ${m}`);

async function main() {
  // Preview currently shares the production database. A review build must not migrate or seed it.
  if (process.env.VERCEL_ENV === 'preview') {
    log('preview build: database migrations and seed are disabled; apply database changes from production');
    return;
  }
  loadEnv();
  const url = resolveDatabaseUrl('migration');
  if (!url) {
    log('no database configured (DATABASE_URL / POSTGRES_URL): skipping migrations');
    return;
  }
  await runMigrations(url, log);

  const mode = process.env.DEPLOY_SEED;
  if (mode !== 'catalog' && mode !== 'demo') return;

  const sql = postgres(cleanDatabaseUrl(url), { max: 1, prepare: false, ssl: sslOption(url), onnotice: () => {} });
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from services`;
  await sql.end();
  if (n > 0) {
    log('database already has data: seed skipped');
    return;
  }

  if (mode === 'demo') {
    const pw = process.env.SEED_DEMO_PASSWORD ?? '';
    if (pw === 'Demo-Password-2026' || !isStrongPassword(pw)) {
      throw new Error('DEPLOY_SEED=demo needs a private SEED_DEMO_PASSWORD (10+ characters with letters and numbers).');
    }
    if (process.env.AUTH_PROVIDER === 'supabase') log('AUTH_PROVIDER=supabase: demo accounts are not created; use `npm run create-owner`');
  }
  await seed(url, { demoUsers: mode === 'demo', log });
  log(`seeded (${mode})`);
}

main().catch((err) => {
  console.error('[predeploy]', err instanceof Error ? err.message : err);
  process.exit(1);
});
