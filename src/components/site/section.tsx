import * as React from 'react';
import { cn } from '@/lib/utils';

export function Section({ id, className, children, tone = 'plain' }: { id?: string; className?: string; children: React.ReactNode; tone?: 'plain' | 'surface' }) {
  return (
    <section id={id} className={cn('py-16 sm:py-20', tone === 'surface' && 'bg-surface', className)}>
      <div className="container-page">{children}</div>
    </section>
  );
}

export function SectionHeader({ eyebrow, title, description, action, className }: { eyebrow?: React.ReactNode; title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h2 className="text-[26px] leading-tight font-semibold sm:text-[32px]">{title}</h2>
        {description && <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function PageHero({ eyebrow, title, description, children }: { eyebrow?: React.ReactNode; title: React.ReactNode; description?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="border-b border-border bg-surface">
      <div className="container-page py-12 sm:py-16">
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h1 className="max-w-3xl text-[26px] leading-[1.15] font-semibold [overflow-wrap:break-word] min-[375px]:text-[30px] sm:text-[40px]">{title}</h1>
        {description && <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-muted-foreground">{description}</p>}
        {children}
      </div>
    </div>
  );
}
