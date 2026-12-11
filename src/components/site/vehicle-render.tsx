import * as React from 'react';

/**
 * Flat side-profile rendering used as a placeholder until the owner uploads real photographs
 * of the school's own vehicles (Admin → Fleet → Photos). Tinted with the vehicle's configured colour.
 */

const BODY = {
  sedan:
    'M100 338 L86 322 C78 304 79 284 90 270 C100 258 128 250 170 246 L338 232 C352 230 362 228 376 224 C404 202 444 160 486 143 C562 131 640 131 700 141 C742 155 780 183 806 203 C842 207 880 208 902 214 C914 230 920 250 919 272 L916 318 C913 333 905 338 894 338 L794 338 A72 72 0 1 0 658 338 L316 338 A72 72 0 1 0 180 338 Z',
  liftback:
    'M100 338 L86 322 C78 304 79 284 90 270 C100 258 128 250 170 246 L338 232 C352 230 362 228 376 224 C404 202 444 160 486 143 C562 131 640 131 696 141 C752 159 806 187 846 203 C870 207 890 209 904 215 C915 230 920 250 919 272 L916 318 C913 333 905 338 894 338 L794 338 A72 72 0 1 0 658 338 L316 338 A72 72 0 1 0 180 338 Z',
  hatchback:
    'M100 338 L86 322 C78 304 79 284 90 270 C100 258 128 250 170 246 L338 232 C352 230 362 228 376 224 C404 202 444 160 486 143 C562 131 660 131 740 139 C790 149 836 178 868 206 C890 218 912 234 918 262 L916 318 C913 333 905 338 894 338 L794 338 A72 72 0 1 0 658 338 L316 338 A72 72 0 1 0 180 338 Z',
};

const GLASS = {
  sedan: 'M410 221 C436 191 468 160 500 153 L682 151 C716 159 746 181 770 207 L770 211 L410 223 Z',
  liftback: 'M410 221 C436 191 468 160 500 153 L682 151 C726 163 772 187 810 206 L810 210 L410 223 Z',
  hatchback: 'M410 221 C436 191 468 160 500 153 L724 149 C770 159 806 181 834 205 L834 209 L410 223 Z',
};

function Wheel({ cx, cy }: { cx: number; cy: number }) {
  const spokes = Array.from({ length: 5 }, (_, i) => (i * 72 * Math.PI) / 180);
  const p = (a: number, r: number) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
  return (
    <g>
      <circle cx={cx} cy={cy} r={60} fill="var(--graphite)" />
      <circle cx={cx} cy={cy} r={57} fill="none" stroke="var(--border-strong)" strokeWidth={2.5} />
      <circle cx={cx} cy={cy} r={43} fill="var(--surface-2)" />
      <circle cx={cx} cy={cy} r={37} fill="var(--graphite)" />
      {spokes.map((a, i) => (
        <path key={i} d={`M${p(a - 0.2, 9)} L${p(a - 0.11, 40)} L${p(a + 0.11, 40)} L${p(a + 0.2, 9)} Z`} fill="var(--surface-2)" />
      ))}
      <circle cx={cx} cy={cy} r={10} fill="var(--surface)" stroke="var(--border-strong)" strokeWidth={1.5} />
    </g>
  );
}

export function VehicleRender({
  shape = 'sedan',
  color,
  title,
  className,
}: {
  shape?: 'sedan' | 'liftback' | 'hatchback';
  color?: string | null;
  title?: string;
  className?: string;
}) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const base = typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color : 'var(--surface-2)';
  return (
    <svg viewBox="40 90 920 290" className={className} role="img" aria-label={title} preserveAspectRatio="xMidYMid meet">
      {title && <title>{title}</title>}
      <defs>
        <clipPath id={`well${uid}`}>
          <rect x="0" y="0" width="1000" height="337" />
        </clipPath>
      </defs>

      <ellipse cx="248" cy="371" rx="74" ry="7" fill="var(--foreground)" opacity="0.15" />
      <ellipse cx="726" cy="371" rx="74" ry="7" fill="var(--foreground)" opacity="0.15" />

      {/* wheel wells */}
      <g clipPath={`url(#well${uid})`} fill="var(--graphite)">
        <circle cx="248" cy="312" r="71" />
        <circle cx="726" cy="312" r="71" />
      </g>

      {/* body */}
      <path d={BODY[shape]} fill={base} stroke="var(--border-strong)" strokeWidth="1.2" />

      {/* glasshouse */}
      <path d={GLASS[shape]} fill="var(--graphite)" />
      <rect x="591" y="151" width="10" height="70" fill="var(--foreground)" />
      <path d="M410 223 L812 209" stroke="var(--border-strong)" strokeWidth="1.5" />

      {/* shoulder line, doors, handles */}
      <path d="M176 258 C330 244 600 236 900 228" fill="none" stroke="var(--border-strong)" strokeOpacity="0.55" strokeWidth="1.5" />
      <path d="M406 224 C398 262 398 300 406 334" fill="none" stroke="var(--border-strong)" strokeOpacity="0.7" strokeWidth="1.2" />
      <path d="M596 218 L596 336" fill="none" stroke="var(--border-strong)" strokeOpacity="0.7" strokeWidth="1.2" />
      <path d="M786 210 C796 250 794 300 786 332" fill="none" stroke="var(--border-strong)" strokeOpacity="0.7" strokeWidth="1.2" />
      <rect x="540" y="242" width="30" height="6" rx="3" fill="var(--foreground)" fillOpacity="0.5" />
      <rect x="732" y="238" width="30" height="6" rx="3" fill="var(--foreground)" fillOpacity="0.5" />

      {/* mirror */}
      <path d="M414 222 C406 210 414 203 428 203 L442 205 C448 209 448 218 442 222 Z" fill={base} stroke="var(--border-strong)" />

      {/* lights and grille */}
      <path d="M92 266 C104 256 130 250 168 248 L176 252 C172 262 160 268 140 270 L96 274 Z" fill="var(--background)" stroke="var(--border-strong)" strokeWidth="1" />
      <path d="M84 290 L104 288 L104 306 L86 308 Z" fill="var(--graphite)" />
      <path d="M878 216 C896 216 910 222 916 232 L916 246 C900 244 884 240 874 234 Z" fill="var(--danger)" />

      <Wheel cx={248} cy={312} />
      <Wheel cx={726} cy={312} />
    </svg>
  );
}
