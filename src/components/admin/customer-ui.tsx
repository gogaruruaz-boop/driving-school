'use client';

import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { ConfirmButton } from '@/components/ui/confirm';
import { Field, Input, Select, Textarea, Checkbox } from '@/components/ui/input';
import { addCustomerNoteAction, anonymizeCustomerAction, deleteCustomerNoteAction, mergeCustomerAction, setCustomerTagsAction, updateCustomerAction } from '@/app/[locale]/admin/customers/actions';
import { formatDateTime } from '@/lib/time';
import { formatPhone } from '@/lib/phone';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/locales';

function useRun() {
  const te = useTranslations('errors');
  const tc = useTranslations('common');
  const router = useRouter();
  const [pending, start] = useTransition();
  return {
    pending,
    run: (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) =>
      start(async () => {
        const r = await fn();
        if (!r.ok) return void toast.error(te.has(r.error!) ? te(r.error!) : te('unexpected'));
        toast.success(tc('saved'));
        after?.();
        router.refresh();
      }),
  };
}

export function CustomerEditor({ student, canEdit }: { student: { id: string; full_name: string; phone: string; email: string | null; preferred_transmission: string | null; consent_sms: boolean; consent_email: boolean; consent_marketing: boolean }; canEdit: boolean }) {
  const t = useTranslations('admin.customer');
  const tt = useTranslations('transmission');
  const tc = useTranslations('common');
  const [f, setF] = useState({ fullName: student.full_name, phone: formatPhone(student.phone), email: student.email ?? '', preferredTransmission: student.preferred_transmission ?? '', consentSms: student.consent_sms, consentEmail: student.consent_email, consentMarketing: student.consent_marketing });
  const { pending, run } = useRun();
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateCustomerAction(student.id, f));
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('name')} htmlFor="c-n">
          <Input id="c-n" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} disabled={!canEdit} />
        </Field>
        <Field label={t('phone')} htmlFor="c-p">
          <Input id="c-p" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} disabled={!canEdit} />
        </Field>
        <Field label={t('email')} htmlFor="c-e">
          <Input id="c-e" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} disabled={!canEdit} />
        </Field>
        <Field label={t('transmission')} htmlFor="c-t">
          <Select id="c-t" value={f.preferredTransmission} onChange={(e) => setF({ ...f, preferredTransmission: e.target.value })} disabled={!canEdit}>
            <option value="">—</option>
            <option value="manual">{tt('manual')}</option>
            <option value="automatic">{tt('automatic')}</option>
          </Select>
        </Field>
      </div>
      <div className="flex flex-wrap gap-4">
        <Checkbox checked={f.consentSms} onChange={(e) => setF({ ...f, consentSms: e.target.checked })} label={t('consentSms')} disabled={!canEdit} />
        <Checkbox checked={f.consentEmail} onChange={(e) => setF({ ...f, consentEmail: e.target.checked })} label={t('consentEmail')} disabled={!canEdit} />
        <Checkbox checked={f.consentMarketing} onChange={(e) => setF({ ...f, consentMarketing: e.target.checked })} label={t('consentMarketing')} disabled={!canEdit} />
      </div>
      {canEdit && (
        <Button size="sm" className="w-fit" disabled={pending}>
          {tc('save')}
        </Button>
      )}
    </form>
  );
}

export function TagEditor({ studentId, tags, selected, canEdit }: { studentId: string; tags: { id: string; name: string; color: string }[]; selected: string[]; canEdit: boolean }) {
  const t = useTranslations('admin.customer');
  const [sel, setSel] = useState(selected);
  const { pending, run } = useRun();
  if (!tags.length) return <p className="text-sm text-muted-foreground">{t('noTagsDefined')}</p>;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {tags.map((tg) => {
          const on = sel.includes(tg.id);
          return (
            <button key={tg.id} type="button" disabled={!canEdit} onClick={() => setSel(on ? sel.filter((x) => x !== tg.id) : [...sel, tg.id])} className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs', on ? 'border-foreground' : 'border-border text-muted-foreground')} aria-pressed={on}>
              <span className="size-2 rounded-full" style={{ background: tg.color }} />
              {tg.name}
            </button>
          );
        })}
      </div>
      {canEdit && (
        <Button size="sm" variant="outline" className="w-fit" disabled={pending} onClick={() => run(() => setCustomerTagsAction(studentId, sel))}>
          {t('saveTags')}
        </Button>
      )}
    </div>
  );
}

