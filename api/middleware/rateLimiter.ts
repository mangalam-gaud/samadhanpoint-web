import { Request, Response, NextFunction } from 'express';
import rateLimit, { Options as RateLimitOptions } from 'express-rate-limit';
import { UserSession } from '../../src/types';

/**
 * Extracts the real client IP address from proxy headers or direct socket connection
 */
export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    const ips = (Array.isArray(forwarded) ? forwarded[0] : forwarded).split(',');
    return ips[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '127.0.0.1';
}

/**
 * Generates a unified rate limit key using authenticated User ID if present, otherwise IP
 */
export function getClientIdentifier(req: Request): string {
  const user = (req as any).user as UserSession | undefined;
  if (user && user.id) {
    return `user:${user.id}`;
  }
  return `ip:${getClientIp(req)}`;
}

/**
 * Security telemetry logger hook
 */
let telemetryLogger: ((component: string, message: string, level?: 'INFO' | 'WARN' | 'ERROR') => void) | null = null;

export function setRateLimitTelemetryLogger(logger: (component: string, message: string, level?: 'INFO' | 'WARN' | 'ERROR') => void) {
  telemetryLogger = logger;
}

function logSecurityEvent(component: string, message: string, level: 'INFO' | 'WARN' | 'ERROR' = 'WARN') {
  if (telemetryLogger) {
    telemetryLogger(component, message, level);
  } else {
    console.warn(`[SecurityAlert][${component}] ${message}`);
  }
}

/**
 * Custom Rate Limit Handler that returns uniform JSON error response and sets security headers
 */
function createRateLimitHandler(endpointName: string, customMessage?: string) {
  return (req: Request, res: Response, _next: NextFunction, options: RateLimitOptions) => {
    const clientKey = getClientIdentifier(req);
    const ip = getClientIp(req);
    const resetTime = (req as any).rateLimit?.resetTime;
    const rawRemaining =
      resetTime instanceof Date
        ? Math.ceil((resetTime.getTime() - Date.now()) / 1000)
        : Math.ceil(options.windowMs / 1000);
    const retryAfter = Math.max(5, Math.min(rawRemaining > 0 ? rawRemaining : 30, Math.ceil(options.windowMs / 1000)));

    logSecurityEvent(
      'RateLimiter',
      `Rate limit exceeded on [${endpointName}] by ${clientKey} (${ip}) on ${req.method} ${req.originalUrl || req.path}. Retry after ${retryAfter}s.`,
      'WARN'
    );

    res.setHeader('Retry-After', retryAfter);
    res.status(options.statusCode || 429).json({
      success: false,
      error: customMessage || options.message || 'Too many requests right now. Please wait a moment and try again.',
      code: 'RATE_LIMIT_EXCEEDED',
      endpoint: endpointName,
      retryAfterSeconds: retryAfter,
      timestamp: new Date().toISOString(),
    });
  };
}

/**
 * 1. Authentication & Registration Rate Limiter
 * Protects against brute-force password cracking, credential stuffing, and fake account floods.
 * Window: 15 minutes | Max: 100 attempts per IP/User
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIp(req as Request),
  message: {
    success: false,
    error: 'Too many authentication attempts from this IP address. Account access is temporarily throttled to prevent brute-force attacks. Please try again in 15 minutes.',
    code: 'AUTH_RATE_LIMIT_EXCEEDED',
  },
  handler: createRateLimitHandler(
    'AuthGateway',
    'Too many authentication attempts from this IP address. Account access is temporarily throttled to prevent brute-force attacks. Please try again in 15 minutes.'
  ),
});

/**
 * 2. Grievance Submission Rate Limiter
 * Protects municipal database against automated spam submission, brute force, and ticket flooding.
 * Window: 10 minutes | Max: 50 grievance submissions per IP/User
 */
export const grievanceSubmissionLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIdentifier(req as Request),
  message: {
    success: false,
    error: 'Grievance submission rate limit reached. To prevent ticket flooding and resource exhaustion, please wait a few moments before filing additional complaints.',
    code: 'SUBMISSION_RATE_LIMIT_EXCEEDED',
  },
  handler: createRateLimitHandler(
    'GrievanceSubmission',
    'Grievance submission rate limit reached. To prevent ticket flooding and resource exhaustion, please wait a few moments before filing additional complaints.'
  ),
});

