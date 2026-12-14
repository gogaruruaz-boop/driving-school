'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Bell,
  CalendarClock,
  CalendarDays,
  Car,
  ChartColumn,
  Circle,
  FileText,
  Gift,
  GraduationCap,
  History,
  LayoutDashboard,
  ListChecks,
  Menu,
  Percent,
  Receipt,
  Route,
  Settings,
  Star,
  Timer,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { Link, usePathname } from '@/i18n/navigation';
import { Sheet } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { AdminNavItem } from '@/lib/admin-nav';

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Bell,
  CalendarClock,
  CalendarDays,
  Car,
  ChartColumn,
  FileText,
  Gift,
  GraduationCap,
  History,
  LayoutDashboard,
  ListChecks,
  Percent,
  Receipt,
  Route,
  Settings,
  Star,
  Timer,
  UserCheck,
  Users,
  Wallet,
};

function Icon({ name, className }: { name: string; className?: string }) {
  const C = ICONS[name] ?? Circle;
  return <C className={className} />;
}

function isActive(pathname: string, href: string) {
  return href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminSidebar({ groups }: { groups: { group: string; items: AdminNavItem[] }[] }) {
  const t = useTranslations('admin.nav');
  const pathname = usePathname();
  return (
    <nav aria-label={t('label')} className="grid gap-6">
      {groups.map((g) => (
        <div key={g.group}>
          <p className="mb-1.5 px-3 text-[11px] font-medium tracking-wide text-subtle-foreground uppercase [:lang(ka)_&]:normal-case">{t(`groups.${g.group}`)}</p>
          <ul className="grid gap-0.5">
            {g.items.map((i) => {
              const active = isActive(pathname, i.href);
              return (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn('flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors', active ? 'bg-surface font-medium text-foreground' : 'text-muted-foreground hover:bg-surface/70 hover:text-foreground')}
                  >
                    <Icon name={i.icon} className="size-4 shrink-0" />
                    {t(i.key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AdminMobileNav({ groups }: { groups: { group: string; items: AdminNavItem[] }[] }) {
  const t = useTranslations('admin.nav');
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const primary = groups.flatMap((g) => g.items).filter((i) => i.mobile).slice(0, 4);
  return (
    <>
      <nav aria-label={t('label')} className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="grid grid-cols-[repeat(5,minmax(0,1fr))]">
          {primary.map((i) => {
            const active = isActive(pathname, i.href);
            return (
              <li key={i.href}>
                <Link href={i.href} aria-current={active ? 'page' : undefined} className={cn('flex flex-col items-center gap-1 py-2.5 text-[10px] tracking-[-0.01em]', active ? 'text-foreground' : 'text-muted-foreground')}>
                  <Icon name={i.icon} className="size-5" />
                  <span className="max-w-full truncate px-0.5">{t.has(`mobile.${i.key}`) ? t(`mobile.${i.key}`) : t(i.key)}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => setOpen(true)} className="flex w-full flex-col items-center gap-1 py-2.5 text-[10px] tracking-[-0.01em] text-muted-foreground">
              <Menu className="size-5" />
              {t('more')}
            </button>
          </li>
        </ul>
      </nav>
      <Sheet open={open} onOpenChange={setOpen} title={t('more')} side="bottom">
        <div onClick={(e) => (e.target as HTMLElement).closest('a') && setOpen(false)}>
          <AdminSidebar groups={groups} />
        </div>
      </Sheet>
    </>
  );
}
