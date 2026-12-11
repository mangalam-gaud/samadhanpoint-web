import { useState, useEffect } from 'react';
import { rateLimitManager, RateLimitState } from '../lib/rateLimitInterceptor';

export function useRateLimit(): RateLimitState & {
  retryNow: () => Promise<any>;
  dismiss: () => void;
} {
  const [state, setState] = useState<RateLimitState>(rateLimitManager.getState());

  useEffect(() => {
    const unsubscribe = rateLimitManager.subscribe((nextState) => {
      setState(nextState);
    });
    return unsubscribe;
  }, []);

  return {
    ...state,
    retryNow: () => rateLimitManager.executeRetry(),
    dismiss: () => rateLimitManager.dismiss(),
  };
}