/**
 * 2b. Grievance Update & Modification Rate Limiter
 * Protects grievance records against rapid tampering, automated status cycling, and brute-force updates.
 * Window: 5 minutes | Max: 60 updates per IP/User
 */
export const grievanceUpdateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIdentifier(req as Request),
  message: {
    success: false,
    error: 'Grievance modification rate limit reached. Please wait before executing further updates.',
    code: 'UPDATE_RATE_LIMIT_EXCEEDED',
  },
  handler: createRateLimitHandler(
    'GrievanceModification',
    'Grievance modification rate limit reached. Please wait before executing further updates.'
  ),
});

/**
 * 3. Grievance Lookup & Tracking Code Query Rate Limiter
 * Protects against tracking ID enumeration, brute-force scraping, and citizen PII harvesting.
 * Window: 1 minute | Max: 60 tracking queries per IP
 */
export const grievanceLookupLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIp(req as Request),
  message: {
    success: false,
    error: 'Too many grievance tracking queries from this address. Automated enumeration and brute-force protection triggered. Please wait 1 minute before searching again.',
    code: 'TRACKING_RATE_LIMIT_EXCEEDED',
  },
  handler: createRateLimitHandler(
    'GrievanceLookup',
    'Too many grievance tracking queries from this address. Automated enumeration and brute-force protection triggered. Please wait 1 minute before searching again.'
  ),
});

/**
 * 3b. Grievance Bulk List Retrieval Rate Limiter
 * Protects municipal database against excessive list crawling, deep pagination scraping, and resource-exhaustion queries.
 * Window: 1 minute | Max: 120 list retrieval queries per IP/User
 */
export const grievanceRetrievalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIdentifier(req as Request),
  message: {
    success: false,
    error: 'Too many grievance retrieval queries. Resource exhaustion protection triggered. Please slow down your request rate.',
    code: 'RETRIEVAL_RATE_LIMIT_EXCEEDED',
  },
  handler: createRateLimitHandler(
    'GrievanceRetrieval',
    'Too many grievance retrieval queries. Resource exhaustion protection triggered. Please slow down your request rate.'
  ),
});

/**
 * 4. AI Assistant & LLM Triage Rate Limiter
 * Protects against Gemini AI quota exhaustion, prompt injection storms, and denial-of-wallet.
 * Window: 1 minute | Max: 30 AI assistant requests per IP/User
 */
export const aiAssistantLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIdentifier(req as Request),
  message: {
    success: false,
    error: 'Municipal AI Assistant query limit reached. Please wait a moment before sending additional queries.',
    code: 'AI_RATE_LIMIT_EXCEEDED',
  },
  handler: createRateLimitHandler(
    'AIAssistant',
    'Municipal AI Assistant query limit reached. Please wait a moment before sending additional queries.'
  ),
});

/**
 * 5. Admin & Sensitive Operations Rate Limiter
 * Protects account management, role modifications, and system configurations against high-frequency abuse.
 * Window: 5 minutes | Max: 120 modifications per user
 */
export const adminActionLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIdentifier(req as Request),
  message: {
    success: false,
    error: 'High-frequency administrative modifications throttled. Please wait before executing further administrative changes.',
    code: 'ADMIN_RATE_LIMIT_EXCEEDED',
  },
  handler: createRateLimitHandler(
    'AdminOperations',
    'High-frequency administrative modifications throttled. Please wait before executing further administrative changes.'
  ),
});

/**
 * 6. Global API Rate Limiter
 * Rolling 1-minute burst guard across `/api/*` endpoints.
 * Exempts lightweight read-only probes so normal browsing and background sync never lock out users.
 * Window: 1 minute | Max: 600 requests per client identifier
 */
const GLOBAL_RATE_LIMIT_EXEMPT_PATHS = [
  '/health',
  '/health/db',
  '/csrf-token',
  '/weather',
  '/translate',
];

