import * as React from 'react';

/**
 * Studio-style side-profile rendering used as a placeholder until the owner uploads real photographs
 * of the school's own vehicles (Admin → Fleet → Photos). Tinted with the vehicle's configured colour.
 */

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(hex: string, target: [number, number, number], amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const m = (a: number, t: number) => Math.round(a + (t - a) * amount);
  return `rgb(${m(r, target[0])}, ${m(g, target[1])}, ${m(b, target[2])})`;
}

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

function Wheel({ cx, cy, rim }: { cx: number; cy: number; rim: string }) {
  const spokes = Array.from({ length: 5 }, (_, i) => (i * 72 * Math.PI) / 180);
  const p = (a: number, r: number) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
  return (
    <g>
      <circle cx={cx} cy={cy} r={60} fill="#151618" />
      <circle cx={cx} cy={cy} r={57} fill="none" stroke="#2c2e31" strokeWidth={2.5} />
      <circle cx={cx} cy={cy} r={43} fill={`url(#${rim})`} />
      <circle cx={cx} cy={cy} r={37} fill="#26282b" />
      {spokes.map((a, i) => (
        <path key={i} d={`M${p(a - 0.2, 9)} L${p(a - 0.11, 40)} L${p(a + 0.11, 40)} L${p(a + 0.2, 9)} Z`} fill={`url(#${rim})`} />
      ))}
      <circle cx={cx} cy={cy} r={10} fill="#cfd1d4" stroke="#7d8086" strokeWidth={1.5} />
    </g>
  );
}

export function VehicleRender({
  shape = 'sedan',
  color = '#d8dadd',
  title,
  className,
}: {
  shape?: 'sedan' | 'liftback' | 'hatchback';
  color?: string | null;
  title?: string;
  className?: string;
}) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const base = /^#[0-9a-f]{6}$/i.test(color ?? '') ? color! : '#d8dadd';
  const light = mix(base, [255, 255, 255], 0.38);
  const dark = mix(base, [0, 0, 0], 0.42);
  const mid = mix(base, [255, 255, 255], 0.08);
  return (
    <svg viewBox="40 90 920 290" className={className} role="img" aria-label={title} preserveAspectRatio="xMidYMid meet">
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={`body${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.38" stopColor={mid} />
          <stop offset="0.62" stopColor={base} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`sheen${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.05" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`glass${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a4452" />
          <stop offset="1" stopColor="#151a21" />
        </linearGradient>
        <linearGradient id={`reflect${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.25" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.42" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`shadow${uid}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.34" />
          <stop offset="0.6" stopColor="#000" stopOpacity="0.12" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`rim${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef0f2" />
          <stop offset="0.5" stopColor="#b9bcc1" />
          <stop offset="1" stopColor="#7f838a" />
        </linearGradient>
        <clipPath id={`well${uid}`}>
          <rect x="0" y="0" width="1000" height="337" />
        </clipPath>
        <linearGradient id={`head${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c9ced6" />
        </linearGradient>
        <linearGradient id={`tail${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7a0f12" />
          <stop offset="1" stopColor="#d23a35" />
        </linearGradient>
      </defs>

      <ellipse cx="500" cy="372" rx="460" ry="22" fill={`url(#shadow${uid})`} />
      <ellipse cx="248" cy="371" rx="74" ry="7" fill="#000" opacity="0.3" />
      <ellipse cx="726" cy="371" rx="74" ry="7" fill="#000" opacity="0.3" />

      {/* wheel wells */}
      <g clipPath={`url(#well${uid})`} fill="#1d1e21">
        <circle cx="248" cy="312" r="71" />
        <circle cx="726" cy="312" r="71" />
      </g>

      {/* body */}
      <path d={BODY[shape]} fill={`url(#body${uid})`} />
      <path d={BODY[shape]} fill={`url(#sheen${uid})`} />
      <path d={BODY[shape]} fill="none" stroke={dark} strokeOpacity="0.35" strokeWidth="1.2" />

      {/* glasshouse */}
      <path d={GLASS[shape]} fill={`url(#glass${uid})`} />
      <path d={GLASS[shape]} fill={`url(#reflect${uid})`} />
      <rect x="591" y="151" width="10" height="70" fill="#101317" />
      <path d="M410 223 L812 209" stroke={dark} strokeOpacity="0.45" strokeWidth="1.5" />

      {/* shoulder line, doors, handles */}
      <path d="M170 252 C330 238 600 230 900 222" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" />
      <path d="M176 258 C330 244 600 236 900 228" fill="none" stroke={dark} strokeOpacity="0.25" strokeWidth="1.5" />
      <path d="M406 224 C398 262 398 300 406 334" fill="none" stroke={dark} strokeOpacity="0.4" strokeWidth="1.2" />
      <path d="M596 218 L596 336" fill="none" stroke={dark} strokeOpacity="0.4" strokeWidth="1.2" />
      <path d="M786 210 C796 250 794 300 786 332" fill="none" stroke={dark} strokeOpacity="0.4" strokeWidth="1.2" />
      <rect x="540" y="242" width="30" height="6" rx="3" fill={dark} fillOpacity="0.5" />
      <rect x="732" y="238" width="30" height="6" rx="3" fill={dark} fillOpacity="0.5" />

      {/* mirror */}
      <path d="M414 222 C406 210 414 203 428 203 L442 205 C448 209 448 218 442 222 Z" fill={`url(#body${uid})`} stroke={dark} strokeOpacity="0.4" />

      {/* lights and grille */}
      <path d="M92 266 C104 256 130 250 168 248 L176 252 C172 262 160 268 140 270 L96 274 Z" fill={`url(#head${uid})`} stroke="#9aa1ab" strokeWidth="1" />
      <path d="M84 290 L104 288 L104 306 L86 308 Z" fill="#1c1f24" opacity="0.85" />
      <path d="M878 216 C896 216 910 222 916 232 L916 246 C900 244 884 240 874 234 Z" fill={`url(#tail${uid})`} />

      <Wheel cx={248} cy={312} rim={`rim${uid}`} />
      <Wheel cx={726} cy={312} rim={`rim${uid}`} />
    </svg>
  );
}
