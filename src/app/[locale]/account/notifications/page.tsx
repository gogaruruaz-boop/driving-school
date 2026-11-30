import { getTranslations, setRequestLocale } from 'next-intl/server';
import { EmptyState } from '@/components/ui/empty-state';
import { MarkReadButton } from '@/components/portal/portal-ui';
import { requireUser } from '@/server/auth/guards';
import { sql } from '@/server/db';
import { formatDateTime } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations('account.notifications');
  const rows = await sql<{ id: string; subject: string | null; body: string; created_at: Date; read_at: Date | null }[]>`
    select id, subject, body, created_at, read_at from notifications where student_id = ${user.studentId} and channel = 'in_app' order by created_at desc limit 100
  `;
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">{t('title')}</h1>
        {rows.some((r) => !r.read_at) && <MarkReadButton />}
      </div>
      {rows.length ? (
        <ul className="divide-y divide-border rounded-lg border border-border bg-background">
          {rows.map((n) => (
            <li key={n.id} className="px-4 py-3 text-sm">
              <p className={n.read_at ? 'text-muted-foreground' : 'font-medium'}>{n.subject}</p>
              <p className="mt-0.5 text-muted-foreground">{n.body}</p>
              <p className="mt-1 text-xs text-subtle-foreground">{formatDateTime(n.created_at, locale)}</p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title={t('empty')} />
      )}
    </div>
  );
}
