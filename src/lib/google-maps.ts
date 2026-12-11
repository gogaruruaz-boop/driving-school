/** Helpers for owner-provided Google Maps links. Isomorphic: no server-only imports. */

const EMBED_HOSTS = new Set(['www.google.com', 'maps.google.com']);

/**
 * Accepts either the iframe HTML from Google Maps "Share → Embed a map" or its bare `src` URL and returns a
 * safe embed URL, or null. Only Google Maps embed URLs over HTTPS are allowed, so a pasted value can never
 * load an arbitrary page in the site's iframe.
 */
export function mapEmbedSrc(value: string | null | undefined): string | null {
  const raw = (value ?? '').trim();
  if (!raw) return null;
  const candidate = raw.includes('<') ? (/\ssrc\s*=\s*["']([^"']+)["']/i.exec(raw)?.[1] ?? '') : raw;
  let url: URL;
  try {
    url = new URL(candidate.replace(/&amp;/g, '&'));
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !EMBED_HOSTS.has(url.hostname)) return null;
  const isEmbedPath = url.pathname === '/maps/embed' || url.pathname.startsWith('/maps/embed/');
  const isLegacyEmbed = url.pathname === '/maps' && url.searchParams.get('output') === 'embed';
  return isEmbedPath || isLegacyEmbed ? url.toString() : null;
}

/** Returns the value as an absolute HTTPS URL, or null (used for owner-entered external links). */
export function httpsUrl(value: string | null | undefined): string | null {
  const raw = (value ?? '').trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}
