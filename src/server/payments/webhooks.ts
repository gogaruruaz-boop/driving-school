import 'server-only';
import { sql } from '../db';
import { reconcilePayment } from './service';

/**
 * Stores a provider callback (idempotent per provider + event key) and reconciles the referenced payment.
 * The callback body is never trusted for the final status: `reconcilePayment` re-fetches it from the provider API.
 */
export async function handleProviderCallback(provider: 'bog' | 'tbc', input: { eventKey: string; payload: unknown; signatureValid: boolean; providerOrderId: string | null; reference: string | null }) {
  const inserted = await sql<{ id: string }[]>`
    insert into payment_webhook_events (provider, event_key, payload, signature_valid)
    values (${provider}, ${input.eventKey.slice(0, 300)}, ${sql.json(input.payload as never)}, ${input.signatureValid})
    on conflict (provider, event_key) do nothing
    returning id
  `;
  const eventId = inserted[0]?.id ?? null;
  const payments = await sql<{ id: string }[]>`
    select id from payments where provider = ${provider}
      and (provider_order_id = ${input.providerOrderId ?? ''} or reference = ${input.reference ?? ''})
    limit 1
  `;
  if (!payments.length) {
    if (eventId) await sql`update payment_webhook_events set error = 'payment_not_found', processed_at = now() where id = ${eventId}`;
    return { found: false };
  }
  try {
    const status = await reconcilePayment(payments[0].id);
    if (eventId) await sql`update payment_webhook_events set processed_at = now(), error = null where id = ${eventId}`;
    return { found: true, status };
  } catch (err) {
    if (eventId) await sql`update payment_webhook_events set error = ${String((err as Error).message).slice(0, 300)} where id = ${eventId}`;
    throw err;
  }
}
