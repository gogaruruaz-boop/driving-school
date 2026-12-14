import { z } from 'zod';
import { ANALYTICS_EVENTS, CONTACT_CHANNELS, CONTACT_PLACEMENTS, analyticsPath, type AnalyticsEvent } from './analytics-events';

const transmission = z.enum(['manual', 'automatic']);
const practice = z.enum(['ground', 'city', 'both']);
const id = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
const choice = { transmission: transmission.nullish(), practice: practice.nullish(), routeCount: z.number().int().min(1).max(4).optional() };

/** Only event-specific, non-personal fields may reach storage. Unknown properties are stripped. */
const propertiesByEvent = {
  page_view: z.object({}),
  booking_started: z.object({}),
  booking_step: z.object({ step: z.enum(['lesson', 'time', 'details', 'review']) }),
  hold_created: z.object({ count: z.number().int().nonnegative() }),
  hold_failed: z.object({ count: z.number().int().nonnegative() }),
  booking_confirmed: z.object({ lessons: z.number().int().nonnegative(), method: z.enum(['on_site', 'online', 'package', 'gift_certificate']) }),
  waitlist_joined: z.object({}),
  search_submitted: z.object({}),
  chooser_select: z.discriminatedUnion('field', [
    z.object({ field: z.literal('transmission'), value: transmission }),
    z.object({ field: z.literal('practice'), value: practice }),
    z.object({ field: z.literal('routeCount'), value: z.enum(['1', '2', '3', '4']) }),
    z.object({ field: z.literal('package'), value: id }),
  ]),
  chooser_contact: z.object({ channel: z.enum(CONTACT_CHANNELS), ...choice, package: id.optional() }),
  chooser_calendar: z.object(choice),
  contact_click: z.object({ channel: z.enum(CONTACT_CHANNELS), placement: z.enum(CONTACT_PLACEMENTS) }),
} satisfies Record<AnalyticsEvent, z.ZodType>;

export const analyticsBodySchema = z.object({
  event: z.enum(ANALYTICS_EVENTS),
  properties: z.record(z.string(), z.union([z.string().max(200), z.number(), z.boolean(), z.null()])).optional(),
  path: z.string().max(300).transform(analyticsPath).optional(),
  locale: z.string().max(5).optional(),
  session: z.string().max(64).optional(),
  utm: z.record(z.string(), z.string().max(100)).nullable().optional(),
  referrer: z.string().max(200).nullable().optional(),
}).transform((body, ctx) => {
  const properties = propertiesByEvent[body.event].safeParse(body.properties ?? {});
  if (!properties.success) {
    ctx.addIssue({ code: 'custom', path: ['properties'], message: 'Invalid analytics event properties' });
    return z.NEVER;
  }
  return { ...body, properties: properties.data };
});
