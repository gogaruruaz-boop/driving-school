import fs from 'node:fs';
import path from 'node:path';

/** Verifies that ka/en/ru message catalogues have identical key sets and no empty strings. */
type Json = { [k: string]: Json | string | string[] };
const locales = ['ka', 'en', 'ru'];
const load = (l: string) => JSON.parse(fs.readFileSync(path.resolve('messages', `${l}.json`), 'utf8')) as Json;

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
