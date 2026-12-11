import React, { useState, useRef, useEffect } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { isPWAInstalledOnDevice } from '../hooks/usePWAInstall';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  message?: string;
  durationMs?: number; // Optional override, defaults to 3000ms
}

interface ToastNotificationSystemProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

interface ToastItemProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}

const ToastItem: React.FC<ToastItemProps> = ({ toast, onDismiss }) => {
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef<number | null>(null);

  const isSuccess = toast.type === 'success';
  const isWarning = toast.type === 'warning';
  const isError = toast.type === 'error';
  // Strict 3-second auto-dismissal (3000ms)
  const duration = 3000;

  // 3-second auto-dismissal timer
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, duration);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss, duration]);

  // Touch handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    startXRef.current = e.touches[0].clientX;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startXRef.current === null) return;
    const currentX = e.touches[0].clientX;
    const delta = currentX - startXRef.current;
    setOffsetX(delta);
  };

  const handleTouchEnd = () => {
    if (Math.abs(offsetX) > 80) {
      onDismiss(toast.id);
    } else {
      setOffsetX(0);
    }
    setIsDragging(false);
    startXRef.current = null;
  };

  // Mouse handlers for desktop swipe preview
  const handleMouseDown = (e: React.MouseEvent) => {
    startXRef.current = e.clientX;
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || startXRef.current === null) return;
    const delta = e.clientX - startXRef.current;
    setOffsetX(delta);
  };

  const handleMouseUp = () => {
    if (!isDragging) return;
    if (Math.abs(offsetX) > 80) {
      onDismiss(toast.id);
    } else {
      setOffsetX(0);
    }
    setIsDragging(false);
    startXRef.current = null;
  };

  const opacity = Math.max(0.2, 1 - Math.abs(offsetX) / 250);

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      style={{
        transform: `translateX(${offsetX}px)`,
        opacity: opacity,
        transition: isDragging ? 'none' : 'transform 0.25s ease-out, opacity 0.25s ease-out',
        touchAction: 'pan-y',
      }}
      className={`pointer-events-auto p-4 pb-4.5 rounded-2xl border shadow-xl backdrop-blur-md flex items-start gap-3 select-none cursor-grab active:cursor-grabbing relative overflow-hidden transition-all animate-in fade-in slide-in-from-bottom-2 duration-200 ${
        isSuccess
          ? 'bg-surface/98 border-emerald-500/40 text-foreground ring-1 ring-emerald-500/20'
          : isWarning
          ? 'bg-surface/98 border-brand-500/40 text-foreground ring-1 ring-brand-500/20'
          : isError
          ? 'bg-surface/98 border-red-500/40 text-foreground ring-1 ring-red-500/20'
          : 'bg-surface/98 border-yellow-500/40 text-foreground ring-1 ring-yellow-500/20'
      }`}
    >
      <div className="shrink-0 mt-0.5 pointer-events-none">
        {isSuccess && <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
        {isWarning && <AlertTriangle className="w-5 h-5 text-brand-600 dark:text-brand-400" />}
        {isError && <XCircle className="w-5 h-5 text-red-500" />}
        {!isSuccess && !isWarning && !isError && <Info className="w-5 h-5 text-yellow-600" />}
      </div>

      <div className="space-y-0.5 flex-1 min-w-0 pointer-events-none pr-2">
        <div className="text-xs font-bold leading-snug">{toast.title}</div>
        {toast.message && (
          <p className="text-[11px] text-foreground/80 leading-normal line-clamp-2">{toast.message}</p>
        )}
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onDismiss(toast.id);
        }}
        className="shrink-0 p-1 text-foreground/70 hover:text-foreground rounded-lg hover:bg-surface-hover transition-colors pointer-events-auto"
        aria-label="Dismiss toast"
      >
        <X className="w-4 h-4" />
      </button>

      {/* 3-Second Visual Progress Countdown Bar */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/5 dark:bg-white/10 overflow-hidden pointer-events-none">
        <div
          className={`h-full origin-left ${
            isSuccess 
              ? 'bg-emerald-500' 
              : isWarning 
              ? 'bg-brand-600' 
              : isError 
              ? 'bg-red-500' 
              : 'bg-yellow-500'
          }`}
          style={{
            animation: `shrinkToastProgress ${duration}ms linear forwards`,
          }}
        />
      </div>
    </div>
  );
};

export const ToastNotificationSystem: React.FC<ToastNotificationSystemProps> = ({
  toasts,
  onDismiss,
}) => {
  // If app is installed as a PWA on this device, remove on-screen popup notifications
  if (isPWAInstalledOnDevice()) return null;

  // Strict on-screen queue limit: max 3 notifications visible at any time
  const visibleToasts = toasts.slice(-3);
  if (visibleToasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {visibleToasts.map(toast => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
};
