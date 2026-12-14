import { NextResponse } from 'next/server';
import { env } from '@/server/env';
import { supabaseServerClient } from '@/server/auth/supabase';

export const dynamic = 'force-dynamic';

/** Supabase Auth redirect target (e-mail confirmation, password recovery): exchanges the code for a session cookie. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const nextRaw = url.searchParams.get('next') ?? '/ka/account';
  // Only same-site relative paths are allowed as redirect targets.
  const next = /^\/(ka|en|ru)(\/[\w\-/]*)?$/.test(nextRaw) ? nextRaw : '/ka/account';
  if (env.authProvider !== 'supabase' || !code) return NextResponse.redirect(new URL('/ka/login', env.siteUrl));
  const supabase = await supabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL(`${next.slice(0, 3)}/login?error=link`, env.siteUrl));
  return NextResponse.redirect(new URL(next, env.siteUrl));
}
