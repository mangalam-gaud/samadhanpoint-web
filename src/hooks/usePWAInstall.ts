import { useState, useEffect, useCallback } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const STORAGE_KEY_DISMISSED = 'SAMADHAN_PWA_PROMPT_DISMISSED_AT';
const STORAGE_KEY_POPUP_ENABLED = 'SAMADHAN_PWA_POPUP_ENABLED';
export const STORAGE_KEY_INSTALLED_DEVICE = 'SAMADHAN_PWA_INSTALLED_DEVICE';

export function isPWAInstalledOnDevice(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true ||
      document.referrer.includes('android-app://') ||
      localStorage.getItem(STORAGE_KEY_INSTALLED_DEVICE) === 'true' ||
      localStorage.getItem('SAMADHAN_PWA_INSTALLED') === 'true'
    );
  } catch {
    return false;
  }
}

// Respect user dismissal for 24 full hours — never nag on every visit
const REAPPEAR_INTERVAL_MS = 24 * 60 * 60 * 1000;

export type PWADeviceType = 'ios' | 'android' | 'desktop';

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => isPWAInstalledOnDevice());
  const [isIOS, setIsIOS] = useState<boolean>(false);
  const [isAndroid, setIsAndroid] = useState<boolean>(false);
  const [deviceType, setDeviceType] = useState<PWADeviceType>('desktop');
  const [isDismissed, setIsDismissed] = useState<boolean>(false);
  const [hasEngaged, setHasEngaged] = useState<boolean>(false);
  const [dwellReady, setDwellReady] = useState<boolean>(false);
  const [isPopupEnabled, setIsPopupEnabled] = useState<boolean>(() => !isPWAInstalledOnDevice());

  useEffect(() => {
    const installed = isPWAInstalledOnDevice();
    setIsInstalled(installed);
    if (installed) {
      setIsPopupEnabled(false);
      setDwellReady(false);
      try {
        localStorage.setItem(STORAGE_KEY_INSTALLED_DEVICE, 'true');
        localStorage.setItem(STORAGE_KEY_POPUP_ENABLED, 'false');
      } catch {}
    }

    const ua = typeof window !== 'undefined' ? window.navigator.userAgent.toLowerCase() : '';
    const isIOSDevice = /iphone|ipad|ipod/.test(ua) && !(window as any).MSStream;
    const isAndroidDevice = /android/.test(ua);
    setIsIOS(isIOSDevice);
    setIsAndroid(isAndroidDevice);

    if (isIOSDevice) setDeviceType('ios');
    else if (isAndroidDevice) setDeviceType('android');
    else setDeviceType('desktop');

    try {
      const enabledPref = localStorage.getItem(STORAGE_KEY_POPUP_ENABLED);
      if (enabledPref === 'false') setIsPopupEnabled(false);
    } catch {}

    const checkDismissal = () => {
      try {
        const dismissedAt = localStorage.getItem(STORAGE_KEY_DISMISSED);
        if (dismissedAt && Date.now() - Number(dismissedAt) < REAPPEAR_INTERVAL_MS) {
          setIsDismissed(true);
        } else {
          setIsDismissed(false);
        }
      } catch {
        setIsDismissed(false);
      }
    };

    checkDismissal();

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setDwellReady(false);
      setIsPopupEnabled(false);
      try {
        localStorage.setItem(STORAGE_KEY_INSTALLED_DEVICE, 'true');
        localStorage.setItem(STORAGE_KEY_POPUP_ENABLED, 'false');
      } catch {}
    };

    const markEngaged = () => setHasEngaged(true);

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('scroll', markEngaged, { passive: true, once: true });
    window.addEventListener('pointerdown', markEngaged, { passive: true, once: true });

    // Only consider showing subtle install prompt after 25s dwell AND real engagement
    const timer = setTimeout(() => {
      if (!isPWAInstalledOnDevice()) {
        setDwellReady(true);
      }
    }, 25000);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('scroll', markEngaged);
      window.removeEventListener('pointerdown', markEngaged);
      clearTimeout(timer);
    };
  }, []);

  const install = useCallback(async (): Promise<boolean> => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setIsInstalled(true);
          setDeferredPrompt(null);
          setDwellReady(false);
          setIsPopupEnabled(false);
          try {
            localStorage.setItem(STORAGE_KEY_INSTALLED_DEVICE, 'true');
            localStorage.setItem(STORAGE_KEY_POPUP_ENABLED, 'false');
          } catch {}
          return true;
        }
      } catch (err) {
        console.warn('[App Install] Prompt error:', err);
      }
    }
    return false;
  }, [deferredPrompt]);

  const dismissPrompt = useCallback(() => {
    setIsDismissed(true);
    try {
      localStorage.setItem(STORAGE_KEY_DISMISSED, String(Date.now()));
    } catch {}
  }, []);

  const resetDismissal = useCallback(() => {
    setIsDismissed(false);
    try {
      localStorage.removeItem(STORAGE_KEY_DISMISSED);
    } catch {}
  }, []);

  const togglePopupEnabled = useCallback((enabled: boolean) => {
    setIsPopupEnabled(enabled);
    try {
      localStorage.setItem(STORAGE_KEY_POPUP_ENABLED, String(enabled));
    } catch {}
  }, []);

  const shouldShowPopup = !isInstalled && isPopupEnabled && !isDismissed && dwellReady && hasEngaged;

  return {
    isInstallable: true,
    hasNativePrompt: !!deferredPrompt,
    isInstalled,
    isIOS,
    isAndroid,
    deviceType,
    install,
    dismissPrompt,
    resetDismissal,
    isPopupEnabled,
    togglePopupEnabled,
    shouldShowPopup,
  };
}
