import { ManagedUser } from '../types';
import { csrfFetch, safeResponseJson } from '../lib/csrf';

export async function fetchManagedUsers(): Promise<ManagedUser[]> {
  try {
    const res = await csrfFetch('/api/managed-users');
    const json = await safeResponseJson(res);
    if (json && json.success && json.data) {
      return json.data;
    }
  } catch(err) {
    console.error('Failed to fetch managed users:', err);
  }
  return [];
}

export async function apiCreateManagedUser(user: Partial<ManagedUser>): Promise<ManagedUser | null> {
  try {
    const res = await csrfFetch('/api/managed-users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user)
    });
    const json = await safeResponseJson(res);
    if (json && json.success) return json.data;
    if (json && json.error) throw new Error(json.error);
    throw new Error(`Failed to create account (Status ${res.status})`);
  } catch(err: any) {
    console.error('Failed to create managed user:', err);
    throw err;
  }
}

export async function apiUpdateManagedUser(id: string, updates: Partial<ManagedUser>): Promise<ManagedUser | null> {
  try {
    const res = await csrfFetch(`/api/managed-users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    const json = await safeResponseJson(res);
    if (json && json.success) return json.data;
    if (json && json.error) throw new Error(json.error);
    throw new Error(`Failed to update account (Status ${res.status})`);
  } catch(err: any) {
    console.error('Failed to update managed user:', err);
    throw err;
  }
}

export async function apiDeleteManagedUser(id: string): Promise<boolean> {
  try {
    const res = await csrfFetch(`/api/managed-users/${id}`, { method: 'DELETE' });
    const json = await safeResponseJson(res);
    return !!(json && json.success);
  } catch(err) {
    console.error('Failed to delete managed user:', err);
    return false;
  }
}

export async function apiToggleBlockManagedUser(id: string, isBlocked: boolean): Promise<boolean> {
  try {
    const res = await csrfFetch(`/api/managed-users/${id}/block`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isBlocked })
    });
    const json = await safeResponseJson(res);
    return !!(json && json.success);
  } catch(err) {
    console.error('Failed to block managed user:', err);
    return false;
  }
}

export interface UserAuditLogEntry {
  id: string;
  timestamp: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'BLOCK' | 'UNBLOCK' | 'PASSWORD_RESET';
  actorId: string;
  actorName: string;
  actorRole: string;
  targetId: string;
  targetUsername: string;
  targetRole: string;
  details: string;
  ip: string;
}

export async function fetchUserAuditLogs(): Promise<UserAuditLogEntry[]> {
  try {
    const res = await csrfFetch('/api/managed-users/audit-logs');
    const json = await safeResponseJson(res);
    if (json && json.success && json.data) {
      return json.data;
    }
  } catch (err) {
    console.error('Failed to fetch user audit logs:', err);
  }
  return [];
}

export const createManagedUser = apiCreateManagedUser;
export const updateManagedUser = apiUpdateManagedUser;
export const deleteManagedUser = apiDeleteManagedUser;
export const toggleBlockManagedUser = apiToggleBlockManagedUser;