export const globalApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIdentifier(req as Request),
  skip: (req) => {
    if (req.method === 'OPTIONS') return true;
    const cleanPath = (req.path || '').split('?')[0];
    return GLOBAL_RATE_LIMIT_EXEMPT_PATHS.some((exempt) => cleanPath === exempt || cleanPath.startsWith(`${exempt}/`));
  },
  message: {
    success: false,
    error: 'Too many requests right now. Please pause briefly and try again.',
    code: 'GLOBAL_RATE_LIMIT_EXCEEDED',
  },
  handler: createRateLimitHandler(
    'Civic Service',
    'Too many requests right now. Please pause briefly and try again.'
  ),
});

/**
 * Custom Factory Function to instantiate customized rate limiters for any endpoint
 */
export function createRateLimiter(options: {
  windowMs?: number;
  max?: number;
  name?: string;
  errorMessage?: string;
  useUserKey?: boolean;
}) {
  const {
    windowMs = 60 * 1000,
    max = 100,
    name = 'CustomLimiter',
    errorMessage = 'Rate limit exceeded. Please wait before retrying.',
    useUserKey = false,
  } = options;

  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => (useUserKey ? getClientIdentifier(req as Request) : getClientIp(req as Request)),
    message: {
      success: false,
      error: errorMessage,
      code: 'RATE_LIMIT_EXCEEDED',
    },
    handler: createRateLimitHandler(name, errorMessage),
  });
}

/**
 * In-Memory Sliding Window Custom Rate Limiter Implementation
 * Provides sub-second precision tracking for sensitive endpoints
 */
export class SlidingWindowRateLimiter {
  private requests: Map<string, number[]> = new Map();
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly name: string;

  constructor(name: string, windowMs: number = 60000, maxRequests: number = 60) {
    this.name = name;
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;

    // Periodic cleanup of stale sliding windows every 5 minutes
    setInterval(() => this.cleanup(), 5 * 60 * 1000);
  }

  public check(key: string): { allowed: boolean; remaining: number; resetTimeMs: number } {
    const now = Date.now();
    const timestamps = (this.requests.get(key) || []).filter((t) => now - t < this.windowMs);

    if (timestamps.length >= this.maxRequests) {
      const oldest = timestamps[0];
      const resetTimeMs = oldest + this.windowMs;
      return {
        allowed: false,
        remaining: 0,
        resetTimeMs,
      };
    }

    timestamps.push(now);
    this.requests.set(key, timestamps);

    return {
      allowed: true,
      remaining: this.maxRequests - timestamps.length,
      resetTimeMs: now + this.windowMs,
    };
  }

  public middleware(errorMessage?: string) {
    return (req: Request, res: Response, next: NextFunction) => {
      const key = getClientIdentifier(req);
      const result = this.check(key);

      res.setHeader('X-RateLimit-Limit', this.maxRequests);
      res.setHeader('X-RateLimit-Remaining', result.remaining);
      res.setHeader('X-RateLimit-Reset', Math.ceil(result.resetTimeMs / 1000));

      if (!result.allowed) {
        const retryAfter = Math.ceil((result.resetTimeMs - Date.now()) / 1000);
        res.setHeader('Retry-After', retryAfter);

        logSecurityEvent(
          this.name,
          `Sliding window rate limit exceeded for key ${key} on ${req.method} ${req.path}. Retry in ${retryAfter}s.`,
          'WARN'
        );

        return res.status(429).json({
          success: false,
          error: errorMessage || `Rate limit exceeded for ${this.name}. Please wait ${retryAfter} seconds before retrying.`,
          code: 'SLIDING_WINDOW_RATE_LIMIT_EXCEEDED',
          retryAfterSeconds: retryAfter,
        });
      }

      next();
    };
  }

  private cleanup() {
    const now = Date.now();
    for (const [key, timestamps] of this.requests.entries()) {
      const active = timestamps.filter((t) => now - t < this.windowMs);
      if (active.length === 0) {
        this.requests.delete(key);
      } else {
        this.requests.set(key, active);
      }
    }
  }
}
