'use client';

import { useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CircleCheck } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { connectTelegramAction, disconnectTelegramAction, testTelegramAction } from '@/app/[locale]/admin/notifications/actions';

/** Connect the owner's Telegram chat for new-booking alerts (see src/server/notifications/telegram-link.ts). */
export function TelegramConnect({ configured, bot, startUrl, connected }: { configured: boolean; bot: string | null; startUrl: string | null; connected: boolean }) {
  const t = useTranslations('admin.notificationsPage.telegram');
  const te = useTranslations('errors');
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();

  if (!configured) {
    return (
      <div className="grid gap-2 text-sm">
        <p>{t('notConfigured')}</p>
        <ol className="grid list-decimal gap-1 pl-5 text-muted-foreground">
          <li>{t('setup1')}</li>
          <li>{t('setup2')}</li>
          <li>{t('setup3')}</li>
        </ol>
      </div>
    );
  }
  if (!bot || !startUrl) return <p className="text-sm text-danger">{t('botError')}</p>;

  if (connected) {
    return (
      <div className="grid gap-3 text-sm">
        <p className="inline-flex items-center gap-2 font-medium text-success">
          <CircleCheck className="size-4" aria-hidden /> {t('connected')}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await testTelegramAction();
                if (!r.ok) toast.error(te.has(r.error) ? te(r.error) : te('unexpected'));
                else if (r.data.sent) toast.success(t('testSent'));
                else toast.error(t('testFailed'));
              })
            }
          >
            {t('test')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await disconnectTelegramAction();
                if (!r.ok) toast.error(te.has(r.error) ? te(r.error) : te('unexpected'));
                router.refresh();
              })
            }
          >
            {t('disconnect')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ol className="grid list-decimal gap-3 pl-5 text-sm">
      <li>
        {t('step1')}{' '}
        <a href={startUrl} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">
          {t('openBot', { bot })}
        </a>
      </li>
      <li className="grid justify-items-start gap-2">
        {t('step2')}
        <Button
          size="sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await connectTelegramAction({ locale });
              if (!r.ok) toast.error(te.has(r.error) ? te(r.error) : te('unexpected'));
              else if (r.data.connected) {
                toast.success(t('connected'));
                router.refresh();
              } else toast.error(t('notFound'));
            })
          }
        >
          {t('check')}
        </Button>
      </li>
    </ol>
  );
}
