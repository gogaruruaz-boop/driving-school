'use client';

import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Copy } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Select, Input } from '@/components/ui/input';
import { createCalendarFeedAction, reviewExceptionAction, revokeCalendarFeedAction } from '@/app/[locale]/admin/calendar/actions';
import { formatDateTime } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export function ExceptionRequests({ requests }: { requests: { id: string; instructor: string; start: string; end: string; kind: string; reason: string | null }[] }) {
  const t = useTranslations('admin.calendar');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!requests.length) return <p className="text-sm text-muted-foreground">{t('noRequests')}</p>;
  return (
    <ul className="grid gap-3">
      {requests.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span>
            <span className="font-medium">{r.instructor}</span> · {t(`kinds.${r.kind}`)}
            <span className="block text-xs text-muted-foreground">
              {formatDateTime(r.start, locale)} – {formatDateTime(r.end, locale)} {r.reason ? `· ${r.reason}` : ''}
            </span>
          </span>
          <span className="flex gap-2">
            {(['approved', 'rejected'] as const).map((d) => (
              <Button
                key={d}
                size="sm"
                variant={d === 'approved' ? 'primary' : 'outline'}
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await reviewExceptionAction(r.id, d);
                    if (res.ok) {
                      toast.success(t(d));
                      router.refresh();
                    }
                  })
                }
              >
                {t(d === 'approved' ? 'approve' : 'reject')}
              </Button>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function CalendarFeeds({ feeds, vehicles, instructors }: { feeds: { id: string; scope: string; label: string | null; createdAt: string }[]; vehicles: { id: string; label: string }[]; instructors: { id: string; label: string }[] }) {
  const t = useTranslations('admin.calendar');
  const tc = useTranslations('common');
  const router = useRouter();
  const [scope, setScope] = useState('all');
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const resourceId = scope.startsWith('v:') || scope.startsWith('i:') ? scope.slice(2) : null;
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">{t('feedsText')}</p>
      <div className="flex flex-wrap gap-2">
        <Select value={scope} onChange={(e) => setScope(e.target.value)} className="h-9 w-auto text-sm" aria-label={t('resource')}>
          <option value="all">{t('allResources')}</option>
          {vehicles.map((v) => (
            <option key={v.id} value={`v:${v.id}`}>
              {v.label}
            </option>
          ))}
          {instructors.map((i) => (
            <option key={i.id} value={`i:${i.id}`}>
              {i.label}
            </option>
          ))}
        </Select>
        <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t('feedLabel')} className="h-9 w-40" aria-label={t('feedLabel')} />
        <Button
          size="sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await createCalendarFeedAction({ scope: scope === 'all' ? 'all' : scope.startsWith('v:') ? 'vehicle' : 'instructor', resourceId, label: label || undefined });
              if (res.ok) {
                setUrl(res.data.url);
                router.refresh();
              }
            })
          }
        >
          {t('createFeed')}
        </Button>
      </div>
      {url && (
        <div className="flex items-center gap-2 rounded-md bg-surface p-2 text-xs">
          <code className="min-w-0 flex-1 truncate">{url}</code>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={tc('copy')}
            onClick={() => {
              navigator.clipboard.writeText(url);
              toast.success(tc('copied'));
            }}
          >
            <Copy />
          </Button>
        </div>
      )}
      {feeds.length > 0 && (
        <ul className="grid gap-2 text-sm">
          {feeds.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-2">
              <span>
                {f.label ?? t(`feedScopes.${f.scope}`)} <span className="text-xs text-muted-foreground">· {t(`feedScopes.${f.scope}`)}</span>
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  start(async () => {
                    await revokeCalendarFeedAction(f.id);
                    router.refresh();
                  })
                }
              >
                {t('revoke')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
