import fs from 'node:fs';
import path from 'node:path';

/** Verifies that ka/en/ru message catalogues have identical key sets, no empty strings and no cross-file conflicts. */
type Json = { [k: string]: Json | string | string[] };
const locales = ['ka', 'en', 'ru'];
const read = (f: string) => JSON.parse(fs.readFileSync(path.resolve(f), 'utf8')) as Json;
function merge(a: Json, b: Json): Json {
  for (const [k, v] of Object.entries(b)) {
    if (k in a && (typeof a[k] !== 'object' || typeof v !== 'object')) throw new Error(`Conflicting key "${k}" between catalogue files`);
    a[k] = typeof v === 'object' && !Array.isArray(v) && typeof a[k] === 'object' ? merge({ ...(a[k] as Json) }, v as Json) : v;
  }
  return a;
}
/** Public site + portals + back office catalogues, merged as in src/i18n/messages.ts. */
const load = (l: string) => merge(merge(read(`messages/${l}.json`), read(`messages/app/${l}.json`)), read(`messages/admin/${l}.json`));

function keys(obj: Json, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const p = prefix ? `${prefix}.${k}` : k;
    if (Array.isArray(v)) return [`${p}[${v.length}]`];
    return typeof v === 'object' && v !== null ? keys(v as Json, p) : [p];
  });
}

function empties(obj: Json, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const p = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') return v.trim() ? [] : [p];
    if (Array.isArray(v)) return v.some((x) => !String(x).trim()) ? [p] : [];
    return empties(v as Json, p);
  });
}

const sets = Object.fromEntries(locales.map((l) => [l, new Set(keys(load(l)))]));
let failed = false;
for (const a of locales) {
  for (const b of locales) {
    if (a === b) continue;
    const missing = [...sets[a]].filter((k) => !sets[b].has(k));
    if (missing.length) {
      failed = true;
      console.error(`Keys in ${a} missing from ${b} (${missing.length}):\n  ${missing.slice(0, 50).join('\n  ')}`);
    }
  }
  const e = empties(load(a));
  if (e.length) {
    failed = true;
    console.error(`Empty strings in ${a}: ${e.join(', ')}`);
  }
}
if (failed) process.exit(1);
console.log(`i18n OK — ${sets.ka.size} keys in ${locales.join(', ')}`);
