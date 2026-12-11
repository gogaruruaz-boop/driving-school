import fs from 'node:fs';
import path from 'node:path';

for (const file of ['.env.local', '.env']) {
  const p = path.resolve(__dirname, '..', file);
  if (fs.existsSync(p)) process.loadEnvFile(p);
}
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.RATE_LIMIT_DISABLED = 'true';
process.env.AUTH_PROVIDER = 'local';
process.env.TEST_PAYMENT_PROVIDER_ENABLED = 'true';
