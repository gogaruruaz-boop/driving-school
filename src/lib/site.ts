export const CLIENT_NAMESPACES = ['common', 'nav', 'search', 'transmission', 'booking', 'errors', 'validation', 'status', 'availability', 'waitlist', 'manage', 'consent', 'vehicles', 'auth', 'reviews', 'gift', 'chooser'];

export function accountHrefFor(role: string | undefined | null): string | null {
  if (!role) return null;
  if (role === 'student') return '/account';
  if (role === 'instructor') return '/instructor';
  return '/admin';
}
