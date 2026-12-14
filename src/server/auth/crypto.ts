import 'server-only';
import crypto from 'node:crypto';
import { getSessionSecret } from '../env';

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function key(purpose: string): Buffer {
  return crypto.createHash('sha256').update(`${purpose}:${getSessionSecret()}`).digest();
}

export function hmac(value: string, purpose = 'sign'): string {
  return crypto.createHmac('sha256', key(purpose)).update(value).digest('base64url');
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** `payload.signature` — tamper-evident (not encrypted) value for cookies and links. */
export function sign(payload: string, purpose = 'sign'): string {
  return `${payload}.${hmac(payload, purpose)}`;
}

export function unsign(signed: string | undefined | null, purpose = 'sign'): string | null {
  if (!signed) return null;
  const idx = signed.lastIndexOf('.');
  if (idx <= 0) return null;
  const payload = signed.slice(0, idx);
  const sig = signed.slice(idx + 1);
  return safeEqual(sig, hmac(payload, purpose)) ? payload : null;
}

/** AES-256-GCM encryption for secrets at rest (e.g. TOTP seeds). */
export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key('encrypt'), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((b) => b.toString('base64url')).join('.');
}

export function decrypt(value: string): string | null {
  try {
    const [iv, tag, enc] = value.split('.').map((p) => Buffer.from(p, 'base64url'));
    const decipher = crypto.createDecipheriv('aes-256-gcm', key('encrypt'), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
