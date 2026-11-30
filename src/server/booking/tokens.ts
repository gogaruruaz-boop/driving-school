import 'server-only';
import { hmac, safeEqual } from '../auth/crypto';

/** QR check-in payload: booking reference + HMAC. Contains no personal data; scanning requires staff login. */
export function checkinToken(reference: string): string {
  return `${reference}.${hmac(reference, 'checkin').slice(0, 22)}`;
}

export function verifyCheckinToken(token: string): string | null {
  const idx = token.lastIndexOf('.');
  if (idx <= 0 || token.length > 80) return null;
  const reference = token.slice(0, idx);
  return safeEqual(checkinToken(reference), token) ? reference : null;
}

/**
 * Booking-management token for a checkout group. Deterministic (HMAC of group id + version) so that
 * reminders and payment webhooks can include a valid link; bump `manage_token_version` to revoke links.
 */
export function manageTokenFor(groupId: string, version = 1): string {
  const id = Buffer.from(groupId.replace(/-/g, ''), 'hex').toString('base64url');
  return `${id}.${hmac(`manage:${groupId}:${version}`, 'manage').slice(0, 32)}`;
}

/** Extracts the group id from a manage token (the signature is verified by hash lookup). */
export function groupIdFromManageToken(token: string): string | null {
  const [id] = token.split('.');
  if (!id || id.length !== 22) return null;
  const hex = Buffer.from(id, 'base64url').toString('hex');
  if (hex.length !== 32) return null;
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
