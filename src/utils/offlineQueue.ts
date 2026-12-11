import { Grievance } from '../types';
import { csrfFetch, safeResponseJson } from '../lib/csrf';

const DB_NAME = 'SamadhanPointGrievanceOfflineDB';
const DB_VERSION = 2; // Incremented for full feature support
const STORE_NAME = 'offlineGrievanceQueue';

export interface OfflineGrievancePayload {
  id: string; // Temporary local ID
  citizenName: string;
  contactEmail: string;
  contactMobile?: string;
  ward: string;
  city: string;
  pincode: string;
  streetAddress?: string;
  roomNo?: string;
  landmark?: string;
  locality?: string;
  category?: string;
  otherCategoryDetail?: string;
  urgency?: string;
  priority?: string;
  isEmergency?: boolean;
  coordinates?: [number, number];
  gpsAccuracyMeters?: number;
  locationConfirmed?: boolean;
  locationMatchMode?: string;
  geoTimestamp?: string;
  attachments?: any[];
  originalText: string;
  analysis?: any;
  createdAt: string;
  status: 'PENDING_OFFLINE_SYNC';
}

/**
 * Initializes and opens the IndexedDB instance for offline grievance storage.
 */
function openOfflineDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB is not supported in this environment.'));
      return;
    }

    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onsuccess = (event: Event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        db.onversionchange = () => {
          try { db.close(); } catch (_) {}
        };
        db.onclose = () => {
          // Connection closed
        };
        resolve(db);
      };

      request.onerror = (event: Event) => {
        reject((event.target as IDBOpenDBRequest).error || new Error('Failed to open IndexedDB'));
      };
    } catch (err) {
      reject(err);
    }
  });
}

let isSyncInProgress = false;

/**
 * Gets the current count of pending offline grievances.
 */
export async function getPendingOfflineCount(): Promise<number> {
  const pending = await getPendingOfflineComplaints();
  return pending.length;
}

/**
 * Saves a new complaint to IndexedDB when offline.
 */
export async function saveOfflineComplaint(payload: Omit<OfflineGrievancePayload, 'id' | 'createdAt' | 'status'>): Promise<OfflineGrievancePayload> {
  const currentYear = new Date().getFullYear();
  const tempId = `OFFLINE-MUM-${currentYear}-${Date.now().toString().slice(-6)}`;

  const fullRecord: OfflineGrievancePayload = {
    ...payload,
    id: tempId,
    createdAt: new Date().toISOString(),
    status: 'PENDING_OFFLINE_SYNC',
  };

  try {
    const db = await openOfflineDB();
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.add(fullRecord);

        request.onsuccess = () => {
          try { db.close(); } catch (_) {}
          resolve();
        };
        request.onerror = () => {
          try { db.close(); } catch (_) {}
          resolve();
        };
      } catch (e) {
        try { db.close(); } catch (_) {}
        resolve();
      }
    });
  } catch (err) {
    console.warn('Failed to save offline complaint to IndexedDB:', err);
  }

  // Notify listeners that queue has been updated
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('offline-queue-updated', { detail: { item: fullRecord } }));
  }

  return fullRecord;
}

/**
 * Retrieves all pending offline complaints stored in IndexedDB.
 */
export async function getPendingOfflineComplaints(): Promise<OfflineGrievancePayload[]> {
  try {
    const db = await openOfflineDB();
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const request = store.getAll();

        request.onsuccess = () => {
          try { db.close(); } catch (_) {}
          resolve(request.result || []);
        };
        request.onerror = () => {
          try { db.close(); } catch (_) {}
          resolve([]);
        };
      } catch (e) {
        try { db.close(); } catch (_) {}
        resolve([]);
      }
    });
  } catch (err) {
    console.warn('Could not open offline IndexedDB:', err);
    return [];
  }
}

/**
 * Removes a complaint from IndexedDB after successful synchronization.
 */
export async function removeOfflineComplaint(id: string): Promise<void> {
  try {
    const db = await openOfflineDB();
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.delete(id);

        request.onsuccess = () => {
          try { db.close(); } catch (_) {}
          resolve();
        };
        request.onerror = () => {
          try { db.close(); } catch (_) {}
          resolve();
        };
      } catch (e) {
        try { db.close(); } catch (_) {}
        resolve();
      }
    });
  } catch (err) {
    console.warn('Failed to remove offline complaint from IndexedDB:', err);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('offline-queue-updated', { detail: { removedId: id } }));
  }
}

