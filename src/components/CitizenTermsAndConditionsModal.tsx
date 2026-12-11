import React, { useEffect } from 'react';
import { X, ShieldCheck } from 'lucide-react';
import { CitizenTermsPage, TermsAgreementData } from './CitizenTermsPage';
import { LanguageCode } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface CitizenTermsAndConditionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAgree: (data: TermsAgreementData) => void;
  citizenName?: string;
  citizenEmail?: string;
  citizenMobile?: string;
  citizenWard?: string;
  citizenId?: string;
  lang?: LanguageCode;
}

export const CitizenTermsAndConditionsModal: React.FC<CitizenTermsAndConditionsModalProps> = ({
  isOpen,
  onClose,
  onAgree,
  citizenName,
  citizenEmail,
  citizenMobile,
  citizenWard,
  citizenId,
  lang,
}) => {
  const { language } = useLanguage();
  const activeLang = lang || language;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-black/80 backdrop-blur-xs p-2 sm:p-4 md:p-6 animate-fade-in overflow-hidden">
      <div className="bg-surface border border-surface-border rounded-2xl w-full max-w-5xl shadow-xl overflow-hidden flex flex-col max-h-[92vh] relative text-foreground">
        
        {/* Top Floating Close Button */}
        <div className="absolute top-4 right-4 sm:top-5 sm:right-6 z-20">
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-surface-hover hover:bg-slate-200 dark:hover:bg-slate-800 text-muted-foreground hover:text-foreground border border-surface-border shadow-xs transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="overflow-y-auto custom-scrollbar flex-1">
          <CitizenTermsPage
            citizenName={citizenName}
            citizenEmail={citizenEmail}
            citizenMobile={citizenMobile}
            citizenWard={citizenWard}
            citizenId={citizenId}
            lang={activeLang}
            variant="modal"
            onAgree={(data) => {
              onAgree(data);
              onClose();
            }}
            onDecline={onClose}
            onBack={onClose}
          />
        </div>
      </div>
    </div>
  );
};
