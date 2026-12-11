import React from 'react';
import { RotateCw, CheckCircle2, X, Clock } from 'lucide-react';
import { useRateLimit } from '../hooks/useRateLimit';
import { isPWAInstalledOnDevice } from '../hooks/usePWAInstall';

interface RateLimitCountdownBannerProps {
  className?: string;
  onToast?: (type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string) => void;
}

/**
 * Quiet, unobtrusive Apple/Aesop-styled rate-limit notice.
 * Only surfaces if an explicit user action hits a short cooldown, with zero internal server jargon.
 */
export const RateLimitCountdownBanner: React.FC<RateLimitCountdownBannerProps> = ({
  className = '',
  onToast,
}) => {
  const {
    isActive,
    remainingSeconds,
    status,
    isRetrying,
    retryNow,
    dismiss,
  } = useRateLimit();

  React.useEffect(() => {
    if (isActive && status === 'SUCCESS') {
      const timer = setTimeout(() => dismiss(), 2000);
      return () => clearTimeout(timer);
    }
  }, [isActive, status, dismiss]);

  if (!isActive || isPWAInstalledOnDevice()) {
    return null;
  }

  const handleManualRetry = async () => {
    if (isRetrying) return;
    const res = await retryNow();
    if (res.success && onToast) {
      onToast('success', 'Ready', 'Your request has completed.');
    }
  };

  return (
    <div
      className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-[75] max-w-md w-[calc(100vw-2rem)] ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="bg-[#1E1D1B] dark:bg-[#FCFBF8] text-[#F6F5F0] dark:text-[#1E1D1B] border border-white/10 dark:border-black/10 rounded-full px-4 py-2.5 shadow-xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {status === 'SUCCESS' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          ) : (
            <Clock className="w-4 h-4 text-[#D4B98C] dark:text-[#7D6340] shrink-0" />
          )}
          <span className="text-xs font-medium truncate">
            {status === 'SUCCESS'
              ? 'Request completed'
              : remainingSeconds > 0
                ? `Brief pause — ready in ${remainingSeconds}s`
                : 'Ready to try again'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {status !== 'SUCCESS' && (
            <button
              type="button"
              onClick={handleManualRetry}
              disabled={isRetrying}
              className="px-3 py-1 rounded-full text-[11px] font-semibold bg-white/12 dark:bg-black/10 hover:bg-white/20 dark:hover:bg-black/15 transition-colors cursor-pointer flex items-center gap-1 disabled:opacity-50"
            >
              <RotateCw className={`w-3 h-3 ${isRetrying ? 'animate-spin' : ''}`} />
              <span>{isRetrying ? 'Retrying' : 'Retry'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss notice"
            className="p-1 rounded-full hover:bg-white/10 dark:hover:bg-black/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
