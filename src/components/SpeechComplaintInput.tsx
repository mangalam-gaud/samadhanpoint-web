import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff, AlertCircle, Sparkles, RefreshCw, Undo2 } from 'lucide-react';
import { CategoryType, LanguageCode, UrgencyLevel } from '../types';
import { csrfFetch, safeResponseJson } from '../lib/csrf';

export type SpeechLanguageCode = 'mr-IN' | 'hi-IN' | 'bho-IN' | 'en-IN';

export interface NlpRefinedResult {
  refinedText: string;
  canonicalEnglish: string;
  detectedLanguage: LanguageCode;
  suggestedCategory?: CategoryType;
  suggestedUrgency?: UrgencyLevel;
  extractedLandmark?: string;
  wordCount: number;
}

interface SpeechComplaintInputProps {
  value: string;
  onChange: (value: string) => void;
  portalLang: LanguageCode;
  ward?: string;
  onRefineApplied?: (result: NlpRefinedResult) => void;
  maxWords?: number;
  placeholder?: string;
  required?: boolean;
  minHeight?: string;
  label?: string;
  helperText?: string;
  t: (key: string, customLang?: LanguageCode) => string;
}

interface LanguageOption {
  code: SpeechLanguageCode;
  nativeName: string;
  speechEngineLang: string;
}

const SPEECH_LANGUAGES: LanguageOption[] = [
  { code: 'mr-IN', nativeName: 'मराठी', speechEngineLang: 'mr-IN' },
  { code: 'hi-IN', nativeName: 'हिंदी', speechEngineLang: 'hi-IN' },
  { code: 'bho-IN', nativeName: 'भोजपुरी', speechEngineLang: 'hi-IN' },
  { code: 'en-IN', nativeName: 'English', speechEngineLang: 'en-IN' },
];

