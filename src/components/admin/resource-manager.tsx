'use client';

import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ConfirmButton } from '@/components/ui/confirm';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TableWrap, Td, Th, Tr } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Field, Input, Select, Textarea } from '@/components/ui/input';
import { saveResourceAction, deleteResourceAction } from '@/app/[locale]/admin/resources/actions';
import { formatMoney } from '@/lib/money';
import { formatDate, formatDateTime, toLocalDate, toLocalTime } from '@/lib/time';
import { t18n, type I18nText } from '@/lib/i18n-text';
import { cn } from '@/lib/utils';
import type { FieldDef, ResourceDef } from '@/lib/resources';
import type { Locale } from '@/lib/locales';

type Row = Record<string, unknown> & { id: string };
type Options = Record<string, { value: string; label: string }[]>;

function toFormValue(f: FieldDef, v: unknown): unknown {
  if (v === null || v === undefined) {
    if (f.type === 'checkbox') return f.default ?? false;
    if (f.type === 'multiselect') return [];
    if (f.type === 'i18n' || f.type === 'i18n_textarea') return { ka: '', en: '', ru: '' };
    return f.default !== undefined && f.type !== 'money' ? String(f.default) : f.default !== undefined ? String(Number(f.default) / 100) : '';
  }
  if (f.type === 'money') return String(Number(v) / 100);
  if (f.type === 'datetime') {
    const ms = Date.parse(String(v));
    return `${toLocalDate(ms)}T${toLocalTime(ms)}`;
  }
  if (f.type === 'time') return String(v).slice(0, 5);
  if (f.type === 'multiselect') return Array.isArray(v) ? v.map(String) : [];
  if (f.type === 'checkbox') return !!v;
  if (f.type === 'i18n' || f.type === 'i18n_textarea') return { ka: '', en: '', ru: '', ...(v as object) };
  return String(v);
}

export function useOptionLabel() {
  const t = useTranslations('admin.options');
  return (v: string) => (t.has(v) ? t(v) : v);
}

