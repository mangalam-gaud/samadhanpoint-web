import { Grievance, UserSession } from '../types';
import { csrfFetch, safeResponseJson } from './csrf';

export interface FallbackQueryResult {
  grievance: Grievance | null;
  source: 'MYSQL' | 'PRIMARY_DB' | 'NONE' | 'PG';
  message: string;
}

export async function fetchGrievanceWithFallback(idOrTrackingCode: string): Promise<FallbackQueryResult> {
  const queryTerm = idOrTrackingCode.trim();
  if (!queryTerm) {
    return { grievance: null, source: 'NONE', message: 'Empty query parameter.' };
  }
  try {
    const res = await csrfFetch(`/api/grievances/track/${encodeURIComponent(queryTerm)}`);
    const json = await safeResponseJson(res);
    if (json?.success && json?.data) {
      return { grievance: json.data, source: 'PG', message: 'Record found.' };
    }
  } catch (err) {
    console.error(err);
  }
  return { grievance: null, source: 'NONE', message: 'Record not found.' };
}

export async function fetchGrievancesList(params?: { category?: string; status?: string; search?: string }): Promise<Grievance[]> {
  try {
    const query = new URLSearchParams();
    if (params?.category) query.append('category', params.category);
    if (params?.status) query.append('status', params.status);
    if (params?.search) query.append('search', params.search);
    const qs = query.toString() ? `?${query.toString()}` : '';
    const res = await csrfFetch(`/api/grievances${qs}`);
    const json = await safeResponseJson(res);
    if (json?.success && Array.isArray(json?.data)) {
      return json.data;
    }
  } catch (err) {
    console.error('Error fetching grievances list:', err);
  }
  return [];
}

export async function fetchMyWorkerTasks(): Promise<Grievance[]> {
  try {
    const res = await csrfFetch('/api/grievances/my-tasks');
    const json = await safeResponseJson(res);
    if (json?.success && Array.isArray(json?.data)) {
      return json.data;
    }
  } catch (err) {
    console.error('Error fetching worker tasks:', err);
  }
  return [];
}

export async function fetchWardGrievances(): Promise<Grievance[]> {
  try {
    const res = await csrfFetch('/api/grievances/ward');
    const json = await safeResponseJson(res);
    if (json?.success && Array.isArray(json?.data)) {
      return json.data;
    }
  } catch (err) {
    console.error('Error fetching ward grievances:', err);
  }
  return [];
}

export async function fetchDepartmentGrievances(): Promise<Grievance[]> {
  try {
    const res = await csrfFetch('/api/grievances/department');
    const json = await safeResponseJson(res);
    if (json?.success && Array.isArray(json?.data)) {
      return json.data;
    }
  } catch (err) {
    console.error('Error fetching department grievances:', err);
  }
  return [];
}

export async function fetchCitizenGrievances(): Promise<Grievance[]> {
  try {
    const res = await csrfFetch('/api/grievances/my-complaints');
    const json = await safeResponseJson(res);
    if (json?.success && Array.isArray(json?.data)) {
      return json.data;
    }
  } catch (err) {
    console.error('Error fetching citizen grievances:', err);
  }
  return [];
}

export async function updateGrievanceBackend(id: string, updates: Partial<Grievance>): Promise<{ success: boolean; data?: Grievance; error?: string }> {
  try {
    const res = await csrfFetch(`/api/grievances/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    const json = await safeResponseJson(res);
    if (res.ok && json?.success) {
      return { success: true, data: json.data };
    }
    return { success: false, error: json?.error || 'Failed to update grievance' };
  } catch (err: any) {
    console.error('Error updating grievance:', err);
    return { success: false, error: err.message || 'Network error' };
  }
}

export async function deleteGrievanceBackend(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await csrfFetch(`/api/grievances/${id}`, {
      method: 'DELETE',
    });
    const json = await safeResponseJson(res);
    if (res.ok && json?.success) {
      return { success: true };
    }
    return { success: false, error: json?.error || 'Failed to delete grievance' };
  } catch (err: any) {
    console.error('Error deleting grievance:', err);
    return { success: false, error: err.message || 'Network error' };
  }
}

let subscribers: ((data: Grievance[]) => void)[] = [];
let pollingStarted = false;

async function pollGrievances() {
  try {
    const res = await csrfFetch('/api/grievances');
    const json = await safeResponseJson(res);
    if (json?.success && json?.data) {
      subscribers.forEach(sub => sub(json.data));
    }
  } catch (err) {
    console.error('Polling error', err);
  }
  if (subscribers.length > 0) {
    setTimeout(pollGrievances, 10000);
  } else {
    pollingStarted = false;
  }
}

export function subscribeToGrievances(
  onSuccess: (data: Grievance[]) => void,
  onError?: (err: unknown) => void
) {
  subscribers.push(onSuccess);
  if (!pollingStarted) {
    pollingStarted = true;
    pollGrievances();
  }
  return () => {
    subscribers = subscribers.filter(s => s !== onSuccess);
  };
}

export async function saveGrievanceToBackend(grievance: Grievance): Promise<void> {
  try {
    await csrfFetch(`/api/grievances/${grievance.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(grievance)
    });
  } catch (err) {
    console.error('Error saving grievance', err);
  }
}

export async function seedGrievancesIfEmpty(initialGrievances: Grievance[]): Promise<void> {
  // Handled by backend now
}

export async function saveUserProfileToBackend(user: UserSession): Promise<void> {
  try {
    await csrfFetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user)
    });
  } catch (err) {
    console.error('Error saving user profile', err);
  }
}

