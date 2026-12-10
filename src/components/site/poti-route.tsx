import { cn } from '@/lib/utils';

/**
 * Hand-drawn decorative contour based on Poti B/BE route 1, page 20 of the
 * Service Agency's route annex published 28 July 2026. Rotated for composition.
 * Source and limitations: docs/POTI_GRAPHICS.md. This is not a navigation map.
 */
const route = 'M276 382L277 347L261 296L201 235L204 224L769 0L963 22L980 17L1000 35L834 255L817 245L804 242L790 245L781 249L771 261L769 273L776 282L786 287L698 419L602 366L627 319L455 347L360 365Z M276 382L5 454L0 442';

export function PotiRoute({ className }: { className?: string }) {
  return (
    <svg className={cn('poti-route', className)} viewBox="-28 -28 511 1056" fill="none" aria-hidden="true" focusable="false">
      <g transform="translate(455 0) rotate(90)">
        <path className="poti-route-road" d={route} />
        <path className="poti-route-marking" d={route} />
      </g>
    </svg>
  );
}
