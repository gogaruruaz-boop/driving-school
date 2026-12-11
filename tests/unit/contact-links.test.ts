import { describe, expect, it } from 'vitest';
import { instagramChatLink, instagramHandle, instagramProfileLink, messengerChatLink, whatsappLink } from '@/lib/contact-links';

describe('messenger links', () => {
  it('builds WhatsApp links with a prepared message', () => {
    expect(whatsappLink('+995 555 12 34 56', 'Hi there')).toBe('https://wa.me/995555123456?text=Hi%20there');
    expect(whatsappLink('555123456', '')).toBe('https://wa.me/995555123456');
    expect(whatsappLink('', 'x')).toBeNull();
  });

  it('turns Instagram profile links or handles into chat links', () => {
    expect(instagramChatLink('https://www.instagram.com/my.school/')).toBe('https://ig.me/m/my.school');
    expect(instagramChatLink('@my.school')).toBe('https://ig.me/m/my.school');
    expect(instagramChatLink('')).toBeNull();
  });

  it('derives the Instagram handle and profile link for display', () => {
    expect(instagramHandle('https://www.instagram.com/driveschoolpoti/')).toBe('@driveschoolpoti');
    expect(instagramProfileLink('@driveschoolpoti')).toBe('https://www.instagram.com/driveschoolpoti/');
    expect(instagramHandle('')).toBeNull();
  });

  it('turns Facebook page links into Messenger links', () => {
    expect(messengerChatLink('https://facebook.com/myschool')).toBe('https://m.me/myschool');
    expect(messengerChatLink('https://www.facebook.com/profile.php?id=1000123')).toBe('https://m.me/1000123');
    expect(messengerChatLink('not a link with spaces')).toBeNull();
  });
});
