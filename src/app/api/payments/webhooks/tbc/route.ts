import { NextResponse } from 'next/server';
import { handleProviderCallback } from '@/server/payments/webhooks';

export const dynamic = 'force-dynamic';

/** TBC TPay callback ({ PaymentId }). Callbacks are unsigned, so the status is always re-fetched from TBC. VERIFY fields. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 50_000) return NextResponse.json({ error: 'too_large' }, { status: 413 });
  let payload: { PaymentId?: string; paymentId?: string };
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }
  const payId = payload.PaymentId ?? payload.paymentId ?? null;
  if (!payId) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  try {
    await handleProviderCallback('tbc', { eventKey: `${payId}:${Date.now()}`, payload, signatureValid: false, providerOrderId: payId, reference: null });
  } catch (err) {
    console.error('[webhook:tbc]', err);
    return NextResponse.json({ error: 'retry' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
