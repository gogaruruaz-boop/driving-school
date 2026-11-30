import { requireDatabaseUrl, wantDemoUsers } from './_env';
import { seed } from './seed-lib';

const url = requireDatabaseUrl();
const demoUsers = wantDemoUsers(url);
if (!demoUsers) console.log('Skipping demo accounts (non-local database). Create the owner with `npm run create-owner`.');
seed(url, { demoUsers }).catch((err) => {
  console.error(err);
  process.exit(1);
});
