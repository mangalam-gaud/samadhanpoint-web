import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  WifiOff,
  UploadCloud,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ChevronRight,
  X,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  getPendingOfflineComplaints,
  removeOfflineComplaint,
  OfflineGrievancePayload,
} from '../utils/offlineQueue';
import { getNotificationSettings } from '../utils/notificationSettings';
import { Grievance } from '../types';
import { csrfFetch, safeResponseJson } from '../lib/csrf';
import { useLanguage } from '../context/LanguageContext';
import { apiContentTranslator } from '../lib/apiContentTranslator';

export type DispatchState = 'IDLE' | 'NETWORK_DETECTED' | 'DISPATCHING' | 'SUCCESS' | 'ERROR';

export interface AutoSubmitQueueProps {
  onGrievancesSynced?: (syncedRecords: Grievance[]) => void;
  onNotification?: (type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string) => void;
  className?: string;
  isFloating?: boolean;
  headless?: boolean;
  embedded?: boolean;
}

const STORAGE_KEY_AUTO_DISPATCH = 'SAMADHAN_AUTO_SUBMIT_ENABLED';

export const AutoSubmitQueue: React.FC<AutoSubmitQueueProps> = ({
  onGrievancesSynced,
  onNotification,
  className = '',
  isFloating = false,
  headless = false,
  embedded = false,
}) => {
  const { language, t } = useLanguage();
  const [items, setItems] = useState<OfflineGrievancePayload[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [dispatchState, setDispatchState] = useState<DispatchState>('IDLE');
  const [dispatchProgress, setDispatchProgress] = useState<{
    current: number;
    total: number;
    currentId?: string;
  }>({ current: 0, total: 0 });

  const [lastSyncedRecords, setLastSyncedRecords] = useState<Grievance[]>([]);
  const [lastSyncedTime, setLastSyncedTime] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [inspectItem, setInspectItem] = useState<OfflineGrievancePayload | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDismissed, setIsDismissed] = useState<boolean>(false);

  const [autoDispatchEnabled, setAutoDispatchEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_AUTO_DISPATCH) !== 'false';
    } catch {
      return true;
    }
  });

  const onGrievancesSyncedRef = useRef(onGrievancesSynced);
  onGrievancesSyncedRef.current = onGrievancesSynced;

  const onNotificationRef = useRef(onNotification);
  onNotificationRef.current = onNotification;

  const isDispatchingRef = useRef(false);

  const refreshQueue = useCallback(async () => {
    try {
      const pending = await getPendingOfflineComplaints();
      setItems(pending);
    } catch (err) {
      console.warn('[AutoSubmitQueue] Could not read offline queue:', err);
    }
  }, []);

  const pingServiceWorker = useCallback(() => {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      try {
        navigator.serviceWorker.controller.postMessage({ type: 'PING_SW_NETWORK' });
      } catch {
        // Silent background check
      }
    }
  }, []);

  const dispatchQueue = useCallback(async (isManualTrigger = false) => {
    if (isDispatchingRef.current) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (isManualTrigger) {
        onNotificationRef.current?.(
          'warning',
          'Offline',
          'Your saved reports will be sent automatically once you reconnect.'
        );
      }
      return;
    }

    const currentItems = await getPendingOfflineComplaints();
    if (currentItems.length === 0) {
      setDispatchState('IDLE');
      return;
    }

    isDispatchingRef.current = true;
    setDispatchState('DISPATCHING');
    setErrorMessage(null);
    setDispatchProgress({ current: 0, total: currentItems.length });

    const syncedRecords: Grievance[] = [];
    const errors: { item: OfflineGrievancePayload; error: string }[] = [];

    const sessionStr = sessionStorage.getItem('NAGRIK_MITRA_JWT_SESSION') || sessionStorage.getItem('MANGAUD_JWT_SESSION');
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (sessionStr) {
      try {
        const session = JSON.parse(sessionStr);
        if (session.token) {
          headers['Authorization'] = `Bearer ${session.token}`;
        }
      } catch (_) {}
    }

    try {
      for (let i = 0; i < currentItems.length; i++) {
        const item = currentItems[i];
        setDispatchProgress({
          current: i + 1,
          total: currentItems.length,
          currentId: item.id,
        });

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
          };

          const res = await csrfFetch('/api/grievances', {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
          });
          const data = await safeResponseJson(res);

          if (!data || !data.success || !data.data) {
            throw new Error(data?.error || `Could not submit ${item.id}`);
          }

          const createdGrievance: Grievance = data.data;
          syncedRecords.push(createdGrievance);
          await removeOfflineComplaint(item.id);
        } catch (itemErr: any) {
          errors.push({ item, error: itemErr.message || 'Submission failed' });
        }
      }

      await refreshQueue();

      if (syncedRecords.length > 0) {
        setLastSyncedRecords(syncedRecords);
        setLastSyncedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        setDispatchState('SUCCESS');

        onNotificationRef.current?.(
          'success',
          'Reports Sent',
          `Submitted ${syncedRecords.length} saved report(s).`
        );

        if (onGrievancesSyncedRef.current) {
          onGrievancesSyncedRef.current(syncedRecords);
        }

        window.dispatchEvent(new CustomEvent('grievances-synced', { detail: { syncedRecords } }));

        setTimeout(() => {
          setDispatchState('IDLE');
        }, 4000);
      }

      if (errors.length > 0) {
        setDispatchState('ERROR');
        setErrorMessage(`${errors.length} report(s) could not be sent yet. Retrying shortly.`);
        setRetryCountdown(10);
      }
    } catch (globalErr: any) {
      setDispatchState('ERROR');
      setErrorMessage(globalErr.message || 'Could not send saved reports.');
      setRetryCountdown(15);
    } finally {
      isDispatchingRef.current = false;
    }
  }, [refreshQueue]);

  useEffect(() => {
    if (retryCountdown === null) return;
    if (retryCountdown <= 0) {
      setRetryCountdown(null);
      if (isOnline && autoDispatchEnabled) {
        dispatchQueue(false);
      }
      return;
    }

    const timer = setTimeout(() => {
      setRetryCountdown(prev => (prev !== null ? prev - 1 : null));
    }, 1000);

    return () => clearTimeout(timer);
  }, [retryCountdown, isOnline, autoDispatchEnabled, dispatchQueue]);

  useEffect(() => {
    refreshQueue();
    pingServiceWorker();

    const handleBrowserOnline = () => {
      setIsOnline(true);
      setIsDismissed(false);
      pingServiceWorker();

      if (autoDispatchEnabled) {
        setDispatchState('NETWORK_DETECTED');
        setTimeout(() => {
          dispatchQueue(false);
        }, 800);
      }
    };

    const handleBrowserOffline = () => {
      setIsOnline(false);
      setDispatchState('IDLE');
      setIsDismissed(false);
    };

    const handleQueueUpdated = () => {
      refreshQueue();
    };

    const handleServiceWorkerMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data) return;

      if (data.type === 'SW_ONLINE_DETECTED') {
        setIsOnline(true);
        refreshQueue();

        if (autoDispatchEnabled && !isDispatchingRef.current) {
          setDispatchState('NETWORK_DETECTED');
          setTimeout(() => {
            dispatchQueue(false);
          }, 600);
        }
      } else if (data.type === 'SW_NETWORK_STATUS') {
        setIsOnline(data.isOnline);
      } else if (data.type === 'OFFLINE_TICKETS_SYNCED') {
        refreshQueue();
        if (onGrievancesSyncedRef.current) {
          onGrievancesSyncedRef.current([]);
        }
      }
    };

    window.addEventListener('online', handleBrowserOnline);
    window.addEventListener('offline', handleBrowserOffline);
    window.addEventListener('offline-queue-updated', handleQueueUpdated);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);
    }

    const pollInterval = setInterval(() => {
      refreshQueue();
      if (navigator.onLine) {
        pingServiceWorker();
        if (items.length > 0 && autoDispatchEnabled && !isDispatchingRef.current && dispatchState !== 'DISPATCHING') {
          dispatchQueue(false);
        }
      }
    }, 18000);

    return () => {
      window.removeEventListener('online', handleBrowserOnline);
      window.removeEventListener('offline', handleBrowserOffline);
      window.removeEventListener('offline-queue-updated', handleQueueUpdated);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage);
      }
      clearInterval(pollInterval);
    };
  }, [autoDispatchEnabled, dispatchQueue, pingServiceWorker, refreshQueue, items.length, dispatchState]);

  const handleToggleAutoDispatch = () => {
    const nextVal = !autoDispatchEnabled;
    setAutoDispatchEnabled(nextVal);
    try {
      localStorage.setItem(STORAGE_KEY_AUTO_DISPATCH, String(nextVal));
    } catch (_) {}

    onNotificationRef.current?.(
      'info',
      nextVal ? 'Auto-send enabled' : 'Auto-send paused',
      nextVal
        ? 'Saved reports will send automatically when you are online.'
        : 'Saved reports will wait until you send them manually.'
    );
  };

  const handleDeleteItem = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    await removeOfflineComplaint(id);
    await refreshQueue();
    setConfirmDeleteId(null);
    if (inspectItem?.id === id) {
      setInspectItem(null);
    }
  };

  const pendingCount = items.length;

  if (headless) {
    return null;
  }

  const renderQueueBody = () => (
    <>
      {/* Connection & Auto-Send Setting */}
      <div className="p-4 rounded-xl bg-surface-hover/60 border border-surface-border space-y-3">
        <div className="flex items-center justify-between text-xs gap-2">
          <span className="font-medium text-foreground">
            {isOnline ? t('Online', language) : t('Offline', language)}
          </span>
          {lastSyncedTime && (
            <span className="text-muted-foreground">
              {t('Last sent', language)} · {lastSyncedTime}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-surface-border/60 gap-4">
          <div>
            <span className="text-xs font-medium text-foreground block">
              {t('Send automatically when online', language)}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {t('Saved reports submit as soon as your connection returns.', language)}
            </span>
          </div>
          <button
            type="button"
            onClick={handleToggleAutoDispatch}
            aria-label="Toggle automatic submission"
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
              autoDispatchEnabled ? 'bg-[#1e1d1b] dark:bg-[#d4b98c]' : 'bg-surface-border'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-[#f6f5f0] dark:bg-[#111110] shadow ring-0 transition duration-200 ease-in-out ${
                autoDispatchEnabled ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          {retryCountdown !== null && (
            <span className="font-mono text-[11px] shrink-0">{retryCountdown}s</span>
          )}
        </div>
      )}

      {/* Pending Reports List */}
      <div className="space-y-2.5">
        <div className="text-xs font-medium text-muted-foreground">
          {t('Pending reports', language)} ({items.length})
        </div>

        {items.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground bg-surface-hover/30 rounded-xl border border-surface-border/70">
            <CheckCircle2 className="w-7 h-7 mx-auto text-emerald-600/80 dark:text-emerald-400/80 mb-2" />
            <p className="text-xs font-medium text-foreground">{t('No pending reports', language)}</p>
            <p className="text-[11px] mt-1 max-w-xs mx-auto">
              {t('Reports saved without internet appear here until sent.', language)}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {items.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-surface border border-surface-border transition-colors flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span className="font-mono text-foreground">{item.id}</span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                <p className="text-xs text-foreground line-clamp-2">{item.originalText}</p>

                <div className="flex items-center justify-between pt-2 border-t border-surface-border/60 text-[11px] text-muted-foreground gap-2">
                  <span className="truncate">
                    {t(item.category || 'General', language)} · {apiContentTranslator.translateWard(item.ward, language)}
                    {item.attachments && item.attachments.length > 0 && ` · ${item.attachments.length} ${t('photos', language)}`}
                  </span>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => setInspectItem(inspectItem?.id === item.id ? null : item)}
                      className="text-foreground hover:opacity-75 font-medium cursor-pointer"
                    >
                      {t('Details', language)}
                    </button>
                    {confirmDeleteId === item.id ? (
                      <span className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => handleDeleteItem(item.id, e)}
                          className="text-rose-600 dark:text-rose-400 font-medium cursor-pointer"
                        >
                          {t('Remove', language)}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {t('Cancel', language)}
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="text-rose-500 hover:text-rose-600 font-medium cursor-pointer"
                      >
                        {t('Delete', language)}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Details Drawer */}
      {inspectItem && (
        <div className="p-3.5 rounded-xl bg-surface-hover/50 border border-surface-border text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium text-foreground">{inspectItem.id}</span>
            <button
              type="button"
              onClick={() => setInspectItem(null)}
              className="text-muted-foreground hover:text-foreground text-[11px] cursor-pointer"
            >
              {t('Close', language)}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-muted-foreground">
            <div>{t('Name', language)}: <span className="text-foreground">{inspectItem.citizenName}</span></div>
            <div>{t('Ward', language)}: <span className="text-foreground">{apiContentTranslator.translateWard(inspectItem.ward, language)}</span></div>
          </div>
          <p className="text-[11px] text-foreground leading-relaxed">{inspectItem.originalText}</p>
        </div>
      )}
    </>
  );

  // Embedded mode inside Settings
  if (embedded) {
    return (
      <div className={`p-5 sm:p-6 rounded-xl bg-surface border border-surface-border space-y-5 ${className}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-border pb-4">
          <div className="space-y-1">
            <h3 className="font-editorial text-lg font-medium text-foreground">
              {t('Saved Offline', language)}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t('Reports created without internet are saved here and sent automatically.', language)}
            </p>
          </div>

          {isOnline && items.length > 0 && (
            <button
              type="button"
              onClick={() => dispatchQueue(true)}
              disabled={dispatchState === 'DISPATCHING'}
              className="px-4 py-2 bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] hover:opacity-90 font-medium text-xs rounded-full transition-opacity cursor-pointer disabled:opacity-50 flex items-center gap-1.5 self-start sm:self-center"
            >
              {dispatchState === 'DISPATCHING' ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{t('Sending', language)} ({dispatchProgress.current}/{dispatchProgress.total})</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>{t('Send now', language)} ({items.length})</span>
                </>
              )}
            </button>
          )}
        </div>

        {renderQueueBody()}
      </div>
    );
  }

  // Floating banner only when explicitly opted-in via settings
  if (isFloating) {
    const prefs = getNotificationSettings();
    if (prefs.autoSubmitQueueDisplay !== 'ALWAYS_VISIBLE' || isDismissed) {
      return null;
    }
  } else {
    return null;
  }

  return (
    <>
      <div
        className={`${
          isFloating
            ? 'fixed bottom-16 sm:bottom-4 left-3 right-3 sm:left-auto sm:right-4 z-40 max-w-md'
            : 'w-full'
        } ${className}`}
      >
        <div
          onClick={() => setIsModalOpen(true)}
          className="group p-3 rounded-2xl shadow-lg border backdrop-blur-md transition-all duration-300 cursor-pointer flex items-center justify-between gap-3 text-xs bg-[#191817]/95 border-white/15 text-[#f2efe9]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl shrink-0 bg-white/10 text-[#f2efe9]">
              {!isOnline ? (
                <WifiOff className="w-4 h-4 text-amber-400" />
              ) : dispatchState === 'DISPATCHING' ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : dispatchState === 'SUCCESS' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : pendingCount > 0 ? (
                <UploadCloud className="w-4 h-4 text-[#d4b98c]" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-medium">
                {!isOnline ? (
                  <span>{t('Offline', language)}</span>
                ) : dispatchState === 'DISPATCHING' ? (
                  <span>{t('Sending saved reports', language)} ({dispatchProgress.current}/{dispatchProgress.total})</span>
                ) : dispatchState === 'NETWORK_DETECTED' ? (
                  <span>{t('Back online', language)}</span>
                ) : dispatchState === 'SUCCESS' ? (
                  <span>{t('Reports sent', language)}</span>
                ) : pendingCount > 0 ? (
                  <span>{pendingCount} {t('saved offline', language)}</span>
                ) : (
                  <span>{t('All reports sent', language)}</span>
                )}
              </div>

              <p className="text-[11px] opacity-75 truncate">
                {!isOnline
                  ? t('New reports will be saved on this device.', language)
                  : dispatchState === 'DISPATCHING'
                  ? t('Submitting now...', language)
                  : dispatchState === 'SUCCESS'
                  ? `${lastSyncedRecords.length} ${t('submitted', language)}`
                  : dispatchState === 'ERROR' && retryCountdown !== null
                  ? `${t('Retrying in', language)} ${retryCountdown}s`
                  : pendingCount > 0
                  ? t('Ready to send', language)
                  : t('Online', language)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-full text-[11px] font-medium transition-colors cursor-pointer flex items-center gap-1"
              >
                <span>{t('View', language)}</span>
                <ChevronRight className="w-3 h-3 opacity-70" />
              </button>
            )}

            {isOnline && pendingCount > 0 && (
              <button
                type="button"
                onClick={() => dispatchQueue(true)}
                disabled={dispatchState === 'DISPATCHING'}
                className="px-3 py-1 bg-[#f2efe9] hover:opacity-90 text-[#111110] rounded-full text-[11px] font-medium transition-opacity cursor-pointer disabled:opacity-50 flex items-center gap-1"
              >
                {dispatchState === 'DISPATCHING' ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <>
                    <Send className="w-3 h-3" />
                    <span>{t('Send', language)}</span>
                  </>
                )}
              </button>
            )}

            {isFloating && pendingCount === 0 && (
              <button
                type="button"
                onClick={() => setIsDismissed(true)}
                className="p-1 text-white/60 hover:text-white rounded-lg transition-colors cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111110]/70 backdrop-blur-sm">
          <div className="bg-surface border border-surface-border rounded-2xl max-w-xl w-full p-5 shadow-2xl flex flex-col max-h-[88vh] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-surface-border">
              <div>
                <h3 className="font-editorial text-lg font-medium text-foreground">
                  {t('Saved Offline', language)}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {t('Reports created without internet are saved here.', language)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setInspectItem(null);
                }}
                className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-surface-hover cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {renderQueueBody()}
            </div>

            <div className="pt-3 border-t border-surface-border flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-3.5 py-1.5 text-xs text-muted-foreground hover:text-foreground font-medium rounded-full hover:bg-surface-hover cursor-pointer"
              >
                {t('Close', language)}
              </button>

              {isOnline && items.length > 0 && (
                <button
                  type="button"
                  onClick={() => dispatchQueue(true)}
                  disabled={dispatchState === 'DISPATCHING'}
                  className="px-4 py-1.5 bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] hover:opacity-90 font-medium text-xs rounded-full cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {dispatchState === 'DISPATCHING' ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>{t('Sending', language)} ({dispatchProgress.current}/{dispatchProgress.total})</span>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>{t('Send now', language)} ({items.length})</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
