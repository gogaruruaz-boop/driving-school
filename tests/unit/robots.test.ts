import { describe, expect, it } from 'vitest';
import robots from '@/app/robots';

describe('public noindex forms and protected paths', () => {
  it('allows exact public forms while retaining disallows for bearer links and staff areas', () => {
    const rules = robots().rules;
    const rule = Array.isArray(rules) ? rules[0] : rules;
    expect(rule.allow).toContain('/ka/manage$');
    expect(rule.allow).toContain('/ka/login$');
    expect(rule.allow).not.toContain('/ka/manage');
    expect(rule.disallow).toContain('/ka/manage');
    expect(rule.disallow).toContain('/ka/admin');
    expect(rule.disallow).toContain('/api/');
  });
});
