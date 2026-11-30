import 'server-only';
import { sql } from '../db';
import { manageTokenFor } from '../booking/tokens';

export async function bookingsManageTokenForPayment(paymentId: string): Promise<string | null> {
  const rows = await sql<{ group_id: string | null; manage_token_version: number }[]>`
    select b.group_id, b.manage_token_version from payment_allocations a join bookings b on b.id = a.booking_id
    where a.payment_id = ${paymentId} limit 1
  `;
  return rows[0]?.group_id ? manageTokenFor(rows[0].group_id, rows[0].manage_token_version) : null;
}
