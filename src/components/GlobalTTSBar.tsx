import React, { useMemo } from 'react';
import {
  Volume2,
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  Pointer,
  X,
  BookOpen,
} from 'lucide-react';
import { useTTS } from '../context/TTSContext';
import { useLanguage } from '../context/LanguageContext';

interface GlobalTTSBarProps {
  /** Offset upward when mobile bottom navigation is rendered */
  hasBottomNav?: boolean;
}

const SPEED_OPTIONS = [0.85, 1.0, 1.15, 1.3];

export const GlobalTTSBar: React.FC<GlobalTTSBarProps> = ({ hasBottomNav = false }) => {
  const {
    isSupported,
    isSpeaking,
    isPaused,
    isPanelOpen,
    tapToSpeak,
    rate,
    currentText,
    currentIndex,
    totalSegments,
    readPage,
    togglePlayPause,
    stop,
    nextSegment,
    prevSegment,
    setRate,
    toggleTapToSpeak,
    setPanelOpen,
  } = useTTS();

  const { language, t } = useLanguage();

  const progressPercent = useMemo(() => {
    if (totalSegments <= 0) return 0;
    return Math.min(100, Math.round((currentIndex / totalSegments) * 100));
  }, [currentIndex, totalSegments]);

  if (!isSupported) return null;
  if (!isPanelOpen && !isSpeaking && !tapToSpeak) return null;

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.findIndex((s) => Math.abs(s - rate) < 0.05);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setRate(next);
  };

  return (
    <aside
      data-tts-ignore="true"
      role="region"
      aria-label="Audio Reader Controls"
      className={`fixed left-1/2 -translate-x-1/2 z-[92] w-[calc(100%-1.5rem)] max-w-xl animate-fade-up ${
        hasBottomNav ? 'bottom-[4.75rem] lg:bottom-6' : 'bottom-5'
      }`}
    >
      <div className="frosted-glass rounded-2xl border border-surface-border shadow-xl overflow-hidden text-foreground">
        {/* Hairline Progress Track */}
        <div className="h-[2px] w-full bg-black/[0.06] dark:bg-white/[0.08]">
          <div
            className="h-full bg-[#7d6340] dark:bg-[#d4b98c] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5">
          {/* Left: Transport & Status */}
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {isSpeaking ? (
              <>
                <button
                  type="button"
                  onClick={prevSegment}
                  disabled={currentIndex <= 1}
                  aria-label="Previous point"
                  title="Previous point"
                  className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover disabled:opacity-30 transition-colors cursor-pointer shrink-0"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPaused ? 'Resume reading' : 'Pause reading'}
                  title={isPaused ? 'Resume' : 'Pause'}
                  className="w-8 h-8 rounded-full bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f6f5f0] dark:text-[#111110] flex items-center justify-center transition-transform active:scale-95 cursor-pointer shrink-0"
                >
                  {isPaused ? (
                    <Play className="w-3.5 h-3.5 ml-0.5" />
                  ) : (
                    <Pause className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={nextSegment}
                  disabled={currentIndex >= totalSegments}
                  aria-label="Next point"
                  title="Next point"
                  className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover disabled:opacity-30 transition-colors cursor-pointer shrink-0"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={stop}
                  aria-label="Stop reading"
                  title="Stop"
                  className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer shrink-0"
                >
                  <Square className="w-3 h-3" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => readPage()}
                className="px-3.5 py-1.5 rounded-full bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f6f5f0] dark:text-[#111110] text-xs font-medium flex items-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{t('Read Page', language)}</span>
              </button>
            )}

            {/* Current Spoken Point Text */}
            <div className="min-w-0 flex-1 pl-1 hidden sm:block">
              <div className="flex items-center gap-2 text-xs text-foreground truncate">
                <span className="truncate font-normal">
                  {currentText ||
                    (tapToSpeak
                      ? t('Tap any text on screen to hear it aloud', language)
                      : t('Listen to this page or tap any point', language))}
                </span>
              </div>
              {totalSegments > 1 && isSpeaking && (
                <div className="text-[10px] font-mono text-muted-foreground tabular-nums mt-0.5">
                  {currentIndex} / {totalSegments}
                </div>
              )}
            </div>
          </div>

          {/* Right: Tap-to-Speak, Speed, Close */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleTapToSpeak}
              aria-pressed={tapToSpeak}
              title={
                tapToSpeak
                  ? 'Tap-to-Speak is ON (click any text to listen)'
                  : 'Enable Tap-to-Speak (click any text to listen)'
              }
              className={`px-2.5 py-1.5 rounded-full text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                tapToSpeak
                  ? 'bg-[#7d6340] text-white dark:bg-[#d4b98c] dark:text-[#111110]'
                  : 'text-muted-foreground hover:text-foreground hover:bg-surface-hover border border-surface-border'
              }`}
            >
              <Pointer className="w-3 h-3" />
              <span className="hidden xs:inline sm:inline">
                {tapToSpeak ? t('Tap On', language) : t('Tap Text', language)}
              </span>
            </button>

            <button
              type="button"
              onClick={cycleSpeed}
              title="Adjust reading speed"
              aria-label={`Reading speed ${rate}x`}
              className="px-2 py-1.5 rounded-full text-[11px] font-mono tabular-nums text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
            >
              {rate}×
            </button>

            <button
              type="button"
              onClick={() => {
                stop();
                setPanelOpen(false);
              }}
              aria-label="Close audio reader"
              title="Close audio reader"
              className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};

/**
 * Compact header trigger button matching ThemeToggle styling.
 */
export const TTSToggleButton: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { isSupported, isSpeaking, isPanelOpen, tapToSpeak, togglePanel, readPage } = useTTS();

  if (!isSupported) return null;

  const isActive = isSpeaking || isPanelOpen || tapToSpeak;

  return (
    <button
      type="button"
      data-tts-ignore="true"
      onClick={() => {
        if (!isPanelOpen && !isSpeaking) {
          togglePanel();
        } else if (isPanelOpen && !isSpeaking) {
          readPage();
        } else {
          togglePanel();
        }
      }}
      aria-label="Listen / Text-to-Speech Reader (Alt+L)"
      title="Listen / Read Aloud (Alt+L)"
      className={`inline-flex items-center justify-center rounded-full transition-colors cursor-pointer shrink-0 ${
        isActive
          ? 'text-[#7d6340] dark:text-[#d4b98c] bg-[#7d6340]/12 dark:bg-[#d4b98c]/15'
          : 'text-muted-foreground hover:text-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.08]'
      } ${className || 'p-2'}`}
    >
      <Volume2 className="w-4 h-4" />
    </button>
  );
};
