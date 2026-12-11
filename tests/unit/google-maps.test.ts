import { describe, expect, it } from 'vitest';
import { httpsUrl, mapEmbedSrc } from '@/lib/google-maps';

describe('mapEmbedSrc', () => {
  const src = 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2970!2d41.67!3d42.14';

  it('accepts the iframe HTML copied from Google Maps "Embed a map"', () => {
    const html = `<iframe src="${src.replace(/&/g, '&amp;')}" width="600" height="450" style="border:0;" allowfullscreen="" loading="lazy"></iframe>`;
    expect(mapEmbedSrc(html)).toBe(src);
  });

  it('accepts a bare embed URL and the legacy output=embed form', () => {
    expect(mapEmbedSrc(`  ${src}  `)).toBe(src);
    expect(mapEmbedSrc('https://maps.google.com/maps?q=Poti&output=embed')).toBe('https://maps.google.com/maps?q=Poti&output=embed');
  });

  it('rejects empty values, non-embed Google links and other hosts', () => {
    expect(mapEmbedSrc('')).toBeNull();
    expect(mapEmbedSrc(null)).toBeNull();
    expect(mapEmbedSrc('https://maps.app.goo.gl/5SUGRsFDh9FmeBot5')).toBeNull();
    expect(mapEmbedSrc('https://www.google.com/maps/place/Poti')).toBeNull();
    expect(mapEmbedSrc('http://www.google.com/maps/embed?pb=x')).toBeNull();
    expect(mapEmbedSrc('https://evil.example/maps/embed?pb=x')).toBeNull();
    expect(mapEmbedSrc('<iframe src="javascript:alert(1)"></iframe>')).toBeNull();
    expect(mapEmbedSrc('<iframe width="600"></iframe>')).toBeNull();
  });
});

describe('httpsUrl', () => {
  it('keeps HTTPS links and rejects anything else', () => {
    expect(httpsUrl('https://g.page/r/abc/review')).toBe('https://g.page/r/abc/review');
    expect(httpsUrl(' https://maps.app.goo.gl/x ')).toBe('https://maps.app.goo.gl/x');
    expect(httpsUrl('http://example.com')).toBeNull();
    expect(httpsUrl('javascript:alert(1)')).toBeNull();
    expect(httpsUrl('not a url')).toBeNull();
    expect(httpsUrl('')).toBeNull();
  });
});
