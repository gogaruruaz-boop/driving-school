import 'server-only';
import { env } from '../env';

export type Channel = 'sms' | 'email' | 'whatsapp' | 'telegram' | 'push' | 'in_app';

export interface OutgoingMessage {
  channel: Channel;
  to: string;
  subject?: string | null;
  body: string;
  html?: string | null;
}

export type SendResult = { ok: true; provider: string; messageId?: string } | { ok: false; provider: string; error: string; permanent?: boolean };

export interface ChannelProvider {
  name: string;
  send(msg: OutgoingMessage): Promise<SendResult>;
}

/** Development provider: records the message without sending anything externally. */
const mockProvider = (channel: Channel): ChannelProvider => ({
  name: `mock-${channel}`,
  async send(msg) {
    if (process.env.NODE_ENV !== 'test') {
      console.info(`[mock-${channel}] to=${msg.to} ${msg.subject ? `subject="${msg.subject}" ` : ''}body="${msg.body.slice(0, 160)}"`);
    }
    return { ok: true, provider: `mock-${channel}`, messageId: `mock-${Date.now()}` };
  },
});

async function postJson(url: string, body: unknown, headers: Record<string, string>) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, text };
}

/**
 * Generic HTTP SMS gateway: POSTs {to, text, sender} as JSON with a bearer key to SMS_API_URL.
 * Works with most Georgian SMS aggregators through a small relay, or directly where supported.
 */
const httpSms: ChannelProvider = {
  name: 'sms-http',
  async send(msg) {
    if (!env.notifications.smsApiUrl) return { ok: false, provider: 'sms-http', error: 'SMS_API_URL not configured', permanent: true };
    const r = await postJson(
      env.notifications.smsApiUrl,
      { to: msg.to, text: msg.body, sender: env.notifications.smsSender },
      env.notifications.smsApiKey ? { Authorization: `Bearer ${env.notifications.smsApiKey}` } : {},
    );
    return r.ok ? { ok: true, provider: 'sms-http' } : { ok: false, provider: 'sms-http', error: `HTTP ${r.status}: ${r.text.slice(0, 200)}` };
  },
};

/**
 * SMSOffice.ge adapter. NOTE: parameter names follow the provider's public v2 GET API as commonly
 * documented (key, destination, sender, content). Verify against the provider's current documentation
 * before enabling in production.
 */
const smsOffice: ChannelProvider = {
  name: 'smsoffice',
  async send(msg) {
    if (!env.notifications.smsApiKey) return { ok: false, provider: 'smsoffice', error: 'SMS_API_KEY not configured', permanent: true };
    const url = new URL(env.notifications.smsApiUrl || 'https://smsoffice.ge/api/v2/send/');
    url.searchParams.set('key', env.notifications.smsApiKey);
    url.searchParams.set('destination', msg.to.replace(/^\+/, ''));
    url.searchParams.set('sender', env.notifications.smsSender);
    url.searchParams.set('content', msg.body);
    url.searchParams.set('urgent', 'true');
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    const text = await res.text();
    let success = res.ok;
    try {
      success = success && JSON.parse(text).Success !== false;
    } catch {
      // non-JSON response: rely on HTTP status
    }
    return success ? { ok: true, provider: 'smsoffice' } : { ok: false, provider: 'smsoffice', error: text.slice(0, 200) };
  },
};

/** Resend e-mail API (https://resend.com/docs/api-reference/emails/send-email). */
const resendEmail: ChannelProvider = {
  name: 'resend',
  async send(msg) {
    if (!env.notifications.resendApiKey || !env.notifications.emailFrom) {
      return { ok: false, provider: 'resend', error: 'RESEND_API_KEY / EMAIL_FROM not configured', permanent: true };
    }
    const r = await postJson(
      'https://api.resend.com/emails',
      { from: env.notifications.emailFrom, to: [msg.to], subject: msg.subject ?? '', text: msg.body, html: msg.html ?? undefined },
      { Authorization: `Bearer ${env.notifications.resendApiKey}` },
    );
    if (!r.ok) return { ok: false, provider: 'resend', error: `HTTP ${r.status}: ${r.text.slice(0, 200)}`, permanent: r.status === 422 };
    let id: string | undefined;
    try {
      id = JSON.parse(r.text).id;
    } catch {
      id = undefined;
    }
    return { ok: true, provider: 'resend', messageId: id };
  },
};

