'use client';

import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Trash2 } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ConfirmButton } from '@/components/ui/confirm';
import { deleteExceptionAction } from '@/app/[locale]/admin/calendar/actions';
import { formatDateTime } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export function ExceptionList({ items }: { items: { id: string; label: string; start: string; end: string; kind: string; status: string; reason: string | null }[] }) {
  const t = useTranslations('admin.calendar');
  const tc = useTranslations('common');
  const locale = useLocale() as Locale;
  const router = useRouter();
  if (!items.length) return <p className="text-sm text-muted-foreground">{t('noBlocks')}</p>;
  return (
    <ul className="grid gap-2 text-sm">
      {items.map((e) => (
        <li key={e.id} className="flex items-start justify-between gap-3">
          <span>
            <span className="font-medium">{e.label}</span> · {t(`kinds.${e.kind}`)} {e.status === 'requested' && <Badge variant="warning">{t('requested')}</Badge>}
            <span className="block text-xs text-muted-foreground">
              {formatDateTime(e.start, locale)} – {formatDateTime(e.end, locale)} {e.reason ? `· ${e.reason}` : ''}
            </span>
          </span>
          <ConfirmButton
            trigger={
              <Button size="icon-sm" variant="ghost" aria-label={tc('delete')}>
                <Trash2 />
              </Button>
            }
            title={t('deleteBlockTitle')}
            description={t('deleteBlockText')}
            confirmLabel={tc('delete')}
            cancelLabel={tc('cancel')}
            onConfirm={async () => {
              const res = await deleteExceptionAction(e.id);
              if (!res.ok) return false;
              toast.success(tc('saved'));
              router.refresh();
            }}
          />
        </li>
      ))}
    </ul>
  );
}
