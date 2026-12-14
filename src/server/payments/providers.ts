import 'server-only';
import crypto from 'node:crypto';
import { env } from '../env';
import { sign, unsign } from '../auth/crypto';

/**
 * Payment provider adapters.
 *
 * IMPORTANT: The Bank of Georgia and TBC Bank field mappings below follow the banks' public e-commerce
 * APIs as known at implementation time. The official documentation sites were not reachable from the
 * build environment, so every endpoint and field marked `VERIFY` must be checked against the current
 * official documentation before enabling live mode (see docs/INTEGRATIONS.md). Live mode also requires
 * PAYMENTS_MODE=live and merchant credentials; without them online payment stays disabled / in test mode.
 */

export type ProviderStatus = 'pending' | 'succeeded' | 'failed' | 'cancelled' | 'refunded';

export interface CreateOrderInput {
  paymentId: string;
  reference: string;
  amountTetri: number;
  description: string;
  locale: 'ka' | 'en' | 'ru';
  successUrl: string;
  failUrl: string;
  callbackUrl: string;
  idempotencyKey: string;
}

export interface PaymentProvider {
  key: 'bog' | 'tbc' | 'test';
  isTest: boolean;
  createOrder(input: CreateOrderInput): Promise<{ providerOrderId: string; redirectUrl: string }>;
  getStatus(providerOrderId: string): Promise<{ status: ProviderStatus; raw: unknown }>;
  refund(providerOrderId: string, amountTetri: number): Promise<{ ok: boolean; raw: unknown }>;
}

const gel = (tetri: number) => Math.round(tetri) / 100;

// ---------------------------------------------------------------------------------------------
// Bank of Georgia — Payments API (OAuth2 client credentials). VERIFY all endpoints/fields.
// ---------------------------------------------------------------------------------------------
let bogToken: { value: string; expires: number } | null = null;