export function NotesPanel({ studentId, notes, canEdit }: { studentId: string; notes: { id: string; body: string; visibility: string; author: string | null; created_at: string }[]; canEdit: boolean }) {
  const t = useTranslations('admin.customer');
  const tc = useTranslations('common');
  const locale = useLocale() as Locale;
  const [body, setBody] = useState('');
  const [vis, setVis] = useState<'staff' | 'instructors'>('staff');
  const { pending, run } = useRun();
  return (
    <div className="grid gap-3">
      {canEdit && (
        <div className="grid gap-2">
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2} placeholder={t('notePlaceholder')} maxLength={2000} aria-label={t('notes')} />
          <div className="flex gap-2">
            <Select value={vis} onChange={(e) => setVis(e.target.value as 'staff')} className="h-8 w-auto text-sm" aria-label={t('visibility')}>
              <option value="staff">{t('visibilityStaff')}</option>
              <option value="instructors">{t('visibilityInstructors')}</option>
            </Select>
            <Button size="sm" disabled={pending || !body.trim()} onClick={() => run(() => addCustomerNoteAction(studentId, body, vis), () => setBody(''))}>
              {tc('add')}
            </Button>
          </div>
        </div>
      )}
      <ul className="grid gap-2 text-sm">
        {notes.map((n) => (
          <li key={n.id} className="rounded-md bg-surface p-3">
            <p className="whitespace-pre-line">{n.body}</p>
            <p className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
              <span>
                {n.author ?? '—'} · {formatDateTime(n.created_at, locale)} · {n.visibility === 'staff' ? t('visibilityStaff') : t('visibilityInstructors')}
              </span>
              {canEdit && (
                <button type="button" onClick={() => run(() => deleteCustomerNoteAction(n.id))} aria-label={tc('delete')} className="hover:text-foreground">
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DuplicateMerge({ studentId, duplicates }: { studentId: string; duplicates: { id: string; full_name: string; phone: string; reason: string }[] }) {
  const t = useTranslations('admin.customer');
  const tc = useTranslations('common');
  const { run } = useRun();
  if (!duplicates.length) return <p className="text-sm text-muted-foreground">{t('noDuplicates')}</p>;
  return (
    <ul className="grid gap-2 text-sm">
      {duplicates.map((d) => (
        <li key={d.id} className="flex items-center justify-between gap-3">
          <span>
            {d.full_name} · <span className="tabular">{formatPhone(d.phone)}</span> <span className="text-xs text-muted-foreground">({t(`dupReason.${d.reason}`)})</span>
          </span>
          <ConfirmButton
            trigger={
              <Button size="sm" variant="outline">
                {t('merge')}
              </Button>
            }
            title={t('mergeTitle')}
            description={t('mergeText', { name: d.full_name })}
            confirmLabel={t('merge')}
            cancelLabel={tc('cancel')}
            onConfirm={() => new Promise<boolean>((res) => run(() => mergeCustomerAction(studentId, d.id), () => res(true)))}
          />
        </li>
      ))}
    </ul>
  );
}

export function PrivacyActions({ studentId, canExport, canDelete }: { studentId: string; canExport: boolean; canDelete: boolean }) {
  const t = useTranslations('admin.customer');
  const tc = useTranslations('common');
  const { run } = useRun();
  return (
    <div className="flex flex-wrap gap-2">
      {canExport && (
        <Button asChild size="sm" variant="outline">
          <a href={`/api/admin/export/customer?id=${studentId}`}>{t('exportData')}</a>
        </Button>
      )}
      {canDelete && (
        <ConfirmButton
          trigger={
            <Button size="sm" variant="destructive-outline">
              {t('anonymize')}
            </Button>
          }
          title={t('anonymizeTitle')}
          description={t('anonymizeText')}
          confirmLabel={t('anonymize')}
          cancelLabel={tc('cancel')}
          onConfirm={() => new Promise<boolean>((res) => run(() => anonymizeCustomerAction(studentId), () => res(true)))}
        />
      )}
    </div>
  );
}
