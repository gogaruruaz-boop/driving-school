/**
 * Messenger deep links built from the contact settings.
 * WhatsApp supports a prepared message; Instagram and Facebook open the chat and the text is copied for pasting.
 */
export function whatsappLink(number: string, text: string): string | null {
  let digits = number.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 9 && digits.startsWith('5')) digits = `995${digits}`; // Georgian mobile without country code
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

function handleFrom(value: string, host: RegExp): string | null {
  const v = value.trim();
  if (!v) return null;
  const m = v.match(host);
  if (m) {
    if (m[1] === 'profile.php') {
      const id = v.match(/[?&]id=(\d+)/);
      return id ? id[1] : null;
    }
    return m[1];
  }
  // A bare handle such as "@school" or "school".
  return /^@?[\w.]+$/.test(v) ? v.replace(/^@/, '') : null;
}

export function instagramChatLink(profile: string): string | null {
  const h = handleFrom(profile, /instagram\.com\/([^/?#]+)/i);
  return h ? `https://ig.me/m/${h}` : null;
}

export function messengerChatLink(page: string): string | null {
  const h = handleFrom(page, /facebook\.com\/([^/?#]+)/i);
  return h ? `https://m.me/${h}` : null;
}

/** "@handle" for display, from a profile URL or a bare handle. */
export function instagramHandle(profile: string): string | null {
  const h = handleFrom(profile, /instagram\.com\/([^/?#]+)/i);
  return h ? `@${h}` : null;
}

/** Public profile URL, from a profile URL or a bare handle. */
export function instagramProfileLink(profile: string): string | null {
  const h = handleFrom(profile, /instagram\.com\/([^/?#]+)/i);
  return h ? `https://www.instagram.com/${h}/` : null;
}
