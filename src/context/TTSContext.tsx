import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { useLanguage } from './LanguageContext';
import { LanguageCode } from '../types';
import { csrfFetch, safeResponseJson } from '../lib/csrf';
import { getAuthToken } from '../lib/authMemory';
import {
  BrowserSpeechHandle,
  selectBestIndianFemaleVoice,
  speakWithReliableBrowserTTS,
} from '../lib/browserSpeech';

export interface TTSSegment {
  text: string;
  element?: HTMLElement | null;
}

export interface TTSContextValue {
  isSupported: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  isPanelOpen: boolean;
  tapToSpeak: boolean;
  rate: number;
  currentText: string;
  currentIndex: number;
  totalSegments: number;
  voices: SpeechSynthesisVoice[];
  selectedVoiceURI: string;
  speak: (text: string, element?: HTMLElement | null) => void;
  speakSegments: (segments: TTSSegment[]) => void;
  readPage: (rootSelector?: string) => void;
  pause: () => void;
  resume: () => void;
  togglePlayPause: () => void;
  stop: () => void;
  nextSegment: () => void;
  prevSegment: () => void;
  setRate: (rate: number) => void;
  setSelectedVoiceURI: (uri: string) => void;
  setTapToSpeak: (enabled: boolean) => void;
  toggleTapToSpeak: () => void;
  setPanelOpen: (open: boolean) => void;
  togglePanel: () => void;
}

const TTSContext = createContext<TTSContextValue | undefined>(undefined);

const STORAGE_RATE_KEY = 'samadhan_tts_rate_v1';
const STORAGE_TAP_KEY = 'samadhan_tts_tap_v1';

const LANG_LOCALE_MAP: Record<LanguageCode, string[]> = {
  en: ['en-IN', 'en-GB', 'en-US', 'en'],
  hi: ['hi-IN', 'hi', 'en-IN'],
  mr: ['mr-IN', 'mr', 'hi-IN', 'en-IN'],
  bho: ['hi-IN', 'hi', 'en-IN'],
};

function cleanReadableText(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/[·•|]/g, ', ')
    .replace(/\s+,\s+/g, ', ')
    .trim();
}

