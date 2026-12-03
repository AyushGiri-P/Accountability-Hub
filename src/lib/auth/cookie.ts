/**
 * Name of the signed session cookie.
 *
 * Kept in a dependency-free module so both the server session helper and the
 * request proxy can reference it without importing server-only code.
 */
export const SESSION_COOKIE = "ah_session";