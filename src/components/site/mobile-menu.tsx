'use client';

import { useState } from 'react';
import { Menu } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Sheet } from '@/components/ui/dialog';

export function MobileMenu({
  items,
  labels,
  className,
}: {
  items: { href: string; label: string }[];
  labels: { menu: string; close: string };
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="grid size-11 place-items-center text-foreground transition-colors hover:text-muted-foreground lg:hidden" aria-label={labels.menu} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Menu className="size-5" strokeWidth={1.6} />
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={labels.menu} closeLabel={labels.close} className={className}>
        <nav aria-label={labels.menu}>
          <ul className="divide-y divide-border">
            {items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center py-3 text-base transition-colors hover:text-muted-foreground">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Sheet>
    </>
  );
}
