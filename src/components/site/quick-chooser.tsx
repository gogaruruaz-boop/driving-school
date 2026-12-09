'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ArrowLeft, BookOpen, Building2, CalendarDays, Check, Layers, Package, Phone, RotateCcw, TrafficCone, Wallet } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';
import { instagramChatLink, messengerChatLink, whatsappLink } from '@/lib/contact-links';
import { track } from '@/lib/analytics-client';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/locales';

type Transmission = 'manual' | 'automatic';
type Kind = Transmission | 'theory';
type Where = 'ground' | 'city' | 'both';
type Pay = 'package' | 'single';
type Step = 'kind' | 'where' | 'pay' | 'contact';

export interface ChooserService {
  id: string;
  name: string;
  unit: 'lesson' | 'hour' | 'route';
  prices: { transmission: Transmission | null; priceTetri: number }[];
}

export interface ChooserPackage {
  id: string;
  name: string;
  serviceId: string;
  transmission: Transmission | null;
  lessons: number;
  priceTetri: number;
}

export interface ChooserProps {
  transmissions: Transmission[];
  ground: ChooserService | null;
  city: ChooserService | null;
  packages: ChooserPackage[];
  theory: { enabled: boolean; priceTetri: number | null };
  contacts: { whatsapp: string; instagram: string; facebook: string; phone: string };
  demo: boolean;
}

/** Lowest price of a service for the chosen transmission (prices without a transmission apply to both). */
function priceFor(s: ChooserService | null, tr: Transmission | null): number | null {
  if (!s) return null;
  const list = s.prices.filter((p) => !p.transmission || !tr || p.transmission === tr).map((p) => p.priceTetri);
  return list.length ? Math.min(...list) : null;
}

/**
 * Home-page chooser: transmission or theory → training ground / city / both → package or pay per lesson →
 * a prepared message for WhatsApp, Instagram or Facebook. Nothing is booked here; the school replies in the chat.
 */
