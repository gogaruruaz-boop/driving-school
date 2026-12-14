import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

it('never connects to or seeds a database during a Vercel preview build', () => {
  const inaccessible = 'postgres://preview_probe@127.0.0.1:1/never_connect';
  const result = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/predeploy.ts'], {
    cwd: fileURLToPath(new URL('../../', import.meta.url)),
    env: {
      ...process.env, VERCEL_ENV: 'preview', DEPLOY_SEED: 'catalog',
      DATABASE_URL: inaccessible, DATABASE_URL_UNPOOLED: inaccessible,
      DATABASE_DIRECT_URL: inaccessible, POSTGRES_URL: inaccessible,
      POSTGRES_URL_NON_POOLING: inaccessible,
    },
    encoding: 'utf8', timeout: 10000,
  });
  expect(result.error).toBeUndefined();
  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain('database migrations and seed are disabled');
});
