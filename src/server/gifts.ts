import 'server-only';
import { sql } from './db';
import { DomainError } from './errors';
import { randomCode } from './students';
import { getSettingsUncached } from './settings';
import { activeOnlineProvider } from './payments/providers';
import { uniquePaymentReference } from './payments/service';

export async function giftBalance(code: string) {
  const rows = await sql<{ balance_tetri: number; initial_tetri: number; status: string; expires_at: Date | null }[]>`
    select balance_tetri, initial_tetri, status, expires_at from gift_certificates where code = ${code.trim().toUpperCase()}
  `;
  return rows[0] ?? null;
}

/** Online purchase: certificate is created pending and activated by the verified payment. */
export async function startGiftPurchase(input: { amountTetri: number; purchaserName: string; purchaserPhone: string; purchaserEmail: string | null; recipientName: string | null; message: string | null }) {
  const settings = await getSettingsUncached();
  const provider = activeOnlineProvider(settings.payments.preferredProvider);
  if (!settings.payments.giftCertificates || !settings.payments.online || !provider) throw new DomainError('payment_method_unavailable');
  if (input.amountTetri < 1000 || input.amountTetri > 500000) throw new DomainError('invalid_amount');
  let code = '';
  for (let i = 0; i < 10; i++) {
    code = `GIFT-${randomCode(8)}`;
    if (!(await sql`select 1 from gift_certificates where code = ${code}`).length) break;
  }
  return sql.begin(async (tx) => {
    const g = await tx<{ id: string }[]>`
      insert into gift_certificates (code, initial_tetri, balance_tetri, purchaser_name, purchaser_phone, purchaser_email, recipient_name, message, status, expires_at)
      values (${code}, ${input.amountTetri}, ${input.amountTetri}, ${input.purchaserName}, ${input.purchaserPhone}, ${input.purchaserEmail}, ${input.recipientName}, ${input.message},
        'pending_payment', now() + interval '1 year')
      returning id
    `;
    const reference = await uniquePaymentReference(tx);
    const p = await tx<{ id: string }[]>`
      insert into payments (reference, gift_certificate_id, purpose, method, provider, status, amount_tetri, idempotency_key, is_test, metadata)
      values (${reference}, ${g[0].id}, 'gift_certificate', 'online', ${provider.key}, 'pending', ${input.amountTetri}, ${`gift:${g[0].id}`}, ${provider.isTest}, ${tx.json({ code })})
      returning id
    `;
    return { paymentId: p[0].id, code };
  });
}