export async function generateTrackingCode(): Promise<string> {
  const dateStr = new Date().toISOString().split('T')[0];
  const prefix = `MUM-${dateStr}-`;
  
  const localKey = `nagrikmitra_tracking_counter_${dateStr}`;
  let current = parseInt(localStorage.getItem(localKey) || '0', 10);
  current += 1;
  localStorage.setItem(localKey, current.toString());
  return `${prefix}${String(current).padStart(4, '0')}`;
}

export async function requestPasswordReset(identifier: string): Promise<{
  success: boolean;
  message?: string;
  resetToken?: string;
  referenceId?: string;
  maskedDestination?: string;
  demoOtp?: string;
  verifiedInDb?: boolean;
  smtpDelivery?: {
    status: string;
    transportType: string;
    messageId?: string;
    previewUrl?: string;
    error?: string;
  };
  error?: string;
}> {
  try {
    const res = await csrfFetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier })
    });
    const json = await safeResponseJson(res);
    if (res.ok && json?.success) {
      return json;
    }
    return { success: false, error: json?.error || 'Account not found or recovery request failed.' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error requesting password reset.' };
  }
}

export async function verifyEmailInDbClient(identifier: string): Promise<{
  success: boolean;
  exists: boolean;
  source?: string;
  securityQuestion?: string;
  hasSecurityQuestion?: boolean;
  user?: {
    username: string;
    role: string;
    fullName: string;
    maskedEmail: string;
    phoneMasked?: string;
    isBlocked?: boolean;
    securityQuestion?: string;
  };
  message?: string;
  error?: string;
}> {
  try {
    const res = await csrfFetch('/api/auth/verify-email-db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: identifier })
    });
    const json = await safeResponseJson(res);
    if (res.ok && json) {
      return json;
    }
    return { success: false, exists: false, error: json?.error || 'Failed to verify email in database.' };
  } catch (err: any) {
    return { success: false, exists: false, error: err?.message || 'Network error verifying email.' };
  }
}

export async function resetPasswordViaSecurityQuestion(params: {
  identifier: string;
  securityAnswer: string;
  newPassword: string;
  confirmPassword?: string;
}): Promise<{
  success: boolean;
  message?: string;
  username?: string;
  error?: string;
}> {
  try {
    const res = await csrfFetch('/api/auth/reset-password-security-question', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const json = await safeResponseJson(res);
    if (res.ok && json?.success) {
      return json;
    }
    return { success: false, error: json?.error || 'Failed to reset password via security question.' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error verifying security question.' };
  }
}

export async function sendOtpViaSmtp(params: {
  email: string;
  purpose?: string;
}): Promise<{
  success: boolean;
  verifiedInDb?: boolean;
  message?: string;
  resetToken?: string;
  referenceId?: string;
  maskedDestination?: string;
  accountUsername?: string;
  accountRole?: string;
  expiresInSeconds?: number;
  smtpDelivery?: {
    status: string;
    transportType: string;
    messageId?: string;
    previewUrl?: string;
    error?: string;
  };
  demoOtp?: string;
  error?: string;
}> {
  try {
    const res = await csrfFetch('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const json = await safeResponseJson(res);
    if (res.ok && json?.success) {
      return json;
    }
    return {
      success: false,
      verifiedInDb: json?.verifiedInDb ?? false,
      error: json?.error || 'Failed to dispatch OTP verification code.'
    };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error sending OTP.' };
  }
}

export async function verifyOtpStandalone(params: {
  token: string;
  otp: string;
  email?: string;
}): Promise<{
  success: boolean;
  verified: boolean;
  email?: string;
  username?: string;
  referenceId?: string;
  message?: string;
  error?: string;
}> {
  try {
    const res = await csrfFetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const json = await safeResponseJson(res);
    if (res.ok && json?.success) {
      return json;
    }
    return { success: false, verified: false, error: json?.error || 'Invalid OTP code.' };
  } catch (err: any) {
    return { success: false, verified: false, error: err?.message || 'Network error verifying OTP.' };
  }
}

export async function getSmtpStatusClient(): Promise<{
  success: boolean;
  isConfigured: boolean;
  transportType: string;
  host: string;
  port: number;
  secure: boolean;
  userMasked: string;
  from: string;
  totalTransmissions: number;
  recentLogs: Array<{
    id: string;
    timestamp: string;
    recipient: string;
    subject: string;
    purpose: string;
    referenceId: string;
    otpMasked: string;
    status: string;
    transportType: string;
    previewUrl?: string;
    error?: string;
  }>;
  error?: string;
}> {
  try {
    const res = await csrfFetch('/api/smtp/status');
    const json = await safeResponseJson(res);
    if (res.ok && json?.success) {
      return json;
    }
    return { success: false, error: json?.error || 'Failed fetching SMTP status.' } as any;
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error fetching SMTP status.' } as any;
  }
}

export async function testSmtpSendClient(toEmail: string): Promise<{
  success: boolean;
  message: string;
  testOtp?: string;
  smtpDelivery?: any;
  error?: string;
}> {
  try {
    const res = await csrfFetch('/api/smtp/test-send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toEmail })
    });
    const json = await safeResponseJson(res);
    if (res.ok && json) {
      return json;
    }
    return { success: false, message: json?.error || 'SMTP test send failed.' };
  } catch (err: any) {
    return { success: false, message: err?.message || 'Network error during SMTP test send.' };
  }
}

export async function confirmPasswordReset(params: {
  resetToken: string;
  otp: string;
  newPassword: string;
  confirmPassword?: string;
}): Promise<{
  success: boolean;
  message?: string;
  error?: string;
}> {
  try {
    const res = await csrfFetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const json = await safeResponseJson(res);
    if (res.ok && json?.success) {
      return json;
    }
    return { success: false, error: json?.error || 'Password reset failed. Please verify code.' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error confirming password reset.' };
  }
}