async function bogAccessToken(): Promise<string> {
  if (bogToken && bogToken.expires > Date.now() + 30_000) return bogToken.value;
  const res = await fetch(env.bog.authUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${Buffer.from(`${env.bog.clientId}:${env.bog.clientSecret}`).toString('base64')}`,
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`BOG auth failed: HTTP ${res.status}`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  bogToken = { value: json.access_token, expires: Date.now() + json.expires_in * 1000 };
  return json.access_token;
}

function mapBogStatus(key: string | undefined): ProviderStatus {
  switch ((key ?? '').toLowerCase()) {
    case 'completed':
      return 'succeeded';
    case 'rejected':
    case 'error':
      return 'failed';
    case 'refunded':
    case 'refunded_partially':
      return 'refunded';
    default:
      return 'pending';
  }
}

export const bogProvider: PaymentProvider = {
  key: 'bog',
  isTest: false,
  async createOrder(input) {
    const token = await bogAccessToken();
    const res = await fetch(`${env.bog.apiBase}/payments/v1/ecommerce/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'Accept-Language': input.locale === 'ka' ? 'ka' : 'en',
        'Idempotency-Key': input.idempotencyKey,
      },
      body: JSON.stringify({
        callback_url: input.callbackUrl,
        external_order_id: input.reference,
        purchase_units: {
          currency: 'GEL',
          total_amount: gel(input.amountTetri),
          basket: [{ product_id: input.reference, description: input.description, quantity: 1, unit_price: gel(input.amountTetri) }],
        },
        redirect_urls: { success: input.successUrl, fail: input.failUrl },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`BOG create order failed: HTTP ${res.status}`);
    const json = (await res.json()) as { id: string; _links?: { redirect?: { href?: string } } };
    if (!json.id || !json._links?.redirect?.href) throw new Error('BOG create order: unexpected response');
    return { providerOrderId: json.id, redirectUrl: json._links.redirect.href };
  },
  async getStatus(orderId) {
    const token = await bogAccessToken();
    const res = await fetch(`${env.bog.apiBase}/payments/v1/receipt/${encodeURIComponent(orderId)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`BOG receipt failed: HTTP ${res.status}`);
    const json = (await res.json()) as { order_status?: { key?: string } };
    return { status: mapBogStatus(json.order_status?.key), raw: json };
  },
  async refund(orderId, amountTetri) {
    const token = await bogAccessToken();
    const res = await fetch(`${env.bog.apiBase}/payments/v1/payment/refund/${encodeURIComponent(orderId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({ amount: gel(amountTetri) }),
      signal: AbortSignal.timeout(20_000),
    });
    return { ok: res.ok, raw: await res.text() };
  },
};

/** Verifies BOG's `Callback-Signature` (SHA256withRSA over the raw body) with the configured public key. */
export function verifyBogSignature(rawBody: string, signatureB64: string | null): boolean {
  if (!signatureB64 || !env.bog.publicKey) return false;
  try {
    const verifier = crypto.createVerify('SHA256');
    verifier.update(rawBody);
    verifier.end();
    const key = env.bog.publicKey.includes('BEGIN') ? env.bog.publicKey : `-----BEGIN PUBLIC KEY-----\n${env.bog.publicKey}\n-----END PUBLIC KEY-----`;
    return verifier.verify(key, signatureB64, 'base64');
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------------------------
// TBC Bank — TPay e-commerce API (apikey header + OAuth token). VERIFY all endpoints/fields.
// TBC callbacks are not signed: the status is always re-fetched from the API before applying it.
// ---------------------------------------------------------------------------------------------
let tbcToken: { value: string; expires: number } | null = null;

async function tbcAccessToken(): Promise<string> {
  if (tbcToken && tbcToken.expires > Date.now() + 30_000) return tbcToken.value;
  const res = await fetch(`${env.tbc.apiBase}/v1/tpay/access-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', apikey: env.tbc.apiKey },
    body: new URLSearchParams({ client_id: env.tbc.clientId, client_secret: env.tbc.clientSecret }).toString(),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`TBC auth failed: HTTP ${res.status}`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  tbcToken = { value: json.access_token, expires: Date.now() + (json.expires_in ?? 3600) * 1000 };
  return json.access_token;
}

function mapTbcStatus(status: string | undefined): ProviderStatus {
  switch ((status ?? '').toLowerCase()) {
    case 'succeeded':
      return 'succeeded';
    case 'failed':
    case 'expired':
      return 'failed';
    case 'returned':
    case 'partialreturned':
      return 'refunded';
    case 'cancelled':
      return 'cancelled';
    default:
      return 'pending';
  }
}

export const tbcProvider: PaymentProvider = {
  key: 'tbc',
  isTest: false,
  async createOrder(input) {
    const token = await tbcAccessToken();
    const res = await fetch(`${env.tbc.apiBase}/v1/tpay/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: env.tbc.apiKey, Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        amount: { currency: 'GEL', total: gel(input.amountTetri), subTotal: 0, tax: 0, shipping: 0 },
        returnurl: input.successUrl,
        callbackUrl: input.callbackUrl,
        merchantPaymentId: input.reference,
        language: input.locale.toUpperCase(),
        expirationMinutes: 20,
        preAuth: false,
        description: input.description.slice(0, 30),
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`TBC create payment failed: HTTP ${res.status}`);
    const json = (await res.json()) as { payId: string; links?: { uri: string; rel: string }[] };
    const approval = json.links?.find((l) => l.rel === 'approval_url')?.uri;
    if (!json.payId || !approval) throw new Error('TBC create payment: unexpected response');
    return { providerOrderId: json.payId, redirectUrl: approval };
  },
  async getStatus(payId) {
    const token = await tbcAccessToken();
    const res = await fetch(`${env.tbc.apiBase}/v1/tpay/payments/${encodeURIComponent(payId)}`, {
      headers: { apikey: env.tbc.apiKey, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`TBC payment status failed: HTTP ${res.status}`);
    const json = (await res.json()) as { status?: string };
    return { status: mapTbcStatus(json.status), raw: json };
  },
  async refund(payId, amountTetri) {
    const token = await tbcAccessToken();
    const res = await fetch(`${env.tbc.apiBase}/v1/tpay/payments/${encodeURIComponent(payId)}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: env.tbc.apiKey, Authorization: `Bearer ${token}` },
      body: JSON.stringify({ amount: gel(amountTetri) }),
      signal: AbortSignal.timeout(20_000),
    });
    return { ok: res.ok, raw: await res.text() };
  },
};

// ---------------------------------------------------------------------------------------------
// Test provider — development only. Redirects to an internal, clearly labeled TEST MODE page.
// Payments made through it are flagged is_test and excluded from financial reports.
// ---------------------------------------------------------------------------------------------
export function testPaymentSignature(paymentId: string) {
  return sign(paymentId, 'test-payment').split('.').pop()!;
}

export function verifyTestPaymentSignature(paymentId: string, sig: string) {
  return unsign(`${paymentId}.${sig}`, 'test-payment') === paymentId;
}

export const testProvider: PaymentProvider = {
  key: 'test',
  isTest: true,
  async createOrder(input) {
    const url = `${env.siteUrl}/${input.locale}/payments/test/${input.paymentId}?sig=${testPaymentSignature(input.paymentId)}`;
    return { providerOrderId: `test_${input.paymentId}`, redirectUrl: url };
  },
  async getStatus() {
    // Test payments are resolved only by the explicit buttons on the test page.
    return { status: 'pending', raw: null };
  },
  async refund() {
    return { ok: true, raw: { test: true } };
  },
};

export function isBogConfigured() {
  return !!(env.bog.clientId && env.bog.clientSecret);
}

export function isTbcConfigured() {
  return !!(env.tbc.apiKey && env.tbc.clientId && env.tbc.clientSecret);
}

/** Online provider to use, honoring live/test mode. Returns null when online payment is unavailable. */
export function activeOnlineProvider(preferred: 'bog' | 'tbc' | 'test'): PaymentProvider | null {
  if (env.paymentsMode === 'live') {
    if (preferred === 'tbc' && isTbcConfigured()) return tbcProvider;
    if (isBogConfigured()) return bogProvider;
    if (isTbcConfigured()) return tbcProvider;
    return null;
  }
  return env.testPaymentProviderEnabled ? testProvider : null;
}

export function providerByKey(key: string): PaymentProvider | null {
  return key === 'bog' ? bogProvider : key === 'tbc' ? tbcProvider : key === 'test' ? testProvider : null;
}
