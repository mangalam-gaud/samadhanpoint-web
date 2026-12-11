import { AuthAuditEvent, UserRole } from '../types';

const AUTH_AUDIT_STORAGE_KEY = 'NAGRIK_MITRA_AUTH_AUDIT_LOGS_V1';

export const INITIAL_MOCK_AUTH_EVENTS: AuthAuditEvent[] = [
  {
    id: 'AUTH-2026-0981',
    timestamp: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
    eventType: 'LOGIN_SUCCESS',
    status: 'SUCCESS',
    usernameOrEmail: 'authority@mumbai.gov.in',
    userRole: 'ADMIN',
    authMethod: 'JWT_BEARER',
    ipAddress: '103.22.140.82',
    location: 'Mumbai, MH (Ward K-West)',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/127.0.0.0',
    riskLevel: 'LOW',
    details: 'JWT session token issued with ADMIN role claims. Verified clearance.',
  },
  {
    id: 'AUTH-2026-0980',
    timestamp: new Date(Date.now() - 14 * 60 * 1000).toISOString(),
    eventType: 'LOGIN_FAILED',
    status: 'FAILED',
    usernameOrEmail: 'water.kwest@mumbai.gov.in',
    userRole: 'OFFICER',
    authMethod: 'JWT_BEARER',
    ipAddress: '103.22.140.119',
    location: 'Mumbai, MH (Ward H-East)',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/128.0',
    riskLevel: 'MEDIUM',
    failureReason: 'Invalid password hash mismatch',
    details: 'Failed authentication attempt. Password hash mismatch for officer account.',
  },
  {
    id: 'AUTH-2026-0979',
    timestamp: new Date(Date.now() - 28 * 60 * 1000).toISOString(),
    eventType: 'ANONYMOUS_FALLBACK',
    status: 'WARNING',
    usernameOrEmail: 'citizen.guest@mumbai.gov.in',
    userRole: 'CITIZEN',
    authMethod: 'LOCAL_SESSION',
    ipAddress: '49.36.201.44',
    location: 'Andheri West, Mumbai',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Mobile/15E148',
    riskLevel: 'LOW',
    details: 'Anonymous guest session provisioned for citizen grievance submission.',
  },
  {
    id: 'AUTH-2026-0978',
    timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    eventType: 'LOGIN_SUCCESS',
    status: 'SUCCESS',
    usernameOrEmail: 'auditor@mumbai.gov.in',
    userRole: 'AUDITOR',
    authMethod: 'JWT_BEARER',
    ipAddress: '115.112.89.10',
    location: 'Fort Municipal HQ, Mumbai',
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Safari/537.36',
    riskLevel: 'LOW',
    details: 'Auditor inspection clearance granted. Read-only audit ledger access.',
  },
  {
    id: 'AUTH-2026-0977',
    timestamp: new Date(Date.now() - 72 * 60 * 1000).toISOString(),
    eventType: 'ACCESS_DENIED',
    status: 'FAILED',
    usernameOrEmail: 'unauthorized_actor@external.com',
    userRole: 'CITIZEN',
    authMethod: 'JWT_BEARER',
    ipAddress: '185.220.101.5',
    location: 'TOR Exit Node / Anonymized Proxy',
    userAgent: 'Python-urllib/3.11',
    riskLevel: 'HIGH',
    failureReason: 'Unauthorized role claim escalation attempt',
    details: 'Attempted forced hash access to /#admin without active JWT bearer token.',
  },
  {
    id: 'AUTH-2026-0976',
    timestamp: new Date(Date.now() - 120 * 60 * 1000).toISOString(),
    eventType: 'LOGIN_SUCCESS',
    status: 'SUCCESS',
    usernameOrEmail: 'roads.kwest@mumbai.gov.in',
    userRole: 'OFFICER',
    authMethod: 'LOCAL_SESSION',
    ipAddress: '103.22.140.82',
    location: 'Dadar, Mumbai (Ward G-North)',
    userAgent: 'Mozilla/5.0 (Android 14; Mobile; rv:128.0) Gecko/128.0',
    riskLevel: 'LOW',
    details: 'Officer field mobile device login verified for Ward G-North.',
  },
  {
    id: 'AUTH-2026-0975',
    timestamp: new Date(Date.now() - 180 * 60 * 1000).toISOString(),
    eventType: 'TOKEN_REFRESH',
    status: 'SUCCESS',
    usernameOrEmail: 'authority@mumbai.gov.in',
    userRole: 'ADMIN',
    authMethod: 'JWT_BEARER',
    ipAddress: '103.22.140.82',
    location: 'Mumbai, MH (Ward K-West)',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/127.0.0.0',
    riskLevel: 'LOW',
    details: 'Session token refreshed automatically before 24h expiration threshold.',
  },
  {
    id: 'AUTH-2026-0974',
    timestamp: new Date(Date.now() - 240 * 60 * 1000).toISOString(),
    eventType: 'LOGOUT',
    status: 'SUCCESS',
    usernameOrEmail: 'waste.gnorth@mumbai.gov.in',
    userRole: 'OFFICER',
    authMethod: 'JWT_BEARER',
    ipAddress: '103.22.140.95',
    location: 'Bandra East, Mumbai',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edge/126.0',
    riskLevel: 'LOW',
    details: 'User explicitly logged out and invalidated active JWT session cookie.',
  },
];

/**
 * Retrieves authentication audit logs from local storage merged with initial mock set
 */
export function getAuthAuditLogs(): AuthAuditEvent[] {
  try {
    const stored = localStorage.getItem(AUTH_AUDIT_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Failed to parse stored auth audit logs:', err);
  }
  return INITIAL_MOCK_AUTH_EVENTS;
}

/**
 * Appends a new authentication audit event to local log store
 */
export function recordAuthAuditEvent(eventData: Omit<AuthAuditEvent, 'id' | 'timestamp'>): AuthAuditEvent {
  const newEvent: AuthAuditEvent = {
    ...eventData,
    id: `AUTH-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    timestamp: new Date().toISOString(),
  };

  try {
    const existing = getAuthAuditLogs();
    const updated = [newEvent, ...existing].slice(0, 100); // retain last 100 logs
    localStorage.setItem(AUTH_AUDIT_STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Failed to record auth audit log:', err);
  }

  return newEvent;
}