export function QuickChooser({ transmissions, ground, city, packages, theory, contacts, demo }: ChooserProps) {
  const t = useTranslations('chooser');
  const locale = useLocale() as Locale;
  const [kind, setKind] = useState<Kind | null>(null);
  const [where, setWhere] = useState<Where | null>(null);
  const [pay, setPay] = useState<Pay | null>(null);
  const [addTheory, setAddTheory] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const tr: Transmission | null = kind === 'manual' || kind === 'automatic' ? kind : null;
  const chosenServices = [where === 'ground' || where === 'both' ? ground : null, where === 'city' || where === 'both' ? city : null].filter(Boolean) as ChooserService[];
  const matchingPackages = packages.filter((p) => chosenServices.some((s) => s.id === p.serviceId) && (!p.transmission || p.transmission === tr));
  const steps: Step[] = kind === 'theory' ? ['kind', 'contact'] : ['kind', 'where', ...(matchingPackages.length || !where ? (['pay'] as Step[]) : []), 'contact'];
  const step = steps[Math.min(stepIndex, steps.length - 1)];
  const money = (tetri: number) => formatMoney(tetri, locale);
  const unitPrice = (s: ChooserService | null) => {
    const p = priceFor(s, tr);
    if (p === null || !s) return null;
    return t(s.unit === 'route' ? 'perRoute' : s.unit === 'hour' ? 'perHour' : 'perLesson', { price: money(p) });
  };
  const cityPackage = city ? packages.find((p) => p.serviceId === city.id && (!p.transmission || p.transmission === tr)) : undefined;

  const go = (next: number) => {
    setStepIndex(next);
    track('chooser_step', { step: steps[next] ?? 'contact' });
  };
  const pickKind = (k: Kind) => {
    setKind(k);
    setWhere(null);
    setPay(null);
    go(1);
  };
  const pickWhere = (w: Where) => {
    setWhere(w);
    setPay(null);
    go(2);
  };
  const pickPay = (p: Pay) => {
    setPay(p);
    go(3);
  };
  const restart = () => {
    setKind(null);
    setWhere(null);
    setPay(null);
    setAddTheory(false);
    setStepIndex(0);
  };

  // ----- prepared message -----
  const practiceLabel = where === 'both' ? `${ground?.name ?? t('ground')} + ${city?.name ?? t('city')}` : where === 'ground' ? (ground?.name ?? t('ground')) : where === 'city' ? (city?.name ?? t('city')) : '';
  const lines = [t('msg.greeting')];
  if (kind === 'theory') lines.push(t('msg.theoryOnly'));
  else if (kind) {
    lines.push(t('msg.transmission', { value: t(kind) }));
    if (where) lines.push(t('msg.practice', { value: practiceLabel }));
    if (pay) lines.push(t('msg.payment', { value: pay === 'package' ? t('payPackageValue') : t('paySingleValue') }));
    if (addTheory) lines.push(t('msg.theoryToo'));
  }
  lines.push(t('msg.footer'));
  const message = lines.join('\n');

  const wa = contacts.whatsapp ? whatsappLink(contacts.whatsapp, message) : null;
  const ig = contacts.instagram ? instagramChatLink(contacts.instagram) : null;
  const fb = contacts.facebook ? messengerChatLink(contacts.facebook) : null;
  const hasContact = !!(wa || ig || fb || contacts.phone);

  const openWithCopy = async (href: string, channel: string) => {
    track('chooser_contact', { channel, kind, where, pay, theory: addTheory });
    try {
      await navigator.clipboard.writeText(message);
      toast.success(t('copied'));
    } catch {
      // Clipboard can be unavailable (e.g. insecure context); the chat still opens.
    }
    window.open(href, '_blank', 'noopener,noreferrer');
  };

  const bookingHref = (() => {
    if (!tr || !where) return '/booking';
    const svc = where === 'city' ? city : ground;
    return `/booking?transmission=${tr}${svc ? `&service=${svc.id}` : ''}`;
  })();

  const total = steps.length;
  const titleId = 'chooser-title';

  return (
    <section aria-labelledby={titleId} className="rounded-xl border border-border bg-background p-4 shadow-sm sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        {stepIndex > 0 ? (
          <button type="button" onClick={() => go(stepIndex - 1)} className="inline-flex items-center gap-1 rounded-md px-1 py-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" />
            {t('back')}
          </button>
        ) : (
          <span />
        )}
        <span className="text-xs text-muted-foreground tabular-nums">{t('stepOf', { step: Math.min(stepIndex, total - 1) + 1, total })}</span>
      </div>
      <div className="mb-5 grid gap-1" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }} aria-hidden>
        {steps.map((s, i) => (
          <span key={s} className={cn('h-1 rounded-full', i <= stepIndex ? 'bg-foreground' : 'bg-border')} />
        ))}
      </div>

      {step === 'kind' && (
        <>
          <h2 id={titleId} className="mb-4 text-lg font-semibold sm:text-xl">
            {t('kindTitle')}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {transmissions.includes('manual') && <Tile icon={<ManualIcon />} title={t('manual')} hint={t('manualHint')} selected={kind === 'manual'} onClick={() => pickKind('manual')} />}
            {transmissions.includes('automatic') && <Tile icon={<AutomaticIcon />} title={t('automatic')} hint={t('automaticHint')} selected={kind === 'automatic'} onClick={() => pickKind('automatic')} />}
            {theory.enabled && (
              <Tile
                icon={<BookOpen className="size-6" />}
                title={t('theory')}
                hint={theory.priceTetri ? money(theory.priceTetri) : t('priceOnRequest')}
                selected={kind === 'theory'}
                onClick={() => pickKind('theory')}
              />
            )}
          </div>
        </>
      )}

      {step === 'where' && (
        <>
          <h2 id={titleId} className="mb-4 text-lg font-semibold sm:text-xl">
            {t('whereTitle')}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {ground && <Tile icon={<TrafficCone className="size-6" />} title={ground.name} hint={unitPrice(ground) ?? ''} selected={where === 'ground'} onClick={() => pickWhere('ground')} />}
            {city && (
              <Tile
                icon={<Building2 className="size-6" />}
                title={city.name}
                hint={[unitPrice(city), cityPackage ? t('routesTotal', { count: cityPackage.lessons }) : null].filter(Boolean).join(' · ')}
                selected={where === 'city'}
                onClick={() => pickWhere('city')}
              />
            )}
            {ground && city && <Tile icon={<Layers className="size-6" />} title={t('both')} hint={`${ground.name} + ${city.name}`} selected={where === 'both'} onClick={() => pickWhere('both')} />}
          </div>
        </>
      )}

      {step === 'pay' && (
        <>
          <h2 id={titleId} className="mb-4 text-lg font-semibold sm:text-xl">
            {t('payTitle')}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Tile
              icon={<Package className="size-6" />}
              title={t('package')}
              hint={t('packageHint')}
              selected={pay === 'package'}
              onClick={() => pickPay('package')}
              details={[
                ...matchingPackages.map((p) => `${p.name} — ${money(p.priceTetri)}`),
                ...(where === 'both' && ground && !matchingPackages.some((p) => p.serviceId === ground.id) && unitPrice(ground) ? [`${ground.name}: ${unitPrice(ground)}`] : []),
              ]}
            />
            <Tile
              icon={<Wallet className="size-6" />}
              title={t('single')}
              hint={t('singleHint')}
              selected={pay === 'single'}
              onClick={() => pickPay('single')}
              details={chosenServices.map((s) => `${s.name}: ${unitPrice(s) ?? '—'}`)}
            />
          </div>
        </>
      )}

      {step === 'contact' && (
        <>
          <h2 id={titleId} className="text-lg font-semibold sm:text-xl">
            {t('contactTitle')}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('contactText')}</p>

          <dl className="mt-4 grid gap-2 rounded-lg bg-surface p-4 text-sm">
            {kind === 'theory' ? (
              <SummaryRow label={t('sumChoice')} value={`${t('theory')}${theory.priceTetri ? ` · ${money(theory.priceTetri)}` : ''}`} />
            ) : (
              <>
                {kind && <SummaryRow label={t('sumTransmission')} value={t(kind)} />}
                {where && <SummaryRow label={t('sumPractice')} value={practiceLabel} />}
                {pay && <SummaryRow label={t('sumPayment')} value={pay === 'package' ? t('payPackageValue') : t('paySingleValue')} />}
              </>
            )}
          </dl>

          {kind !== 'theory' && theory.enabled && (
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={addTheory} onChange={(e) => setAddTheory(e.target.checked)} className="size-4 accent-[var(--brand)]" />
              {t('addTheory')}
            </label>
          )}

          {hasContact ? (
            <div className="mt-5 grid gap-2">
              {wa && (
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track('chooser_contact', { channel: 'whatsapp', kind, where, pay, theory: addTheory })}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-brand px-4 font-medium text-brand-foreground hover:bg-brand-hover"
                >
                  <WhatsAppIcon />
                  {t('whatsapp')}
                </a>
              )}
              <div className="grid gap-2 sm:grid-cols-3">
                {ig && (
                  <button type="button" onClick={() => openWithCopy(ig, 'instagram')} className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border-strong px-3 text-sm font-medium hover:bg-surface">
                    <InstagramIcon />
                    {t('instagram')}
                  </button>
                )}
                {fb && (
                  <button type="button" onClick={() => openWithCopy(fb, 'facebook')} className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border-strong px-3 text-sm font-medium hover:bg-surface">
                    <MessengerIcon />
                    {t('facebook')}
                  </button>
                )}
                {contacts.phone && (
                  <a
                    href={`tel:${contacts.phone.replace(/\s/g, '')}`}
                    onClick={() => track('chooser_contact', { channel: 'phone', kind, where, pay })}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-border-strong px-3 text-sm font-medium hover:bg-surface"
                  >
                    <Phone className="size-4" />
                    {t('call')}
                  </a>
                )}
              </div>
              {(ig || fb) && <p className="text-xs text-muted-foreground">{t('copyHint')}</p>}
            </div>
          ) : (
            <p className="mt-5 rounded-md border border-dashed border-border p-3 text-sm text-muted-foreground">{demo ? t('noContactsDemo') : t('noContacts')}</p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm">
            {kind !== 'theory' ? (
              <Link href={bookingHref} className="inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline">
                <CalendarDays className="size-4" />
                {t('onlineLink')}
              </Link>
            ) : (
              <span />
            )}
            <button type="button" onClick={restart} className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
              <RotateCcw className="size-4" />
              {t('restart')}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function Tile({ icon, title, hint, details, selected, onClick }: { icon: React.ReactNode; title: string; hint: string; details?: string[]; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'group relative flex items-start gap-3 rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:min-h-24 sm:flex-col sm:gap-2 sm:p-4',
        selected ? 'border-foreground bg-surface' : 'border-border hover:border-foreground/40 hover:bg-surface/60',
      )}
    >
      <span className="mt-0.5 shrink-0 text-foreground/80 sm:mt-0">{icon}</span>
      <span className="grid min-w-0 gap-0.5 pr-5 sm:gap-1 sm:pr-0">
        <span className="text-base font-semibold">{title}</span>
        {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
        {details && details.length > 0 && (
          <span className="mt-1 grid gap-1 text-xs text-muted-foreground">
            {details.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </span>
        )}
      </span>
      {selected && <Check aria-hidden className="absolute top-3 right-3 size-4" />}
    </button>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

/** H-pattern gear lever. */
function ManualIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <circle cx="6" cy="5" r="1.6" />
      <circle cx="12" cy="5" r="1.6" />
      <circle cx="18" cy="5" r="1.6" />
      <circle cx="6" cy="19" r="1.6" />
      <circle cx="12" cy="19" r="1.6" />
      <path d="M6 6.6v10.8M12 6.6v10.8M18 6.6V12H6" />
    </svg>
  );
}

/** Automatic selector "P R N D". */
function AutomaticIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
      <rect x="3.5" y="2.5" width="17" height="19" rx="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <text x="12" y="16" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="currentColor" fontFamily="system-ui, sans-serif">
        PRND
      </text>
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.2-.2-.5-.3Z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

function MessengerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
      <path d="M12 2C6.4 2 2 6.1 2 11.3c0 2.9 1.4 5.5 3.7 7.2V22l3.4-1.9c.9.3 1.9.4 2.9.4 5.6 0 10-4.1 10-9.3S17.6 2 12 2Zm1 12.4-2.5-2.7-5 2.7 5.5-5.8 2.6 2.7 4.9-2.7-5.5 5.8Z" />
    </svg>
  );
}
