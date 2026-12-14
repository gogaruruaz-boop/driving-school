import { z } from 'zod';
import { normalizePhone } from '../phone';

export const phoneSchema = z
  .string()
  .trim()
  .min(1, 'required')
  .transform((v, ctx) => {
    const n = normalizePhone(v);
    if (!n) {
      ctx.addIssue({ code: 'custom', message: 'phone' });
      return z.NEVER;
    }
    return n;
  });

export const contactSchema = z.object({
  fullName: z.string().trim().min(2, 'name').max(120, 'name'),
  phone: phoneSchema,
  email: z.union([z.literal(''), z.email('email').max(200)]).optional().transform((v) => v || null),
});

export const holdSchema = z.object({
  serviceId: z.uuid(),
  transmission: z.enum(['manual', 'automatic']),
  durationMinutes: z.number().int().min(15).max(480),
  vehicleId: z.uuid().nullable().optional(),
  instructorId: z.uuid().nullable().optional(),
  starts: z.array(z.iso.datetime()).min(1).max(20),
  groupId: z.uuid().nullable().optional(),
  groupToken: z.string().max(100).nullable().optional(),
  recurringWeeks: z.number().int().min(1).max(26).optional(),
  utm: z.record(z.string(), z.string().max(100)).nullable().optional(),
});

export const checkoutRefSchema = z.object({
  groupId: z.uuid(),
  groupToken: z.string().min(10).max(100),
});

export const confirmSchema = checkoutRefSchema.extend({
  contact: contactSchema,
  paymentMethod: z.enum(['on_site', 'online', 'package', 'gift_certificate']),
  payDepositOnly: z.boolean().optional(),
  promoCode: z.string().trim().max(40).optional().nullable(),
  giftCode: z.string().trim().max(40).optional().nullable(),
  loyaltyPoints: z.number().int().min(0).max(1_000_000).optional().nullable(),
  referralCode: z.string().trim().max(20).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  acceptTerms: z.literal(true, { error: 'terms' }),
  consentMarketing: z.boolean().optional(),
});

export const waitlistSchema = z.object({
  serviceId: z.uuid(),
  transmission: z.enum(['manual', 'automatic']),
  durationMinutes: z.number().int().min(15).max(480),
  vehicleId: z.uuid().nullable().optional(),
  instructorId: z.uuid().nullable().optional(),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeFrom: z.string().regex(/^\d{2}:\d{2}$/),
  timeTo: z.string().regex(/^\d{2}:\d{2}$/),
  contact: contactSchema,
});
