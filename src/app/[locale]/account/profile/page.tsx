import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PreferencesForm, PrivacyControls } from '@/components/portal/portal-ui';
import { ProfileForms } from '@/components/admin/users-ui';
import { requireUser } from '@/server/auth/guards';
import { sql } from '@/server/db';
import type { Locale } from '@/lib/locales';

export const dynamic = 'force-dynamic';

export default async function ProfilePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requireUser(locale);
  const t = await getTranslations('account.profile');
  const [s, deletion] = await Promise.all([
    sql<{ full_name: string; preferred_locale: string; preferred_transmission: string | null; consent_sms: boolean; consent_email: boolean; consent_whatsapp: boolean; consent_telegram: boolean; consent_marketing: boolean; phone: string; email: string | null }[]>`
      select full_name, preferred_locale, preferred_transmission, consent_sms, consent_email, consent_whatsapp, consent_telegram, consent_marketing, phone, email from students where id = ${user.studentId}
    `,
    sql`select 1 from data_requests where student_id = ${user.studentId} and kind = 'deletion' and status = 'requested'`,
  ]);
  const st = s[0];
  return (
    <div className="grid gap-8">
      <h1 className="text-xl font-semibold">{t('title')}</h1>
      <section className="rounded-lg border border-border bg-background p-5">
        <p className="mb-4 text-sm text-muted-foreground">
          {user.email} · {st.phone}
        </p>
        <PreferencesForm
          initial={{
            fullName: st.full_name,
            locale: st.preferred_locale,
            preferredTransmission: st.preferred_transmission ?? '',
            consentSms: st.consent_sms,
            consentEmail: st.consent_email,
            consentWhatsapp: st.consent_whatsapp,
            consentTelegram: st.consent_telegram,
            consentMarketing: st.consent_marketing,
          }}
        />
      </section>
      <section>
        <h2 className="mb-3 font-semibold">{t('security')}</h2>
        <ProfileForms fullName={user.fullName} locale={user.locale} mfaEnabled={user.mfaEnabled} />
      </section>
      <section className="rounded-lg border border-border bg-background p-5">
        <h2 className="mb-2 font-semibold">{t('privacy')}</h2>
        <PrivacyControls deletionRequested={deletion.length > 0} />
      </section>
    </div>
  );
}
