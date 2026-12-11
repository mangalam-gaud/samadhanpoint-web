import React, { useState } from 'react';
import { Volume2, CheckCircle2, Globe, VolumeX } from 'lucide-react';
import { LanguageCode } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { ThemedModal } from './ThemedModal';

interface LanguageStartModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectLanguage: (lang: LanguageCode) => void;
  selectedLanguage: LanguageCode;
}

export const LanguageStartModal: React.FC<LanguageStartModalProps> = ({ 
  isOpen, 
  onClose, 
  onSelectLanguage, 
  selectedLanguage 
}) => {
  const { setLanguage: setGlobalLanguage, language: contextLang, t } = useLanguage();
  const activeLang = selectedLanguage || contextLang;
  const [playingAudio, setPlayingAudio] = useState<string | null>(null);

  const speakText = (text: string, langCode: string, id: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      
      if (playingAudio === id) {
        setPlayingAudio(null);
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = langCode;
      utterance.rate = 0.95;
      
      utterance.onstart = () => setPlayingAudio(id);
      utterance.onend = () => setPlayingAudio(null);
      utterance.onerror = () => setPlayingAudio(null);
      
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleLanguagePick = (lang: LanguageCode) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingAudio(null);
    setGlobalLanguage(lang);
    onSelectLanguage(lang);
    onClose();
  };

  const languages: { 
    id: LanguageCode; 
    name: string; 
    englishName: string;
    tag: string;
    description: string; 
    speechText: string; 
    speechCode: string;
    popularIn: string;
  }[] = [
    { 
      id: 'mr', 
      name: 'मराठी', 
      englishName: 'Marathi',
      tag: 'राज्यभाषा',
      description: 'सोप्या मराठीत तक्रार नोंदवा व थेट प्रगती तपासा.', 
      speechText: 'नमस्कार! महानगरपालिकेत सोप्या मराठीत तक्रार नोंदवण्यासाठी येथे क्लिक करा.', 
      speechCode: 'mr-IN',
      popularIn: 'Maharashtra State Official'
    },
    { 
      id: 'hi', 
      name: 'हिंदी', 
      englishName: 'Hindi',
      tag: 'राष्ट्रभाषा',
      description: 'सरल हिंदी में शिकायत दर्ज करें और समाधान पाएं।', 
      speechText: 'नमस्ते! अपनी शिकायत आसान हिंदी में दर्ज करने के लिए यहां क्लिक करें।', 
      speechCode: 'hi-IN',
      popularIn: 'National Official Language'
    },
    { 
      id: 'bho', 
      name: 'भोजपुरी', 
      englishName: 'Bhojpuri',
      tag: 'क्षेत्रीय भाषा',
      description: 'भोजपुरी में सहजता से आपन समस्या दर्ज करीं।', 
      speechText: 'प्रणाम! भोजपुरी में अपन समस्या दर्ज करे खातिर इहाँ क्लिक करीं।', 
      speechCode: 'hi-IN',
      popularIn: 'Regional Dialect Supported'
    },
    { 
      id: 'en', 
      name: 'English', 
      englishName: 'English',
      tag: 'Global / Official',
      description: 'Lodge civic grievances with real-time AI triage & SLA tracking.', 
      speechText: 'Welcome! Click here to lodge your grievance in simple English.', 
      speechCode: 'en-US',
      popularIn: 'Default Standard Language'
    },
  ];

  return (
    <ThemedModal
      isOpen={isOpen}
      onClose={onClose}
      hideCloseButton={false}
      maxWidth="lg"
      bodyClassName="p-0 overflow-hidden"
    >
      <div className="bg-surface text-foreground">
        {/* Header Section */}
        <div className="px-6 pt-6 pb-4 border-b border-surface-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-600/10 dark:bg-brand-500/20 border border-brand-500/30 flex items-center justify-center text-brand-600 dark:text-brand-400">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                {t("Select Portal Language", activeLang)}
                <span className="text-xs text-brand-600 dark:text-brand-400 font-semibold font-mono">
                  · भाषा निवडा
                </span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t("Choose your preferred language for voice reporting, forms, and updates.", activeLang)}
              </p>
            </div>
          </div>
        </div>

        {/* Language Grid */}
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {languages.map((lang) => {
            const isSelected = activeLang === lang.id;
            const isAudioActive = playingAudio === lang.id;

            return (
              <div
                key={lang.id}
                onClick={() => handleLanguagePick(lang.id)}
                className={`relative group p-4 rounded-2xl border transition-all duration-200 cursor-pointer flex flex-col justify-between select-none ${
                  isSelected
                    ? 'border-brand-600 bg-brand-500/10 dark:bg-brand-600/15 shadow-md ring-2 ring-brand-500/30'
                    : 'border-surface-border bg-surface hover:bg-surface-hover hover:border-brand-400/50 shadow-xs'
                }`}
              >
                {/* Top Row: Language Name & Voice Button */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xl font-black font-display tracking-tight transition-colors ${
                        isSelected ? 'text-brand-600 dark:text-brand-400' : 'text-foreground group-hover:text-brand-600 dark:group-hover:text-brand-400'
                      }`}>
                        {lang.name}
                      </span>
                      <span className="text-xs font-semibold text-muted-foreground">
                        ({lang.englishName})
                      </span>
                    </div>

                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-surface-border text-muted-foreground">
                      {lang.tag}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        speakText(lang.speechText, lang.speechCode, lang.id);
                      }}
                      className={`p-2 rounded-xl border transition-all cursor-pointer ${
                        isAudioActive
                          ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                          : 'bg-surface hover:bg-brand-50 dark:hover:bg-brand-900/30 border-surface-border text-muted-foreground hover:text-brand-600'
                      }`}
                      title={isAudioActive ? "Stop Audio" : "Listen Pronunciation Preview"}
                      aria-label={`Listen audio in ${lang.englishName}`}
                    >
                      {isAudioActive ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>

                    {isSelected && (
                      <div className="w-6 h-6 rounded-full bg-brand-600 text-white flex items-center justify-center shadow-xs">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Subtitle / Description */}
                <div className="mt-3 pt-2.5 border-t border-surface-border/60">
                  <p className="text-xs text-foreground/80 leading-relaxed font-medium">
                    {lang.description}
                  </p>
                  <span className="text-[10px] text-muted-foreground block mt-1">
                    📍 {lang.popularIn}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Info */}
        <div className="px-6 py-3.5 bg-surface-hover border-t border-surface-border flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <span>{t("Real-time voice dictation & auto-translation enabled", activeLang)}</span>
          </div>
          <span className="font-semibold text-foreground">
            {t("Current", activeLang)}: {activeLang.toUpperCase()}
          </span>
        </div>
      </div>
    </ThemedModal>
  );
};
