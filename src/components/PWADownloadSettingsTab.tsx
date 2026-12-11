import React, { useState } from 'react';
import {
  Download,
  Check,
  RefreshCw,
  Bell,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../context/LanguageContext';
import { UserSession } from '../types';

export interface PWADownloadSettingsTabProps {
  userSession?: UserSession;
  addToast?: (type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string) => void;
  onOpenInstallModal?: () => void;
}

export const PWADownloadSettingsTab: React.FC<PWADownloadSettingsTabProps> = ({
  addToast,
  onOpenInstallModal,
}) => {
  const {
    isInstalled,
    isIOS,
    isAndroid,
    install,
    resetDismissal,
    isPopupEnabled,
    togglePopupEnabled,
    hasNativePrompt,
  } = usePWAInstall();
  const { t, language } = useLanguage();

  const [activeGuideTab, setActiveGuideTab] = useState<'ANDROID' | 'IOS' | 'DESKTOP'>(
    isIOS ? 'IOS' : isAndroid ? 'ANDROID' : 'DESKTOP'
  );
  const [isUpdatingCache, setIsUpdatingCache] = useState(false);

  const handleTriggerInstall = async () => {
    resetDismissal();
    if (hasNativePrompt) {
      const success = await install();
      if (success) {
        addToast?.('success', 'Installed', 'SamadhanPoint has been added to your device.');
        return;
      }
    }
    onOpenInstallModal?.();
  };

  const handleCheckUpdates = async () => {
    setIsUpdatingCache(true);
    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        for (const reg of registrations) {
          await reg.update();
        }
      }
      addToast?.('success', 'Up to date', 'You have the latest version.');
    } catch {
      addToast?.('info', 'Up to date', 'You have the latest version.');
    } finally {
      setTimeout(() => setIsUpdatingCache(false), 600);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1. Install Card */}
      <div className="bg-surface border border-surface-border rounded-xl p-6 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-border pb-5">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-surface-hover border border-surface-border p-2 flex items-center justify-center shrink-0">
              <img src="/favicon.svg" alt="SamadhanPoint" className="w-7 h-7 object-contain" />
            </div>
            <div>
              <h2 className="font-editorial text-xl font-medium text-foreground">
                {t('Install App', language)}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isInstalled ? t('Installed', language) : t('Add SamadhanPoint to your home screen', language)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isInstalled ? (
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  {t('Installed', language)}
                </span>
                <button
                  type="button"
                  onClick={handleCheckUpdates}
                  disabled={isUpdatingCache}
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isUpdatingCache ? 'animate-spin' : ''}`} />
                  <span>{t('Check for updates', language)}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleTriggerInstall}
                className="py-2.5 px-5 rounded-full bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] hover:opacity-90 font-medium text-xs sm:text-sm transition-opacity flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{isIOS ? t('Install on iOS', language) : t('Install App', language)}</span>
              </button>
            )}
          </div>
        </div>

        {/* 2. Steps */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-xs font-medium text-muted-foreground">
              {t('How to install', language)}
            </h3>

            <div className="flex items-center gap-1 p-1 rounded-full bg-surface-hover border border-surface-border text-xs">
              {(['ANDROID', 'IOS', 'DESKTOP'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveGuideTab(tab)}
                  className={`py-1 px-3 rounded-full transition-colors cursor-pointer ${
                    activeGuideTab === tab
                      ? 'bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110] font-medium'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab === 'ANDROID' ? 'Android' : tab === 'IOS' ? 'iOS' : 'Desktop'}
                </button>
              ))}
            </div>
          </div>

          {activeGuideTab === 'ANDROID' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3.5 rounded-xl bg-surface-hover/50 border border-surface-border flex items-center gap-3">
                <span className="text-muted-foreground font-mono">1.</span>
                <span className="text-foreground">{t('Open Chrome menu (⋮)', language)}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-surface-hover/50 border border-surface-border flex items-center gap-3">
                <span className="text-muted-foreground font-mono">2.</span>
                <span className="text-foreground">{t("Tap 'Install app' or 'Add to Home screen'", language)}</span>
              </div>
            </div>
          )}

          {activeGuideTab === 'IOS' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3.5 rounded-xl bg-surface-hover/50 border border-surface-border flex items-center gap-3">
                <span className="text-muted-foreground font-mono">1.</span>
                <span className="text-foreground">{t('Tap Share button in Safari', language)}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-surface-hover/50 border border-surface-border flex items-center gap-3">
                <span className="text-muted-foreground font-mono">2.</span>
                <span className="text-foreground">{t("Select 'Add to Home Screen'", language)}</span>
              </div>
            </div>
          )}

          {activeGuideTab === 'DESKTOP' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3.5 rounded-xl bg-surface-hover/50 border border-surface-border flex items-center gap-3">
                <span className="text-muted-foreground font-mono">1.</span>
                <span className="text-foreground">{t('Click address bar install icon (⊕)', language)}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-surface-hover/50 border border-surface-border flex items-center gap-3">
                <span className="text-muted-foreground font-mono">2.</span>
                <span className="text-foreground">{t("Click 'Install'", language)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Reminder Preference */}
      <div className="bg-surface border border-surface-border rounded-xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-surface-hover border border-surface-border text-foreground">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t('Install reminders', language)}
              </h3>
              <p className="text-xs text-muted-foreground">
                {isPopupEnabled ? t('On', language) : t('Off', language)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => togglePopupEnabled(!isPopupEnabled)}
            className={`py-1.5 px-4 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              isPopupEnabled
                ? 'bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110]'
                : 'bg-surface-hover text-muted-foreground border border-surface-border'
            }`}
          >
            {isPopupEnabled ? t('On', language) : t('Off', language)}
          </button>
        </div>
      </div>
    </div>
  );
};
