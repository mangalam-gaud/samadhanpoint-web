import { rateLimitManager } from './rateLimitInterceptor';
import { apiContentTranslator } from './apiContentTranslator';
import { LanguageCode } from '../types';

/**
 * CSRF Client Helper & HTTP 429 Interceptor
 * Fetches and manages CSRF anti-forgery tokens for secure backend communication,
 * intercepts rate-limiting responses to drive automated retry handling,
 * and automatically translates backend API content based on the active locale.
 */
let cachedCsrfToken: string | null = null;
let fetchingTokenPromise: Promise<string> | null = null;

export async function safeResponseJson<T = any>(
  res: Response,
  options?: { autoTranslate?: boolean; targetLang?: LanguageCode }
): Promise<T | null> {
  if (!res) return null;
  try {
    const text = await res.text();
    if (!text) return null;
    const parsed = JSON.parse(text);
    if (options?.autoTranslate === false) {
      return parsed as T;
    }
    return apiContentTranslator.translatePayload<T>(parsed, options?.targetLang);
  } catch (err) {
    return null;
  }
}

export async function getCsrfToken(): Promise<string> {
  if (cachedCsrfToken) {
    return cachedCsrfToken;
  }
  if (fetchingTokenPromise) {
    return fetchingTokenPromise;
  }

  fetchingTokenPromise = (async () => {
    try {
      const res = await fetch('/api/csrf-token', { credentials: 'include' });
      if (res.ok) {
        const data = await safeResponseJson(res);
        if (data?.csrfToken) {
          cachedCsrfToken = data.csrfToken;
          return data.csrfToken;
        }
      }
    } catch (err) {
      console.warn('CSRF token handshake skipped:', err);
    } finally {
      fetchingTokenPromise = null;
    }
    return '';
  })();
  return fetchingTokenPromise;
}

export function resetCsrfTokenCache(): void {
  cachedCsrfToken = null;
}

/**
 * Authenticated / Secure fetch wrapper that attaches X-CSRF-Token header
 * for state-changing HTTP requests (POST, PUT, PATCH, DELETE).
 */
export async function csrfFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers || {});
  
  // Attach JWT if available in session storage
  try {
    const sessionStr = sessionStorage.getItem("NAGRIK_MITRA_JWT_SESSION") || sessionStorage.getItem("NAGRIK_MITRA_SESSION") || sessionStorage.getItem("MANGAUD_JWT_SESSION");
    if (sessionStr) {
      const session = JSON.parse(sessionStr);
      if (session?.token) {
        headers.set("Authorization", `Bearer ${session.token}`);
      }
    }
  } catch (e) {
    // Ignore storage parse errors
  }

  const method = (init?.method || 'GET').toUpperCase();
  const urlStr = typeof input === 'string' ? input : input.toString();
  const isAuthOrPublic = urlStr.includes('/auth/') || urlStr.includes('/health') || urlStr.includes('/csrf-token');

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && !isAuthOrPublic) {
    try {
      const token = await getCsrfToken();
      if (token) {
        headers.set('X-CSRF-Token', token);
      }
    } catch (e) {
      // Don't fail the request if CSRF token fetch fails
    }
  }

  // Attach user locale headers for server-side localization and telemetry
  try {
    const currentLocale = apiContentTranslator.getCurrentLocale();
    if (currentLocale && !headers.has('X-User-Locale')) {
      headers.set('X-User-Locale', currentLocale);
      headers.set('Accept-Language', `${currentLocale}, en;q=0.8`);
    }
  } catch (e) {
    // Non-blocking locale header attachment
  }

  const fetchOptions: RequestInit = {
    credentials: 'include',
    ...init,
    headers,
  };

  let response: Response;
  try {
    response = await fetch(input, fetchOptions);
  } catch (netErr: any) {
    // Resilient single-retry on network disconnect or server restart
    try {
      await new Promise(resolve => setTimeout(resolve, 350));
      response = await fetch(input, fetchOptions);
    } catch (retryErr: any) {
      console.warn('Network request failed for', input, retryErr?.message || retryErr);
      throw retryErr;
    }
  }

  if (response.status === 403 && !isAuthOrPublic) {
    // Check if it's a CSRF error
    try {
      const cloned = response.clone();
      const data = await safeResponseJson(cloned);
      if (data?.error && typeof data.error === 'string' && data.error.includes('CSRF')) {
        resetCsrfTokenCache();
        const freshToken = await getCsrfToken();
        if (freshToken) {
          headers.set('X-CSRF-Token', freshToken);
          response = await fetch(input, { ...fetchOptions, headers });
        }
      }
    } catch (e) {
      // Return original response on retry failure
    }
  }

  // 429 RATE-LIMIT INTERCEPTOR (skip silent background sync polls)
  const isSilentPoll = headers.get('X-Silent-Poll') === '1';
  if (response.status === 429 && !isSilentPoll) {
    try {
      const retryHeader = response.headers?.get?.('retry-after') || response.headers?.get?.('Retry-After');
      let retrySeconds = retryHeader ? parseInt(retryHeader, 10) : 15;
      let endpointName = '';
      let errorMessage = 'Please pause briefly before trying again.';

      try {
        const cloned = response.clone();
        const data = await safeResponseJson(cloned);
        if (data) {
          if (typeof data.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
            retrySeconds = data.retryAfterSeconds;
          }
          if (data.endpoint) {
            endpointName = data.endpoint;
          }
          if (data.error && typeof data.error === 'string') {
            errorMessage = data.error;
          }
        }
      } catch (jsonErr) {
        // Fallback to header values
      }

      const inputUrl = typeof input === 'string' ? input : input.toString();
      const clampedRetrySeconds = Math.max(5, Math.min(retrySeconds > 0 ? retrySeconds : 15, 60));

      // Trigger quiet rate-limit notice with bounded retry
      rateLimitManager.handleRateLimit({
        endpoint: endpointName,
        errorMessage,
        retryAfterSeconds: clampedRetrySeconds,
        url: inputUrl,
        method,
        retryCallback: async () => {
          return await csrfFetch(input, init);
        },
      });
    } catch (interceptorErr) {
      console.warn('[429 Interceptor Warning]', interceptorErr);
    }
  }

  return response;
}

/**
 * Convenience API fetch wrapper that executes a csrfFetch and automatically
 * translates the returned JSON response in real-time according to the active user locale.
 */
export async function localizedFetch<T = any>(
  input: RequestInfo | URL,
  init?: RequestInit,
  options?: { autoTranslate?: boolean; targetLang?: LanguageCode }
): Promise<{ response: Response; data: T | null }> {
  const response = await csrfFetch(input, init);
  const data = await safeResponseJson<T>(response, options);
  return { response, data };
}
