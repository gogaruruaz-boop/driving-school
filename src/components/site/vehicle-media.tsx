import Image from 'next/image';
import { VehicleRender } from './vehicle-render';
import { cn } from '@/lib/utils';
import { t18n } from '@/lib/i18n-text';
import type { PublicVehicle } from '@/server/catalog';
import type { Locale } from '@/lib/locales';

/** Primary vehicle photo, or the studio render until the owner uploads photographs. */
export function VehicleMedia({ vehicle, locale, className, priority, sizes = '(min-width: 1024px) 33vw, 100vw' }: { vehicle: PublicVehicle; locale: Locale; className?: string; priority?: boolean; sizes?: string }) {
  const photo = vehicle.photos[0];
  const label = `${vehicle.brand} ${vehicle.model}${vehicle.year ? ` ${vehicle.year}` : ''}`;
  return (
    <div className={cn('relative overflow-hidden bg-[linear-gradient(180deg,#f7f7f5_0%,#ececea_100%)]', className)}>
      {photo ? (
        <Image src={photo.url} alt={t18n(photo.alt, locale) || label} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <>
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(180deg,transparent,rgb(0_0_0/0.035))]" />
          <VehicleRender shape={vehicle.renderShape} color={vehicle.colorHex} title={label} className="absolute inset-x-[6%] bottom-[8%] h-[78%] w-[88%]" />
        </>
      )}
    </div>
  );
}
