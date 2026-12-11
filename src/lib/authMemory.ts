/**
 * In-Memory Auth Token Store
 *
 * Keeps short-lived bearer tokens strictly in JavaScript memory (never in
 * localStorage or sessionStorage). Primary browser authentication is backed
 * by the server's HttpOnly, Secure, SameSite=None, Partitioned `sp_session`
 * cookie; this in-memory token mirrors the active session for WebSocket
 * upgrades and explicit Authorization headers within the current page load.
 */

let inMemoryAuthToken: string | null = null;

const LEGACY_STORAGE_KEYS = [
  'NAGRIK_MITRA_JWT_SESSION',
  'NAGRIK_MITRA_SESSION',
  'MANGAUD_JWT_SESSION',
  'nagrik_mitra_user_session',
  'mangaud_user_session',
] as const;

export function setAuthToken(token: string | null | undefined): void {
  inMemoryAuthToken = typeof token === 'string' && token.trim().length > 0 ? token.trim() : null;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function clearAuthToken(): void {
  inMemoryAuthToken = null;
}

export function purgeLegacyBrowserAuthStorage(): void {
  if (typeof window === 'undefined') return;
  for (const key of LEGACY_STORAGE_KEYS) {
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore storage restrictions
    }
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage restrictions
    }
  }
}