export function ResourceForm({ resource, def, row, options, onDone, defaults }: { resource: string; def: ResourceDef; row: Row | null; options: Options; onDone: () => void; defaults?: Record<string, unknown> }) {
  const t = useTranslations('admin.fields');
  const tc = useTranslations('common');
  const te = useTranslations('errors');
  const tv = useTranslations('validation');
  const opt = useOptionLabel();
  const router = useRouter();
  const [values, setValues] = useState<Record<string, unknown>>(() => Object.fromEntries(def.fields.map((f) => [f.name, toFormValue(f, row ? row[f.name] : defaults?.[f.name])])));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const set = (name: string, v: unknown) => setValues((x) => ({ ...x, [name]: v }));
  const label = (name: string) => (t.has(name) ? t(name) : name);

  function optionsFor(f: FieldDef) {
    if (!f.options) return [];
    if (typeof f.options === 'string') return options[f.options.slice(8)] ?? [];
    return f.options.map((o) => ({ value: o, label: opt(o) }));
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await saveResourceAction(resource, row?.id ?? null, values);
          if (!res.ok) {
            setErrors(res.fieldErrors ?? {});
            toast.error(te.has(res.error) ? te(res.error) : te('unexpected'));
            return;
          }
          toast.success(tc('saved'));
          onDone();
          router.refresh();
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {def.fields.map((f) => {
          if (row && f.createOnly && f.type !== 'money') {
            return (
              <Field key={f.name} label={label(f.name)}>
                <p className="h-10 rounded-md bg-surface px-3 py-2 text-sm text-muted-foreground">{String(values[f.name] ?? '')}</p>
              </Field>
            );
          }
          if (row && f.createOnly) return null;
          const id = `f-${f.name}`;
          const err = errors[f.name] ? (tv.has(errors[f.name]) ? tv(errors[f.name]) : tv('invalid')) : undefined;
          const hint = f.hint && t.has(`${f.name}Hint`) ? t(`${f.name}Hint`) : undefined;
          const wide = f.width === 'full' || f.type === 'i18n' || f.type === 'i18n_textarea' || f.type === 'textarea' || f.type === 'multiselect';
          const v = values[f.name];
          let control: React.ReactNode;
          switch (f.type) {
            case 'checkbox':
              control = (
                <label className="flex h-10 items-center gap-2 text-sm">
                  <input id={id} type="checkbox" checked={!!v} onChange={(e) => set(f.name, e.target.checked)} className="size-4 accent-[var(--brand)]" />
                  {label(f.name)}
                </label>
              );
              return (
                <div key={f.name} className={cn('grid gap-1', wide && 'sm:col-span-2')}>
                  {control}
                  {hint && <p className="text-[13px] text-muted-foreground">{hint}</p>}
                </div>
              );
            case 'i18n':
            case 'i18n_textarea': {
              const val = v as I18nText;
              control = (
                <div className="grid gap-2">
                  {(['ka', 'en', 'ru'] as const).map((l) => (
                    <div key={l} className="flex items-start gap-2">
                      <span className="mt-2.5 w-7 shrink-0 text-[11px] font-medium text-muted-foreground uppercase">{l}</span>
                      {f.type === 'i18n' ? (
                        <Input value={val[l] ?? ''} onChange={(e) => set(f.name, { ...val, [l]: e.target.value })} lang={l} aria-label={`${label(f.name)} (${l})`} />
                      ) : (
                        <Textarea value={val[l] ?? ''} onChange={(e) => set(f.name, { ...val, [l]: e.target.value })} lang={l} rows={4} aria-label={`${label(f.name)} (${l})`} />
                      )}
                    </div>
                  ))}
                </div>
              );
              break;
            }
            case 'textarea':
              control = <Textarea id={id} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)} rows={3} maxLength={f.maxLength} />;
              break;
            case 'select':
              control = (
                <Select id={id} value={String(v ?? '')} onChange={(e) => set(f.name, e.target.value)}>
                  {(f.nullable || !f.required) && <option value="">—</option>}
                  {optionsFor(f).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              );
              break;
            case 'multiselect': {
              const arr = (v as string[]) ?? [];
              control = (
                <div className="flex flex-wrap gap-2">
                  {optionsFor(f).map((o) => {
                    const on = arr.includes(o.value);
                    return (
                      <label key={o.value} className={cn('flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm', on ? 'border-foreground' : 'border-border')}>
                        <input type="checkbox" className="size-3.5 accent-[var(--brand)]" checked={on} onChange={(e) => set(f.name, e.target.checked ? [...arr, o.value] : arr.filter((x) => x !== o.value))} />
                        {o.label}
                      </label>
                    );
                  })}
                </div>
              );
              break;
            }
            default:
              control = (
                <Input
                  id={id}
                  type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'datetime' ? 'datetime-local' : f.type === 'time' ? 'time' : f.type === 'color' ? 'color' : 'text'}
                  inputMode={f.type === 'money' ? 'decimal' : undefined}
                  step={f.type === 'number' ? 'any' : undefined}
                  value={String(v ?? '')}
                  onChange={(e) => set(f.name, e.target.value)}
                  maxLength={f.maxLength}
                  className={f.type === 'color' ? 'h-10 w-20 p-1' : undefined}
                  placeholder={f.type === 'money' ? '₾' : undefined}
                />
              );
          }
          return (
            <Field key={f.name} label={label(f.name)} htmlFor={id} required={f.required} error={err} hint={hint} className={cn(wide && 'sm:col-span-2')}>
              {control}
            </Field>
          );
        })}
      </div>
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="outline" onClick={onDone}>
          {tc('cancel')}
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? tc('saving') : tc('save')}
        </Button>
      </div>
    </form>
  );
}

