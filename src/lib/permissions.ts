/** Permission catalog and default role matrix. Seeded into roles/permissions/role_permissions. */
export const PERMISSIONS = [
  'dashboard.view',
  'bookings.view',
  'bookings.manage',
  'calendar.view',
  'calendar.manage',
  'customers.view',
  'customers.manage',
  'customers.notes',
  'customers.export',
  'customers.delete',
  'payments.view',
  'payments.record',
  'payments.refund',
  'finance.view',
  'finance.manage',
  'reports.export',
  'fleet.view',
  'fleet.manage',
  'instructors.view',
  'instructors.manage',
  'services.manage',
  'marketing.manage',
  'reviews.moderate',
  'waitlist.manage',
  'notifications.manage',
  'content.manage',
  'settings.manage',
  'users.manage',
  'audit.view',
  'checkin.perform',
  'instructor.portal',
  'instructor.availability',
  'student.portal',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = ['owner', 'admin', 'receptionist', 'instructor', 'accountant', 'student'] as const;
export type RoleKey = (typeof ROLES)[number];
export const STAFF_ROLES: RoleKey[] = ['owner', 'admin', 'receptionist', 'instructor', 'accountant'];
export const BACKOFFICE_ROLES: RoleKey[] = ['owner', 'admin', 'receptionist', 'accountant'];

const adminPerms = PERMISSIONS.filter((p) => !['instructor.portal', 'instructor.availability', 'student.portal'].includes(p));

export const ROLE_PERMISSIONS: Record<RoleKey, readonly Permission[]> = {
  owner: adminPerms,
  admin: adminPerms,
  receptionist: [
    'dashboard.view',
    'bookings.view',
    'bookings.manage',
    'calendar.view',
    'calendar.manage',
    'customers.view',
    'customers.manage',
    'customers.notes',
    'payments.view',
    'payments.record',
    'fleet.view',
    'instructors.view',
    'waitlist.manage',
    'checkin.perform',
  ],
  accountant: [
    'dashboard.view',
    'bookings.view',
    'calendar.view',
    'customers.view',
    'payments.view',
    'payments.record',
    'payments.refund',
    'finance.view',
    'finance.manage',
    'reports.export',
    'fleet.view',
    'instructors.view',
  ],
  instructor: ['instructor.portal', 'instructor.availability', 'checkin.perform'],
  student: ['student.portal'],
};

export const ROLE_NAMES: Record<RoleKey, { ka: string; en: string; ru: string }> = {
  owner: { ka: 'მფლობელი', en: 'Owner', ru: 'Владелец' },
  admin: { ka: 'ადმინისტრატორი', en: 'Administrator', ru: 'Администратор' },
  receptionist: { ka: 'რეცეფციონისტი', en: 'Receptionist', ru: 'Администратор ресепшн' },
  instructor: { ka: 'ინსტრუქტორი', en: 'Instructor', ru: 'Инструктор' },
  accountant: { ka: 'ბუღალტერი', en: 'Accountant', ru: 'Бухгалтер' },
  student: { ka: 'სტუდენტი', en: 'Student', ru: 'Ученик' },
};
