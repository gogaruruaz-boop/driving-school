import 'server-only';
import { cookies } from 'next/headers';
import { sql } from '../db';
import { env } from '../env';
import { randomToken, sha256 } from './crypto';
import { hashPassword, verifyPassword } from './password';
import type { AuthProvider, AuthResult } from './provider';

export const SESSION_COOKIE = 'ds_session';
const SESSION_DAYS = 30;
const MAX_FAILED = 8;
const LOCK_MINUTES = 15;

async function startSession(profileId: string, meta: { ip?: string; userAgent?: string }) {
  const token = randomToken(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await sql`
    insert into sessions (token_hash, profile_id, expires_at, ip, user_agent)
    values (${sha256(token)}, ${profileId}, ${expires}, ${meta.ip ?? null}, ${meta.userAgent?.slice(0, 300) ?? null})
  `;
  await sql`update profiles set last_sign_in_at = now() where id = ${profileId}`;
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/',
    expires,
  });
}

export const localAuth: AuthProvider = {
  name: 'local',

  async getUserId() {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token || token.length > 100) return null;
    const rows = await sql<{ profile_id: string; last_seen_at: Date }[]>`
      select profile_id, last_seen_at from sessions
      where token_hash = ${sha256(token)} and expires_at > now()
    `;
    if (!rows.length) return null;
    if (Date.now() - rows[0].last_seen_at.getTime() > 3_600_000) {
      await sql`update sessions set last_seen_at = now() where token_hash = ${sha256(token)}`;
    }
    return rows[0].profile_id;
  },

  async signIn(email, password, meta): Promise<AuthResult> {
    const rows = await sql<{ id: string; password_hash: string; failed_attempts: number; locked_until: Date | null; is_active: boolean }[]>`
      select p.id, c.password_hash, c.failed_attempts, c.locked_until, p.is_active
      from profiles p join local_credentials c on c.profile_id = p.id
      where p.email = ${email.trim().toLowerCase()}
    `;
    const row = rows[0];
    if (!row) {
      // Equalize timing with the existing-user path.
      await verifyPassword(password, 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAA');
      return { ok: false, error: 'invalid_credentials' };
    }
    if (row.locked_until && row.locked_until.getTime() > Date.now()) return { ok: false, error: 'locked' };
    const valid = await verifyPassword(password, row.password_hash);
    if (!valid || !row.is_active) {
      const failed = row.failed_attempts + 1;
      await sql`
        update local_credentials set failed_attempts = ${failed},
          locked_until = ${failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null}
        where profile_id = ${row.id}
      `;
      return { ok: false, error: 'invalid_credentials' };
    }
    await sql`update local_credentials set failed_attempts = 0, locked_until = null where profile_id = ${row.id}`;
    await startSession(row.id, meta);
    return { ok: true, userId: row.id };
  },

  async signUp(email, password, profileId, meta): Promise<AuthResult> {
    const existing = await sql`select 1 from local_credentials c join profiles p on p.id = c.profile_id where p.email = ${email.toLowerCase()}`;
    if (existing.length) return { ok: false, error: 'email_taken' };
    await sql`insert into profiles (id, email) values (${profileId}, ${email.toLowerCase()}) on conflict (id) do nothing`;
    await sql`
      insert into local_credentials (profile_id, password_hash) values (${profileId}, ${await hashPassword(password)})
      on conflict (profile_id) do nothing
    `;
    await startSession(profileId, meta);
    return { ok: true, userId: profileId };
  },

  async signOut() {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (token) await sql`delete from sessions where token_hash = ${sha256(token)}`;
    store.delete(SESSION_COOKIE);
  },

  async adminCreateUser(email, password, profileId) {
    await sql`insert into profiles (id, email) values (${profileId}, ${email.toLowerCase()}) on conflict (id) do nothing`;
    await sql`
      insert into local_credentials (profile_id, password_hash) values (${profileId}, ${await hashPassword(password)})
      on conflict (profile_id) do update set password_hash = excluded.password_hash, failed_attempts = 0, locked_until = null
    `;
    return profileId;
  },

  async setPassword(userId, password) {
    await sql`
      insert into local_credentials (profile_id, password_hash) values (${userId}, ${await hashPassword(password)})
      on conflict (profile_id) do update set password_hash = excluded.password_hash, failed_attempts = 0, locked_until = null, updated_at = now()
    `;
    // Revoke all other sessions after a password change.
    await sql`delete from sessions where profile_id = ${userId}`;
  },

  async requestPasswordReset(email, resetUrlBase, locale) {
    const rows = await sql<{ id: string }[]>`
      select p.id from profiles p join local_credentials c on c.profile_id = p.id
      where p.email = ${email.trim().toLowerCase()} and p.is_active
    `;
    if (!rows.length) return;
    const token = randomToken(32);
    await sql`
      insert into password_reset_tokens (token_hash, profile_id, expires_at)
      values (${sha256(token)}, ${rows[0].id}, ${new Date(Date.now() + 3_600_000)})
    `;
    const { sendPasswordResetEmail } = await import('../notifications/direct');
    await sendPasswordResetEmail(rows[0].id, `${resetUrlBase}?token=${encodeURIComponent(token)}`, locale);
  },

  async completePasswordReset(token, password) {
    const rows = await sql<{ profile_id: string }[]>`
      update password_reset_tokens set used_at = now()
      where token_hash = ${sha256(token)} and used_at is null and expires_at > now()
      returning profile_id
    `;
    if (!rows.length) return false;
    await this.setPassword(rows[0].profile_id, password);
    return true;
  },
};
