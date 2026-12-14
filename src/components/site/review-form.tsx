'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Field, Input, Textarea } from '@/components/ui/input';
import { submitReviewAction } from '@/app/[locale]/(site)/review/actions';
import { cn } from '@/lib/utils';

function RatingInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="flex gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((i) => (
          <label key={i} className="cursor-pointer p-0.5">
            <input type="radio" className="sr-only" name={label} checked={value === i} onChange={() => onChange(i)} />
            <Star className={cn('size-7 transition-colors', i <= value ? 'fill-foreground text-foreground' : 'text-border-strong hover:text-muted-foreground')} aria-hidden />
            <span className="sr-only">{i}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ReviewForm({ bookingId, token, defaultName }: { bookingId: string; token?: string; defaultName: string }) {
  const t = useTranslations('reviews');
  const te = useTranslations('errors');
  const [r, setR] = useState({ instructor: 0, cleanliness: 0, overall: 0, comment: '', displayName: defaultName });
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (done) return <Alert variant="success" title={t('thanksTitle')}>{t('thanksText')}</Alert>;
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await submitReviewAction({ bookingId, token, ...r });
          if (!res.ok) return setError(res.error === 'review_exists' ? t('alreadyReviewed') : res.error === 'review_not_eligible' ? t('notEligible') : te.has(res.error) ? te(res.error) : te('unexpected'));
          setDone(true);
        });
      }}
    >
      {error && <Alert variant="danger">{error}</Alert>}
      <RatingInput label={t('instructorRating')} value={r.instructor} onChange={(v) => setR({ ...r, instructor: v })} />
      <RatingInput label={t('cleanlinessRating')} value={r.cleanliness} onChange={(v) => setR({ ...r, cleanliness: v })} />
      <RatingInput label={t('overallRating')} value={r.overall} onChange={(v) => setR({ ...r, overall: v })} />
      <Field label={t('comment')} htmlFor="rv-c">
        <Textarea id="rv-c" value={r.comment} onChange={(e) => setR({ ...r, comment: e.target.value })} placeholder={t('commentPlaceholder')} rows={4} maxLength={2000} />
      </Field>
      <Field label={t('displayName')} htmlFor="rv-n">
        <Input id="rv-n" value={r.displayName} onChange={(e) => setR({ ...r, displayName: e.target.value })} maxLength={60} />
      </Field>
      <Button type="submit" variant="brand" disabled={pending || !r.instructor || !r.cleanliness || !r.overall}>
        {t('submit')}
      </Button>
    </form>
  );
}
