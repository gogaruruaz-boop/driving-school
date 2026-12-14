import 'server-only';
import crypto from 'node:crypto';
import { env } from '../env';

/**
 * Connecting the owner's Telegram chat for staff alerts, without a webhook:
 * the owner opens t.me/<bot>?start=<code>, presses Start, then confirms in the admin panel,
 * which looks the code up with getUpdates (https://core.telegram.org/bots/api#getupdates).
 */

interface TgChat {
  id: number;
  type: string;
  first_name?: string;
  username?: string;
}
export interface TgUpdate {
  update_id: number;
  message?: { text?: string; chat: TgChat };
}

export function telegramConfigured(): boolean {
  return !!env.notifications.telegramBotToken;
}

async function call<T>(method: string, body: Record<string, unknown> = {}): Promise<T | null> {
  const token = env.notifications.telegramBotToken;
  if (!token) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(8_000),
    });
    const json = (await res.json().catch(() => null)) as { ok?: boolean; result?: T } | null;
    return json?.ok ? (json.result ?? null) : null;
  } catch (err) {
    console.error('[telegram]', method, err instanceof Error ? err.message : err);
    return null;
  }
}

/** The bot's @username, or null when the token is missing or rejected. */
export async function telegramBotUsername(): Promise<string | null> {
  const me = await call<{ username?: string }>('getMe');
  return me?.username ?? null;
}

/** Start code for one staff member: unguessable without the server secret, stable until that secret changes. */
export function telegramLinkCode(profileId: string): string {
  return crypto.createHmac('sha256', env.sessionSecret).update(`telegram-link:${profileId}`).digest('base64url').slice(0, 24);
}

/** The most recent private chat that sent "/start <code>". */
export function findStartChat(updates: TgUpdate[], code: string): { chatId: string; name: string } | null {
  for (let i = updates.length - 1; i >= 0; i--) {
    const m = updates[i].message;
    if (m && m.chat.type === 'private' && m.text?.trim() === `/start ${code}`) {
      return { chatId: String(m.chat.id), name: m.chat.first_name ?? m.chat.username ?? '' };
    }
  }
  return null;
}

export async function findLinkedChat(code: string): Promise<{ chatId: string; name: string } | null> {
  const updates = await call<TgUpdate[]>('getUpdates', { allowed_updates: ['message'], limit: 100 });
  return updates ? findStartChat(updates, code) : null;
}

export async function sendTelegramText(chatId: string, text: string): Promise<boolean> {
  return !!(await call('sendMessage', { chat_id: chatId, text }));
}