function isElementVisible(el: HTMLElement): boolean {
  if (!el || !el.isConnected) return false;
  if (el.closest('[data-tts-ignore="true"]')) return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/**
 * Extracts all visible, meaningful text points from a container (or active modal/main)
 * in natural top-to-bottom reading order without duplicating nested children.
 */
function collectVisiblePageSegments(rootSelector?: string): TTSSegment[] {
  if (typeof document === 'undefined') return [];

  // Prefer open dialog/modal if one is currently presented so TTS reads what the user sees
  const activeDialog = document.querySelector<HTMLElement>(
    '[role="dialog"]:not([data-tts-ignore="true"])'
  );
  const root: HTMLElement =
    (rootSelector ? document.querySelector<HTMLElement>(rootSelector) : null) ||
    (activeDialog && isElementVisible(activeDialog) ? activeDialog : null) ||
    document.querySelector<HTMLElement>('main') ||
    document.body;

  const selector =
    'h1, h2, h3, h4, p, li, dt, dd, blockquote, [data-tts-point], label, caption, td, th';
  const candidates = Array.from(root.querySelectorAll<HTMLElement>(selector));

  const segments: TTSSegment[] = [];
  const seenTexts = new Set<string>();
  const pickedElements = new Set<HTMLElement>();

  for (const el of candidates) {
    if (!isElementVisible(el)) continue;

    // Skip if an ancestor was already picked as a single segment
    let parent = el.parentElement;
    let ancestorPicked = false;
    while (parent && parent !== root) {
      if (pickedElements.has(parent)) {
        ancestorPicked = true;
        break;
      }
      parent = parent.parentElement;
    }
    if (ancestorPicked) continue;

    // Skip wrapper elements that contain multiple block-level headings/paragraphs
    if (
      !el.hasAttribute('data-tts-point') &&
      (el.tagName === 'LI' || el.tagName === 'LABEL') &&
      el.querySelector('h1, h2, h3, h4, p')
    ) {
      continue;
    }

    const explicitText = el.getAttribute('data-tts-text');
    const text = cleanReadableText(explicitText || el.innerText || el.textContent || '');
    if (text.length < 2) continue;

    // Avoid reading pure symbols or duplicate adjacent boilerplate
    if (/^[\d\W_]+$/.test(text) && text.length < 4) continue;
    const dedupeKey = text.toLowerCase();
    if (seenTexts.has(dedupeKey)) continue;

    seenTexts.add(dedupeKey);
    pickedElements.add(el);
    segments.push({ text, element: el });
  }

  return segments;
}

function findReadableTargetFromNode(startNode: HTMLElement | null): TTSSegment | null {
  if (!startNode) return null;
  if (startNode.closest('[data-tts-ignore="true"]')) return null;

  // Check explicit data-tts-text first
  const explicit = startNode.closest<HTMLElement>('[data-tts-text]');
  if (explicit && isElementVisible(explicit)) {
    const t = cleanReadableText(explicit.getAttribute('data-tts-text') || '');
    if (t) return { text: t, element: explicit };
  }

  // Otherwise resolve nearest semantic readable block
  const target = startNode.closest<HTMLElement>(
    'h1, h2, h3, h4, p, li, a, button, label, td, th, dt, dd, blockquote, [data-tts-point]'
  );
  if (!target || !isElementVisible(target)) return null;

  // Do not hijack input/textarea typing
  if (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  ) {
    return null;
  }

  const text = cleanReadableText(
    target.getAttribute('aria-label') && !(target.innerText || '').trim()
      ? target.getAttribute('aria-label') || ''
      : target.innerText || target.textContent || ''
  );
  if (!text || text.length < 2) return null;

  return { text, element: target };
}

export const TTSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { language } = useLanguage();

  const isSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isPanelOpen, setPanelOpen] = useState(false);
  const [currentText, setCurrentText] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [totalSegments, setTotalSegments] = useState(0);

  const [rate, setRateState] = useState<number>(() => {
    if (typeof window === 'undefined') return 1.0;
    const saved = Number(localStorage.getItem(STORAGE_RATE_KEY));
    return saved >= 0.7 && saved <= 1.6 ? saved : 1.0;
  });

  const [tapToSpeak, setTapToSpeakState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(STORAGE_TAP_KEY) === 'true';
  });

  const queueRef = useRef<TTSSegment[]>([]);
  const indexRef = useRef<number>(0);
  const activeElementRef = useRef<HTMLElement | null>(null);
  const runTokenRef = useRef<number>(0);
  const rateRef = useRef<number>(rate);
  const languageRef = useRef<LanguageCode>(language);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const selectedVoiceURIRef = useRef<string>(selectedVoiceURI);
  const speechHandleRef = useRef<BrowserSpeechHandle | null>(null);
  const studioAudioRef = useRef<HTMLAudioElement | null>(null);
  const studioTtsCooldownUntilRef = useRef<number>(0);

  useEffect(() => {
    rateRef.current = rate;
  }, [rate]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    voicesRef.current = voices;
  }, [voices]);

  useEffect(() => {
    selectedVoiceURIRef.current = selectedVoiceURI;
  }, [selectedVoiceURI]);

  // Load browser speech voices reliably
  useEffect(() => {
    if (!isSupported) return;
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available && available.length > 0) {
        setVoices(available);
      }
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [isSupported]);

  // Reflect tap-to-speak mode on <html> for subtle CSS cursor/hover feedback
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (tapToSpeak) {
      document.documentElement.setAttribute('data-tts-tap-mode', 'true');
    } else {
      document.documentElement.removeAttribute('data-tts-tap-mode');
    }
  }, [tapToSpeak]);

  const clearHighlight = useCallback(() => {
    if (activeElementRef.current) {
      activeElementRef.current.classList.remove('tts-speaking-highlight');
      activeElementRef.current = null;
    }
  }, []);

  const highlightElement = useCallback(
    (el?: HTMLElement | null) => {
      clearHighlight();
      if (el && el.isConnected) {
        el.classList.add('tts-speaking-highlight');
        activeElementRef.current = el;
        try {
          const rect = el.getBoundingClientRect();
          const outOfView = rect.top < 84 || rect.bottom > window.innerHeight - 104;
          if (outOfView) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        } catch {
          // Ignore scroll errors
        }
      }
    },
    [clearHighlight]
  );

  const resolveVoice = useCallback((): { voice: SpeechSynthesisVoice | null; lang: string } => {
    const resolved = selectBestIndianFemaleVoice(
      languageRef.current,
      voicesRef.current,
      selectedVoiceURIRef.current || undefined
    );
    return { voice: resolved.voice, lang: resolved.lang };
  }, []);

  const cancelActivePlayback = useCallback(() => {
    if (speechHandleRef.current) {
      speechHandleRef.current.cancel();
      speechHandleRef.current = null;
    }
    if (studioAudioRef.current) {
      try {
        studioAudioRef.current.onended = null;
        studioAudioRef.current.onerror = null;
        studioAudioRef.current.pause();
        studioAudioRef.current.currentTime = 0;
      } catch {
        // Ignore audio pause error
      }
      studioAudioRef.current = null;
    }
    if (isSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech cancel error
      }
    }
  }, [isSupported]);

  const stop = useCallback(() => {
    runTokenRef.current += 1;
    cancelActivePlayback();
    queueRef.current = [];
    indexRef.current = 0;
    setIsSpeaking(false);
    setIsPaused(false);
    setCurrentText('');
    setCurrentIndex(0);
    setTotalSegments(0);
    clearHighlight();
  }, [cancelActivePlayback, clearHighlight]);

  const hasActiveAuthSession = useCallback((): boolean => {
    return Boolean(getAuthToken());
  }, []);

  const speakIndex = useCallback(
    (idx: number, token: number) => {
      if (!isSupported) return;
      if (token !== runTokenRef.current) return;

      const list = queueRef.current;
      if (idx < 0 || idx >= list.length) {
        setIsSpeaking(false);
        setIsPaused(false);
        setCurrentText('');
        clearHighlight();
        return;
      }

      const segment = list[idx];
      indexRef.current = idx;
      setCurrentIndex(idx + 1);
      setTotalSegments(list.length);
      setCurrentText(segment.text);
      setIsSpeaking(true);
      setIsPaused(false);
      highlightElement(segment.element);

      cancelActivePlayback();

      const advance = () => {
        if (token !== runTokenRef.current) return;
        if (idx + 1 < queueRef.current.length) {
          speakIndex(idx + 1, token);
        } else {
          setIsSpeaking(false);
          setIsPaused(false);
          setCurrentText('');
          clearHighlight();
        }
      };

      const runBrowserVoice = () => {
        if (token !== runTokenRef.current) return;
        speechHandleRef.current = speakWithReliableBrowserTTS({
          text: segment.text,
          language: languageRef.current,
          rate: rateRef.current,
          preferredVoiceURI: selectedVoiceURIRef.current || undefined,
          onEnd: advance,
          onError: advance,
        });
      };

      // Use studio Ananya Gemini TTS when signed in & available (delivers crisp native Marathi & Indian English),
      // with automatic circuit-breaker fallback to reliable browser speech so playback is always instant.
      const shouldTryStudio =
        !selectedVoiceURIRef.current &&
        hasActiveAuthSession() &&
        Date.now() > studioTtsCooldownUntilRef.current &&
        segment.text.length <= 500;

      if (!shouldTryStudio) {
        runBrowserVoice();
        return;
      }

      void (async () => {
        try {
          const res = await csrfFetch('/api/voice/speak', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: segment.text.slice(0, 500),
              language: languageRef.current,
            }),
          });
          if (token !== runTokenRef.current) return;
          const data = await safeResponseJson(res, { autoTranslate: false });
          if (res.ok && data?.audioBase64) {
            const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
            audio.setAttribute('playsinline', 'true');
            audio.playbackRate = Math.max(0.7, Math.min(1.6, rateRef.current));
            studioAudioRef.current = audio;
            audio.onended = () => {
              if (studioAudioRef.current === audio) studioAudioRef.current = null;
              advance();
            };
            audio.onerror = () => {
              if (studioAudioRef.current === audio) studioAudioRef.current = null;
              runBrowserVoice();
            };
            await audio.play();
            return;
          }
          studioTtsCooldownUntilRef.current = Date.now() + 60_000;
        } catch {
          studioTtsCooldownUntilRef.current = Date.now() + 60_000;
        }
        runBrowserVoice();
      })();
    },
    [isSupported, highlightElement, clearHighlight, cancelActivePlayback, hasActiveAuthSession]
  );

  const speakSegments = useCallback(
    (segments: TTSSegment[]) => {
      if (!isSupported) return;
      const valid = segments
        .map((s) => ({ text: cleanReadableText(s.text), element: s.element }))
        .filter((s) => s.text.length > 0);
      if (valid.length === 0) return;

      runTokenRef.current += 1;
      const token = runTokenRef.current;
      queueRef.current = valid;
      indexRef.current = 0;
      setPanelOpen(true);
      speakIndex(0, token);
    },
    [isSupported, speakIndex]
  );

  const speak = useCallback(
    (text: string, element?: HTMLElement | null) => {
      const cleaned = cleanReadableText(text);
      if (!cleaned) return;
      speakSegments([{ text: cleaned, element }]);
    },
    [speakSegments]
  );

  const readPage = useCallback(
    (rootSelector?: string) => {
      const segments = collectVisiblePageSegments(rootSelector);
      if (segments.length > 0) {
        speakSegments(segments);
      }
    },
    [speakSegments]
  );

  const pause = useCallback(() => {
    if (!isSupported || !isSpeaking || isPaused) return;
    try {
      if (studioAudioRef.current && !studioAudioRef.current.paused) {
        studioAudioRef.current.pause();
      } else {
        window.speechSynthesis.pause();
      }
      setIsPaused(true);
    } catch {
      stop();
    }
  }, [isSupported, isSpeaking, isPaused, stop]);

  const resume = useCallback(() => {
    if (!isSupported || !isPaused) return;
    try {
      if (studioAudioRef.current && studioAudioRef.current.paused) {
        void studioAudioRef.current.play();
      } else {
        window.speechSynthesis.resume();
      }
      setIsPaused(false);
    } catch {
      speakIndex(indexRef.current, runTokenRef.current);
    }
  }, [isSupported, isPaused, speakIndex]);

  const togglePlayPause = useCallback(() => {
    if (!isSpeaking) {
      if (queueRef.current.length > 0) {
        runTokenRef.current += 1;
        speakIndex(indexRef.current, runTokenRef.current);
      } else {
        readPage();
      }
      return;
    }
    if (isPaused) {
      resume();
    } else {
      pause();
    }
  }, [isSpeaking, isPaused, pause, resume, readPage, speakIndex]);

  const nextSegment = useCallback(() => {
    if (queueRef.current.length === 0) return;
    const nextIdx = Math.min(queueRef.current.length - 1, indexRef.current + 1);
    runTokenRef.current += 1;
    speakIndex(nextIdx, runTokenRef.current);
  }, [speakIndex]);

  const prevSegment = useCallback(() => {
    if (queueRef.current.length === 0) return;
    const prevIdx = Math.max(0, indexRef.current - 1);
    runTokenRef.current += 1;
    speakIndex(prevIdx, runTokenRef.current);
  }, [speakIndex]);

  const setRate = useCallback(
    (nextRate: number) => {
      const clamped = Math.max(0.7, Math.min(1.6, nextRate));
      setRateState(clamped);
      rateRef.current = clamped;
      try {
        localStorage.setItem(STORAGE_RATE_KEY, String(clamped));
      } catch {
        // Ignore storage error
      }
      // Restart active utterance smoothly at new speed
      if (isSpeaking && !isPaused && queueRef.current.length > 0) {
        runTokenRef.current += 1;
        speakIndex(indexRef.current, runTokenRef.current);
      }
    },
    [isSpeaking, isPaused, speakIndex]
  );

  const setTapToSpeak = useCallback((enabled: boolean) => {
    setTapToSpeakState(enabled);
    if (enabled) setPanelOpen(true);
    try {
      localStorage.setItem(STORAGE_TAP_KEY, String(enabled));
    } catch {
      // Ignore storage error
    }
  }, []);

  const toggleTapToSpeak = useCallback(() => {
    setTapToSpeak(!tapToSpeak);
  }, [tapToSpeak, setTapToSpeak]);

  const togglePanel = useCallback(() => {
    setPanelOpen((prev) => !prev);
  }, []);

  // Global Tap-to-Speak click listener across the entire webapp
  useEffect(() => {
    if (!tapToSpeak || !isSupported) return;

    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-tts-ignore="true"]')) return;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT'
      ) {
        return;
      }

      // If user selected text manually, read the selection
      const selection = window.getSelection()?.toString().trim();
      if (selection && selection.length > 1) {
        speak(selection);
        return;
      }

      const resolved = findReadableTargetFromNode(target);
      if (resolved) {
        speak(resolved.text, resolved.element);
      }
    };

    document.addEventListener('click', handleDocumentClick, true);
    return () => {
      document.removeEventListener('click', handleDocumentClick, true);
    };
  }, [tapToSpeak, isSupported, speak]);

  // Global keyboard shortcut: Alt+L to start/stop page reading, Escape stops speech
  useEffect(() => {
    if (!isSupported) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'l' || e.key === 'L')) {
        e.preventDefault();
        if (isSpeaking) {
          stop();
        } else {
          readPage();
        }
      } else if (e.key === 'Escape' && isSpeaking) {
        stop();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSupported, isSpeaking, stop, readPage]);

  // Cleanup speech synthesis on unmount
  useEffect(() => {
    return () => {
      cancelActivePlayback();
      clearHighlight();
    };
  }, [cancelActivePlayback, clearHighlight]);

  const value = useMemo<TTSContextValue>(
    () => ({
      isSupported,
      isSpeaking,
      isPaused,
      isPanelOpen,
      tapToSpeak,
      rate,
      currentText,
      currentIndex,
      totalSegments,
      voices,
      selectedVoiceURI,
      speak,
      speakSegments,
      readPage,
      pause,
      resume,
      togglePlayPause,
      stop,
      nextSegment,
      prevSegment,
      setRate,
      setSelectedVoiceURI,
      setTapToSpeak,
      toggleTapToSpeak,
      setPanelOpen,
      togglePanel,
    }),
    [
      isSupported,
      isSpeaking,
      isPaused,
      isPanelOpen,
      tapToSpeak,
      rate,
      currentText,
      currentIndex,
      totalSegments,
      voices,
      selectedVoiceURI,
      speak,
      speakSegments,
      readPage,
      pause,
      resume,
      togglePlayPause,
      stop,
      nextSegment,
      prevSegment,
      setRate,
      setSelectedVoiceURI,
      setTapToSpeak,
      toggleTapToSpeak,
      setPanelOpen,
      togglePanel,
    ]
  );

  return <TTSContext.Provider value={value}>{children}</TTSContext.Provider>;
};

export function useTTS(): TTSContextValue {
  const ctx = useContext(TTSContext);
  if (!ctx) {
    throw new Error('useTTS must be used within a TTSProvider');
  }
  return ctx;
}
