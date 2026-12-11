import 'server-only';

export type AuthError =
  | 'invalid_credentials'
  | 'locked'
  | 'email_taken'
  | 'weak_password'
  | 'unavailable'
  | 'email_not_confirmed';

export type AuthResult = { ok: true; userId: string } | { ok: false; error: AuthError };

export interface AuthProvider {
  readonly name: 'local' | 'supabase';
  /** Returns the authenticated user id for the current request, or null. */
  getUserId(): Promise<string | null>;
  signIn(email: string, password: string, meta: { ip?: string; userAgent?: string }): Promise<AuthResult>;
  /** Creates credentials and starts a session. In local mode `profileId` is the id to use. */
  signUp(email: string, password: string, profileId: string, meta: { ip?: string; userAgent?: string }): Promise<AuthResult>;
  signOut(): Promise<void>;
  /** Staff-initiated account creation (no session is started). Returns the user id. */
  adminCreateUser(email: string, password: string, profileId: string): Promise<string>;
  setPassword(userId: string, password: string): Promise<void>;
  /** Sends a reset link. Never reveals whether the account exists. */
  requestPasswordReset(email: string, resetUrlBase: string, locale: string): Promise<void>;
  completePasswordReset(token: string, password: string): Promise<boolean>;
}