/**
 * Alias for saveOfflineComplaint for grievance terminology compatibility
 */
export const saveOfflineGrievance = saveOfflineComplaint;

/**
 * Clears all pending records from the offline queue.
 */
export async function clearOfflineQueue(): Promise<void> {
  try {
    const db = await openOfflineDB();
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.clear();

        request.onsuccess = () => {
          try { db.close(); } catch (_) {}
          resolve();
        };
        request.onerror = () => {
          try { db.close(); } catch (_) {}
          resolve();
        };
      } catch (e) {
        try { db.close(); } catch (_) {}
        resolve();
      }
    });
  } catch (err) {
    console.warn('Failed to clear offline queue:', err);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('offline-queue-updated', { detail: { cleared: true } }));
  }
}

/**
 * Automatically synchronizes all pending offline complaints to the Express backend.
 * The server processes each grievance in sequence, generates official tracking codes
 * (e.g. MUM-2026-100042) and runs all critical calculations.
 */
export async function syncPendingComplaints(
  onSingleSynced?: (item: OfflineGrievancePayload, serverData: Grievance) => void
): Promise<{ syncedCount: number; errors: any[]; syncedRecords: Grievance[] }> {
  if (isSyncInProgress) {
    return { syncedCount: 0, errors: [], syncedRecords: [] };
  }

  isSyncInProgress = true;

  try {
    const pending = await getPendingOfflineComplaints();
    if (pending.length === 0) {
      return { syncedCount: 0, errors: [], syncedRecords: [] };
    }

    let syncedCount = 0;
    const errors: any[] = [];
    const syncedRecords: Grievance[] = [];

    const sessionStr = sessionStorage.getItem('NAGRIK_MITRA_JWT_SESSION') || sessionStorage.getItem('MANGAUD_JWT_SESSION');
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (sessionStr) {
      try {
        const session = JSON.parse(sessionStr);
        if (session.token) {
          headers['Authorization'] = `Bearer ${session.token}`;
        }
      } catch (e) {}
    }

    for (const item of pending) {
      try {
        const payload = {
          citizenName: item.citizenName,
          contactEmail: item.contactEmail,
          contactMobile: item.contactMobile,
          ward: item.ward,
          city: item.city,
          pincode: item.pincode,
          streetAddress: item.streetAddress,
          roomNo: item.roomNo,
          landmark: item.landmark,
          locality: item.locality,
          category: item.category,
          otherCategoryDetail: item.otherCategoryDetail,
          urgency: item.urgency,
          priority: item.priority,
          isEmergency: item.isEmergency,
          coordinates: item.coordinates,
          gpsAccuracyMeters: item.gpsAccuracyMeters,
          locationConfirmed: item.locationConfirmed ?? true,
          locationMatchMode: item.locationMatchMode,
          geoTimestamp: item.geoTimestamp,
          attachments: item.attachments,
          originalText: item.originalText,
          analysis: item.analysis,
          createdAt: item.createdAt,
          offlineCreatedAt: item.createdAt,
        };
        
        const res = await csrfFetch('/api/grievances', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload)
        });
        const data = await safeResponseJson(res);
        
        if (!data || !data.success || !data.data) {
          throw new Error(data?.error || 'Failed to sync offline grievance');
        }
        
        const newGrievance: Grievance = data.data;
        await removeOfflineComplaint(item.id);
        syncedCount++;
        syncedRecords.push(newGrievance);

        if (onSingleSynced) {
          onSingleSynced(item, newGrievance);
        }
      } catch (err: any) {
        console.error(`Failed to sync offline item ${item.id}:`, err);
        errors.push({ item, error: err.message });
      }
    }

    if (syncedCount > 0 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('offline-tickets-synced', { 
        detail: { syncedCount, syncedRecords } 
      }));
    }

    return { syncedCount, errors, syncedRecords };
  } finally {
    isSyncInProgress = false;
  }
}
