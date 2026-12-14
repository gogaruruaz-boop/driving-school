'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

/** Accessible segmented control (radio group semantics). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  name,
  className,
  size = 'md',
  ariaLabel,
}: {
  value: T | null;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; hint?: React.ReactNode; disabled?: boolean }[];
  name: string;
  className?: string;
  size?: 'md' | 'lg';
  ariaLabel?: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn('grid gap-2', className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const checked = value === o.value;
        return (
          <label
            key={o.value}
            className={cn(
              'relative flex cursor-pointer flex-col items-start justify-center rounded-md border px-3.5 text-left transition-[border-color,background-color,box-shadow] duration-150',
              size === 'lg' ? 'min-h-16 py-3' : 'min-h-11 py-2',
              checked ? 'border-foreground bg-background shadow-[inset_0_0_0_1px_var(--foreground)]' : 'border-border bg-background hover:border-border-strong',
              o.disabled && 'cursor-not-allowed opacity-50',
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={checked}
              disabled={o.disabled}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            <span className="text-sm font-medium">{o.label}</span>
            {o.hint && <span className="mt-0.5 text-xs text-muted-foreground">{o.hint}</span>}
          </label>
        );
      })}
    </div>
  );
}
