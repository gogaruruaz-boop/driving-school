import { NextResponse } from 'next/server';
import { verifyBogSignature } from '@/server/payments/providers';
import { handleProviderCallback } from '@/server/payments/webhooks';

export const dynamic = 'force-dynamic';

/**
 * Bank of Georgia payment callback. The signature (Callback-Signature, SHA256withRSA) is verified and recorded,
 * but the status is always re-fetched from BOG before anything is applied. VERIFY payload fields against BOG docs.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 100_000) return NextResponse.json({ error: 'too_large' }, { status: 413 });
  let payload: { event?: string; zoned_request_time?: string; body?: { order_id?: string; id?: string; external_order_id?: string; order_status?: { key?: string } } };
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }
  const body = payload.body ?? {};
  const orderId = body.order_id ?? body.id ?? null;
  const signatureValid = verifyBogSignature(raw, req.headers.get('callback-signature'));
  try {
    await handleProviderCallback('bog', {
      eventKey: `${orderId}:${body.order_status?.key ?? 'unknown'}:${payload.zoned_request_time ?? ''}`,
      payload,
      signatureValid,
      providerOrderId: orderId,
      reference: body.external_order_id ?? null,
    });
  } catch (err) {
    console.error('[webhook:bog]', err);
    return NextResponse.json({ error: 'retry' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
