'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import jsQR from 'jsqr';
import { Camera, UserCheck } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/alert';
import { checkinAction } from '@/app/[locale]/checkin/[token]/actions';

/** Extracts the check-in token from a scanned URL. Only our own /checkin/<token> paths are accepted. */
function tokenFrom(text: string): string | null {
  try {
    const url = new URL(text);
    const m = url.pathname.match(/^\/(?:ka|en|ru)\/checkin\/([^/?#]+)$/);
    return m ? decodeURIComponent(m[1]) : null;
  } catch {
    return null;
  }
}

export function QrScanner() {
  const t = useTranslations('instructorPortal.scan');
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'idle' | 'scanning' | 'denied' | 'unsupported'>('idle');
  const [manual, setManual] = useState('');
  const [bad, setBad] = useState(false);

  useEffect(() => {
    if (state !== 'scanning') return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      } catch {
        setState('denied');
        return;
      }
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => undefined);
      const tick = () => {
        if (stopped) return;
        const c = canvas.current;
        if (c && v.readyState === v.HAVE_ENOUGH_DATA) {
          c.width = v.videoWidth;
          c.height = v.videoHeight;
          const ctx = c.getContext('2d', { willReadFrequently: true })!;
          ctx.drawImage(v, 0, 0, c.width, c.height);
          const img = ctx.getImageData(0, 0, c.width, c.height);
          const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
          if (code?.data) {
            const token = tokenFrom(code.data);
            if (token) {
              stopped = true;
              router.push(`/checkin/${encodeURIComponent(token)}`);
              return;
            }
            setBad(true);
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, [state, router]);

  return (
    <div className="grid gap-5">
      {state === 'scanning' ? (
        <div className="relative overflow-hidden rounded-lg border border-border bg-black">
          <video ref={video} playsInline muted className="aspect-square w-full object-cover" aria-label={t('camera')} />
          <div aria-hidden className="pointer-events-none absolute inset-[18%] rounded-lg border-2 border-white/80" />
          <canvas ref={canvas} className="hidden" />
        </div>
      ) : (
        <Button
          variant="brand"
          size="lg"
          onClick={() => {
            if (!navigator.mediaDevices?.getUserMedia) return setState('unsupported');
            setState('scanning');
          }}
        >
          <Camera />
          {t('start')}
        </Button>
      )}
      {state === 'denied' && <Alert variant="warning">{t('denied')}</Alert>}
      {state === 'unsupported' && <Alert variant="warning">{t('unsupported')}</Alert>}
      {bad && <Alert variant="warning">{t('notOurs')}</Alert>}
      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const v = manual.trim().toUpperCase();
          if (/^DS-[A-Z0-9]{6}$/.test(v)) router.push(`/checkin/${v}`);
          else toast.error(t('badReference'));
        }}
      >
        <label htmlFor="ref" className="text-sm font-medium">
          {t('manual')}
        </label>
        <div className="flex gap-2">
          <Input id="ref" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="DS-XXXXXX" className="max-w-48 font-mono" autoCapitalize="characters" />
          <Button type="submit" variant="outline">
            {t('find')}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function CheckinButton({ token }: { token: string }) {
  const t = useTranslations('instructorPortal.checkin');
  const te = useTranslations('errors');
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="brand"
      size="lg"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await checkinAction(token);
          if (!r.ok) return void toast.error(te.has(r.error) ? te(r.error) : te('unexpected'));
          toast.success(t('done'));
          router.refresh();
        })
      }
    >
      <UserCheck />
      {t('confirm')}
    </Button>
  );
}
