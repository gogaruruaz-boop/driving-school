import 'server-only';
import { sql } from './db';
import { sha256 } from './auth/crypto';
import { requestMeta } from './auth/session';

/**
 * Fixed-window rate limiter backed by Postgres so it works across serverless instances.
 * Returns true when the request is allowed.
 */
export async function rateLimit(bucket: string, identifier: string, limit: number, windowSeconds: number): Promise<boolean> {
  if (process.env.RATE_LIMIT_DISABLED === 'true') return true;
  const windowStart = new Date(Math.floor(Date.now() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const key = `${bucket}:${sha256(identifier).slice(0, 32)}`;
  const rows = await sql<{ count: number }[]>`
    insert into rate_limits (key, window_start, count) values (${key}, ${windowStart}, 1)
    on conflict (key, window_start) do update set count = rate_limits.count + 1
    returning count
  `;
  if (Math.random() < 0.01) {
    await sql`delete from rate_limits where window_start < now() - interval '1 day'`;
  }
  return rows[0].count <= limit;
}

export async function rateLimitByIp(bucket: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { ip } = await requestMeta();
  return rateLimit(bucket, ip ?? 'unknown', limit, windowSeconds);
}
