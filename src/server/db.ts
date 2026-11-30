import 'server-only';
import postgres from 'postgres';
import { cleanDatabaseUrl, resolveDatabaseUrl, sslOption } from '@/lib/database-url';

type Sql = postgres.Sql<Record<string, never>>;

declare global {
  var __dsSql: Sql | undefined;
}

function create(): Sql {
  const url = resolveDatabaseUrl();
  if (!url) throw new Error('DATABASE_URL is not configured. See .env.example.');
  return postgres(cleanDatabaseUrl(url), {
    ssl: sslOption(url),
    // Supabase's transaction pooler (port 6543) does not support prepared statements.
    prepare: process.env.DATABASE_PREPARE === 'true',
    max: Number(process.env.DATABASE_POOL_MAX ?? (process.env.NODE_ENV === 'production' ? 5 : 10)),
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
    types: {
      // return bigint/numeric aggregates as numbers (values are well within safe range)
      bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
      // keep calendar dates as YYYY-MM-DD strings (no time-zone shifting)
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
    },
  }) as unknown as Sql;
}

/** Shared postgres.js client. Use `sql.begin(async (tx) => ...)` for transactions. */
export const sql: Sql = new Proxy(function placeholder() {} as unknown as Sql, {
  get(_t, prop) {
    if (!globalThis.__dsSql) globalThis.__dsSql = create();
    const value = Reflect.get(globalThis.__dsSql as object, prop);
    return typeof value === 'function' ? value.bind(globalThis.__dsSql) : value;
  },
  apply(_t, _this, args) {
    if (!globalThis.__dsSql) globalThis.__dsSql = create();
    return (globalThis.__dsSql as unknown as (...a: unknown[]) => unknown)(...args);
  },
}) as Sql;

export type Tx = postgres.TransactionSql<Record<string, never>>;
export type Queryable = Sql | Tx;

export function isExclusionViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23P01';
}

export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const e = err as { code?: string; constraint_name?: string };
  return e?.code === '23505' && (!constraint || e.constraint_name === constraint);
}
