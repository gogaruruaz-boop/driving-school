import { requireDatabaseUrl } from './_env';
import { runMigrations } from './migrate-lib';

runMigrations(requireDatabaseUrl()).catch((err) => {
  console.error(err);
  process.exit(1);
});
