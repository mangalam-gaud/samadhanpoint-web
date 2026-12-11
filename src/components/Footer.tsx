import React from 'react';
import { Command, PhoneCall, BookOpen, Shield, ShieldCheck } from 'lucide-react';
import { UserRole, LanguageCode, UserSession } from '../types';
import { useLanguage } from '../context/LanguageContext';

export interface FooterProps {
  userSession?: UserSession | null;
  variant?: 'detailed' | 'compact';
  onNavigateTab?: (tab: string, subTab?: string) => void;
  onOpenHelpManual?: () => void;
  onOpenRbacModal?: () => void;
  onOpenShortcutsModal?: () => void;
  onOpenAssistantChat?: () => void;
  onOpenLanguageModal?: () => void;
  onOpenDemoAccountsModal?: () => void;
  currentLanguage?: LanguageCode;
}

export const Footer: React.FC<FooterProps> = ({
  userSession,
  onNavigateTab,
  onOpenHelpManual,
  onOpenRbacModal,
  onOpenShortcutsModal,
  currentLanguage,
}) => {
  const { language: contextLang, t } = useLanguage();
  const activeLang = currentLanguage || contextLang;
  const role: UserRole = (userSession?.role as UserRole) || 'CITIZEN';

  return (
    <footer
      className={`w-full border-t border-surface-border bg-background text-foreground transition-colors py-8 px-5 sm:px-8 text-xs ${
        userSession && role === 'CITIZEN' ? 'mb-16 lg:mb-0' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-muted-foreground">
          <span className="font-editorial text-base font-semibold text-foreground tracking-tight">
            Samadhan<span className="italic font-normal text-[#7d6340] dark:text-[#d4b98c]">Point</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>© {new Date().getFullYear()} {t("Mumbai", activeLang)}</span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-muted-foreground">
          <button
            type="button"
            onClick={() => {
              if (onOpenHelpManual) onOpenHelpManual();
              else if (onNavigateTab) onNavigateTab('HELP');
            }}
            className="hover:text-foreground transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{t("Guide", activeLang)}</span>
          </button>

          {onOpenRbacModal && userSession && userSession.role !== 'CITIZEN' && (
            <button
              type="button"
              onClick={onOpenRbacModal}
              className="hover:text-foreground transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t("Roles", activeLang)}</span>
            </button>
          )}

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('TERMS')}
              className="hover:text-foreground transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{t("Charter", activeLang)}</span>
            </button>
          )}

          {onOpenShortcutsModal && (
            <button
              type="button"
              onClick={onOpenShortcutsModal}
              className="hover:text-foreground transition-colors inline-flex items-center gap-1 cursor-pointer font-mono whitespace-nowrap"
              title={t("Shortcuts", activeLang)}
            >
              <Command className="w-3 h-3" />
              <span>⌘K</span>
            </button>
          )}

          <a
            href="tel:1916"
            className="hover:text-[#7d6340] dark:hover:text-[#d4b98c] transition-colors inline-flex items-center gap-1.5 font-medium text-foreground font-mono whitespace-nowrap tabular-nums"
          >
            <PhoneCall className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
            <span>1916</span>
          </a>
        </div>
      </div>
    </footer>
  );
};
