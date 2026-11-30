'use client';

import { useActionState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Alert } from '@/components/ui/alert';
import { Field, Input, Checkbox } from '@/components/ui/input';
import { SubmitButton } from '@/components/ui/submit-button';
import { forgotAction, loginAction, mfaAction, registerAction, resetAction, type AuthFormState } from '@/app/[locale]/(auth)/actions';

function useErr() {
  const te = useTranslations('errors');
  const tv = useTranslations('validation');
  return {
    form: (s: AuthFormState) => (s && !s.ok && s.error !== 'validation' ? (te.has(s.error) ? te(s.error) : te('unexpected')) : null),
    field: (s: AuthFormState, f: string) => {
      const code = s && !s.ok ? s.fieldErrors?.[f] : undefined;
      return code ? (tv.has(code) ? tv(code) : tv('invalid')) : undefined;
    },
  };
}

export function LoginForm({ next, notice }: { next?: string; notice?: string | null }) {
  const t = useTranslations('auth');
  const [state, action] = useActionState(loginAction, null);
  const err = useErr();
  return (
    <form action={action} className="grid gap-4">
      {notice && <Alert variant="success">{notice}</Alert>}
      {err.form(state) && <Alert variant="danger">{err.form(state)}</Alert>}
      <input type="hidden" name="next" value={next ?? ''} />
      <Field label={t('email')} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label={t('password')} htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm text-muted-foreground hover:text-foreground hover:underline">
          {t('forgotLink')}
        </Link>
      </div>
      <SubmitButton variant="primary" size="lg">
        {t('signIn')}
      </SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        {t('noAccount')}{' '}
        <Link href="/register" className="font-medium text-foreground underline-offset-4 hover:underline">
          {t('registerLink')}
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({ token }: { token?: string }) {
  const t = useTranslations('auth');
  const [state, action] = useActionState(registerAction, null);
  const err = useErr();
  return (
    <form action={action} className="grid gap-4">
      {err.form(state) && <Alert variant="danger">{err.form(state)}</Alert>}
      {token && <Alert variant="info">{t('linkBookingNote')}</Alert>}
      <input type="hidden" name="token" value={token ?? ''} />
      <Field label={t('fullName')} htmlFor="fullName" error={err.field(state, 'fullName')}>
        <Input id="fullName" name="fullName" autoComplete="name" required />
      </Field>
      <Field label={t('email')} htmlFor="email" error={err.field(state, 'email')}>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label={t('phone')} htmlFor="phone" error={err.field(state, 'phone')}>
        <Input id="phone" name="phone" type="tel" autoComplete="tel" required />
      </Field>
      <Field label={t('password')} htmlFor="password" hint={t('passwordHint')} error={err.field(state, 'password')}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} />
      </Field>
      <Field label={t('confirmPassword')} htmlFor="confirm" error={err.field(state, 'confirm')}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Checkbox name="terms" required label={t('acceptTerms')} />
      <SubmitButton variant="primary" size="lg">
        {t('createAccount')}
      </SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        {t('haveAccount')}{' '}
        <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          {t('signIn')}
        </Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const t = useTranslations('auth');
  const [state, action] = useActionState(forgotAction, null);
  const err = useErr();
  if (state?.ok) return <Alert variant="success">{t('resetSent')}</Alert>;
  return (
    <form action={action} className="grid gap-4">
      {err.form(state) && <Alert variant="danger">{err.form(state)}</Alert>}
      <Field label={t('email')} htmlFor="email" error={err.field(state, 'email')}>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <SubmitButton variant="primary" size="lg">
        {t('sendReset')}
      </SubmitButton>
      <Link href="/login" className="text-center text-sm text-muted-foreground hover:underline">
        {t('backToLogin')}
      </Link>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const t = useTranslations('auth');
  const [state, action] = useActionState(resetAction, null);
  const err = useErr();
  return (
    <form action={action} className="grid gap-4">
      {err.form(state) && <Alert variant="danger">{err.form(state)}</Alert>}
      <input type="hidden" name="token" value={token} />
      <Field label={t('newPassword')} htmlFor="password" hint={t('passwordHint')} error={err.field(state, 'password')}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field label={t('confirmPassword')} htmlFor="confirm" error={err.field(state, 'confirm')}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton variant="primary" size="lg">
        {t('setPassword')}
      </SubmitButton>
    </form>
  );
}

export function MfaForm({ next }: { next?: string }) {
  const t = useTranslations('auth');
  const [state, action] = useActionState(mfaAction, null);
  const err = useErr();
  return (
    <form action={action} className="grid gap-4">
      {err.form(state) && <Alert variant="danger">{err.form(state)}</Alert>}
      <input type="hidden" name="next" value={next ?? ''} />
      <Field label={t('code')} htmlFor="code" hint={t('codeHint')}>
        <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required className="text-center text-lg tracking-[0.3em] tabular" />
      </Field>
      <SubmitButton variant="primary" size="lg">
        {t('verify')}
      </SubmitButton>
    </form>
  );
}
