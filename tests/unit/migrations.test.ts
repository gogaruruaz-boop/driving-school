import { describe, expect, it } from 'vitest';
import { splitConditionalSections } from '../../scripts/migrate-lib';
import { cleanDatabaseUrl, resolveDatabaseUrl, sslOption } from '@/lib/database-url';

describe('conditional migration sections', () => {
  it('splits plain SQL and role-dependent sections in order', () => {
    const body = 'create table a();\n-- @if-roles anon authenticated\ngrant select on a to anon;\n-- @end-if-roles\ncreate table b();\n';
    const parts = splitConditionalSections(body);
    expect(parts.map((p) => p.roles ?? null)).toEqual([null, ['anon', 'authenticated'], null]);
    expect(parts[1].sql).toContain('grant select on a to anon');
    expect(parts[0].sql).toContain('create table a');
    expect(parts[2].sql).toContain('create table b');
  });

  it('keeps a file without sections intact', () => {
    expect(splitConditionalSections('select 1;')).toEqual([{ sql: 'select 1;' }]);
  });
});

describe('database URL helpers', () => {
  it('removes parameters that are not PostgreSQL settings', () => {
    const u = cleanDatabaseUrl('postgres://u:p@h.example.com:6543/db?sslmode=require&supa=base-pooler.x&pgbouncer=true&channel_binding=require');
    expect(u).toBe('postgres://u:p@h.example.com:6543/db?sslmode=require');
  });

  it('chooses TLS by host', () => {
    expect(sslOption('postgres://u:p@localhost/db')).toBe(false);
    expect(sslOption('postgres://u:p@dpg-abc123-a/db')).toBe('prefer');
    expect(sslOption('postgres://u:p@db.example.com/db')).toBe('require');
    expect(sslOption('postgres://u:p@db.example.com/db?sslmode=disable')).toBe(false);
    expect(sslOption('postgres://u:p@localhost/db?sslmode=require')).toBe('require');
    expect(sslOption('postgres://u:p@h.neon.tech/db?sslmode=require&channel_binding=require')).toBe('require');
  });

  it('falls back to the integration variable and prefers an explicit migration URL', () => {
    const saved = { ...process.env };
    try {
      delete process.env.DATABASE_URL;
      process.env.POSTGRES_URL = 'postgres://pooled';
      expect(resolveDatabaseUrl()).toBe('postgres://pooled');
      expect(resolveDatabaseUrl('migration')).toBe('postgres://pooled');
      process.env.MIGRATION_DATABASE_URL = 'postgres://direct';
      expect(resolveDatabaseUrl('migration')).toBe('postgres://direct');
    } finally {
      process.env = saved;
    }
  });
});
