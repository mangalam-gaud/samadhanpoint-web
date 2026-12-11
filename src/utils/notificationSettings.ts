import { useState, useEffect, useCallback } from 'react';

export interface NotificationPreferences {
  // Master Global Notifications Toggle
  globalNotifications: boolean;
  
  // Quiet Hours Schedule
  quietHoursEnabled: boolean;
  quietHoursStart: string; // 24-hour format "HH:MM" e.g. "22:00"
  quietHoursEnd: string;   // 24-hour format "HH:MM" e.g. "07:00"
  quietHoursFrequency: 'MUTE_ALL' | 'CRITICAL_ONLY' | 'SILENT_QUEUE';
  quietHoursDays: 'DAILY' | 'WEEKDAYS' | 'WEEKENDS';

  // On-Screen Notification Behavior
  maxOnScreenQueue: number;     // Strict queue cap: max 3 notifications on screen
  autoDismissSeconds: number;   // Auto-dismissal ceiling: max 3 seconds

  // Sound and Tone
  soundEnabled: boolean;

  // Auto-Submit Offline Queue On-Screen Indicator Display Mode
  autoSubmitQueueDisplay: 'ONLY_OFFLINE_OR_SYNCING' | 'HIDDEN' | 'ALWAYS_VISIBLE';

  // Category Subscriptions
  slaBreachAlerts: boolean;
  statusUpdates: boolean;
  dispatchAlerts: boolean;
  systemAnnouncements: boolean;
}

const STORAGE_KEY = 'NAGRIK_NOTIFICATION_PREFS_V1';

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  globalNotifications: true,
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  quietHoursFrequency: 'CRITICAL_ONLY',
  quietHoursDays: 'DAILY',
  maxOnScreenQueue: 3,        // Exactly 3 notifications on screen
  autoDismissSeconds: 3,      // Exactly max 3 seconds duration
  soundEnabled: false,
  autoSubmitQueueDisplay: 'HIDDEN', // Hidden on screen by default; fully accessible in Settings
  slaBreachAlerts: true,
  statusUpdates: true,
  dispatchAlerts: true,
  systemAnnouncements: true,
};

export function getNotificationSettings(): NotificationPreferences {
  if (typeof window === 'undefined') return DEFAULT_NOTIFICATION_PREFERENCES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_NOTIFICATION_PREFERENCES;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      ...parsed,
      autoSubmitQueueDisplay: parsed.autoSubmitQueueDisplay === 'ALWAYS_VISIBLE' ? 'ALWAYS_VISIBLE' : 'HIDDEN',
      // Enforce strict user bounds
      maxOnScreenQueue: 3,
      autoDismissSeconds: Math.min(3, Math.max(1, parsed.autoDismissSeconds ?? 3)),
    };
  } catch (e) {
    return DEFAULT_NOTIFICATION_PREFERENCES;
  }
}

export function saveNotificationSettings(prefs: NotificationPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    const bounded: NotificationPreferences = {
      ...prefs,
      maxOnScreenQueue: 3,
      autoDismissSeconds: Math.min(3, Math.max(1, prefs.autoDismissSeconds ?? 3)),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bounded));
    window.dispatchEvent(new CustomEvent('nagrik-notification-settings-changed', { detail: bounded }));
  } catch (e) {
    console.error('Failed to save notification preferences', e);
  }
}

/**
 * Checks whether the current local time falls within the configured Quiet Hours window.
 */
export function isCurrentlyInQuietHours(prefs: NotificationPreferences = getNotificationSettings()): boolean {
  if (!prefs.quietHoursEnabled) return false;

  const now = new Date();
  const day = now.getDay(); // 0 is Sunday, 6 is Saturday

  // Check days restriction
  if (prefs.quietHoursDays === 'WEEKDAYS' && (day === 0 || day === 6)) {
    return false;
  }
  if (prefs.quietHoursDays === 'WEEKENDS' && day !== 0 && day !== 6) {
    return false;
  }

  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const [startH, startM] = (prefs.quietHoursStart || '22:00').split(':').map(Number);
  const [endH, endM] = (prefs.quietHoursEnd || '07:00').split(':').map(Number);

  const startMinutes = (startH || 0) * 60 + (startM || 0);
  const endMinutes = (endH || 0) * 60 + (endM || 0);

  if (startMinutes <= endMinutes) {
    // Daytime interval (e.g. 13:00 to 15:00)
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  } else {
    // Overnight interval (e.g. 22:00 to 07:00)
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
  }
}

/**
 * Evaluates whether an on-screen toast or sound should be allowed to render.
 */
export function shouldShowOnScreenNotification(
  type: 'success' | 'warning' | 'error' | 'info' = 'info',
  isCriticalAlert: boolean = false
): boolean {
  const prefs = getNotificationSettings();

  // 1. Global Notifications Master Switch
  if (!prefs.globalNotifications) {
    return false;
  }

  // 2. Quiet Hours Schedule Check
  if (isCurrentlyInQuietHours(prefs)) {
    if (prefs.quietHoursFrequency === 'MUTE_ALL') {
      return false;
    }
    if (prefs.quietHoursFrequency === 'CRITICAL_ONLY') {
      // Only allow critical alerts or system errors
      return isCriticalAlert || type === 'error';
    }
  }

  return true;
}

/**
 * React hook to read and update notification preferences with live cross-tab & in-window synchronization.
 */
export function useNotificationSettings(): [
  NotificationPreferences,
  (updater: Partial<NotificationPreferences> | ((prev: NotificationPreferences) => NotificationPreferences)) => void
] {
  const [settings, setSettings] = useState<NotificationPreferences>(getNotificationSettings);

  useEffect(() => {
    const handleUpdate = () => {
      setSettings(getNotificationSettings());
    };

    window.addEventListener('nagrik-notification-settings-changed', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('nagrik-notification-settings-changed', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  const updateSettings = useCallback(
    (updater: Partial<NotificationPreferences> | ((prev: NotificationPreferences) => NotificationPreferences)) => {
      setSettings(prev => {
        const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        saveNotificationSettings(next);
        return next;
      });
    },
    []
  );

  return [settings, updateSettings];
}
