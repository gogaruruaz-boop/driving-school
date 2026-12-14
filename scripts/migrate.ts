import { requireDatabaseUrl } from './_env';
import { runMigrations } from './migrate-lib';

runMigrations(requireDatabaseUrl('migration')).catch((err) => {
  console.error(err);
  process.exit(1);
});
