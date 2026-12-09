import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { VehicleRender } from './vehicle-render';
import { cn } from '@/lib/utils';
import { t18n } from '@/lib/i18n-text';
import { stockPhotoFor } from '@/lib/stock-photos';
import type { PublicVehicle } from '@/server/catalog';
import type { Locale } from '@/lib/locales';

/**
 * Primary vehicle photo. Until the owner uploads photographs, a freely licensed photo of the same model is shown
 * (labelled "model photo"), or the studio render when there is none.
 */
export function VehicleMedia({ vehicle, locale, className, priority, sizes = '(min-width: 1024px) 33vw, 100vw' }: { vehicle: PublicVehicle; locale: Locale; className?: string; priority?: boolean; sizes?: string }) {
  const t = useTranslations('vehicles');
  const photo = vehicle.photos[0];
  const stock = photo ? null : stockPhotoFor(vehicle.brand, vehicle.model);
  const label = `${vehicle.brand} ${vehicle.model}${vehicle.year ? ` ${vehicle.year}` : ''}`;
  return (
    <div className={cn('relative overflow-hidden bg-[linear-gradient(180deg,#f7f7f5_0%,#ececea_100%)]', className)}>
      {photo ? (
        <Image src={photo.url} alt={t18n(photo.alt, locale) || label} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : stock ? (
        <>
          <Image src={stock.src} alt={`${vehicle.brand} ${vehicle.model} — ${t('modelPhoto')}`} fill sizes={sizes} priority={priority} className="object-cover" />
          <span className="absolute bottom-2 left-2 rounded bg-black/55 px-1.5 py-0.5 text-[11px] text-white">{t('modelPhoto')}</span>
        </>
      ) : (
        <>
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(180deg,transparent,rgb(0_0_0/0.035))]" />
          <VehicleRender shape={vehicle.renderShape} color={vehicle.colorHex} title={label} className="absolute inset-x-[6%] bottom-[8%] h-[78%] w-[88%]" />
        </>
      )}
    </div>
  );
}
