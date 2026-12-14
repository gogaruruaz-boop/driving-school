'use client';

import { useEffect, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { searchStudentsAction } from '@/app/[locale]/admin/bookings/actions';
import { sellPackageAction } from '@/app/[locale]/admin/packages/actions';
import { formatPhone } from '@/lib/phone';

export function SellPackage({ packages, presetStudent }: { packages: { id: string; label: string }[]; presetStudent?: { id: string; name: string } }) {
  const t = useTranslations('admin.packagesPage');
  const tb = useTranslations('admin.booking');
  const te = useTranslations('errors');
  const router = useRouter();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<{ id: string; full_name: string; phone: string }[]>([]);
  const [student, setStudent] = useState<{ id: string; name: string } | null>(presetStudent ?? null);
  const [pkg, setPkg] = useState(packages[0]?.id ?? '');
  const [method, setMethod] = useState('cash');
  const [pending, start] = useTransition();
  useEffect(() => {
    if (q.trim().length < 2) return;
    const id = setTimeout(async () => {
      const r = await searchStudentsAction(q);
      if (r.ok) setResults(r.data);
    }, 250);
    return () => clearTimeout(id);
  }, [q]);
  return (
    <div className="grid gap-3">
      {!student ? (
        <Field label={t('customer')} htmlFor="sp-q">
          <Input id="sp-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchCustomer')} />
          {q.trim().length >= 2 && results.length > 0 && (
            <ul className="divide-y divide-border rounded-md border border-border">
              {results.map((r) => (
                <li key={r.id}>
                  <button type="button" className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-surface" onClick={() => setStudent({ id: r.id, name: r.full_name })}>
                    {r.full_name} <span className="text-muted-foreground tabular">{formatPhone(r.phone)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Field>
      ) : (
        <p className="text-sm">
          {t('customer')}: <strong>{student.name}</strong>{' '}
          {!presetStudent && (
            <button type="button" className="ml-2 underline" onClick={() => setStudent(null)}>
              {t('change')}
            </button>
          )}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('package')} htmlFor="sp-p">
          <Select id="sp-p" value={pkg} onChange={(e) => setPkg(e.target.value)}>
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={tb('method')} htmlFor="sp-m">
          <Select id="sp-m" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="cash">{tb('methods.cash')}</option>
            <option value="card_on_site">{tb('methods.card_on_site')}</option>
            <option value="bank_transfer">{tb('methods.bank_transfer')}</option>
          </Select>
        </Field>
      </div>
      <Button
        className="w-fit"
        disabled={!student || !pkg || pending}
        onClick={() =>
          start(async () => {
            const res = await sellPackageAction({ studentId: student!.id, packageId: pkg, method });
            if (!res.ok) return void toast.error(te.has(res.error) ? te(res.error) : te('unexpected'));
            toast.success(t('sold'));
            router.refresh();
          })
        }
      >
        {t('sell')}
      </Button>
    </div>
  );
}
