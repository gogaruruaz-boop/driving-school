import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TableWrap, Td, Th, Tr } from '@/components/ui/table';
import { requirePagePermission } from '@/server/auth/guards';
import { instructorStudents } from '@/server/instructor';
import { formatDate } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function InstructorStudents({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'instructor.portal');
  const t = await getTranslations('instructorPortal');
  const rows = await instructorStudents(user.instructorId!);
  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-xl font-semibold">{t('students.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('students.description')}</p>
      </div>
      {rows.length ? (
        <TableWrap>
          <Table>
            <thead>
              <Tr>
                <Th>{t('students.name')}</Th>
                <Th className="text-right">{t('students.completed')}</Th>
                <Th>{t('students.last')}</Th>
                <Th>{t('students.next')}</Th>
                <Th>{t('students.readiness')}</Th>
              </Tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <Tr key={s.id}>
                  <Td>
                    <Link href={`/instructor/students/${s.id}`} className="font-medium underline-offset-4 hover:underline">
                      {s.full_name}
                    </Link>
                  </Td>
                  <Td className="text-right tabular-nums">
                    {s.completed}/{s.lessons}
                  </Td>
                  <Td>{s.last_at ? formatDate(s.last_at, locale) : '—'}</Td>
                  <Td>{s.next_at ? formatDate(s.next_at, locale) : '—'}</Td>
                  <Td>{s.readiness ? t(`readiness.${s.readiness}`) : '—'}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      ) : (
        <EmptyState title={t('students.empty')} />
      )}
    </div>
  );
}
