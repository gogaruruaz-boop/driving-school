import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { env } from '../env';
import type { AuthProvider, AuthResult } from './provider';

export async function supabaseServerClient() {
  const store = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const c of list) store.set(c.name, c.value, c.options);
        } catch {
          // Called from a Server Component: cookies are refreshed by src/proxy.ts instead.
        }
      },
    },
  });
}

function adminClient() {
  if (!env.supabaseServiceRoleKey) throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for staff account management.');
  return createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function mapError(message: string | undefined): AuthResult {
  const m = (message ?? '').toLowerCase();
  if (m.includes('already') || m.includes('registered')) return { ok: false, error: 'email_taken' };
  if (m.includes('password')) return { ok: false, error: 'weak_password' };
  if (m.includes('confirm')) return { ok: false, error: 'email_not_confirmed' };
  if (m.includes('invalid')) return { ok: false, error: 'invalid_credentials' };
  return { ok: false, error: 'unavailable' };
}

export const supabaseAuth: AuthProvider = {
  name: 'supabase',

  async getUserId() {
    const supabase = await supabaseServerClient();
    // getUser() validates the session with the Supabase Auth server (never trust the cookie alone).
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return data.user.id;
  },

  async signIn(email, password) {
    const supabase = await supabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error || !data.user) return mapError(error?.message);
    return { ok: true, userId: data.user.id };
  },

  async signUp(email, password) {
    const supabase = await supabaseServerClient();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { emailRedirectTo: `${env.siteUrl}/api/auth/callback` },
    });
    if (error || !data.user) return mapError(error?.message);
    return { ok: true, userId: data.user.id };
  },

  async signOut() {
    const supabase = await supabaseServerClient();
    await supabase.auth.signOut();
  },

  async adminCreateUser(email, password) {
    const { data, error } = await adminClient().auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password,
      email_confirm: true,
    });
    if (error || !data.user) throw new Error(error?.message ?? 'Could not create user');
    return data.user.id;
  },

  async setPassword(userId, password) {
    const { error } = await adminClient().auth.admin.updateUserById(userId, { password });
    if (error) throw new Error(error.message);
  },

  async requestPasswordReset(email, resetUrlBase) {
    const supabase = await supabaseServerClient();
    const next = new URL(resetUrlBase).pathname;
    await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${env.siteUrl}/api/auth/callback?next=${encodeURIComponent(next)}`,
    });
  },

  async completePasswordReset(_token, password) {
    // The recovery link established a session via /api/auth/callback.
    const supabase = await supabaseServerClient();
    const { error } = await supabase.auth.updateUser({ password });
    return !error;
  },
};
