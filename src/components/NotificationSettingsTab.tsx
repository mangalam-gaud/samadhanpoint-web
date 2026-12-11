import React, { useState, useEffect } from 'react';
import {
  Bell,
  BellOff,
  Moon,
  Sun,
  Clock,
  Check,
  Download,
  Smartphone,
} from 'lucide-react';
import {
  useNotificationSettings,
  isCurrentlyInQuietHours,
} from '../utils/notificationSettings';
import { UserSession } from '../types';
import { AutoSubmitQueue } from './AutoSubmitQueue';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../context/LanguageContext';

export interface NotificationSettingsTabProps {
  userSession?: UserSession | null;
  addToast: (type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string, durationMs?: number) => void;
  onOpenPWAInstall?: () => void;
}

export const NotificationSettingsTab: React.FC<NotificationSettingsTabProps> = ({
  addToast,
  onOpenPWAInstall,
}) => {
  const { t, language } = useLanguage();
  const { isInstalled, isIOS, install, resetDismissal } = usePWAInstall();
  const [settings, setSettings] = useNotificationSettings();
  const [isQuietActive, setIsQuietActive] = useState<boolean>(() => isCurrentlyInQuietHours(settings));

  useEffect(() => {
    const checkQuiet = () => {
      setIsQuietActive(isCurrentlyInQuietHours(settings));
    };
    checkQuiet();
    const timer = setInterval(checkQuiet, 30000);
    return () => clearInterval(timer);
  }, [settings]);

  const handleToggleGlobal = () => {
    const nextVal = !settings.globalNotifications;
    setSettings({ globalNotifications: nextVal });
    if (nextVal) {
      addToast('success', 'Notifications On', 'You will receive status updates and alerts.', 3000);
    } else {
      addToast('info', 'Notifications Muted', 'On-screen notices are paused.', 3000);
    }
  };

  const handleToggleQuietHours = () => {
    const nextVal = !settings.quietHoursEnabled;
    setSettings({ quietHoursEnabled: nextVal });
    addToast(
      'info',
      nextVal ? 'Quiet Hours On' : 'Quiet Hours Off',
      nextVal ? `${settings.quietHoursStart} – ${settings.quietHoursEnd}` : 'Standard notifications restored.',
      3000
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* 1. Notifications */}
      <div className="p-5 sm:p-6 rounded-xl bg-surface border border-surface-border">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl shrink-0 bg-surface-hover text-foreground border border-surface-border">
              {settings.globalNotifications ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5 text-muted-foreground" />}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t('Notifications', language)}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {settings.globalNotifications ? t('Active', language) : t('Muted', language)}
              </p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={settings.globalNotifications}
              onChange={handleToggleGlobal}
              className="sr-only peer"
            />
            <div className="w-12 h-7 bg-slate-200 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-5.5 after:w-5.5 after:transition-all peer-checked:bg-[#1e1d1b] dark:peer-checked:bg-[#d4b98c]" />
          </label>
        </div>
      </div>

      {/* 2. Quiet Hours */}
      <div className="p-5 sm:p-6 rounded-xl bg-surface border border-surface-border space-y-5">
        <div className="flex items-center justify-between gap-4 border-b border-surface-border pb-4">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl shrink-0 bg-surface-hover text-foreground border border-surface-border">
              {settings.quietHoursEnabled ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5 text-muted-foreground" />}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t('Quiet Hours', language)}
              </h3>
              {settings.quietHoursEnabled && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {isQuietActive ? t('Active now', language) : `${settings.quietHoursStart} – ${settings.quietHoursEnd}`}
                </p>
              )}
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={settings.quietHoursEnabled}
              onChange={handleToggleQuietHours}
              className="sr-only peer"
            />
            <div className="w-12 h-7 bg-slate-200 dark:bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-5.5 after:w-5.5 after:transition-all peer-checked:bg-[#1e1d1b] dark:peer-checked:bg-[#d4b98c]" />
          </label>
        </div>

        <div className={`space-y-4 transition-opacity ${settings.quietHoursEnabled ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-surface-hover/50 border border-surface-border space-y-1.5">
              <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>{t('Start Time', language)}</span>
              </label>
              <input
                type="time"
                value={settings.quietHoursStart}
                onChange={(e) => setSettings({ quietHoursStart: e.target.value })}
                className="w-full bg-surface border border-surface-border rounded-lg px-3 py-2 text-sm font-mono text-foreground outline-none focus:border-foreground/40"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-surface-hover/50 border border-surface-border space-y-1.5">
              <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>{t('End Time', language)}</span>
              </label>
              <input
                type="time"
                value={settings.quietHoursEnd}
                onChange={(e) => setSettings({ quietHoursEnd: e.target.value })}
                className="w-full bg-surface border border-surface-border rounded-lg px-3 py-2 text-sm font-mono text-foreground outline-none focus:border-foreground/40"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-surface-hover/50 border border-surface-border space-y-1.5">
              <label className="text-[11px] font-medium text-muted-foreground block">
                {t('Days', language)}
              </label>
              <select
                value={settings.quietHoursDays}
                onChange={(e) => setSettings({ quietHoursDays: e.target.value as any })}
                className="w-full bg-surface border border-surface-border rounded-lg px-3 py-2 text-xs font-medium text-foreground outline-none cursor-pointer"
              >
                <option value="DAILY">{t('Every Day', language)}</option>
                <option value="WEEKDAYS">{t('Weekdays Only', language)}</option>
                <option value="WEEKENDS">{t('Weekends Only', language)}</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-medium text-muted-foreground block">
              {t('During quiet hours', language)}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { key: 'CRITICAL_ONLY' as const, label: 'Urgent Only' },
                { key: 'MUTE_ALL' as const, label: 'Mute All' },
                { key: 'SILENT_QUEUE' as const, label: 'Deliver Silently' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSettings({ quietHoursFrequency: opt.key })}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                    settings.quietHoursFrequency === opt.key
                      ? 'bg-[#7d6340]/10 dark:bg-[#d4b98c]/15 border-[#7d6340]/45 dark:border-[#d4b98c]/45'
                      : 'bg-surface hover:bg-surface-hover border-surface-border'
                  }`}
                >
                  <span className="text-xs font-medium text-foreground">{t(opt.label, language)}</span>
                  {settings.quietHoursFrequency === opt.key && (
                    <Check className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Saved Offline Reports */}
      <AutoSubmitQueue
        embedded={true}
        isFloating={false}
        onNotification={addToast}
      />

      {/* Offline Banner Preference */}
      <div className="p-4 sm:p-5 rounded-xl bg-surface border border-surface-border space-y-2.5">
        <label className="text-xs font-medium text-foreground block">
          {t('Offline Banner', language)}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[
            { key: 'HIDDEN' as const, label: 'Hidden' },
            { key: 'ALWAYS_VISIBLE' as const, label: 'Show banner' },
          ].map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setSettings({ autoSubmitQueueDisplay: opt.key })}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                settings.autoSubmitQueueDisplay === opt.key
                  ? 'bg-[#7d6340]/10 dark:bg-[#d4b98c]/15 border-[#7d6340]/45 dark:border-[#d4b98c]/45'
                  : 'bg-surface hover:bg-surface-hover border-surface-border'
              }`}
            >
              <span className="text-xs font-medium text-foreground">{t(opt.label, language)}</span>
              {settings.autoSubmitQueueDisplay === opt.key && (
                <Check className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Install App */}
      <div className="p-5 sm:p-6 rounded-xl bg-surface border border-surface-border">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-surface-hover border border-surface-border flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-foreground" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t('SamadhanPoint App', language)}
              </h3>
              <p className="text-xs text-muted-foreground">
                {isInstalled ? t('Installed', language) : t('Available for your device', language)}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {isInstalled ? (
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                {t('Installed', language)}
              </span>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  resetDismissal();
                  if (onOpenPWAInstall) {
                    onOpenPWAInstall();
                  } else {
                    await install();
                  }
                }}
                className="px-4 py-2 rounded-full bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] hover:opacity-90 text-xs font-medium flex items-center gap-2 cursor-pointer transition-opacity"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isIOS ? t('Install on iOS', language) : t('Install App', language)}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
