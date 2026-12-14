import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { pageMetadata } from '@/lib/seo';
import type { Locale } from '@/lib/locales';
import { PageHero, Section } from '@/components/site/section';
import { InstructorCard } from '@/components/site/blocks';
import { EmptyState } from '@/components/ui/empty-state';
import { getShowcaseInstructors, getPublicVehicles } from '@/server/catalog';
import { getSettings } from '@/server/settings';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, '/instructors', 'instructors');
}

export default async function InstructorsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  // Instructors are assigned by the school unless it chooses to present them.
  if (!(await getSettings()).site.showInstructors) notFound();
  const t = await getTranslations('instructors');
  const [instructors, vehicles] = await Promise.all([getShowcaseInstructors(), getPublicVehicles()]);
  const label = (id: string) => {
    const v = vehicles.find((x) => x.id === id);
    return v ? `${v.model} #${v.code}` : '';
  };
  return (
    <>
      <PageHero eyebrow={t('eyebrow')} title={t('title')} description={t('description')} />
      <Section>
        {instructors.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {instructors.map((i) => (
              <InstructorCard key={i.id} instructor={i} locale={locale} vehicleLabels={i.vehicleIds.map(label).filter(Boolean)} />
            ))}
          </div>
        ) : (
          <EmptyState title={t('emptyTitle')} />
        )}
      </Section>
    </>
  );
}
