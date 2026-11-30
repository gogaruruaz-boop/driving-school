/**
 * Database connection helpers shared by the app and the scripts (no server-only import so scripts can use it).
 *
 * Besides DATABASE_URL, the variables created by Vercel's Supabase integration are understood, so a
 * deployment with that integration needs no manual database configuration.
 */
export function resolveDatabaseUrl(kind: 'runtime' | 'migration' = 'runtime'): string {
  const runtime = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
  if (kind === 'runtime') return runtime;
  // Migrations run each file in one transaction without session-level locks, so they also work through a
  // transaction pooler. That pooler is reachable over IPv4 (Vercel builds), unlike Supabase's direct host.
  return process.env.MIGRATION_DATABASE_URL || runtime;
}

/** Query parameters that are not PostgreSQL settings; postgres.js would otherwise send them to the server. */
const NON_SERVER_PARAMS = ['supa', 'pgbouncer', 'connection_limit', 'pool_timeout', 'schema'];

export function cleanDatabaseUrl(url: string): string {
  try {
    const u = new URL(url);
    for (const p of NON_SERVER_PARAMS) u.searchParams.delete(p);
    return u.toString();
  } catch {
    return url;
  }
}

/** TLS for remote databases unless the URL already specifies `sslmode`; local databases connect without TLS. */
export function sslOption(url: string): 'require' | false | undefined {
  try {
    const u = new URL(url);
    if (u.searchParams.has('sslmode')) return undefined;
    return ['', 'localhost', '127.0.0.1', '[::1]', '::1'].includes(u.hostname) ? false : 'require';
  } catch {
    return undefined;
  }
}
