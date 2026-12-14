'use server';

import crypto from 'node:crypto';
import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { sql } from '@/server/db';
import { env } from '@/server/env';
import { rateLimit, rateLimitByIp } from '@/server/rate-limit';
import { authProvider, clearMfaCookie, getCurrentUser, markMfaVerified, requestMeta } from '@/server/auth/session';
import { isStrongPassword } from '@/server/auth/password';
import { decrypt, sha256 } from '@/server/auth/crypto';
import { verifyTotp } from '@/server/auth/totp';
import { linkStudentByManageToken, findOrCreateStudent } from '@/server/students';
import { audit } from '@/server/audit';
import { fail, type ActionResult } from '@/lib/action-result';
import { normalizePhone } from '@/lib/phone';
import { isLocale, type Locale } from '@/lib/locales';
import { accountHrefFor } from '@/lib/site';

async function locale(): Promise<Locale> {
  const l = await getLocale();
  return isLocale(l) ? l : 'ka';
}

function safeNext(next: string | undefined | null, loc: Locale): string | null {
  if (!next || !next.startsWith(`/${loc}/`) || next.startsWith('//') || next.includes('://')) return null;
  return next;
}

export type AuthFormState = ActionResult<null> | null;

export async function loginAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const loc = await locale();
  const parsed = z.object({ email: z.email(), password: z.string().min(1).max(200), next: z.string().max(300).optional() }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail('invalid_credentials');
  const { email, password, next } = parsed.data;
  if (!(await rateLimitByIp('login', 20, 900)) || !(await rateLimit('login-email', email.toLowerCase(), 10, 900))) return fail('rate_limited');
  const res = await authProvider().signIn(email, password, await requestMeta());
  if (!res.ok) return fail(res.error);
  await clearMfaCookie();
  const rows = await sql<{ role_key: string; mfa_enabled: boolean; locale: Locale }[]>`select role_key, mfa_enabled, locale from profiles where id = ${res.userId}`;
  const profile = rows[0];
  if (!profile) {
    await sql`insert into profiles (id, email, locale) values (${res.userId}, ${email.toLowerCase()}, ${loc}) on conflict (id) do nothing`;
  }
  await audit({ id: res.userId, role: (profile?.role_key ?? 'student') as never }, 'auth.login', 'profile', res.userId);
  const target = safeNext(next, loc) ?? `/${loc}${accountHrefFor(profile?.role_key ?? 'student')}`;
  if (profile?.mfa_enabled) redirect(`/${loc}/login/mfa?next=${encodeURIComponent(target)}`);
  redirect(target);
}

export async function mfaAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const loc = await locale();
  const user = await getCurrentUser();
  if (!user) redirect(`/${loc}/login`);
  if (!(await rateLimit('mfa', user.id, 10, 900))) return fail('rate_limited');
  const code = String(form.get('code') ?? '');
  const rows = await sql<{ mfa_secret_enc: string | null }[]>`select mfa_secret_enc from profiles where id = ${user.id}`;
  const secret = rows[0]?.mfa_secret_enc ? decrypt(rows[0].mfa_secret_enc) : null;
  if (!secret || !verifyTotp(secret, code)) return fail('invalid_code');
  await markMfaVerified(user.id);
  redirect(safeNext(String(form.get('next') ?? ''), loc) ?? `/${loc}${accountHrefFor(user.role)}`);
}

export async function registerAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const loc = await locale();
  const schema = z.object({
    fullName: z.string().trim().min(2).max(120),
    email: z.email().max(200),
    phone: z.string().trim().max(30),
    password: z.string().max(200),
    confirm: z.string().max(200),
    token: z.string().max(120).optional(),
    terms: z.literal('on'),
  });
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] = i.path[0] === 'terms' ? 'terms' : i.path[0] === 'email' ? 'email' : i.path[0] === 'fullName' ? 'name' : 'invalid';
    return fail('validation', fieldErrors);
  }
  const d = parsed.data;
  const phone = normalizePhone(d.phone);
  if (!phone) return fail('validation', { phone: 'phone' });
  if (!isStrongPassword(d.password)) return fail('validation', { password: 'password' });
  if (d.password !== d.confirm) return fail('validation', { confirm: 'passwordMismatch' });
  if (!(await rateLimitByIp('register', 5, 3600))) return fail('rate_limited');

  const profileId = crypto.randomUUID();
  const res = await authProvider().signUp(d.email, d.password, profileId, await requestMeta());
  if (!res.ok) return fail(res.error);
  await sql.begin(async (tx) => {
    await tx`
      insert into profiles (id, email, full_name, phone, locale, role_key) values (${res.userId}, ${d.email.toLowerCase()}, ${d.fullName}, ${phone}, ${loc}, 'student')
      on conflict (id) do update set full_name = excluded.full_name, phone = excluded.phone, locale = excluded.locale
    `;
    const linked = d.token ? await linkStudentByManageToken(tx, sha256(d.token), res.userId) : null;
    if (!linked) {
      const phoneTaken = await tx`select 1 from students where phone = ${phone} and anonymized_at is null`;
      if (!phoneTaken.length) {
        await findOrCreateStudent(tx, { fullName: d.fullName, phone, email: d.email, locale: loc, profileId: res.userId, source: 'register' });
      }
    }
  });
  await audit({ id: res.userId, role: 'student' }, 'auth.register', 'profile', res.userId);
  if (env.authProvider === 'supabase' && !(await authProvider().getUserId())) redirect(`/${loc}/login?registered=1`);
  redirect(`/${loc}/account`);
}

export async function forgotAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const loc = await locale();
  const email = String(form.get('email') ?? '').trim();
  if (!z.email().safeParse(email).success) return fail('validation', { email: 'email' });
  if (!(await rateLimitByIp('forgot', 5, 3600)) || !(await rateLimit('forgot-email', email.toLowerCase(), 3, 3600))) return fail('rate_limited');
  await authProvider().requestPasswordReset(email, `${env.siteUrl}/${loc}/reset-password`, loc);
  return { ok: true, data: null };
}

export async function resetAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const loc = await locale();
  const password = String(form.get('password') ?? '');
  if (!isStrongPassword(password)) return fail('validation', { password: 'password' });
  if (password !== String(form.get('confirm') ?? '')) return fail('validation', { confirm: 'passwordMismatch' });
  if (!(await rateLimitByIp('reset', 10, 3600))) return fail('rate_limited');
  const ok = await authProvider().completePasswordReset(String(form.get('token') ?? ''), password);
  if (!ok) return fail('invalid_token');
  redirect(`/${loc}/login?reset=1`);
}

export async function logoutAction() {
  const loc = await locale();
  const user = await getCurrentUser();
  await authProvider().signOut();
  await clearMfaCookie();
  if (user) await audit({ id: user.id, role: user.role }, 'auth.logout', 'profile', user.id);
  redirect(`/${loc}`);
}