export function displayValue(f: FieldDef | undefined, v: unknown, locale: Locale, options: Options, opt: (v: string) => string): React.ReactNode {
  if (v === null || v === undefined || v === '') return <span className="text-subtle-foreground">—</span>;
  if (!f) return String(v);
  switch (f.type) {
    case 'i18n':
    case 'i18n_textarea':
      return t18n(v as I18nText, locale);
    case 'money':
      return <span className="tabular">{formatMoney(Number(v), locale)}</span>;
    case 'checkbox':
      return v ? <Badge variant="success">✓</Badge> : <Badge variant="outline">—</Badge>;
    case 'date':
      return formatDate(String(v), locale, 'medium');
    case 'datetime':
      return formatDateTime(String(v), locale);
    case 'color':
      return <span className="inline-block size-4 rounded-sm border border-border" style={{ background: String(v) }} />;
    case 'multiselect':
      return (v as string[]).map((x) => (typeof f.options === 'string' ? (options[f.options.slice(8)]?.find((o) => o.value === x)?.label ?? x) : opt(x))).join(', ');
    case 'select':
      return typeof f.options === 'string' ? (options[f.options.slice(8)]?.find((o) => o.value === String(v))?.label ?? String(v)) : opt(String(v));
    default:
      return String(v);
  }
}

export function ResourceManager({ resource, def, rows, options, canEdit = true, newDefaults, title }: { resource: string; def: ResourceDef; rows: Row[]; options: Options; canEdit?: boolean; newDefaults?: Record<string, unknown>; title?: string }) {
  const t = useTranslations('admin.fields');
  const tr = useTranslations('admin.resources');
  const tc = useTranslations('common');
  const te = useTranslations('errors');
  const opt = useOptionLabel();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const fieldMap = new Map(def.fields.map((f) => [f.name, f]));
  return (
    <div className="grid gap-3">
      {canEdit && (
        <div className="flex justify-end">
          <Button size="sm" variant="brand" onClick={() => setEditing('new')}>
            <Plus />
            {tr(`${resource}.new`)}
          </Button>
        </div>
      )}
      {rows.length ? (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                {def.list.map((c) => (
                  <Th key={c}>{t.has(c) ? t(c) : c}</Th>
                ))}
                {canEdit && <Th className="w-24 text-right">{tc('actions')}</Th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Tr key={r.id}>
                  {def.list.map((c) => (
                    <Td key={c}>{displayValue(fieldMap.get(c) ?? (c === 'uses_count' || c === 'balance_tetri' || c === 'code' ? ({ name: c, type: c === 'balance_tetri' ? 'money' : 'text' } as FieldDef) : undefined), r[c], locale, options, opt)}</Td>
                  ))}
                  {canEdit && (
                    <Td className="text-right whitespace-nowrap">
                      <Button size="icon-sm" variant="ghost" aria-label={tc('edit')} onClick={() => setEditing(r)}>
                        <Pencil />
                      </Button>
                      {def.deletable && (
                        <ConfirmButton
                          trigger={
                            <Button size="icon-sm" variant="ghost" aria-label={tc('delete')}>
                              <Trash2 />
                            </Button>
                          }
                          title={tr('deleteTitle')}
                          description={tr('deleteText')}
                          confirmLabel={tc('delete')}
                          cancelLabel={tc('cancel')}
                          onConfirm={async () => {
                            const res = await deleteResourceAction(resource, r.id);
                            if (!res.ok) {
                              toast.error(te.has(res.error) ? te(res.error) : te('unexpected'));
                              return false;
                            }
                            router.refresh();
                          }}
                        />
                      )}
                    </Td>
                  )}
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      ) : (
        <EmptyState title={tr('empty')} />
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent title={title ?? tr(`${resource}.${editing === 'new' ? 'new' : 'edit'}`)} className="max-w-2xl" closeLabel={tc('close')}>
          {editing && <ResourceForm resource={resource} def={def} row={editing === 'new' ? null : editing} defaults={newDefaults} options={options} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
