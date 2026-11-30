/**
 * Normalizes a phone number to E.164. Georgian numbers are the default:
 * "555 12 34 56" / "0555123456" / "995555123456" → "+995555123456".
 * Returns null when the number is not plausible.
 */
export function normalizePhone(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  let digits = raw.replace(/[^\d+]/g, '');
  if (digits.startsWith('00')) digits = `+${digits.slice(2)}`;
  if (digits.startsWith('+')) {
    const rest = digits.slice(1).replace(/\D/g, '');
    if (rest.length < 8 || rest.length > 15) return null;
    if (rest.startsWith('995') && rest.length !== 12) return null;
    return `+${rest}`;
  }
  digits = digits.replace(/\D/g, '');
  if (digits.startsWith('995') && digits.length === 12) return `+${digits}`;
  if (digits.startsWith('0') && digits.length === 10) digits = digits.slice(1);
  if (digits.length === 9 && /^[3-7]/.test(digits)) return `+995${digits}`;
  return null;
}

/** "+995555123456" → "+995 555 12 34 56" */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return '';
  const m = /^\+995(\d{3})(\d{2})(\d{2})(\d{2})$/.exec(e164);
  if (m) return `+995 ${m[1]} ${m[2]} ${m[3]} ${m[4]}`;
  return e164;
}

/** Masks a phone for low-privilege displays: "+995 555 ** ** 56". */
export function maskPhone(e164: string | null | undefined): string {
  const f = formatPhone(e164);
  if (!f) return '';
  return f.replace(/(\d{2}) (\d{2}) (\d{2})$/, '** ** $3');
}
