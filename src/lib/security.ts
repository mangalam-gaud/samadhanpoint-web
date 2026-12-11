/**
 * Security & Anti-DoS Protection Utility
 * Provides client-side rate limiting, input sanitization, XSS protection,
 * payload validation, and brute-force defenses for the application.
 */

interface RateLimitConfig {
  maxRequests: number;
  windowMs: number; // Time window in milliseconds
  lockoutMs?: number; // Penalty lockout duration if limit exceeded
}

interface RateTracker {
  timestamps: number[];
  lockedUntil?: number;
}

class SecurityGuard {
  private rateTrackers: Map<string, RateTracker> = new Map();

  /**
   * Check if an action key is permitted under rate limits.
   * Returns { allowed: boolean, remainingMs?: number, reason?: string }
   */
  public checkRateLimit(key: string, config: RateLimitConfig): { allowed: boolean; remainingMs?: number; reason?: string } {
    const now = Date.now();
    let tracker = this.rateTrackers.get(key);

    if (!tracker) {
      tracker = { timestamps: [] };
      this.rateTrackers.set(key, tracker);
    }

    // Check active lockout
    if (tracker.lockedUntil && tracker.lockedUntil > now) {
      const remainingMs = tracker.lockedUntil - now;
      return {
        allowed: false,
        remainingMs,
        reason: `Too many requests. Temporary lockout active for ${Math.ceil(remainingMs / 1000)}s.`,
      };
    }

    // Clear lockout if expired
    if (tracker.lockedUntil && tracker.lockedUntil <= now) {
      tracker.lockedUntil = undefined;
      tracker.timestamps = [];
    }

    // Filter out timestamps outside current window
    const windowStart = now - config.windowMs;
    tracker.timestamps = tracker.timestamps.filter(ts => ts > windowStart);

    if (tracker.timestamps.length >= config.maxRequests) {
      // Trigger lockout if specified, or standard window wait
      const lockoutTime = config.lockoutMs || config.windowMs;
      tracker.lockedUntil = now + lockoutTime;
      return {
        allowed: false,
        remainingMs: lockoutTime,
        reason: `Rate limit exceeded. Please wait ${Math.ceil(lockoutTime / 1000)} seconds before trying again.`,
      };
    }

    // Record current attempt
    tracker.timestamps.push(now);
    return { allowed: true };
  }

  /**
   * Sanitizes a string against XSS attack vectors and dangerous protocols.
   */
  public sanitizeText(input: string, maxLength: number = 2000): string {
    if (!input || typeof input !== 'string') return '';

    let clean = input
      // Remove HTML tags
      .replace(/<[^>]*>?/gm, '')
      // Remove inline script protocols
      .replace(/javascript:/gi, '')
      .replace(/data:text\/html/gi, '')
      .replace(/vbscript:/gi, '')
      .replace(/onload\s*=/gi, '')
      .replace(/onerror\s*=/gi, '')
      .replace(/onclick\s*=/gi, '');

    if (clean.length > maxLength) {
      clean = clean.substring(0, maxLength);
    }

    return clean.trim();
  }

  /**
   * Validate file upload metadata to prevent malicious file uploads & buffer overflow attacks.
   */
  public validateFile(file: File, maxSizeBytes = 1 * 1024 * 1024, allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']): { valid: boolean; error?: string } {
    if (!file) {
      return { valid: false, error: 'No file selected.' };
    }

    if (file.size > maxSizeBytes) {
      const maxMb = Math.round(maxSizeBytes / (1024 * 1024));
      return { valid: false, error: `File size exceeds maximum limit of ${maxMb}MB.` };
    }

    // Check MIME type
    if (!allowedTypes.includes(file.type)) {
      return { valid: false, error: 'Invalid file type. Allowed formats: JPG, PNG, WEBP, GIF, PDF.' };
    }

    // Check for double extension execution tricks (e.g. payload.php.jpg)
    const dangerousExts = ['.exe', '.php', '.js', '.sh', '.bat', '.py', '.html', '.htm', '.vbs'];
    const nameLower = file.name.toLowerCase();
    for (const ext of dangerousExts) {
      if (nameLower.includes(ext + '.')) {
        return { valid: false, error: 'Suspicious file name detected.' };
      }
    }

    return { valid: true };
  }
}

export const securityGuard = new SecurityGuard();

// Pre-configured rate limits
export const RATE_LIMITS = {
  LOGIN_ATTEMPTS: { maxRequests: 5, windowMs: 60 * 1000, lockoutMs: 5 * 60 * 1000 }, // 5 attempts per min -> 5 min lockout
  GRIEVANCE_CREATE: { maxRequests: 3, windowMs: 30 * 1000, lockoutMs: 60 * 1000 }, // Max 3 submissions per 30s
  CHATBOT_QUERY: { maxRequests: 10, windowMs: 60 * 1000, lockoutMs: 30 * 1000 }, // Max 10 queries per min
  FILE_UPLOAD: { maxRequests: 5, windowMs: 60 * 1000, lockoutMs: 60 * 1000 }, // Max 5 uploads per min
  GLOBAL_SEARCH: { maxRequests: 20, windowMs: 30 * 1000 }, // Max 20 searches per 30s
};
