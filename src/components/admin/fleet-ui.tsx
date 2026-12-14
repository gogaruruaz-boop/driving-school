'use client';

import { useRef, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ArrowDown, ArrowUp, ImagePlus, Star, Trash2 } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ResourceForm } from './resource-manager';
import { resolveConditionReportAction, saveVehicleRelationsAction, uploadVehiclePhotosAction, vehiclePhotoAction } from '@/app/[locale]/admin/fleet/actions';
import type { ResourceDef } from '@/lib/resources';

function useToastRun() {
  const te = useTranslations('errors');
  const tc = useTranslations('common');
  const router = useRouter();
  const [pending, start] = useTransition();
  return {
    pending,
    run: (fn: () => Promise<{ ok: boolean; error?: string }>) =>
      start(async () => {
        const r = await fn();
        if (!r.ok) toast.error(te.has(r.error!) ? te(r.error!) : te('unexpected'));
        else {
          toast.success(tc('saved'));
          router.refresh();
        }
      }),
  };
}

export function InlineResourceForm({ resource, def, row, options }: { resource: string; def: ResourceDef; row: Record<string, unknown> & { id: string }; options: Record<string, { value: string; label: string }[]> }) {
  const [key, setKey] = useState(0);
  return <ResourceForm key={key} resource={resource} def={def} row={row} options={options} onDone={() => setKey((k) => k + 1)} />;
}

export function PhotoManager({ vehicleId, photos }: { vehicleId: string; photos: { id: string; url: string; isPrimary: boolean }[] }) {
  const t = useTranslations('admin.fleetPage');
  const tc = useTranslations('common');
  const input = useRef<HTMLInputElement>(null);
  const { pending, run } = useToastRun();
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((p, i) => (
          <figure key={p.id} className="relative overflow-hidden rounded-md border border-border">
            <img src={p.url} alt="" className="aspect-[4/3] w-full object-cover" />
            {p.isPrimary && (
              <Badge variant="dark" className="absolute top-2 left-2">
                {t('primary')}
              </Badge>
            )}
            <figcaption className="flex items-center justify-between gap-1 border-t border-border bg-background p-1">
              <span className="flex">
                <Button size="icon-sm" variant="ghost" disabled={pending || i === 0} aria-label={t('moveUp')} onClick={() => run(() => vehiclePhotoAction(p.id, 'up'))}>
                  <ArrowUp />
                </Button>
                <Button size="icon-sm" variant="ghost" disabled={pending || i === photos.length - 1} aria-label={t('moveDown')} onClick={() => run(() => vehiclePhotoAction(p.id, 'down'))}>
                  <ArrowDown />
                </Button>
              </span>
              <span className="flex">
                {!p.isPrimary && (
                  <Button size="icon-sm" variant="ghost" disabled={pending} aria-label={t('makePrimary')} onClick={() => run(() => vehiclePhotoAction(p.id, 'primary'))}>
                    <Star />
                  </Button>
                )}
                <Button size="icon-sm" variant="ghost" disabled={pending} aria-label={tc('delete')} onClick={() => confirm(t('deletePhotoConfirm')) && run(() => vehiclePhotoAction(p.id, 'delete'))}>
                  <Trash2 />
                </Button>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          run(async () => {
            const r = await uploadVehiclePhotosAction(vehicleId, fd);
            if (r.ok && input.current) input.current.value = '';
            return r;
          });
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <input ref={input} type="file" name="files" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-background file:px-3 file:py-1.5 file:text-sm" aria-label={t('uploadPhotos')} />
        <Button type="submit" size="sm" disabled={pending}>
          <ImagePlus />
          {t('uploadPhotos')}
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">{t('photoHint')}</p>
    </div>
  );
}

export function VehicleRelations({
  vehicleId,
  services,
  instructors,
  selectedServices,
  assigned,
}: {
  vehicleId: string;
  services: { id: string; label: string }[];
  instructors: { id: string; label: string }[];
  selectedServices: string[];
  assigned: { id: string; primary: boolean }[];
}) {
  const t = useTranslations('admin.fleetPage');
  const tc = useTranslations('common');
  const [svc, setSvc] = useState(selectedServices);
  const [ins, setIns] = useState(assigned);
  const { pending, run } = useToastRun();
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
        <p className="mb-2 text-sm font-medium">{t('instructors')}</p>
        <ul className="grid gap-1.5">
          {instructors.map((i) => {
            const a = ins.find((x) => x.id === i.id);
            return (
              <li key={i.id} className="flex items-center gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="size-4 accent-[var(--brand)]" checked={!!a} onChange={(e) => setIns(e.target.checked ? [...ins, { id: i.id, primary: false }] : ins.filter((x) => x.id !== i.id))} />
                  {i.label}
                </label>
                {a && (
                  <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <input type="checkbox" className="size-3.5" checked={a.primary} onChange={(e) => setIns(ins.map((x) => (x.id === i.id ? { ...x, primary: e.target.checked } : x)))} />
                    {t('primaryCar')}
                  </label>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <Button size="sm" className="w-fit" disabled={pending} onClick={() => run(() => saveVehicleRelationsAction(vehicleId, { serviceIds: svc, instructors: ins }))}>
        {tc('save')}
      </Button>
    </div>
  );
}

export function ResolveReport({ reportId }: { reportId: string }) {
  const t = useTranslations('admin.fleetPage');
  const [note, setNote] = useState('');
  const { pending, run } = useToastRun();
  return (
    <div className="mt-2 flex gap-2">
      <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('resolutionNote')} className="h-8 text-sm" aria-label={t('resolutionNote')} />
      <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => resolveConditionReportAction(reportId, note))}>
        {t('resolve')}
      </Button>
    </div>
  );
}
