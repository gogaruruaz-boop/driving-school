import { requireDatabaseUrl } from './_env';
import { seed } from './seed-lib';

seed(requireDatabaseUrl(), { demoUsers: !process.argv.includes('--no-demo-users') }).catch((err) => {
  console.error(err);
  process.exit(1);
});
