'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Checkbox } from '@/components/ui/input';
import { retryFailedAction, saveTemplateAction } from '@/app/[locale]/admin/notifications/actions';

export function TemplateCell({ tkey, channel, locale, subject, body, isActive, showSubject }: { tkey: string; channel: string; locale: string; subject: string; body: string; isActive: boolean; showSubject: boolean }) {
  const t = useTranslations('admin.notificationsPage');
  const te = useTranslations('errors');
  const tc = useTranslations('common');
  const router = useRouter();
  const [f, setF] = useState({ subject, body, isActive });
  const [pending, start] = useTransition();
  const smsLen = channel === 'sms' ? f.body.length : null;
  return (
    <div className="grid gap-2 rounded-md border border-border p-3">
      <p className="text-xs font-medium text-muted-foreground uppercase">{locale}</p>
      {showSubject && <Input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} placeholder={t('subject')} lang={locale} aria-label={`${t('subject')} ${locale}`} className="h-9 text-sm" />}
      <Textarea value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} rows={4} lang={locale} className="text-sm" aria-label={`${t('body')} ${locale}`} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Checkbox checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} label={t('active')} className="text-xs" />
        {smsLen !== null && <span className="text-xs text-muted-foreground tabular">{t('chars', { count: smsLen })}</span>}
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await saveTemplateAction({ key: tkey, channel, locale, ...f });
              if (!r.ok) return void toast.error(te.has(r.error) ? te(r.error) : te('unexpected'));
              toast.success(tc('saved'));
              router.refresh();
            })
          }
        >
          {tc('save')}
        </Button>
      </div>
    </div>
  );
}

export function RetryFailed() {
  const t = useTranslations('admin.notificationsPage');
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await retryFailedAction();
          if (r.ok) toast.success(t('retried', { count: r.data.count }));
          router.refresh();
        })
      }
    >
      {t('retryFailed')}
    </Button>
  );
}
