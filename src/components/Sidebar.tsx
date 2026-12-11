import React, { useEffect } from 'react';
import { 
  Building2, PlusCircle, ListFilter, Search, HelpCircle, 
  Users, Lock, ShieldAlert, CheckCircle2, Activity, MapPin,
  LogOut, UserCircle, X, BarChart3, AlertTriangle, ShieldCheck, Globe, Bell, Download, Volume2
} from 'lucide-react';
import { UserRole, UserSession, LanguageCode } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useTTS } from '../context/TTSContext';
import { ThemeToggle } from './ThemeToggle';
import { Logo } from './Logo';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface SidebarProps {
  activeTab: string;
  citizenSubTab?: string;
  onNavigateTab: (tab: string, subTab?: string) => void;
  userSession: UserSession | null;
  onOpenEditProfile: () => void;
  onLogout: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  currentLanguage?: LanguageCode;
  onOpenLanguageModal?: () => void;
  onOpenPWAInstall?: () => void;
  criticalSlaCount?: number;
  pendingDuplicatesCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  citizenSubTab,
  onNavigateTab,
  userSession,
  onOpenEditProfile,
  onLogout,
  isOpenMobile,
  onCloseMobile,
  currentLanguage,
  onOpenLanguageModal,
  onOpenPWAInstall,
  criticalSlaCount = 0,
  pendingDuplicatesCount = 0,
}) => {
  const { language: contextLang, t } = useLanguage();
  const activeLang = currentLanguage || contextLang;
  const role: UserRole = (userSession?.role as UserRole) || 'CITIZEN';
  const { isInstalled } = usePWAInstall();
  const { isSupported: ttsSupported, isSpeaking: ttsSpeaking, readPage: ttsReadPage, stop: ttsStop } = useTTS();

  const handleItemClick = (tab: string, subTab?: string) => {
    onNavigateTab(tab, subTab);
    onCloseMobile();
  };

  // Safely close mobile drawer on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpenMobile) {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpenMobile, onCloseMobile]);

  const getRoleBadge = (r: UserRole) => {
    switch (r) {
      case 'ADMIN':
        return { label: 'Admin Command' };
      case 'AUTHORITY':
        return { label: 'Authority HQ' };
      case 'ZONAL_ADMIN':
        return { label: 'Zonal Commissioner' };
      case 'DEPARTMENT_HEAD':
        return { label: 'Dept Head' };
      case 'WARD_HEAD':
        return { label: 'Ward Head' };
      case 'OFFICER':
        return { label: 'Triage Officer' };
      case 'WORKER':
        return { label: 'Field Staff' };
      case 'AUDITOR':
        return { label: 'SLA Auditor' };
      default:
        return { label: 'Citizen' };
    }
  };

  const badgeInfo = getRoleBadge(role);
  const navBtnClass = (isActive: boolean) =>
    `w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
      isActive
        ? 'bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f6f5f0] dark:text-[#111110]'
        : 'text-muted-foreground hover:text-foreground hover:bg-surface-hover'
    }`;

  return (
    <>
      {/* Mobile Backdrop - hidden for citizen on mobile */}
      {isOpenMobile && role !== 'CITIZEN' && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-xs lg:hidden transition-opacity"
        />
      )}

      {/* Main Persistent Sidebar */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-[90] w-64 bg-surface border-r border-surface-border text-foreground flex flex-col h-full max-h-screen transition-transform duration-300 ease-in-out lg:translate-x-0 select-none ${
          role === 'CITIZEN'
            ? 'hidden lg:flex'
            : isOpenMobile ? 'translate-x-0 shadow-xl' : '-translate-x-full'
        }`}
      >
        {/* Pinned Top Header & Branding */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-surface-border bg-surface shrink-0 z-10">
          <Logo 
            onClick={() => handleItemClick(role === 'CITIZEN' ? 'CITIZEN' : role)} 
          />

          {/* Mobile Close Button */}
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-hover cursor-pointer"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body: Profile + Navigation + System Controls */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 space-y-4 overscroll-contain">
          {/* Active User Profile Panel */}
          <div className="p-3 rounded-lg bg-surface-hover/70 border border-surface-border">
            <div className="flex items-center gap-3">
              <div className="shrink-0">
                {userSession?.profilePhotoUrl || userSession?.avatarUrl ? (
                  <img
                    src={userSession.profilePhotoUrl || userSession.avatarUrl}
                    alt={userSession.name}
                    className="w-9 h-9 rounded-full object-cover border border-surface-border"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#7d6340]/12 dark:bg-[#d4b98c]/15 border border-surface-border flex items-center justify-center text-[#7d6340] dark:text-[#d4b98c] font-semibold text-xs">
                    {userSession?.name ? userSession.name.charAt(0).toUpperCase() : 'U'}
                  </div>
                )}
              </div>

              <div className="overflow-hidden min-w-0">
                <div className="font-semibold text-xs text-foreground truncate">
                  {userSession?.name || t('Citizen Guest', activeLang)}
                </div>
                <div className="text-[11px] font-mono text-muted-foreground truncate">
                  {t(badgeInfo.label, activeLang)}
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Items Section */}
          <nav className="space-y-1">
            <div className="px-2 py-1 text-[10px] font-mono font-semibold uppercase tracking-widest text-muted-foreground">
              {t("Navigation", activeLang)}
            </div>

            {/* CITIZEN ROLE FEATURES */}
            {(role === 'CITIZEN' || !userSession) && (
              <>
                <button
                  onClick={() => handleItemClick('CITIZEN', 'NEW_COMPLAINT')}
                  className={navBtnClass(activeTab === 'CITIZEN' && citizenSubTab === 'NEW_COMPLAINT')}
                >
                  <div className="flex items-center gap-2.5">
                    <PlusCircle className="w-4 h-4 shrink-0" />
                    <span>{t('File New Complaint', activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('CITIZEN', 'PUBLIC_LIST')}
                  className={navBtnClass(activeTab === 'CITIZEN' && citizenSubTab === 'PUBLIC_LIST')}
                >
                  <div className="flex items-center gap-2.5">
                    <ListFilter className="w-4 h-4 shrink-0" />
                    <span>{t('My Complaints & History', activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('CITIZEN', 'TRACK_STATUS')}
                  className={navBtnClass(activeTab === 'CITIZEN' && citizenSubTab === 'TRACK_STATUS')}
                >
                  <div className="flex items-center gap-2.5">
                    <Search className="w-4 h-4 shrink-0" />
                    <span>{t('Track Status', activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('HELP')}
                  className={navBtnClass(activeTab === 'HELP')}
                >
                  <div className="flex items-center gap-2.5">
                    <HelpCircle className="w-4 h-4 shrink-0" />
                    <span>{t('Help & FAQ', activeLang)}</span>
                  </div>
                </button>
              </>
            )}

            {/* ADMIN ROLE ONLY */}
            {role === 'ADMIN' && (
              <>
                <button
                  onClick={() => handleItemClick('ADMIN')}
                  className={navBtnClass(activeTab === 'ADMIN')}
                >
                  <div className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 shrink-0" />
                    <span>{t("Admin Command Center", activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('USER_MANAGEMENT')}
                  className={navBtnClass(activeTab === 'USER_MANAGEMENT')}
                >
                  <div className="flex items-center gap-2.5">
                    <Users className="w-4 h-4 shrink-0" />
                    <span>{t("Staff & User Control", activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('WARD_MANAGEMENT')}
                  className={navBtnClass(activeTab === 'WARD_MANAGEMENT')}
                >
                  <div className="flex items-center gap-2.5">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span>{t("24 Wards Hierarchy", activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('AUTH_AUDIT')}
                  className={navBtnClass(activeTab === 'AUTH_AUDIT')}
                >
                  <div className="flex items-center gap-2.5">
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>{t("Security Audit Trail", activeLang)}</span>
                  </div>
                </button>
              </>
            )}

            {/* AUTHORITY (HQ COMMAND) ONLY */}
            {role === 'AUTHORITY' && (
              <>
                <button
                  onClick={() => handleItemClick('AUTHORITY')}
                  className={navBtnClass(activeTab === 'AUTHORITY')}
                >
                  <div className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 shrink-0" />
                    <span>{t("Authority HQ Command", activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('ANALYTICS')}
                  className={navBtnClass(activeTab === 'ANALYTICS')}
                >
                  <div className="flex items-center gap-2.5">
                    <BarChart3 className="w-4 h-4 shrink-0" />
                    <span>{t("Inter-Ward SLA Radar", activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('REPORTS')}
                  className={navBtnClass(activeTab === 'REPORTS')}
                >
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>{t("Performance Reports", activeLang)}</span>
                  </div>
                </button>
              </>
            )}

            {/* ZONAL ADMIN ONLY */}
            {role === 'ZONAL_ADMIN' && (
              <>
                <button
                  onClick={() => handleItemClick('ZONAL_ADMIN')}
                  className={navBtnClass(activeTab === 'ZONAL_ADMIN')}
                >
                  <div className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 shrink-0" />
                    <span>{t("Zonal Command Desk", activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('REPORTS')}
                  className={navBtnClass(activeTab === 'REPORTS')}
                >
                  <div className="flex items-center gap-2.5">
                    <BarChart3 className="w-4 h-4 shrink-0" />
                    <span>{t("Zonal Analytics", activeLang)}</span>
                  </div>
                </button>
              </>
            )}

            {/* DEPARTMENT HEAD ROLE FEATURES */}
            {role === 'DEPARTMENT_HEAD' && (
              <>
                <button
                  onClick={() => handleItemClick('DEPARTMENT_HEAD')}
                  className={navBtnClass(activeTab === 'DEPARTMENT_HEAD')}
                >
                  <div className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 shrink-0" />
                    <span>{t("Dept Leaderboard & Wards", activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('ANALYTICS')}
                  className={navBtnClass(activeTab === 'ANALYTICS')}
                >
                  <div className="flex items-center gap-2.5">
                    <BarChart3 className="w-4 h-4 shrink-0" />
                    <span>{t("Dept SLA Health", activeLang)}</span>
                  </div>
                </button>
              </>
            )}

            {/* WARD HEAD ROLE FEATURES */}
            {role === 'WARD_HEAD' && (
              <>
                <button
                  onClick={() => handleItemClick('WARD_HEAD')}
                  className={navBtnClass(activeTab === 'WARD_HEAD')}
                >
                  <div className="flex items-center gap-2.5">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{t("Ward Workstation & Workers", activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('DUPLICATES')}
                  className={navBtnClass(activeTab === 'DUPLICATES')}
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{t("Duplicate Review Desk", activeLang)}</span>
                  </div>
                </button>
              </>
            )}

            {/* OFFICER (TRIAGE & DISPATCH) ONLY */}
            {role === 'OFFICER' && (
              <>
                <button
                  onClick={() => handleItemClick('OFFICER')}
                  className={navBtnClass(activeTab === 'OFFICER')}
                >
                  <div className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 shrink-0" />
                    <span>{t("Triage & Dispatch Desk", activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('DUPLICATES')}
                  className={navBtnClass(activeTab === 'DUPLICATES')}
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{t("Duplicate Verification", activeLang)}</span>
                  </div>
                </button>
              </>
            )}

            {/* FIELD WORKER ONLY */}
            {role === 'WORKER' && (
              <>
                <button
                  onClick={() => handleItemClick('WORKER')}
                  className={navBtnClass(activeTab === 'WORKER')}
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{t("Assigned Work Orders", activeLang)}</span>
                  </div>
                </button>
              </>
            )}

            {/* AUDITOR ROLE FEATURES */}
            {role === 'AUDITOR' && (
              <>
                <button
                  onClick={() => handleItemClick('AUDITOR')}
                  className={navBtnClass(activeTab === 'AUDITOR')}
                >
                  <div className="flex items-center gap-2.5">
                    <Activity className="w-4 h-4 shrink-0" />
                    <span>{t("SLA Audit & Compliance", activeLang)}</span>
                  </div>
                </button>

                <button
                  onClick={() => handleItemClick('TELEMETRY')}
                  className={navBtnClass(activeTab === 'TELEMETRY')}
                >
                  <div className="flex items-center gap-2.5">
                    <BarChart3 className="w-4 h-4 shrink-0" />
                    <span>{t("System Telemetry (C4)", activeLang)}</span>
                  </div>
                </button>
              </>
            )}
          </nav>

          {/* System & Session Controls */}
          <div className="pt-3 border-t border-surface-border space-y-2">
            {onOpenPWAInstall && !isInstalled && (
              <button
                type="button"
                onClick={() => {
                  onOpenPWAInstall();
                  onCloseMobile();
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-foreground bg-surface-hover/60 hover:bg-surface-hover border border-surface-border transition-colors cursor-pointer"
                title={t("Download / Install App", activeLang)}
              >
                <div className="flex items-center gap-2">
                  <Download className="w-4 h-4 text-[#7d6340] dark:text-[#d4b98c] shrink-0" />
                  <span>{t("Install App", activeLang)}</span>
                </div>
                <span className="text-[10px] font-semibold text-muted-foreground">
                  {t("App", activeLang)}
                </span>
              </button>
            )}

            {onOpenLanguageModal && (
              <button
                type="button"
                onClick={() => {
                  onOpenLanguageModal();
                  onCloseMobile();
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-foreground bg-surface-hover/60 hover:bg-surface-hover border border-surface-border transition-colors cursor-pointer"
                title="Change Language"
              >
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#7d6340] dark:text-[#d4b98c]" />
                  <span>{t('Language', activeLang)}</span>
                </div>
                <span className="font-mono text-[11px] font-semibold text-muted-foreground uppercase">
                  {activeLang === 'mr' ? 'मराठी' : activeLang === 'hi' ? 'हिंदी' : activeLang === 'bho' ? 'भोजपुरी' : 'EN'}
                </span>
              </button>
            )}

            {ttsSupported && (
              <button
                type="button"
                data-tts-ignore="true"
                onClick={() => {
                  if (ttsSpeaking) {
                    ttsStop();
                  } else {
                    ttsReadPage();
                  }
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  ttsSpeaking
                    ? 'bg-[#7d6340]/12 dark:bg-[#d4b98c]/15 border-[#7d6340]/30 dark:border-[#d4b98c]/35 text-[#7d6340] dark:text-[#d4b98c]'
                    : 'text-foreground bg-surface-hover/60 hover:bg-surface-hover border-surface-border'
                }`}
                title="Read current screen aloud (Alt+L)"
              >
                <div className="flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-[#7d6340] dark:text-[#d4b98c] shrink-0" />
                  <span>{ttsSpeaking ? t('Stop Reading', activeLang) : t('Read Page Aloud', activeLang)}</span>
                </div>
                <span className="font-mono text-[10px] text-muted-foreground uppercase">
                  {ttsSpeaking ? 'ON' : 'TTS'}
                </span>
              </button>
            )}

            <div>
              <ThemeToggle showLabels className="w-full justify-between" />
            </div>

            <div className="space-y-1 pt-1">
              <button
                onClick={() => {
                  handleItemClick('NOTIFICATIONS');
                }}
                className={navBtnClass(activeTab === 'NOTIFICATIONS')}
              >
                <div className="flex items-center gap-2.5">
                  <Bell className="w-4 h-4 shrink-0" />
                  <span>{t('Notifications & Settings', activeLang)}</span>
                </div>
              </button>

              <button
                onClick={() => {
                  onOpenEditProfile();
                  onCloseMobile();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
              >
                <UserCircle className="w-4 h-4" />
                <span>{t('Profile & Address', activeLang)}</span>
              </button>

              <button
                onClick={onLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#b91c1c] dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('Sign Out', activeLang)}</span>
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
