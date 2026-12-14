import { z } from 'zod';

const text = z.object({ ka: z.string().default(''), en: z.string().default(''), ru: z.string().default('') });
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const bookingRulesSchema = z.object({
  slotIntervalMinutes: z.union([z.literal(15), z.literal(30), z.literal(60)]).default(30),
  minLeadMinutes: z.number().int().min(0).max(10080).default(120),
  sameDayBooking: z.boolean().default(true),
  sameDayCutoff: hhmm.default('18:00'),
  maxAdvanceDays: z.number().int().min(1).max(365).default(60),
  holdMinutes: z.number().int().min(3).max(60).default(10),
  onlinePaymentHoldMinutes: z.number().int().min(5).max(120).default(20),
  bufferMinutes: z.number().int().min(0).max(120).default(10),
  cancellationNoticeHours: z.number().int().min(0).max(336).default(24),
  allowLateCancellation: z.boolean().default(false),
  allowStudentCancel: z.boolean().default(true),
  allowStudentReschedule: z.boolean().default(true),
  rescheduleNoticeHours: z.number().int().min(0).max(336).default(12),
  maxReschedules: z.number().int().min(0).max(20).default(2),
  autoConfirm: z.boolean().default(true),
  maxLessonsPerStudentPerDay: z.number().int().min(1).max(10).default(2),
  maxLessonsPerCheckout: z.number().int().min(1).max(20).default(10),
  recurringMaxWeeks: z.number().int().min(1).max(26).default(8),
  vehicleAllocation: z.enum(['balanced', 'priority', 'continuity']).default('balanced'),
  instructorAllocation: z.enum(['continuity', 'balanced', 'priority']).default('continuity'),
  enforceInstructorVehicleAssignment: z.boolean().default(true),
  waitlistEnabled: z.boolean().default(true),
  waitlistPriority: z.enum(['fifo', 'priority_then_fifo']).default('fifo'),
  waitlistOfferMinutes: z.number().int().min(15).max(1440).default(120),
});

export const settingsSchema = z.object({
  brand: z
    .object({
      name: text.default({ ka: 'ავტოსკოლა', en: 'Driving School', ru: 'Автошкола' }),
      tagline: text.default({ ka: '', en: '', ru: '' }),
      logoMediaId: z.string().uuid().nullable().default(null),
      heroMediaId: z.string().uuid().nullable().default(null),
      accentColor: color.default('#2348D6'),
    })
    .prefault({}),
  contact: z
    .object({
      phone: z.string().default(''),
      email: z.string().default(''),
      whatsapp: z.string().default(''),
      telegram: z.string().default(''),
      address: text.default({ ka: '', en: '', ru: '' }),
      /** City name for structured data (addressLocality, areaServed). */
      city: text.default({ ka: '', en: '', ru: '' }),
      mapUrl: z.string().default(''),
      /** Iframe HTML or src from Google Maps "Share → Embed a map"; the contacts page shows the map only when set. */
      mapEmbedUrl: z.string().default(''),
      /** Google Business Profile "Ask for reviews" link; shown as a button on the contacts page when set. */
      googleReviewUrl: z.string().default(''),
      workingHours: text.default({ ka: '', en: '', ru: '' }),
    })
    .prefault({}),
  social: z
    .object({
      facebook: z.string().default(''),
      instagram: z.string().default(''),
      tiktok: z.string().default(''),
      youtube: z.string().default(''),
    })
    .prefault({}),
  company: z.object({ legalName: z.string().default(''), registrationNumber: z.string().default('') }).prefault({}),
  /** Theory lessons are offered through the quick chooser and arranged by message (not booked online). Off until the school offers them. */
  theory: z
    .object({
      enabled: z.boolean().default(false),
      /** Price in GEL shown in the chooser; 0 means "price on request". */
      priceGel: z.number().min(0).max(100000).default(0),
    })
    .prefault({}),
  booking: bookingRulesSchema.prefault({}),
  payments: z
    .object({
      onSite: z.boolean().default(true),
      // Online card payment is off unless the school enables it (and configures a merchant account).
      online: z.boolean().default(false),
      depositEnabled: z.boolean().default(false),
      depositPercent: z.number().int().min(1).max(100).default(20),
      giftCertificates: z.boolean().default(true),
      packages: z.boolean().default(true),
      preferredProvider: z.enum(['bog', 'tbc', 'test']).default('bog'),
    })
    .prefault({}),
  loyalty: z
    .object({
      enabled: z.boolean().default(false),
      pointsPerLesson: z.number().int().min(0).max(10000).default(10),
      pointValueTetri: z.number().int().min(1).max(10000).default(10),
      minRedeemPoints: z.number().int().min(0).max(100000).default(100),
      maxRedeemPercent: z.number().int().min(1).max(100).default(50),
    })
    .prefault({}),
  referral: z
    .object({
      enabled: z.boolean().default(false),
      referrerPoints: z.number().int().min(0).max(100000).default(100),
      referredDiscountPercent: z.number().int().min(0).max(100).default(0),
    })
    .prefault({}),
  notifications: z
    .object({
      reminder24h: z.boolean().default(true),
      reminder1h: z.boolean().default(true),
      channels: z
        .object({
          sms: z.boolean().default(true),
          email: z.boolean().default(true),
          whatsapp: z.boolean().default(false),
          telegram: z.boolean().default(false),
          push: z.boolean().default(false),
        })
        .prefault({}),
      adminEmail: z.string().default(''),
      /** Owner's Telegram chat for staff alerts; set only by the connect flow on the notifications page. */
      adminTelegramChatId: z.string().max(40).default(''),
      adminTelegramLocale: z.enum(['ka', 'en', 'ru']).default('ka'),
    })
    .prefault({}),
  analytics: z
    .object({
      firstParty: z.boolean().default(true),
      ga4MeasurementId: z.string().default(''),
      metaPixelId: z.string().default(''),
    })
    .prefault({}),
  site: z
    .object({
      demoMode: z.boolean().default(true),
      showReviews: z.boolean().default(true),
      /** Instructors are assigned by the school; students neither see nor choose them unless this is on. */
      showInstructors: z.boolean().default(false),
    })
    .prefault({}),
});

export type BusinessSettings = z.infer<typeof settingsSchema>;
export type BookingRules = z.infer<typeof bookingRulesSchema>;

export function parseSettings(data: unknown): BusinessSettings {
  const res = settingsSchema.safeParse(data ?? {});
  if (res.success) return res.data;
  // Invalid stored data must never take the site down: fall back to defaults for broken sections.
  return settingsSchema.parse({});
}
