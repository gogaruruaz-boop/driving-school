'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/input';
import { createInstructorAccountAction, saveInstructorRelationsAction, uploadInstructorPhotoAction } from '@/app/[locale]/admin/schedules/actions';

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

export function InstructorRelations({ instructorId, services, vehicles, selectedServices, assigned }: { instructorId: string; services: { id: string; label: string }[]; vehicles: { id: string; label: string }[]; selectedServices: string[]; assigned: { id: string; primary: boolean }[] }) {
  const t = useTranslations('admin.instructorsPage');
  const tc = useTranslations('common');
  const [svc, setSvc] = useState(selectedServices);
  const [veh, setVeh] = useState(assigned);
  const { pending, run } = useRun();
  return (
    <div className="grid gap-4">
      <div>
        <p className="mb-2 text-sm font-medium">{t('services')}</p>
        <div className="flex flex-wrap gap-2">
          {services.map((s) => (
            <label key={s.id} className="flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--brand)]" checked={svc.includes(s.id)} onChange={(e) => setSvc(e.target.checked ? [...svc, s.id] : svc.filter((x) => x !== s.id))} />
              {s.label}
            </label>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 text-sm font-medium">{t('vehicles')}</p>
        <p className="mb-2 text-xs text-muted-foreground">{t('vehiclesHint')}</p>
        <ul className="grid gap-1.5">
          {vehicles.map((v) => {
            const a = veh.find((x) => x.id === v.id);
            return (
              <li key={v.id} className="flex items-center gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="size-4 accent-[var(--brand)]" checked={!!a} onChange={(e) => setVeh(e.target.checked ? [...veh, { id: v.id, primary: false }] : veh.filter((x) => x.id !== v.id))} />
                  {v.label}
                </label>
                {a && (
                  <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <input type="checkbox" className="size-3.5" checked={a.primary} onChange={(e) => setVeh(veh.map((x) => (x.id === v.id ? { ...x, primary: e.target.checked } : x)))} />
                    {t('primaryCar')}
                  </label>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <Button size="sm" className="w-fit" disabled={pending} onClick={() => run(() => saveInstructorRelationsAction(instructorId, { serviceIds: svc, vehicles: veh }))}>
        {tc('save')}
      </Button>
    </div>
  );
}

export function InstructorPhoto({ instructorId, url }: { instructorId: string; url: string | null }) {
  const t = useTranslations('admin.instructorsPage');
  const { pending, run } = useRun();
  return (
    <div className="flex items-center gap-4">
      <div className="size-20 shrink-0 overflow-hidden rounded-full bg-surface">{url && <img src={url} alt="" className="size-full object-cover" />}</div>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          run(() => uploadInstructorPhotoAction(instructorId, fd));
        }}
      >
        <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/avif" className="text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-background file:px-3 file:py-1.5" aria-label={t('photo')} />
        <Button size="sm" type="submit" disabled={pending}>
          {t('uploadPhoto')}
        </Button>
      </form>
    </div>
  );
}

export function InstructorAccount({ instructorId, email }: { instructorId: string; email: string | null }) {
  const t = useTranslations('admin.instructorsPage');
  const [mail, setMail] = useState('');
  const [password, setPassword] = useState('');
  const { pending, run } = useRun();
  if (email) return <p className="text-sm">{t('accountLinked', { email })}</p>;
  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">{t('accountText')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('email')} htmlFor="ia-e">
          <Input id="ia-e" type="email" value={mail} onChange={(e) => setMail(e.target.value)} autoComplete="off" />
        </Field>
        <Field label={t('tempPassword')} htmlFor="ia-p" hint={t('tempPasswordHint')}>
          <Input id="ia-p" type="text" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </Field>
      </div>
      <Button size="sm" className="w-fit" disabled={pending || !mail || !password} onClick={() => run(() => createInstructorAccountAction(instructorId, mail, password))}>
        {t('createAccount')}
      </Button>
    </div>
  );
}
