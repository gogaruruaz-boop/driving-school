'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Select } from '@/components/ui/input';
import { AvailabilityCalendar } from './availability-calendar';
import { toLocalDate, toLocalTime } from '@/lib/time';

/** Vehicle-specific availability calendar; choosing a time continues in the booking flow. */
export function VehicleAvailability({ vehicleId, transmission, services }: { vehicleId: string; transmission: 'manual' | 'automatic'; services: { id: string; name: string; durations: number[] }[] }) {
  const t = useTranslations('vehicles');
  const tc = useTranslations('common');
  const router = useRouter();
  const [serviceId, setServiceId] = useState(services[0]?.id);
  const service = services.find((s) => s.id === serviceId)!;
  const [duration, setDuration] = useState(service.durations[0]);
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          aria-label={t('lessonType')}
          value={serviceId}
          onChange={(e) => {
            setServiceId(e.target.value);
            setDuration(services.find((s) => s.id === e.target.value)!.durations[0]);
          }}
        >
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Select aria-label={t('duration')} value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
          {service.durations.map((d) => (
            <option key={d} value={d}>
              {d} {tc('min')}
            </option>
          ))}
        </Select>
      </div>
      <AvailabilityCalendar
        query={{ service: serviceId, transmission, duration, vehicle: vehicleId }}
        onSelect={(slot) => {
          const s = Date.parse(slot.start);
          router.push(`/booking?vehicle=${vehicleId}&transmission=${transmission}&service=${serviceId}&duration=${duration}&date=${toLocalDate(s)}&time=${toLocalTime(s)}`);
        }}
      />
    </div>
  );
}
