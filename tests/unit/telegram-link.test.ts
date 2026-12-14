import { describe, expect, it } from 'vitest';
import { findStartChat, telegramLinkCode, type TgUpdate } from '@/server/notifications/telegram-link';

const msg = (id: number, text: string, chatId: number, type = 'private'): TgUpdate => ({ update_id: id, message: { text, chat: { id: chatId, type, first_name: 'Owner' } } });

describe('telegram link', () => {
  it('derives a stable, URL-safe start code per staff member', () => {
    const a = telegramLinkCode('00000000-0000-0000-0000-000000000001');
    expect(a).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(telegramLinkCode('00000000-0000-0000-0000-000000000001')).toBe(a);
    expect(telegramLinkCode('00000000-0000-0000-0000-000000000002')).not.toBe(a);
  });

  it('finds only the private chat that sent this exact code, preferring the latest', () => {
    const code = 'abc123';
    const updates = [msg(1, '/start abc123', 11), msg(2, '/start other', 22), msg(3, '/start abc123', 33, 'group'), msg(4, 'hello', 44), msg(5, '/start abc123', 55)];
    expect(findStartChat(updates, code)).toEqual({ chatId: '55', name: 'Owner' });
    expect(findStartChat(updates.slice(1, 4), code)).toBeNull();
    expect(findStartChat([], code)).toBeNull();
  });
});
