import type { Permission } from './permissions';

export interface AdminNavItem {
  href: string;
  key: string;
  icon: string;
  perm: Permission;
  mobile?: boolean;
}

export const ADMIN_NAV: { group: string; items: AdminNavItem[] }[] = [
  { group: 'overview', items: [{ href: '/admin', key: 'dashboard', icon: 'LayoutDashboard', perm: 'dashboard.view', mobile: true }] },
  {
    group: 'operations',
    items: [
      { href: '/admin/calendar', key: 'calendar', icon: 'CalendarDays', perm: 'calendar.view', mobile: true },
      { href: '/admin/bookings', key: 'bookings', icon: 'ListChecks', perm: 'bookings.view', mobile: true },
      { href: '/admin/customers', key: 'customers', icon: 'Users', perm: 'customers.view', mobile: true },
      { href: '/admin/waitlist', key: 'waitlist', icon: 'Timer', perm: 'waitlist.manage' },
      { href: '/admin/reviews', key: 'reviews', icon: 'Star', perm: 'reviews.moderate' },
    ],
  },
  {
    group: 'resources',
    items: [
      { href: '/admin/fleet', key: 'fleet', icon: 'Car', perm: 'fleet.view' },
      { href: '/admin/instructors', key: 'instructors', icon: 'GraduationCap', perm: 'instructors.view' },
      { href: '/admin/schedules', key: 'schedules', icon: 'CalendarClock', perm: 'calendar.manage' },
      { href: '/admin/services', key: 'services', icon: 'Route', perm: 'services.manage' },
    ],
  },
  {
    group: 'finance',
    items: [
      { href: '/admin/payments', key: 'payments', icon: 'Wallet', perm: 'payments.view' },
      { href: '/admin/finance', key: 'finance', icon: 'ChartColumn', perm: 'finance.view' },
      { href: '/admin/expenses', key: 'expenses', icon: 'Receipt', perm: 'finance.view' },
    ],
  },
  {
    group: 'marketing',
    items: [
      { href: '/admin/packages', key: 'packages', icon: 'Gift', perm: 'services.manage' },
      { href: '/admin/marketing', key: 'marketing', icon: 'Percent', perm: 'marketing.manage' },
    ],
  },
  {
    group: 'system',
    items: [
      { href: '/admin/content', key: 'content', icon: 'FileText', perm: 'content.manage' },
      { href: '/admin/notifications', key: 'notifications', icon: 'Bell', perm: 'notifications.manage' },
      { href: '/admin/users', key: 'users', icon: 'UserCheck', perm: 'users.manage' },
      { href: '/admin/settings', key: 'settings', icon: 'Settings', perm: 'settings.manage' },
      { href: '/admin/audit', key: 'audit', icon: 'History', perm: 'audit.view' },
    ],
  },
];

export const ADMIN_ENTRY_PERMISSIONS: Permission[] = [...new Set(ADMIN_NAV.flatMap((g) => g.items.map((i) => i.perm)))];
