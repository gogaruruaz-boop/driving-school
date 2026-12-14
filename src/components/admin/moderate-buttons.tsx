'use client';

import { useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { moderateReviewAction } from '@/app/[locale]/admin/reviews/actions';

export function ModerateButtons({ id, status }: { id: string; status: string }) {
  const t = useTranslations('admin.reviewsPage');
  const router = useRouter();
  const [pending, start] = useTransition();
  const act = (s: 'published' | 'rejected' | 'hidden') =>
    start(async () => {
      await moderateReviewAction(id, s);
      router.refresh();
    });
  return (
    <div className="flex flex-wrap gap-2">
      {status !== 'published' && (
        <Button size="sm" disabled={pending} onClick={() => act('published')}>
          {t('publish')}
        </Button>
      )}
      {status === 'pending' && (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => act('rejected')}>
          {t('reject')}
        </Button>
      )}
      {status === 'published' && (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => act('hidden')}>
          {t('hide')}
        </Button>
      )}
    </div>
  );
}
