export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; data?: unknown };

export function ok<T>(data: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}

export function fail(error: string, fieldErrors?: Record<string, string>, data?: unknown): { ok: false; error: string; fieldErrors?: Record<string, string>; data?: unknown } {
  return { ok: false, error, fieldErrors, data };
}