/** Telegram Bot API sendMessage. `to` is the user's chat id (they must start the bot first). */
const telegram: ChannelProvider = {
  name: 'telegram',
  async send(msg) {
    if (!env.notifications.telegramBotToken) return { ok: false, provider: 'telegram', error: 'TELEGRAM_BOT_TOKEN not configured', permanent: true };
    const r = await postJson(`https://api.telegram.org/bot${env.notifications.telegramBotToken}/sendMessage`, { chat_id: msg.to, text: msg.body }, {});
    return r.ok ? { ok: true, provider: 'telegram' } : { ok: false, provider: 'telegram', error: r.text.slice(0, 200) };
  },
};

/**
 * WhatsApp Business Cloud API (text message). Business-initiated messages outside the 24-hour
 * customer service window require approved message templates — configure them in Meta Business Manager.
 */
const whatsapp: ChannelProvider = {
  name: 'whatsapp',
  async send(msg) {
    const { whatsappToken, whatsappPhoneNumberId } = env.notifications;
    if (!whatsappToken || !whatsappPhoneNumberId) return { ok: false, provider: 'whatsapp', error: 'WhatsApp not configured', permanent: true };
    const r = await postJson(
      `https://graph.facebook.com/v21.0/${whatsappPhoneNumberId}/messages`,
      { messaging_product: 'whatsapp', to: msg.to.replace(/^\+/, ''), type: 'text', text: { body: msg.body } },
      { Authorization: `Bearer ${whatsappToken}` },
    );
    return r.ok ? { ok: true, provider: 'whatsapp' } : { ok: false, provider: 'whatsapp', error: r.text.slice(0, 200) };
  },
};

/** Web Push (VAPID). `to` is the JSON-serialized PushSubscription. */
const webPush: ChannelProvider = {
  name: 'webpush',
  async send(msg) {
    const { vapidPublicKey, vapidPrivateKey, vapidSubject } = env.notifications;
    if (!vapidPublicKey || !vapidPrivateKey) return { ok: false, provider: 'webpush', error: 'VAPID keys not configured', permanent: true };
    const wp = (await import('web-push')).default;
    wp.setVapidDetails(vapidSubject || 'mailto:admin@example.com', vapidPublicKey, vapidPrivateKey);
    try {
      await wp.sendNotification(JSON.parse(msg.to), JSON.stringify({ title: msg.subject ?? '', body: msg.body }), { TTL: 3600 });
      return { ok: true, provider: 'webpush' };
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode;
      return { ok: false, provider: 'webpush', error: String((err as Error).message), permanent: status === 404 || status === 410 };
    }
  },
};

const inApp: ChannelProvider = { name: 'in-app', send: async () => ({ ok: true, provider: 'in-app' }) };

export function providerFor(channel: Channel): ChannelProvider {
  const n = env.notifications;
  switch (channel) {
    case 'sms':
      return n.smsProvider === 'smsoffice' ? smsOffice : n.smsProvider === 'http' ? httpSms : mockProvider('sms');
    case 'email':
      return n.emailProvider === 'resend' ? resendEmail : mockProvider('email');
    case 'telegram':
      return n.telegramBotToken ? telegram : mockProvider('telegram');
    case 'whatsapp':
      return n.whatsappToken ? whatsapp : mockProvider('whatsapp');
    case 'push':
      return n.vapidPrivateKey ? webPush : mockProvider('push');
    case 'in_app':
      return inApp;
  }
}

export function emailHtml(businessName: string, subject: string, body: string, accent = '#2348D6'): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const linked = esc(body)
    .replace(/(https?:\/\/[^\s]+)/g, `<a href="$1" style="color:${accent}">$1</a>`)
    .replace(/\n/g, '<br>');
  return `<!doctype html><html><body style="margin:0;background:#f4f4f2;font-family:'Noto Sans Georgian','Noto Sans',Arial,sans-serif;color:#17181a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e5e5e2;border-radius:8px">
<tr><td style="padding:24px 28px;border-bottom:1px solid #eeeeec;font-weight:600;font-size:16px">${esc(businessName)}</td></tr>
<tr><td style="padding:28px"><h1 style="margin:0 0 16px;font-size:18px;font-weight:600">${esc(subject)}</h1>
<p style="margin:0;font-size:15px;line-height:1.6">${linked}</p></td></tr>
</table></td></tr></table></body></html>`;
}
