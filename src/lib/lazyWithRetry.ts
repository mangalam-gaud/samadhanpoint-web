import React from 'react';

const RELOAD_GUARD_KEY = 'samadhanpoint_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15_000;

export function isDynamicImportError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
      ? error
      : '';
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError|dynamically imported module|error loading dynamically imported module/i.test(
    message
  );
}

/**
 * Resilient React.lazy wrapper that automatically retries transient module-fetch
 * failures (e.g., dev server restarts, Cloud Run cold starts, or brief network drops)
 * and safely refreshes once if a stale chunk hash is detected.
 */
export function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 3
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err) || attempt === retries) {
          break;
        }
        // Exponential backoff before retrying dynamic import
        await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
      }
    }

    // If all retries failed due to a stale bundle / server restart, reload once safely
    if (isDynamicImportError(lastError) && typeof window !== 'undefined') {
      try {
        const lastReload = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
        const now = Date.now();
        if (!lastReload || now - lastReload > RELOAD_COOLDOWN_MS) {
          sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
          window.location.reload();
          // Keep Suspense pending while browser reloads so ErrorBoundary never flashes
          return new Promise<{ default: T }>(() => {});
        }
      } catch {
        // Ignore sessionStorage errors in restricted iframes
      }
    }

    throw lastError;
  });
}
