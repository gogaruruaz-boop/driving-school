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
        for (const part of splitConditionalSections(body)) {
          if (part.roles) {
            const found = await tx<{ rolname: string }[]>`select rolname from pg_roles where rolname = any(${part.roles})`;
            if (found.length < part.roles.length) {
              log(`  skipped a section of ${file}: role(s) ${part.roles.join(', ')} not available on this database`);
              continue;
            }
          }
          if (part.sql.trim()) await tx.unsafe(part.sql);
        }
        await tx`insert into supabase_migrations.schema_migrations (version, name) values (${version}, ${rest.join('_')})`;
      });
      count++;
    }
    log(count ? `applied ${count} migration(s)` : 'database is up to date');
  } finally {
    await sql.end();
  }
}

/**
 * Splits a migration into plain parts and `-- @if-roles <role> ...` / `-- @end-if-roles` sections.
 * Sections run only when all listed roles exist (always the case on Supabase, whose CLI ignores these comments).
 * Parts are executed in order inside one transaction, so roles created earlier in the same file count.
 */
export function splitConditionalSections(body: string): { sql: string; roles?: string[] }[] {
  const parts: { sql: string; roles?: string[] }[] = [];
  const re = /^-- @if-roles ([a-z_ ]+)\n([\s\S]*?)^-- @end-if-roles[ \t]*$/gm;
  let last = 0;
  for (const m of body.matchAll(re)) {
    parts.push({ sql: body.slice(last, m.index) });
    parts.push({ sql: m[2], roles: m[1].trim().split(/\s+/) });
    last = m.index! + m[0].length;
  }
  parts.push({ sql: body.slice(last) });
  return parts;
}
