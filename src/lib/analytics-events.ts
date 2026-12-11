/** Shared by browser tracking and the ingestion validator: event-name typos fail type checking. */
export const ANALYTICS_EVENTS = [
  'page_view', 'booking_started', 'booking_step', 'hold_created', 'hold_failed',
  'booking_confirmed', 'waitlist_joined', 'search_submitted',
  'chooser_select', 'chooser_contact', 'chooser_calendar', 'contact_click',
] as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];
export type AnalyticsProperties = Record<string, string | number | boolean | null | undefined>;

export const CONTACT_CHANNELS = ['whatsapp', 'phone'] as const;
export const CONTACT_PLACEMENTS = ['hero', 'chooser', 'floating', 'footer', 'contacts', 'other'] as const;
export type ContactChannel = (typeof CONTACT_CHANNELS)[number];
export type ContactPlacement = (typeof CONTACT_PLACEMENTS)[number];

/** Guest management/review links carry bearer tokens; analytics must never retain those secrets. */
export function analyticsPath(path: string): string {
  return path.split(/[?#]/, 1)[0].replace(/(\/(?:manage|review|reset-password)\/)[^/]+/g, '$1:redacted');
}

/** Recognize a destination without retaining its phone number, query or prepared message. */
export function contactChannel(href: string): ContactChannel | null {
  try {
    const url = new URL(href);
    if (url.protocol === 'tel:' && url.pathname) return 'phone';
    if ((url.protocol === 'https:' || url.protocol === 'http:') && url.hostname === 'wa.me') return 'whatsapp';
  } catch {
    // A malformed or non-contact href is not an analytics event.
  }
  return null;
}

/** Specific containers take precedence over the current page (e.g. a footer on /contacts). */
export function contactPlacement(anchor: Pick<Element, 'closest'>, pathname: string): ContactPlacement {
  if (anchor.closest('.contact-fab')) return 'floating';
  if (anchor.closest('.lesson-chooser, #choose')) return 'chooser';
  if (anchor.closest('footer')) return 'footer';
  if (anchor.closest('#start, .home-intro')) return 'hero';
  if (anchor.closest('#contact') || /(?:^|\/)contacts\/?$/.test(pathname)) return 'contacts';
  return 'other';
}

export function isPrimaryActivation(event: Pick<MouseEvent, 'button' | 'defaultPrevented' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>): boolean {
  return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}
