import fs from 'node:fs';
import path from 'node:path';
import { resolveDatabaseUrl } from '../src/lib/database-url';

/** Loads .env.local then .env (without overriding variables already set). */
export function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    const p = path.resolve(process.cwd(), file);
    if (fs.existsSync(p)) {
      try {
        process.loadEnvFile(p);
      } catch {
        // ignore malformed env files; required variables are validated by callers
      }
    }
  }
}

export function requireDatabaseUrl(kind: 'runtime' | 'migration' = 'runtime'): string {
  loadEnv();
  const url = resolveDatabaseUrl(kind);
  if (!url) {
    console.error('DATABASE_URL is not set. Copy .env.example to .env.local and configure it.');
    process.exit(1);
  }
  return url;
}

/** True for databases on this machine (localhost, 127.0.0.1, ::1 or a Unix socket). */
export function isLocalDatabase(url: string): boolean {
  try {
    const host = new URL(url).hostname.replace(/^\[|\]$/g, '');
    return host === '' || host === 'localhost' || host === '127.0.0.1' || host === '::1';
  } catch {
    return false;
  }
}

/**
 * Demo accounts have a published password, so they are created only for local databases
 * (or when explicitly requested with --demo-users, e.g. for a disposable staging database).
 */
export function wantDemoUsers(url: string): boolean {
  if (process.argv.includes('--no-demo-users')) return false;
  if (process.argv.includes('--demo-users')) return true;
  return isLocalDatabase(url) && process.env.NODE_ENV !== 'production';
}
