import { NextResponse, type NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';
import { isLocale, isServedLocalePath, LOCALE_COOKIE } from './lib/locales';

const intl = createMiddleware(routing);

const PROTECTED = /^\/(ka|en|ru)\/(account|admin|instructor|checkin)(\/|$)/;

export default async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Locale-less URLs: first-time visitors always get Georgian; returning visitors their saved language.
  const first = pathname.split('/')[1];
  if (!isLocale(first)) {
    const saved = req.cookies.get(LOCALE_COOKIE)?.value;
    const rest = pathname === '/' ? '' : pathname;
    const locale = isLocale(saved) && isServedLocalePath(`/${saved}${rest}`) ? saved : routing.defaultLocale;
    const url = req.nextUrl.clone();
    url.pathname = `/${locale}${rest}`;
    return NextResponse.redirect(url);
  }

  // The public site is Georgian only (see siteLocales); old /en and /ru links land on the Georgian page.
  if (!isServedLocalePath(pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = `/${routing.defaultLocale}${pathname.slice(first.length + 1)}`;
    return NextResponse.redirect(url);
  }

  const res = intl(req);

  // Optimistic check only (real authorization happens server-side in layouts and actions).
  if (PROTECTED.test(pathname)) {
    const hasSession = req.cookies.has('ds_session') || [...req.cookies.getAll()].some((c) => c.name.startsWith('sb-') && c.name.includes('auth-token'));
    if (!hasSession) {
      const url = req.nextUrl.clone();
      url.pathname = `/${first}/login`;
      url.search = `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url);
    }
    if (process.env.AUTH_PROVIDER === 'supabase') {
      const { refreshSupabaseSession } = await import('./server/auth/supabase-proxy');
      await refreshSupabaseSession(req, res);
    }
  }
  return res;
}

export const config = {
  // Skip API routes, Next internals and files with an extension.
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
