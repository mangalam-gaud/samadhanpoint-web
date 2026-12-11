import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  Download,
  X,
  Laptop,
  RefreshCw,
  CheckCircle2,
  Share,
  MoreVertical,
  MonitorDown,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../context/LanguageContext';
import { Logo } from './Logo';

export interface PWAInstallPopupProps {
  forceOpen?: boolean;
  onClose?: () => void;
}

export const PWAInstallPopup: React.FC<PWAInstallPopupProps> = ({ forceOpen = false, onClose }) => {
  const {
    isInstalled,
    isIOS,
    isAndroid,
    install,
    dismissPrompt,
    resetDismissal,
    shouldShowPopup,
    hasNativePrompt,
  } = usePWAInstall();
  const { t, language } = useLanguage();

  const [activeTab, setActiveTab] = useState<'ANDROID' | 'IOS' | 'DESKTOP'>(
    isIOS ? 'IOS' : isAndroid ? 'ANDROID' : 'DESKTOP'
  );
  const [showFullModal, setShowFullModal] = useState<boolean>(forceOpen);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (forceOpen) {
      setShowFullModal(true);
      resetDismissal();
    }
  }, [forceOpen, resetDismissal]);

  useEffect(() => {
    if (isIOS) setActiveTab('IOS');
    else if (isAndroid) setActiveTab('ANDROID');
    else setActiveTab('DESKTOP');
  }, [isIOS, isAndroid]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (showFullModal || forceOpen)) {
        setShowFullModal(false);
        if (onClose) onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showFullModal, forceOpen, onClose]);

  if (isInstalled && !forceOpen) return null;
  if (!forceOpen && !showFullModal && !shouldShowPopup) return null;

  const handleInstallClick = async () => {
    setInstalling(true);
    try {
      if (hasNativePrompt) {
        const success = await install();
        if (success) {
          setShowFullModal(false);
          if (onClose) onClose();
          return;
        }
      }
      if (isIOS) setActiveTab('IOS');
      else if (isAndroid) setActiveTab('ANDROID');
      else setActiveTab('DESKTOP');
      setShowFullModal(true);
    } finally {
      setInstalling(false);
    }
  };

  const handleDismiss = () => {
    dismissPrompt();
    setShowFullModal(false);
    if (onClose) onClose();
  };

  const handleCloseModal = () => {
    setShowFullModal(false);
    if (onClose) onClose();
  };

  return (
    <>
      {/* Minimal Floating Install Card — Bottom-Left */}
      {!showFullModal && shouldShowPopup && !isInstalled && (
        <aside
          aria-label={t('Install App', language)}
          className="fixed bottom-20 lg:bottom-6 left-4 sm:left-6 z-[95] max-w-[320px] w-[calc(100%-2rem)] animate-fade-up pointer-events-auto"
        >
          <div className="rounded-2xl bg-[#fcfbf8]/92 dark:bg-[#191817]/92 backdrop-blur-xl border border-surface-border shadow-xl p-4 space-y-3.5 text-foreground">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Logo size="md" collapsed={true} showTagline={false} />
                <div className="min-w-0">
                  <h3 className="font-editorial text-lg font-medium text-foreground leading-tight truncate">
                    {t('Install SamadhanPoint', language)}
                  </h3>
                  <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                    {t('Instant access & offline drafts', language)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDismiss}
                className="p-1.5 -mr-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer shrink-0"
                aria-label={t('Close', language)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleDismiss}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
              >
                {t('Later', language)}
              </button>
              <button
                type="button"
                onClick={handleInstallClick}
                disabled={installing}
                className="px-4 py-1.5 rounded-full bg-[#1e1d1b] hover:bg-[#32302d] text-[#f6f5f0] dark:bg-[#f6f5f0] dark:hover:bg-white dark:text-[#111110] text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {installing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{t('Install', language)}</span>
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Minimalist App Install Sheet */}
      {showFullModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#0c0a09]/70 backdrop-blur-xs animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseModal();
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-surface border border-surface-border shadow-2xl overflow-hidden text-foreground">
            <div className="px-6 pt-5 pb-4 border-b border-surface-border flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Logo size="md" collapsed={true} showTagline={false} />
                <div>
                  <h3 className="font-editorial text-xl font-medium text-foreground leading-tight">
                    {t('Install SamadhanPoint', language)}
                  </h3>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {t('Home screen · Works offline', language)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloseModal}
                className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
                aria-label={t('Close', language)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {isInstalled ? (
                <div className="p-4 rounded-xl bg-brand-50 border border-brand-200 dark:border-brand-500/30 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-foreground">
                      {t('Already installed on this device', language)}
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {t('Launch SamadhanPoint anytime directly from your home screen or desktop dock.', language)}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {hasNativePrompt && (
                    <button
                      type="button"
                      onClick={handleInstallClick}
                      disabled={installing}
                      className="w-full py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {installing ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      <span>{t('Install Now', language)}</span>
                    </button>
                  )}

                  {/* Platform Segmented Switcher */}
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-surface-hover border border-surface-border text-xs font-semibold">
                    {(
                      [
                        { id: 'IOS', label: 'iPhone', icon: Smartphone },
                        { id: 'ANDROID', label: 'Android', icon: Smartphone },
                        { id: 'DESKTOP', label: 'Desktop', icon: Laptop },
                      ] as const
                    ).map((tab) => {
                      const Icon = tab.icon;
                      const active = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          className={`py-2 px-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                            active
                              ? 'bg-surface text-foreground shadow-xs border border-surface-border'
                              : 'text-muted-foreground hover:text-foreground border border-transparent'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Clean 2-Step Instructions */}
                  <ol className="space-y-3.5 text-xs">
                    {activeTab === 'IOS' && (
                      <>
                        <li className="flex items-start gap-3">
                          <span className="w-6 h-6 rounded-full bg-brand-50 text-brand-600 dark:text-brand-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            1
                          </span>
                          <div className="space-y-0.5">
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                              <span>{t('Tap the Share button in Safari', language)}</span>
                              <Share className="w-3.5 h-3.5 text-muted-foreground" />
                            </div>
                            <p className="text-muted-foreground leading-relaxed">
                              {t('Find the Share icon at the bottom of your Safari toolbar.', language)}
                            </p>
                          </div>
                        </li>
                        <li className="flex items-start gap-3">
                          <span className="w-6 h-6 rounded-full bg-brand-50 text-brand-600 dark:text-brand-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            2
                          </span>
                          <div className="space-y-0.5">
                            <div className="font-semibold text-foreground">
                              {t('Choose "Add to Home Screen"', language)}
                            </div>
                            <p className="text-muted-foreground leading-relaxed">
                              {t('Scroll down the menu, select Add to Home Screen, and tap Add.', language)}
                            </p>
                          </div>
                        </li>
                      </>
                    )}

                    {activeTab === 'ANDROID' && (
                      <>
                        <li className="flex items-start gap-3">
                          <span className="w-6 h-6 rounded-full bg-brand-50 text-brand-600 dark:text-brand-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            1
                          </span>
                          <div className="space-y-0.5">
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                              <span>{t('Open your browser menu', language)}</span>
                              <MoreVertical className="w-3.5 h-3.5 text-muted-foreground" />
                            </div>
                            <p className="text-muted-foreground leading-relaxed">
                              {t('Tap the three dots in the upper-right corner of Chrome or Edge.', language)}
                            </p>
                          </div>
                        </li>
                        <li className="flex items-start gap-3">
                          <span className="w-6 h-6 rounded-full bg-brand-50 text-brand-600 dark:text-brand-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            2
                          </span>
                          <div className="space-y-0.5">
                            <div className="font-semibold text-foreground">
                              {t('Tap "Install app" or "Add to Home screen"', language)}
                            </div>
                            <p className="text-muted-foreground leading-relaxed">
                              {t('Confirm once and SamadhanPoint will appear alongside your apps.', language)}
                            </p>
                          </div>
                        </li>
                      </>
                    )}

                    {activeTab === 'DESKTOP' && (
                      <>
                        <li className="flex items-start gap-3">
                          <span className="w-6 h-6 rounded-full bg-brand-50 text-brand-600 dark:text-brand-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            1
                          </span>
                          <div className="space-y-0.5">
                            <div className="font-semibold text-foreground flex items-center gap-1.5">
                              <span>{t('Click the install icon in your address bar', language)}</span>
                              <MonitorDown className="w-3.5 h-3.5 text-muted-foreground" />
                            </div>
                            <p className="text-muted-foreground leading-relaxed">
                              {t('Look to the right side of the browser URL bar in Chrome or Edge.', language)}
                            </p>
                          </div>
                        </li>
                        <li className="flex items-start gap-3">
                          <span className="w-6 h-6 rounded-full bg-brand-50 text-brand-600 dark:text-brand-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            2
                          </span>
                          <div className="space-y-0.5">
                            <div className="font-semibold text-foreground">
                              {t('Confirm "Install"', language)}
                            </div>
                            <p className="text-muted-foreground leading-relaxed">
                              {t('The app opens in its own clean window and pins neatly to your taskbar or dock.', language)}
                            </p>
                          </div>
                        </li>
                      </>
                    )}
                  </ol>
                </>
              )}
            </div>

            <div className="px-6 py-4 bg-surface-hover/50 border-t border-surface-border flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                {t('No app store download needed', language)}
              </span>
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-1.5 rounded-lg border border-surface-border bg-surface hover:bg-surface-hover text-foreground font-semibold transition-colors cursor-pointer"
              >
                {t('Done', language)}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
