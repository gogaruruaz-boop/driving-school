import { cn } from '@/lib/utils';

/**
 * Decorative outline of Poti Lighthouse, based on the photo published by IALA:
 * https://heritage.iala.int/lighthouses/poti-lighthouse/
 */
export function PotiLighthouse({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 280"
      className={cn('poti-lighthouse', className)}
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      <g className="lighthouse-band" fill="currentColor">
        <path d="M44.6 116Q60 119 75.4 116L76.7 144Q60 147 43.3 144Z" />
        <path d="M42 172Q60 176 78 172L79.3 200Q60 204 40.7 200Z" />
        <path d="M39.4 228Q60 232 80.6 228L81.7 253Q60 258 38.3 253Z" />
        <path d="M38 74Q60 79 82 74V80L78 85Q60 89 42 85L38 80Z" />
      </g>

      <g
        className="lighthouse-structure"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Gently tapered cast-iron cylinder and its low, round plinth. */}
        <path d="M46 86H74L82 262Q60 267 38 262Z" />
        <path d="M38 262L34 267Q60 274 86 267L82 262" />

        {/* Projecting gallery, with the curved rails of its circular balcony. */}
        <path d="M38 61Q60 66 82 61V77Q60 83 38 77Z" />
        <path d="M38 69Q60 75 82 69M45 63V79M53 65V81M60 66V82M67 65V81M75 63V79" />
        <path d="M38 80L42 85Q60 89 78 85L82 80" />

        {/* Glazed lantern and the rounded roof visible in the reference. */}
        <path d="M45 36Q60 40 75 36V61Q60 65 45 61Z" />
        <path d="M52 38V63M60 39V64M68 38V63" />
        <path d="M42 36C44 30 48 26 53 24Q60 19 67 24C72 26 76 30 78 36Q60 41 42 36Z" />
        <path d="M60 10V21" />

        {/* A small window in the central white section of the tower. */}
        <path d="M57 153H63V164H57ZM60 153V164M57 159H63" />
      </g>

      <path className="lighthouse-light" fill="currentColor" d="M57 44H63V57H57Z" />
    </svg>
  );
}
