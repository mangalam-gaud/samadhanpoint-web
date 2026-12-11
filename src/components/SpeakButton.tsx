import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useTTS } from '../context/TTSContext';

interface SpeakButtonProps {
  text: string;
  label?: string;
  className?: string;
  size?: 'sm' | 'md';
  stopPropagation?: boolean;
}

/**
 * Quiet inline Apple & Aesop audio button for reading any single section,
 * point, card, or grievance aloud on demand.
 */
export const SpeakButton: React.FC<SpeakButtonProps> = ({
  text,
  label = 'Listen to this point',
  className = '',
  size = 'sm',
  stopPropagation = true,
}) => {
  const { isSupported, isSpeaking, currentText, speak, stop } = useTTS();

  if (!isSupported || !text.trim()) return null;

  const normalized = text.replace(/\s+/g, ' ').trim();
  const isThisPlaying =
    isSpeaking &&
    currentText.length > 0 &&
    normalized.toLowerCase().startsWith(currentText.slice(0, 32).toLowerCase());

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (stopPropagation) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (isThisPlaying) {
      stop();
    } else {
      const container =
        e.currentTarget.closest<HTMLElement>('[data-tts-container]') ||
        e.currentTarget.parentElement;
      speak(normalized, container);
    }
  };

  return (
    <button
      type="button"
      data-tts-ignore="true"
      onClick={handleClick}
      aria-label={isThisPlaying ? 'Stop reading' : label}
      title={isThisPlaying ? 'Stop reading' : label}
      className={`inline-flex items-center justify-center rounded-full transition-colors cursor-pointer shrink-0 ${
        size === 'sm' ? 'p-1.5' : 'p-2'
      } ${
        isThisPlaying
          ? 'bg-[#7d6340]/15 text-[#7d6340] dark:bg-[#d4b98c]/20 dark:text-[#d4b98c]'
          : 'text-muted-foreground hover:text-[#7d6340] dark:hover:text-[#d4b98c] hover:bg-black/[0.05] dark:hover:bg-white/[0.08]'
      } ${className}`}
    >
      {isThisPlaying ? (
        <VolumeX className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
      ) : (
        <Volume2 className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
      )}
    </button>
  );
};
