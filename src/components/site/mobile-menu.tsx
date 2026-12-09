'use client';

import { useState } from 'react';
import { Menu } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Sheet } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export function MobileMenu({
  items,
  labels,
}: {
  items: { href: string; label: string }[];
  labels: { menu: string; close: string };
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="icon" className="size-11 lg:hidden" aria-label={labels.menu} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Menu className="size-5" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title={labels.menu} closeLabel={labels.close}>
        <nav aria-label={labels.menu}>
          <ul className="grid gap-0.5">
            {items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} onClick={() => setOpen(false)} className="block rounded-md px-3 py-3 text-[15px] hover:bg-surface">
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