export function countWords(text: string): number {
  const trimmed = (text || '').trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function clampToMaxWords(text: string, maxWords: number): string {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(' ');
}

export const SpeechComplaintInput: React.FC<SpeechComplaintInputProps> = ({
  value,
  onChange,
  portalLang,
  ward,
  onRefineApplied,
  maxWords = 75,
  placeholder,
  required = true,
  minHeight = '184px',
  label,
  helperText,
  t,
}) => {
  const getInitialSpeechLang = (lang: LanguageCode): SpeechLanguageCode => {
    switch (lang) {
      case 'mr': return 'mr-IN';
      case 'hi': return 'hi-IN';
      case 'bho': return 'bho-IN';
      default: return 'en-IN';
    }
  };

  const [speechLang, setSpeechLang] = useState<SpeechLanguageCode>(() => getInitialSpeechLang(portalLang));
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(true);

  // NLP Smart Draft State (composes a proper complaint in max 50 words)
  const [isRefining, setIsRefining] = useState(false);
  const [previousDraft, setPreviousDraft] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const shouldListenRef = useRef<boolean>(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setSpeechLang(getInitialSpeechLang(portalLang));
  }, [portalLang]);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setIsSupported(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch (_) {}
      }
    };
  }, []);

  const wordCount = countWords(value);

  const handleTextChange = (nextVal: string) => {
    const words = nextVal.trim().split(/\s+/).filter(Boolean);
    if (words.length > maxWords) {
      onChange(clampToMaxWords(nextVal, maxWords));
    } else {
      onChange(nextVal);
    }
  };

  const appendChunkToValue = useCallback((chunk: string) => {
    const trimmed = chunk.trim();
    if (!trimmed) return;
    const combined = value && value.trim().length > 0 ? `${value.trim()} ${trimmed}` : trimmed;
    onChange(clampToMaxWords(combined, maxWords));
  }, [value, onChange, maxWords]);

  const startListening = async (langCodeToUse?: SpeechLanguageCode) => {
    const targetLang = langCodeToUse || speechLang;
    setErrorMessage(null);
    setInterimTranscript('');

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setErrorMessage(t('Voice input is not supported in this browser.', portalLang));
      return;
    }

    shouldListenRef.current = true;

    try {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch (_) {}
      }

      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.continuous = true;
      recognition.interimResults = true;

      const selectedOption = SPEECH_LANGUAGES.find(l => l.code === targetLang);
      recognition.lang = selectedOption ? selectedOption.speechEngineLang : 'hi-IN';

      recognition.onstart = () => {
        setIsListening(true);
        setErrorMessage(null);
      };

      recognition.onresult = (event: any) => {
        let finalConcat = '';
        let currentInterim = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const transcriptChunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalConcat += transcriptChunk;
          } else {
            currentInterim += transcriptChunk;
          }
        }

        if (finalConcat.trim()) {
          appendChunkToValue(finalConcat.trim());
        }
        setInterimTranscript(currentInterim);
      };

      recognition.onerror = (event: any) => {
        if (event.error === 'language-not-supported' && recognition.lang === 'mr-IN') {
          try {
            recognition.lang = 'hi-IN';
            recognition.start();
            return;
          } catch (_) {
            // fall through
          }
        }
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorMessage(t('Microphone permission is blocked. Allow microphone access in your browser/app settings, or type your complaint directly.', portalLang));
          shouldListenRef.current = false;
          setIsListening(false);
        } else if (event.error === 'network') {
          setErrorMessage(t('Could not connect for voice input. Please try again.', portalLang));
        }
      };

      recognition.onend = () => {
        if (shouldListenRef.current) {
          try {
            recognition.start();
          } catch (_) {
            setIsListening(false);
          }
        } else {
          setIsListening(false);
        }
      };

      recognition.start();
    } catch {
      setErrorMessage(t('Could not start microphone. Please check your browser settings.', portalLang));
      setIsListening(false);
      shouldListenRef.current = false;
    }
  };

  const stopListening = () => {
    shouldListenRef.current = false;
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (_) {}
    }
    if (interimTranscript.trim()) {
      appendChunkToValue(interimTranscript.trim());
      setInterimTranscript('');
    }
    setIsListening(false);
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const handleRefineComplaint = async () => {
    const draft = value.trim();
    if (!draft || isRefining) return;

    if (isListening) {
      stopListening();
    }

    setIsRefining(true);
    setErrorMessage(null);
    setPreviousDraft(draft);

    try {
      const res = await csrfFetch('/api/nlp/refine-complaint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: draft,
          targetLang: portalLang,
          ward: ward || undefined,
        }),
      });
      const json = await safeResponseJson(res, { autoTranslate: false });
      if (res.ok && json?.success && json.data?.refinedText) {
        const refined = clampToMaxWords(String(json.data.refinedText).trim(), 50);
        onChange(refined);
        onRefineApplied?.({
          refinedText: refined,
          canonicalEnglish: clampToMaxWords(String(json.data.canonicalEnglish || refined).trim(), 50),
          detectedLanguage: (json.data.detectedLanguage as LanguageCode) || portalLang,
          suggestedCategory: json.data.suggestedCategory as CategoryType | undefined,
          suggestedUrgency: json.data.suggestedUrgency as UrgencyLevel | undefined,
          extractedLandmark: json.data.extractedLandmark || '',
          wordCount: countWords(refined),
        });
      } else {
        setErrorMessage(t('Could not refine right now. You can edit directly.', portalLang));
        setPreviousDraft(null);
      }
    } catch {
      setErrorMessage(t('Could not refine right now. You can edit directly.', portalLang));
      setPreviousDraft(null);
    } finally {
      setIsRefining(false);
    }
  };

  const handleUndoRefine = () => {
    if (previousDraft !== null) {
      onChange(clampToMaxWords(previousDraft, maxWords));
      setPreviousDraft(null);
    }
  };

  const activeLangOption = SPEECH_LANGUAGES.find(l => l.code === speechLang) || SPEECH_LANGUAGES[0];

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-foreground">
        {label || t('What needs attention?', portalLang)}
      </label>

      {helperText && (
        <p className="text-xs text-muted-foreground">{helperText}</p>
      )}

      {errorMessage && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-900 dark:text-amber-200 text-xs flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="truncate">{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-xs font-medium underline shrink-0 cursor-pointer"
          >
            {t('Dismiss', portalLang)}
          </button>
        </div>
      )}

      <div
        className={`relative rounded-xl transition-colors duration-150 bg-surface border ${
          isListening
            ? 'border-[#7d6340] dark:border-[#d4b98c] ring-2 ring-[#7d6340]/20 dark:ring-[#d4b98c]/20'
            : 'border-surface-border hover:border-foreground/25 focus-within:border-foreground/50 focus-within:ring-2 focus-within:ring-foreground/10'
        }`}
      >
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => handleTextChange(e.target.value)}
          placeholder={
            placeholder ||
            t('Describe the issue and nearby landmark...', portalLang)
          }
          style={{ minHeight }}
          className="w-full px-4 pt-4 pb-14 bg-transparent text-foreground placeholder:text-muted-foreground/75 focus:outline-none resize-y text-[15px] sm:text-base leading-relaxed"
          required={required}
        />

        {/* Quiet Bottom Bar: word limit + smart draft + mic */}
        <div className="absolute bottom-2.5 left-4 right-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2.5 text-xs text-muted-foreground">
            {isListening ? (
              <span className="inline-flex items-center gap-1.5 text-[#7d6340] dark:text-[#d4b98c] font-medium truncate">
                <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" />
                <span className="truncate">
                  {interimTranscript
                    ? `"${interimTranscript}"`
                    : `${t('Listening', portalLang)} (${activeLangOption.nativeName})...`}
                </span>
              </span>
            ) : wordCount > 0 ? (
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  wordCount >= maxWords ? 'text-amber-700 dark:text-amber-400 font-medium' : 'text-muted-foreground/80'
                }`}
              >
                {wordCount} / {maxWords} {t('words', portalLang)}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {previousDraft !== null && !isRefining && (
              <button
                type="button"
                onClick={handleUndoRefine}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
                title={t('Undo', portalLang)}
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>{t('Undo', portalLang)}</span>
              </button>
            )}

            {wordCount >= 3 && (
              <button
                type="button"
                onClick={handleRefineComplaint}
                disabled={isRefining}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-surface-border bg-surface-hover/80 hover:bg-surface-hover text-xs font-medium text-foreground transition-colors cursor-pointer disabled:opacity-60"
              >
                {isRefining ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#7d6340] dark:text-[#d4b98c]" />
                    <span>{t('Writing...', portalLang)}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
                    <span>{t('Draft clearly', portalLang)}</span>
                  </>
                )}
              </button>
            )}

            {isSupported && (
              <button
                type="button"
                onClick={toggleListening}
                aria-label={isListening ? t('Stop', portalLang) : t('Speak', portalLang)}
                title={isListening ? t('Stop', portalLang) : t('Speak', portalLang)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full transition-colors cursor-pointer shrink-0 ${
                  isListening
                    ? 'px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium'
                    : 'w-9 h-9 text-muted-foreground hover:text-foreground hover:bg-surface-hover'
                }`}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-3.5 h-3.5" />
                    <span>{t('Stop', portalLang)}</span>
                  </>
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
