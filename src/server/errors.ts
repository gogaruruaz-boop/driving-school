/** Business-rule violation with a stable code that maps to a translated message (errors.<code>). */
export class DomainError extends Error {
  constructor(
    public readonly code: string,
    public readonly data?: unknown,
  ) {
    super(code);
  }
}
