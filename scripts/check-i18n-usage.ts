import fs from 'node:fs';
import path from 'node:path';

/**
 * Static check: every translation key referenced in src/ exists in messages/en.json.
 * Resolves `const t = useTranslations('ns')` / `await getTranslations('ns')` / `getTranslations({ namespace: 'ns' })`
 * and looks for `t('key')`, `t.rich('key')`, `t.has('key')`. Template keys (`t(`a.${x}`)`) are checked by prefix.
 * Usage: tsx scripts/check-i18n-usage.ts [--json]  (prints missing keys; exits 1 when any are missing)
 */
type Json = { [k: string]: Json | string };
const read = (f: string) => JSON.parse(fs.readFileSync(path.resolve(f), 'utf8')) as Json;
function deepMerge(a: Json, b: Json): Json {
  for (const [k, v] of Object.entries(b)) a[k] = typeof v === 'object' && typeof a[k] === 'object' ? deepMerge({ ...(a[k] as Json) }, v) : v;
  return a;
}
const messages = deepMerge(deepMerge(read('messages/en.json'), read('messages/app/en.json')), read('messages/admin/en.json'));

function has(key: string): boolean {
  let cur: Json | string | undefined = messages;
  for (const part of key.split('.')) {
    if (typeof cur !== 'object' || cur === null || !(part in cur)) return false;
    cur = (cur as Json)[part];
  }
  return cur !== undefined;
}

function hasPrefix(dotted: string): boolean {
  const parts = dotted.split('.');
  const last = parts.pop()!;
  let cur: Json | string | undefined = messages;
  for (const part of parts) {
    if (typeof cur !== 'object' || cur === null || !(part in cur)) return false;
    cur = (cur as Json)[part];
  }
  return typeof cur === 'object' && Object.keys(cur).some((k) => k.startsWith(last));
}

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return /\.(tsx?|ts)$/.test(e.name) ? [p] : [];
  });
}

const missing = new Map<string, Set<string>>();
const add = (key: string, file: string) => {
  if (!missing.has(key)) missing.set(key, new Set());
  missing.get(key)!.add(path.relative(process.cwd(), file));
};

for (const file of walk(path.resolve('src'))) {
  const src = fs.readFileSync(file, 'utf8');
  // Declarations in source order; a call resolves to the closest preceding declaration of the same name
  // (several components in one file commonly each declare `const t = useTranslations(...)`).
  const decls: { name: string; ns: string; at: number }[] = [];
  const decl = /(?:const|let)\s+(\w+)\s*=\s*(?:await\s+)?(?:useTranslations|getTranslations)\(\s*(?:'([^']*)'|\{[^}]*namespace:\s*'([^']*)'[^}]*\}|\{[^}]*\})?\s*\)/g;
  for (const m of src.matchAll(decl)) decls.push({ name: m[1], ns: m[2] ?? m[3] ?? '', at: m.index! });
  for (const v of new Set(decls.map((d) => d.name))) {
    const call = new RegExp(`\\b${v}(?:\\.rich|\\.markup|\\.raw)?\\(\\s*(?:'([^']+)'|"([^"]+)"|\`([^\`]+)\`)`, 'g');
    for (const m of src.matchAll(call)) {
      const d = decls.filter((x) => x.name === v && x.at < m.index!).at(-1);
      if (!d) continue;
      const ns = d.ns;
      const literal = m[1] ?? m[2];
      const template = m[3];
      if (literal) {
        const key = ns ? `${ns}.${literal}` : literal;
        if (!has(key)) add(key, file);
      } else if (template) {
        const head = template.split('${')[0];
        if (!head) continue;
        const full = ns ? `${ns}.${head}` : head;
        // `a.b.${x}` → object a.b must exist; `a.step${i}` → some key in a must start with "step".
        const ok = full.endsWith('.') ? has(full.slice(0, -1)) : hasPrefix(full);
        if (!ok) add(`${full}*`, file);
      }
    }
  }
  // pageMetadata(locale, path, 'key') → meta.pages.key.{title,description}
  for (const m of src.matchAll(/pageMetadata\([^,]+,\s*[^,]+,\s*'([^']+)'/g)) {
    for (const f of ['title', 'description']) if (!has(`meta.pages.${m[1]}.${f}`)) add(`meta.pages.${m[1]}.${f}`, file);
  }
  // Domain error codes → errors.<code>
  for (const m of src.matchAll(/new DomainError\('([a-z_]+)'/g)) if (!has(`errors.${m[1]}`)) add(`errors.${m[1]}`, file);
  for (const m of src.matchAll(/new AuthError\('([a-z_]+)'/g)) if (!has(`errors.${m[1]}`)) add(`errors.${m[1]}`, file);
}

const keys = [...missing.keys()].sort();
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(Object.fromEntries(keys.map((k) => [k, [...missing.get(k)!]])), null, 1));
} else {
  for (const k of keys) console.log(`${k}  ←  ${[...missing.get(k)!].join(', ')}`);
  console.log(`\n${keys.length} missing key(s)`);
}
process.exit(keys.length ? 1 : 0);
