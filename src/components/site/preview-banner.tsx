import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

export async function PreviewBanner() {
  const t = await getTranslations('common');
  return (
    <div className="bg-graphite text-white">
      <p className="container-page flex items-center justify-center gap-3 py-2 text-[13px]">
        {t('previewMode')}
        <Link href="/admin/content" className="underline">
          {t('previewManage')}
        </Link>
      </p>
    </div>
  );
}
