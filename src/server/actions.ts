import 'server-only';
import { z } from 'zod';
import { AuthError } from './auth/guards';
import { fail, type ActionResult } from '@/lib/action-result';
import { DomainError } from './errors';

/** Converts thrown errors into stable, translatable error codes for the client. */
export function toActionError(err: unknown): ActionResult<never> {
  if (err instanceof AuthError) return fail(err.code);
  if (err instanceof DomainError) return fail(err.code, undefined, err.data);
  if (err instanceof z.ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of err.issues) {
      const k = issue.path.join('.');
      if (!fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    return fail('validation', fieldErrors);
  }
  console.error('[action] unexpected error', err);
  return fail('unexpected');
}

export async function runAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    return toActionError(err);
  }
}
