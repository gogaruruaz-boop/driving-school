import { SERIES_1 } from '@/lib/chart-colors';

/** Horizontal bars with direct value labels. Server-compatible (no client JS), so it can take a formatter. */
export function BarList({ rows, format, empty }: { rows: { label: string; value: number; hint?: string }[]; format: (v: number) => string; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length || rows.every((r) => r.value === 0)) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.label} className="grid gap-1">
          <div className="flex justify-between gap-3 text-sm">
            <span className="truncate">{r.label}</span>
            <span className="font-medium tabular">{format(r.value)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-2">
            <div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: SERIES_1 }} />
          </div>
          {r.hint && <p className="text-xs text-muted-foreground">{r.hint}</p>}
        </li>
      ))}
    </ul>
  );
}
