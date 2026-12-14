import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { Table, TableWrap, Td, Th, Tr } from '@/components/ui/table';
import { PageHeader, Panel } from '@/components/admin/ui';
import { RetryFailed, TemplateCell } from '@/components/admin/template-editor';
import { TelegramConnect } from '@/components/admin/telegram-connect';
import { requirePagePermission } from '@/server/auth/guards';
import { env } from '@/server/env';
import { getSettingsUncached } from '@/server/settings';
import { telegramBotUsername, telegramConfigured, telegramLinkCode } from '@/server/notifications/telegram-link';
import { sql } from '@/server/db';
import { DEFAULT_TEMPLATES, TEMPLATE_KEYS, TEMPLATE_VARIABLES, type TemplateKey } from '@/server/notifications/templates';
import { formatDateTime } from '@/lib/time';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';
const CHANNELS = ['sms', 'email', 'in_app'] as const;

export default async function NotificationsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'notifications.manage');
  const sp = await searchParams;
  const t = await getTranslations('admin.notificationsPage');
  const key = (TEMPLATE_KEYS as readonly string[]).includes(sp.key ?? '') ? (sp.key as TemplateKey) : 'booking_confirmed';
  const configured = telegramConfigured();
  const [templates, outbox, counts, settings, bot] = await Promise.all([
    sql<{ channel: string; locale: string; subject: string | null; body: string; is_active: boolean }[]>`select channel, locale, subject, body, is_active from notification_templates where key = ${key}`,
    sql<{ id: string; channel: string; template_key: string; status: string; to_address: string | null; created_at: Date; sent_at: Date | null; last_error: string | null; provider: string | null }[]>`
      select id, channel, template_key, status, to_address, created_at, sent_at, last_error, provider from notifications where channel <> 'in_app' order by created_at desc limit 40
    `,
    sql<{ status: string; n: number }[]>`select status, count(*)::int as n from notifications where created_at > now() - interval '7 days' group by status`,
    getSettingsUncached(),
    configured ? telegramBotUsername() : Promise.resolve(null),
  ]);
  const telegramConnected = !!settings.notifications.adminTelegramChatId;
  const providers = [
    ['SMS', env.notifications.smsProvider],
    ['E-mail', env.notifications.emailProvider],
    ['Telegram', env.notifications.telegramBotToken ? 'telegram' : 'mock'],
    ['WhatsApp', env.notifications.whatsappToken ? 'whatsapp' : 'mock'],
    ['Web push', env.notifications.vapidPrivateKey ? 'webpush' : 'mock'],
  ];
  const mask = (s: string | null) => (s ? s.replace(/^(.{4}).*(.{2})$/, '$1•••$2') : '—');
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <Panel title={t('telegram.title')} className="mb-6">
        <p className="mb-4 text-sm text-muted-foreground">{t('telegram.description')}</p>
        <TelegramConnect configured={configured} bot={bot} startUrl={bot ? `https://t.me/${bot}?start=${telegramLinkCode(user.id)}` : null} connected={telegramConnected} />
      </Panel>
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Panel title={t('providers')}>
          <ul className="grid gap-1.5 text-sm">
            {providers.map(([name, p]) => (
              <li key={name} className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                <span>{name}</span>
                <Badge variant={p === 'mock' ? 'warning' : 'success'}>{p === 'mock' ? t('mock') : p}</Badge>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">{t('providersHint')}</p>
        </Panel>
        <Panel title={t('last7days')} actions={<RetryFailed />}>
          <ul className="flex flex-wrap gap-3 text-sm">
            {counts.map((c) => (
              <li key={c.status}>
                {t(`statuses.${c.status}`)}: <strong className="tabular">{c.n}</strong>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title={t('templates')} className="mb-6">
        <div className="mb-4 flex flex-wrap gap-1.5">
          {TEMPLATE_KEYS.map((k) => (
            <Link key={k} href={`/admin/notifications?key=${k}`} className={cn('rounded-full border px-3 py-1 text-xs', k === key ? 'border-foreground bg-foreground text-white' : 'border-border hover:border-border-strong')}>
              {t(`keys.${k}`)}
            </Link>
          ))}
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          {t('variables')}: {TEMPLATE_VARIABLES[key].map((v) => `{{${v}}}`).join(' ')}
        </p>
        <div className="grid gap-6">
          {CHANNELS.map((ch) => (
            <div key={ch}>
              <p className="mb-2 text-sm font-semibold">{t(`channels.${ch}`)}</p>
              <div className="grid gap-3 lg:grid-cols-3">
                {(['ka', 'en', 'ru'] as const).map((l) => {
                  const row = templates.find((x) => x.channel === ch && x.locale === l);
                  const d = DEFAULT_TEMPLATES[key][l];
                  return <TemplateCell key={`${key}-${ch}-${l}`} tkey={key} channel={ch} locale={l} subject={row?.subject ?? d.subject} body={row?.body ?? d.body} isActive={row?.is_active ?? true} showSubject={ch !== 'sms'} />;
                })}
              </div>
            </div>
          ))}
        </div>
      </Panel>
      <Panel title={t('outbox')} bodyClassName="p-0">
        <TableWrap className="rounded-none border-0">
          <Table>
            <thead>
              <tr>
                <Th>{t('created')}</Th>
                <Th>{t('channel')}</Th>
                <Th>{t('template')}</Th>
                <Th>{t('recipient')}</Th>
                <Th>{t('status')}</Th>
              </tr>
            </thead>
            <tbody>
              {outbox.map((n) => (
                <Tr key={n.id}>
                  <Td className="whitespace-nowrap">{formatDateTime(n.created_at, locale)}</Td>
                  <Td>{n.channel}</Td>
                  <Td>{t.has(`keys.${n.template_key}`) ? t(`keys.${n.template_key}`) : n.template_key}</Td>
                  <Td className="font-mono text-xs">{n.channel === 'push' ? '—' : mask(n.to_address)}</Td>
                  <Td>
                    <Badge variant={n.status === 'sent' ? 'success' : n.status === 'failed' ? 'danger' : 'outline'}>{t(`statuses.${n.status}`)}</Badge>
                    {n.last_error && <span className="ml-2 text-xs text-danger">{n.last_error.slice(0, 80)}</span>}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
