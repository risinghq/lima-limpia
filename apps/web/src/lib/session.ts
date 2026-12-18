/**
 * The web keeps the API's signed bearer token (the `set-auth-token` header) in its own cookie and
 * sends it as `Authorization: Bearer`. Forwarding better-auth's cookie would break on https, where
 * the API names it `__Secure-better-auth.session_token`.
 */
export const SESSION_COOKIE = 'lima_session';

/** Matches better-auth's default session lifetime; the API refreshes the session row, not the token. */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export function bearerHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}
