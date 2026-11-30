import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { Table, TableWrap, Td, Th, Tr } from '@/components/ui/table';
import { PageHeader, Panel } from '@/components/admin/ui';
import { CreateUserForm, UserRowActions } from '@/components/admin/users-ui';
import { requirePagePermission } from '@/server/auth/guards';
import { sql } from '@/server/db';
import { formatDateTime } from '@/lib/time';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function UsersPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePagePermission(locale, 'users.manage');
  const t = await getTranslations('admin.usersPage');
  const tr = await getTranslations('admin.roles');
  const users = await sql<{ id: string; email: string | null; full_name: string; role_key: string; is_active: boolean; mfa_enabled: boolean; last_sign_in_at: Date | null }[]>`
    select id, email, full_name, role_key, is_active, mfa_enabled, last_sign_in_at from profiles where role_key <> 'student' order by role_key, full_name
  `;
  return (
    <>
      <PageHeader title={t('title')} description={t('description')} />
      <Panel title={t('createTitle')} className="mb-6">
        <CreateUserForm canOwner={user.role === 'owner'} />
      </Panel>
      <TableWrap>
        <Table>
          <thead>
            <tr>
              <Th>{t('fullName')}</Th>
              <Th>{t('email')}</Th>
              <Th>{t('role')}</Th>
              <Th>{t('lastSignIn')}</Th>
              <Th className="text-right">{t('actions')}</Th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <Tr key={u.id}>
                <Td>
                  {u.full_name || '—'} {!u.is_active && <Badge variant="outline">{t('inactive')}</Badge>} {u.mfa_enabled && <Badge variant="success">MFA</Badge>}
                </Td>
                <Td>{u.email}</Td>
                <Td>{tr(u.role_key)}</Td>
                <Td>{u.last_sign_in_at ? formatDateTime(u.last_sign_in_at, locale) : '—'}</Td>
                <Td>
                  <UserRowActions id={u.id} role={u.role_key} active={u.is_active} isSelf={u.id === user.id} canOwner={user.role === 'owner'} />
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
    </>
  );
}
