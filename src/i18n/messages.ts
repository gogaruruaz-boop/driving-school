import type { Locale } from '@/lib/locales';

type Tree = { [k: string]: Tree | string };

function merge(target: Tree, source: Tree): Tree {
  for (const [k, v] of Object.entries(source)) {
    const cur = target[k];
    target[k] = typeof v === 'object' && v !== null && typeof cur === 'object' && cur !== null ? merge({ ...cur }, v) : v;
  }
  return target;
}

/**
 * Message catalogues are split by audience: messages/<locale>.json (public site),
 * messages/app/<locale>.json (auth, student and instructor portals) and messages/admin/<locale>.json (back office).
 */
export async function loadMessages(locale: Locale): Promise<Tree> {
  const [site, app, admin] = await Promise.all([
    import(`../../messages/${locale}.json`).then((m) => m.default as Tree),
    import(`../../messages/app/${locale}.json`).then((m) => m.default as Tree),
    import(`../../messages/admin/${locale}.json`).then((m) => m.default as Tree),
  ]);
  return merge(merge(merge({}, site), app), admin);
}
