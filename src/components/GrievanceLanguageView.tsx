import React, { useState, useEffect } from 'react';
import { Grievance, LanguageCode } from '../types';
import { getGrievanceText, getGrievanceResolutionNotes, fetchLiveTranslation } from '../utils/grievanceTranslator';
import { Languages, Eye, CheckCircle2, RefreshCw } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface GrievanceLanguageViewProps {
  grievance: Grievance;
  activeLang: LanguageCode;
  className?: string;
  showOriginalToggle?: boolean;
  showResolutionNotes?: boolean;
  truncateLength?: number;
}

const LANGUAGE_DISPLAY_NAMES: Record<LanguageCode, { native: string; en: string }> = {
  en: { native: 'English', en: 'English' },
  hi: { native: 'हिंदी', en: 'Hindi' },
  mr: { native: 'मराठी', en: 'Marathi' },
  bho: { native: 'भोजपुरी', en: 'Bhojpuri' },
};

export const GrievanceLanguageView: React.FC<GrievanceLanguageViewProps> = ({
  grievance,
  activeLang,
  className = '',
  showOriginalToggle = true,
  showResolutionNotes = false,
  truncateLength,
}) => {
  const { t } = useLanguage();
  const [showOriginal, setShowOriginal] = useState(false);
  const [dynamicText, setDynamicText] = useState<string>('');
  const [isLoadingTranslation, setIsLoadingTranslation] = useState(false);

  const detected = grievance.detectedLanguage || 'en';
  const isDifferentFromOriginal = detected !== activeLang;

  // Initial text calculation from pre-computed translations or fallbacks
  const precomputedForLang = grievance.translations?.[activeLang]?.text;
  useEffect(() => {
    setShowOriginal(false);
    const existing = getGrievanceText(grievance, activeLang);
    setDynamicText(existing);

    // If pre-computed translation wasn't present and languages differ, translate from canonical English
    const hasPrecomputed = !!precomputedForLang || ((grievance as any).displayLang === activeLang && !!grievance.displayText);
    const sourceText = grievance.englishTranslation || grievance.originalText;
    const sourceLang = grievance.englishTranslation ? 'en' : detected;
    if (!hasPrecomputed && isDifferentFromOriginal && sourceText) {
      let isMounted = true;
      setIsLoadingTranslation(true);
      fetchLiveTranslation(sourceText, activeLang, sourceLang)
        .then(translated => {
          if (isMounted && translated) {
            setDynamicText(translated);
          }
        })
        .finally(() => {
          if (isMounted) setIsLoadingTranslation(false);
        });

      return () => {
        isMounted = false;
      };
    }
  }, [grievance.id, grievance.trackingCode, activeLang, detected, grievance.originalText, grievance.englishTranslation, grievance.displayText, precomputedForLang]);

  const targetLangInfo = LANGUAGE_DISPLAY_NAMES[activeLang] || LANGUAGE_DISPLAY_NAMES.en;
  const sourceLangInfo = LANGUAGE_DISPLAY_NAMES[detected] || LANGUAGE_DISPLAY_NAMES.en;

  const currentText = showOriginal ? grievance.originalText : (dynamicText || grievance.originalText);
  const displayText = truncateLength && currentText.length > truncateLength 
    ? `${currentText.slice(0, truncateLength)}...` 
    : currentText;

  const resolutionNotes = showResolutionNotes ? getGrievanceResolutionNotes(grievance, activeLang) : undefined;

  return (
    <div className={`space-y-1.5 ${className}`}>
      {/* Main Complaint Text (silently localized to active language) */}
      <p className="leading-relaxed">
        {displayText}
      </p>

      {/* Quiet secondary toggle only when original language differs */}
      {isDifferentFromOriginal && showOriginalToggle && (
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground select-none">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowOriginal(!showOriginal);
            }}
            className="hover:text-foreground transition-colors underline underline-offset-2 decoration-surface-border cursor-pointer"
          >
            {showOriginal
              ? `${t("Show in", activeLang)} ${targetLangInfo.native}`
              : `${t("Original", activeLang)} (${sourceLangInfo.native})`}
          </button>
          {isLoadingTranslation && (
            <RefreshCw className="w-2.5 h-2.5 animate-spin text-muted-foreground" />
          )}
        </div>
      )}

      {/* Optional Resolution Notes in User's Selected Language */}
      {showResolutionNotes && resolutionNotes && (
        <div className="mt-2.5 p-3 rounded-xl bg-emerald-500/8 border border-emerald-500/20 text-xs space-y-1">
          <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{t("Resolution", activeLang)}</span>
          </div>
          <p className="text-foreground/90">
            {resolutionNotes}
          </p>
        </div>
      )}
    </div>
  );
};
