'use client';

import { useState } from 'react';
import { Menu } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Sheet } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from './language-switcher';

export function MobileMenu({
  items,
  extra,
  account,
  labels,
}: {
  items: { href: string; label: string }[];
  extra: { href: string; label: string }[];
  account: { href: string; label: string };
  labels: { menu: string; close: string; language: string };
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="icon" className="lg:hidden" aria-label={labels.menu} onClick={() => setOpen(true)}>
        <Menu className="size-5" />
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title={labels.menu} closeLabel={labels.close}>
        <nav className="grid gap-0.5" onClick={(e) => (e.target as HTMLElement).closest('a') && setOpen(false)}>
          {[...items, ...extra].map((i) => (
            <Link key={i.href} href={i.href} className="rounded-md px-3 py-2.5 text-[15px] hover:bg-surface">
              {i.label}
            </Link>
          ))}
          <div className="my-3 h-px bg-border" />
          <Link href={account.href} className="rounded-md px-3 py-2.5 text-[15px] font-medium hover:bg-surface">
            {account.label}
          </Link>
        </nav>
        <p className="mt-6 mb-2 px-3 text-xs text-muted-foreground">{labels.language}</p>
        <LanguageSwitcher variant="list" />
      </Sheet>
    </>
  );
}
