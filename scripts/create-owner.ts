/**
 * Creates (or promotes) the owner account.
 *
 *   npm run create-owner -- owner@example.ge "Full Name"
 *
 * The password is read from OWNER_PASSWORD if set, otherwise asked for interactively (input is hidden).
 * Works with AUTH_PROVIDER=local (password stored as a scrypt hash) and AUTH_PROVIDER=supabase
 * (user created through the Supabase Admin API with SUPABASE_SERVICE_ROLE_KEY; e-mail marked confirmed).
 * Enable two-step verification for this account after the first sign-in (Profile → Two-step verification).
 */
import crypto from 'node:crypto';
import postgres from 'postgres';
import { createClient } from '@supabase/supabase-js';
import { requireDatabaseUrl } from './_env';
import { hashPassword, isStrongPassword } from '../src/server/auth/password';
import { cleanDatabaseUrl, sslOption } from '../src/lib/database-url';

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(question);
    if (!stdin.isTTY) {
      let data = '';
      stdin.setEncoding('utf8');
      stdin.on('data', (c) => (data += c));
      stdin.on('end', () => resolve(data.split('\n')[0].trim()));
      return;
    }
    let value = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (ch: string) => {
      if (ch === '\r' || ch === '\n') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off('data', onData);
        process.stdout.write('\n');
        resolve(value);
      } else if (ch === '\u0003') {
        process.exit(130);
      } else if (ch === '\u007f') {
        value = value.slice(0, -1);
      } else {
        value += ch;
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  const url = requireDatabaseUrl();
  const [emailArg, ...nameParts] = process.argv.slice(2);
  const email = (emailArg ?? '').trim().toLowerCase();
  const fullName = nameParts.join(' ').trim() || 'Owner';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error('Usage: npm run create-owner -- <email> "<full name>"');
    process.exit(1);
  }
  const password = process.env.OWNER_PASSWORD ?? (await askHidden('Password (min. 10 characters, letters and numbers): '));
  if (!isStrongPassword(password)) {
    console.error('The password must have at least 10 characters and include letters and numbers.');
    process.exit(1);
  }

  const sql = postgres(cleanDatabaseUrl(url), { max: 1, onnotice: () => {}, prepare: false, ssl: sslOption(url) });
  try {
    const existing = await sql<{ id: string }[]>`select id from profiles where email = ${email}`;
    let id = existing[0]?.id;

    if (process.env.AUTH_PROVIDER === 'supabase') {
      const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!supaUrl || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required when AUTH_PROVIDER=supabase.');
      const admin = createClient(supaUrl, key, { auth: { autoRefreshToken: false, persistSession: false } });
      if (id) {
        const { error } = await admin.auth.admin.updateUserById(id, { password });
        if (error) throw new Error(`Supabase: ${error.message}`);
      } else {
        const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
        if (error || !data.user) throw new Error(`Supabase: ${error?.message ?? 'user was not created'}`);
        id = data.user.id;
      }
    } else {
      id ??= crypto.randomUUID();
    }

    await sql.begin(async (tx) => {
      await tx`
        insert into profiles (id, email, full_name, role_key, is_active) values (${id!}, ${email}, ${fullName}, 'owner', true)
        on conflict (id) do update set role_key = 'owner', is_active = true, full_name = excluded.full_name
      `;
      if (process.env.AUTH_PROVIDER !== 'supabase') {
        const hash = await hashPassword(password);
        await tx`
          insert into local_credentials (profile_id, password_hash) values (${id!}, ${hash})
          on conflict (profile_id) do update set password_hash = excluded.password_hash, failed_attempts = 0, locked_until = null, updated_at = now()
        `;
      }
      await tx`insert into audit_logs (actor_role, action, entity_type, entity_id, after) values ('system', 'user.create_owner', 'profile', ${id!}, ${tx.json({ email })})`;
    });
    console.log(`Owner account ready: ${email}${existing.length ? ' (existing account promoted)' : ''}`);
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
