'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Eye } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Textarea } from '@/components/ui/input';
import { publishContentAction, publishLegalAction, saveContentDraftAction, saveLegalDraftAction, setPreviewAction } from '@/app/[locale]/admin/content/actions';

type T3 = { ka: string; en: string; ru: string };

export function DraftEditor({ kind, docKey, label, published, draft, multiline, previewPath }: { kind: 'content' | 'legal'; docKey: string; label: string; published: T3; draft: T3 | null; multiline?: boolean; previewPath: string }) {
  const t = useTranslations('admin.contentPage');
  const te = useTranslations('errors');
  const router = useRouter();
  const [value, setValue] = useState<T3>(draft ?? published);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(value) !== JSON.stringify(draft ?? published);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(te.has(r.error!) ? te(r.error!) : te('unexpected'));
      toast.success(msg);
      router.refresh();
    });
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">{label}</p>
        {draft ? <Badge variant="warning">{t('hasDraft')}</Badge> : <Badge variant="success">{t('published')}</Badge>}
      </div>
      {(['ka', 'en', 'ru'] as const).map((l) => (
        <div key={l} className="flex items-start gap-2">
          <span className="mt-2.5 w-7 shrink-0 text-[11px] font-medium text-muted-foreground uppercase">{l}</span>
          {multiline ? (
            <Textarea value={value[l]} onChange={(e) => setValue({ ...value, [l]: e.target.value })} rows={kind === 'legal' ? 14 : 5} lang={l} className="font-mono text-[13px]" aria-label={`${label} (${l})`} />
          ) : (
            <Input value={value[l]} onChange={(e) => setValue({ ...value, [l]: e.target.value })} lang={l} aria-label={`${label} (${l})`} />
          )}
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={pending || !dirty} onClick={() => run(() => (kind === 'content' ? saveContentDraftAction(docKey, value) : saveLegalDraftAction(docKey, value)), t('draftSaved'))}>
          {t('saveDraft')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() =>
            start(async () => {
              await setPreviewAction(true);
              window.open(previewPath, '_blank', 'noopener');
            })
          }
        >
          <Eye />
          {t('preview')}
        </Button>
        <Button size="sm" disabled={pending || (!draft && !dirty)} onClick={() => run(async () => {
          if (dirty) {
            const s = kind === 'content' ? await saveContentDraftAction(docKey, value) : await saveLegalDraftAction(docKey, value);
            if (!s.ok) return s;
          }
          return kind === 'content' ? publishContentAction(docKey) : publishLegalAction(docKey);
        }, t('publishedToast'))}>
          {t('publish')}
        </Button>
      </div>
    </div>
  );
}

export function ExitPreview() {
  const t = useTranslations('admin.contentPage');
  const router = useRouter();
  return (
    <Button
      size="sm"
      variant="outline"
      onClick={async () => {
        await setPreviewAction(false);
        router.refresh();
      }}
    >
      {t('exitPreview')}
    </Button>
  );
}
