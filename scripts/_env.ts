import fs from 'node:fs';
import path from 'node:path';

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

export function requireDatabaseUrl(): string {
  loadEnv();
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is not set. Copy .env.example to .env.local and configure it.');
    process.exit(1);
  }
  return url;
}
