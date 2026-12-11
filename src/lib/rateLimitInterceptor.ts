/**
 * Rate Limit (HTTP 429) Interceptor and State Manager
 * 
 * Provides an active interceptor that catches 429 Too Many Requests responses
 * across all client fetch operations, calculates Retry-After cooldowns,
 * maintains a countdown timer, and coordinates automated or user-triggered retries.
 */

export interface RateLimitState {
  isActive: boolean;
  id: string;
  endpoint: string;
  errorMessage: string;
  retryAfterSeconds: number;
  remainingSeconds: number;
  startedAt: number;
  url?: string;
  method?: string;
  retryCount: number;
  isRetrying: boolean;
  status: 'COOLDOWN' | 'READY_TO_RETRY' | 'RETRYING' | 'SUCCESS';
  retryCallback?: (() => Promise<any>) | null;
}

type RateLimitListener = (state: RateLimitState) => void;

class RateLimitManager {
  private state: RateLimitState = {
    isActive: false,
    id: '',
    endpoint: 'API Gateway',
    errorMessage: '',
    retryAfterSeconds: 0,
    remainingSeconds: 0,
    startedAt: 0,
    retryCount: 0,
    isRetrying: false,
    status: 'COOLDOWN',
    retryCallback: null,
  };

  private listeners: Set<RateLimitListener> = new Set();
  private timer: any = null;

  constructor() {
    // Clear any stale persisted rate-limit lockouts from previous sessions
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem('NAGRIK_MITRA_RATE_LIMIT_STATE');
      } catch (e) {
        // Ignore storage error
      }
    }
  }

  public isCooldownActive(): boolean {
    return this.state.isActive && this.state.remainingSeconds > 0;
  }

  public getState(): RateLimitState {
    return { ...this.state };
  }

  public subscribe(listener: RateLimitListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const currentState = this.getState();
    this.listeners.forEach((listener) => {
      try {
        listener(currentState);
      } catch (e) {
        console.error('[RateLimitManager] Listener error:', e);
      }
    });
  }

  /**
   * Called by the API interceptor when a 429 response is received
   */
  public handleRateLimit(params: {
    endpoint?: string;
    errorMessage?: string;
    retryAfterSeconds?: number;
    initialRemaining?: number;
    url?: string;
    method?: string;
    retryCallback?: (() => Promise<any>) | null;
  }) {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    const rawDuration = params.retryAfterSeconds && params.retryAfterSeconds > 0 ? params.retryAfterSeconds : 15;
    const duration = Math.min(rawDuration, 60);
    const remaining = params.initialRemaining !== undefined ? Math.min(params.initialRemaining, 60) : duration;

    this.state = {
      isActive: true,
      id: `rl-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      endpoint: params.endpoint || this.inferEndpointName(params.url),
      errorMessage: params.errorMessage || 'Too many requests. Please slow down and try again later.',
      retryAfterSeconds: duration,
      remainingSeconds: remaining,
      startedAt: Date.now() - (duration - remaining) * 1000,
      url: params.url,
      method: params.method,
      retryCount: this.state.isActive ? this.state.retryCount + 1 : 0,
      isRetrying: false,
      status: remaining === 0 ? 'READY_TO_RETRY' : 'COOLDOWN',
      retryCallback: params.retryCallback || this.state.retryCallback,
    };

    this.notify();

    // Start 1-second countdown ticker
    this.timer = setInterval(() => {
      if (this.state.remainingSeconds > 1) {
        this.state.remainingSeconds -= 1;
        this.state.status = 'COOLDOWN';
        this.notify();
      } else if (this.state.remainingSeconds === 1) {
        this.state.remainingSeconds = 0;
        this.state.status = 'READY_TO_RETRY';
        this.notify();
        
        // Automated retry attempt if callback is provided
        if (this.state.retryCallback) {
          this.executeRetry();
        }
      }
    }, 1000);
  }

  /**
   * Executes the retry action immediately (either automated after timer or user-clicked)
   */
  public async executeRetry(): Promise<{ success: boolean; data?: any; error?: string }> {
    if (this.state.isRetrying) {
      return { success: false, error: 'Retry already in progress.' };
    }

    this.state.isRetrying = true;
    this.state.status = 'RETRYING';
    this.notify();

    try {
      if (this.state.retryCallback) {
        const result = await this.state.retryCallback();
        
        // If the retry callback returns a response object with 429, handleRateLimit will be re-triggered
        if (result && typeof result === 'object' && 'status' in result && result.status === 429) {
          this.state.isRetrying = false;
          return { success: false, error: 'Rate limit still active.' };
        }

        // Retry successful!
        this.state.status = 'SUCCESS';
        this.state.isRetrying = false;
        this.notify();

        // Clear after showing success message for 2 seconds
        setTimeout(() => {
          this.dismiss();
        }, 2200);

        return { success: true, data: result };
      } else if (this.state.url) {
        // Fallback default fetch if no custom callback
        const res = await fetch(this.state.url, {
          method: this.state.method || 'GET',
          headers: { 'Content-Type': 'application/json' },
        });

        if (res.status === 429) {
          const retryHeader = res.headers.get('retry-after') || res.headers.get('Retry-After');
          const seconds = retryHeader ? parseInt(retryHeader, 10) : 30;
          this.handleRateLimit({
            endpoint: this.state.endpoint,
            url: this.state.url,
            method: this.state.method,
            retryAfterSeconds: seconds,
          });
          return { success: false, error: 'Rate limit still active on server.' };
        }

        this.state.status = 'SUCCESS';
        this.state.isRetrying = false;
        this.notify();

        setTimeout(() => {
          this.dismiss();
        }, 2200);

        return { success: true };
      } else {
        // No specific callback, clear state
        this.state.status = 'SUCCESS';
        this.state.isRetrying = false;
        this.notify();

        setTimeout(() => {
          this.dismiss();
        }, 1500);

        return { success: true };
      }
    } catch (err: any) {
      this.state.isRetrying = false;
      this.state.status = 'READY_TO_RETRY';
      this.notify();
      return { success: false, error: err.message || 'Retry failed' };
    }
  }

  /**
   * User dismisses the rate limit banner
   */
  public dismiss() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.state = {
      isActive: false,
      id: '',
      endpoint: 'API Gateway',
      errorMessage: '',
      retryAfterSeconds: 0,
      remainingSeconds: 0,
      startedAt: 0,
      retryCount: 0,
      isRetrying: false,
      status: 'COOLDOWN',
      retryCallback: null,
    };
    this.notify();
  }


  private inferEndpointName(url?: string): string {
    if (!url) return 'SamadhanPoint';
    if (url.includes('/auth/login') || url.includes('/auth/')) return 'Sign In';
    if (url.includes('/triage') || url.includes('/analyze')) return 'Complaint Review';
    if (url.includes('/grievances') && !url.includes('/my-')) return 'Complaints';
    if (url.includes('/my-tasks') || url.includes('/worker')) return 'Field Tasks';
    if (url.includes('/analytics') || url.includes('/c4i')) return 'Analytics';
    if (url.includes('/managed-users') || url.includes('/users')) return 'Accounts';
    return 'SamadhanPoint';
  }
}

export const rateLimitManager = new RateLimitManager();
