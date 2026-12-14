'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { changePasswordAction, createStaffUserAction, mfaDisableAction, mfaEnableAction, mfaStartAction, updateMyProfileAction, updateUserAction } from '@/app/[locale]/admin/users/actions';

function useRun() {
  const te = useTranslations('errors');
  const tc = useTranslations('common');
  const router = useRouter();
  const [pending, start] = useTransition();
  return {
    pending,
    run: (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) =>
      start(async () => {
        const r = await fn();
        if (!r.ok) return void toast.error(te.has(r.error!) ? te(r.error!) : te('unexpected'));
        toast.success(tc('saved'));
        after?.();
        router.refresh();
      }),
  };
}

const ROLES = ['owner', 'admin', 'receptionist', 'accountant', 'instructor'];

export function CreateUserForm({ canOwner }: { canOwner: boolean }) {
  const t = useTranslations('admin.usersPage');
  const tr = useTranslations('admin.roles');
  const [f, setF] = useState({ email: '', fullName: '', role: 'receptionist', password: '' });
  const { pending, run } = useRun();
  return (
    <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => { e.preventDefault(); run(() => createStaffUserAction(f), () => setF({ email: '', fullName: '', role: 'receptionist', password: '' })); }}>
      <Field label={t('fullName')} htmlFor="u-n"><Input id="u-n" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} required /></Field>
      <Field label={t('email')} htmlFor="u-e"><Input id="u-e" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required autoComplete="off" /></Field>
      <Field label={t('role')} htmlFor="u-r">
        <Select id="u-r" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
          {ROLES.filter((r) => canOwner || r !== 'owner').map((r) => <option key={r} value={r}>{tr(r)}</option>)}
        </Select>
      </Field>
      <Field label={t('tempPassword')} htmlFor="u-p" hint={t('passwordHint')}><Input id="u-p" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required autoComplete="new-password" /></Field>
      <div className="flex items-end"><Button type="submit" disabled={pending}>{t('create')}</Button></div>
    </form>
  );
}

export function UserRowActions({ id, role, active, isSelf, canOwner }: { id: string; role: string; active: boolean; isSelf: boolean; canOwner: boolean }) {
  const t = useTranslations('admin.usersPage');
  const tr = useTranslations('admin.roles');
  const { pending, run } = useRun();
  const [pw, setPw] = useState('');
  if (isSelf || (role === 'owner' && !canOwner)) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Select value={role} onChange={(e) => run(() => updateUserAction(id, { role: e.target.value }))} className="h-8 w-auto text-sm" aria-label={t('role')} disabled={pending}>
        {[...ROLES, 'student'].filter((r) => canOwner || r !== 'owner').map((r) => <option key={r} value={r}>{tr(r)}</option>)}
      </Select>
      <Input value={pw} onChange={(e) => setPw(e.target.value)} placeholder={t('newPassword')} className="h-8 w-36 text-sm" aria-label={t('newPassword')} />
      <Button size="sm" variant="outline" disabled={pending || !pw} onClick={() => run(() => updateUserAction(id, { password: pw }), () => setPw(''))}>{t('setPassword')}</Button>
      <Button size="sm" variant={active ? 'destructive-outline' : 'outline'} disabled={pending} onClick={() => run(() => updateUserAction(id, { active: !active }))}>{active ? t('deactivate') : t('activate')}</Button>
    </div>
  );
}

export function ProfileForms({ fullName, locale, mfaEnabled }: { fullName: string; locale: string; mfaEnabled: boolean }) {
  const t = useTranslations('admin.profilePage');
  const tc = useTranslations('common');
  const { pending, run } = useRun();
  const [p, setP] = useState({ fullName, locale });
  const [pw, setPw] = useState({ current: '', next: '' });
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = useState('');
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="grid content-start gap-3 rounded-lg border border-border bg-background p-4">
        <h2 className="text-sm font-semibold">{t('profile')}</h2>
        <Field label={t('fullName')} htmlFor="p-n"><Input id="p-n" value={p.fullName} onChange={(e) => setP({ ...p, fullName: e.target.value })} /></Field>
        <Field label={t('language')} htmlFor="p-l">
          <Select id="p-l" value={p.locale} onChange={(e) => setP({ ...p, locale: e.target.value })}>
            <option value="ka">ქართული</option><option value="en">English</option><option value="ru">Русский</option>
          </Select>
        </Field>
        <Button size="sm" className="w-fit" disabled={pending} onClick={() => run(() => updateMyProfileAction(p))}>{tc('save')}</Button>
      </section>
      <section className="grid content-start gap-3 rounded-lg border border-border bg-background p-4">
        <h2 className="text-sm font-semibold">{t('password')}</h2>
        <Field label={t('currentPassword')} htmlFor="p-c"><Input id="p-c" type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" /></Field>
        <Field label={t('newPassword')} htmlFor="p-x" hint={t('passwordHint')}><Input id="p-x" type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" /></Field>
        <Button size="sm" className="w-fit" disabled={pending || !pw.current || !pw.next} onClick={() => run(() => changePasswordAction(pw.current, pw.next), () => setPw({ current: '', next: '' }))}>{t('changePassword')}</Button>
      </section>
      <section className="grid content-start gap-3 rounded-lg border border-border bg-background p-4">
        <h2 className="text-sm font-semibold">{t('mfa')}</h2>
        <p className="text-sm text-muted-foreground">{mfaEnabled ? t('mfaOn') : t('mfaOff')}</p>
        {!mfaEnabled && !setup && <Button size="sm" className="w-fit" disabled={pending} onClick={async () => { const r = await mfaStartAction(); if (r.ok) setSetup(r.data); }}>{t('mfaStart')}</Button>}
        {setup && !mfaEnabled && (
          <div className="grid gap-2">
            <p className="text-sm text-muted-foreground">{t('mfaSetup')}</p>
            <div className="w-40 rounded-md border border-border bg-white p-2 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: setup.qr }} />
            <p className="text-xs text-muted-foreground">{t('mfaManual')}: <code className="break-all">{setup.secret}</code></p>
          </div>
        )}
        {(setup || mfaEnabled) && (
          <div className="flex gap-2">
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" inputMode="numeric" className="w-32 tabular" aria-label={t('code')} />
            <Button size="sm" disabled={pending || code.length < 6} onClick={() => run(() => (mfaEnabled ? mfaDisableAction(code) : mfaEnableAction(code)), () => { setCode(''); setSetup(null); })}>{mfaEnabled ? t('mfaDisable') : t('mfaEnable')}</Button>
          </div>
        )}
      </section>
    </div>
  );
}
