'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { compensationStatusAction, generateCompensationAction } from '@/app/[locale]/admin/finance/actions';

export function CompensationControls({ defaultFrom, defaultTo }: { defaultFrom: string; defaultTo: string }) {
  const t = useTranslations('admin.financePage');
  const te = useTranslations('errors');
  const router = useRouter();
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-end gap-2">
      <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-auto" aria-label={t('from')} />
      <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-auto" aria-label={t('to')} />
      <Button
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await generateCompensationAction(from, to);
            if (!r.ok) return void toast.error(te.has(r.error) ? te(r.error) : te('unexpected'));
            toast.success(t('generated', { count: r.data.count }));
            router.refresh();
          })
        }
      >
        {t('generate')}
      </Button>
    </div>
  );
}

export function CompensationRowActions({ id, status }: { id: string; status: string }) {
  const t = useTranslations('admin.financePage');
  const router = useRouter();
  const [pending, start] = useTransition();
  if (status === 'paid') return null;
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await compensationStatusAction(id, status === 'draft' ? 'approved' : 'paid');
          router.refresh();
        })
      }
    >
      {status === 'draft' ? t('approve') : t('markPaid')}
    </Button>
  );
}
