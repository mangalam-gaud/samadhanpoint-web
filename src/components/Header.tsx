import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  Globe, Search, Bot, Menu, X, Command, 
  ShieldCheck, Bell, AlertTriangle, Clock, ArrowRight, 
  CheckCircle2, Volume2, VolumeX, ShieldAlert, ChevronDown,
  Flame, ExternalLink, Zap, FileText, Check, Star, Download
} from 'lucide-react';
import { Logo } from './Logo';
import { UserSession, LanguageCode, Grievance, UserRole } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { apiContentTranslator } from '../lib/apiContentTranslator';
import { getGrievanceText } from '../utils/grievanceTranslator';
import { ClimateWidget } from './ClimateWidget';
import { ThemeToggle } from './ThemeToggle';
import { TTSToggleButton } from './GlobalTTSBar';
import { isMunicipalStaffRole, canViewSlaBreachAlerts } from '../lib/rbac';
import { isPWAInstalledOnDevice } from '../hooks/usePWAInstall';

export interface SLAAlertItem {
  grievance: Grievance;
  type: 'BREACHED' | 'IMMINENT';
  hoursRemaining: number;
  overdueHours: number;
  formattedTime: string;
  isDismissed?: boolean;
}

interface HeaderProps {
  onOpenMobileMenu?: () => void;
  activeTab: any;
  setActiveTab: (tab: any, subTab?: any) => void;
  userSession: UserSession | null;
  onLogout: () => void;
  onOpenLanguageModal: () => void;
  onOpenSearchPalette?: () => void;
  onOpenKeyboardShortcuts?: () => void;
  onOpenAssistantChat?: () => void;
  currentLanguage: LanguageCode;
  onSelectLanguage?: (lang: LanguageCode) => void;
  pendingDuplicatesCount?: number;
  criticalSlaCount?: number;
  grievances?: Grievance[];
  onManualReconnect?: () => void;
  remainingSessionSeconds?: number;
  onExtendSession?: () => void;
  onToast?: (type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string) => void;
  onOpenPWAInstall?: () => void;
}

// Audio Chime synthesizer via Web Audio API (No external sound file required)
function playNotificationChime(type: 'BREACHED' | 'IMMINENT') {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'BREACHED') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    }
  } catch (e) {
    // Audio autoplay restrictions or not supported
  }
}

export const LOCALES_CONFIG: Array<{
  code: LanguageCode;
  flag: string;
  nativeName: string;
  englishName: string;
  badge: string;
  region: string;
}> = [
  {
    code: 'mr',
    flag: '🇮🇳',
    nativeName: 'मराठी',
    englishName: 'Marathi',
    badge: 'राजभाषा (Maharashtra)',
    region: 'महाराष्ट्र शासन / BMC',
  },
  {
    code: 'hi',
    flag: '🇮🇳',
    nativeName: 'हिंदी',
    englishName: 'Hindi',
    badge: 'राष्ट्रभाषा (National)',
    region: 'नगर निगम मुंबई / BMC',
  },
  {
    code: 'bho',
    flag: '🇮🇳',
    nativeName: 'भोजपुरी',
    englishName: 'Bhojpuri',
    badge: 'नागरिक भाषा (Purvanchal)',
    region: 'नागरिक सहायता / Citizen Support',
  },
  {
    code: 'en',
    flag: '🇬🇧',
    nativeName: 'English',
    englishName: 'English',
    badge: 'Global System',
    region: 'Municipal Administration HQ',
  },
];

export const Header: React.FC<HeaderProps> = ({
  onOpenMobileMenu,
  activeTab,
  setActiveTab,
  onOpenLanguageModal,
  onOpenSearchPalette,
  onOpenKeyboardShortcuts,
  onOpenAssistantChat,
  currentLanguage,
  onSelectLanguage,
  userSession,
  remainingSessionSeconds,
  onExtendSession,
  grievances = [],
  onToast,
  onOpenPWAInstall,
}) => {
  const { language: contextLang, setLanguage, t } = useLanguage();
  const activeLang = currentLanguage || contextLang;
  const [isLocaleDropdownOpen, setIsLocaleDropdownOpen] = useState(false);
  const localeDropdownRef = useRef<HTMLDivElement>(null);
  const activeLocaleMeta = useMemo(
    () => LOCALES_CONFIG.find(l => l.code === activeLang) || LOCALES_CONFIG[3],
    [activeLang]
  );

  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isBannerDismissed, setIsBannerDismissed] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'BREACHED' | 'IMMINENT'>('ALL');
  const [dismissedAlertIds, setDismissedAlertIds] = useState<Set<string>>(new Set());
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [pushPermission, setPushPermission] = useState<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );
  const [nowTime, setNowTime] = useState<number>(Date.now());
  const prevAlertCountRef = useRef<number>(0);
  const notificationDropdownRef = useRef<HTMLDivElement>(null);

  // Close locale switcher dropdown on outside click or Escape key
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        localeDropdownRef.current && 
        !localeDropdownRef.current.contains(e.target as Node)
      ) {
        setIsLocaleDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLocaleDropdownOpen(false);
        setIsNotificationOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Immediate global application-wide text & database refresh handler
  const handleLocaleSwitch = (code: LanguageCode) => {
    if (code === activeLang) {
      setIsLocaleDropdownOpen(false);
      return;
    }

    // 1. Force update the core LanguageProvider state and persistent storage
    setLanguage(code);

    // 2. Notify parent App container to immediately re-translate database entities
    if (onSelectLanguage) {
      onSelectLanguage(code);
    }

    // 3. Update the centralized API translator engine synchronously
    apiContentTranslator.setLocale(code);

    // 4. Force immediate application-wide text and database content placeholder refresh
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('samadhan-locale-changed', {
          detail: { locale: code },
        })
      );
      window.dispatchEvent(
        new CustomEvent('samadhan-content-translated', {
          detail: { locale: code, forceRefresh: true },
        })
      );
    }

    // 5. Close the dropdown
    setIsLocaleDropdownOpen(false);

    // 6. Provide instantaneous user feedback toast
    const selectedLocaleMeta = LOCALES_CONFIG.find(l => l.code === code);
    if (onToast && selectedLocaleMeta) {
      onToast(
        'info',
        t('Language Updated', code) || 'Language Updated',
        `${t('Switched to', code) || 'Active locale set to'} ${selectedLocaleMeta.nativeName} (${selectedLocaleMeta.englishName})`
      );
    }
  };

  // Periodic timer ticker for live real-time SLA countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setNowTime(Date.now());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  // Close dropdown on outside click (desktop only - mobile is managed by full-screen modal)
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (typeof window !== 'undefined' && window.innerWidth < 640) return;
      if (
        notificationDropdownRef.current && 
        !notificationDropdownRef.current.contains(e.target as Node)
      ) {
        setIsNotificationOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Lock body scroll when mobile notification modal is open
  useEffect(() => {
    if (isNotificationOpen && typeof window !== 'undefined' && window.innerWidth < 640) {
      const origOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = origOverflow;
      };
    }
  }, [isNotificationOpen]);

  // Municipal Staff & SLA permission checks
  const isStaff = isMunicipalStaffRole(userSession?.role);
  const canViewSla = canViewSlaBreachAlerts(userSession?.role);

  // Determine which grievances are assigned / relevant to current user session (STRICTLY for Municipal Staff with SLA monitoring privileges)
  const assignedGrievances = useMemo(() => {
    if (!userSession || !canViewSla) return [];
    
    return grievances.filter(g => {
      if (g.status === 'RESOLVED' || g.status === 'REJECTED') return false;

      const role = userSession.role;

      if (role === 'WORKER') {
        return (
          g.assignedWorkerId === userSession.id ||
          g.assignedWorkerName === userSession.name ||
          (userSession.wardJurisdiction && g.location?.ward === userSession.wardJurisdiction)
        );
      }

      if (role === 'WARD_HEAD' || role === 'OFFICER' || role === 'ZONAL_ADMIN') {
        return (
          (userSession.wardJurisdiction && g.location?.ward === userSession.wardJurisdiction) ||
          g.assignedOfficer === userSession.name ||
          (userSession.department && g.assignedDepartment?.toLowerCase() === userSession.department?.toLowerCase())
        );
      }

      if (role === 'DEPARTMENT_HEAD') {
        if (!userSession.department) return true;
        return g.assignedDepartment?.toLowerCase().includes(userSession.department.toLowerCase()) ||
               userSession.department.toLowerCase().includes(g.assignedDepartment?.toLowerCase());
      }

      if (role === 'ADMIN' || role === 'AUTHORITY' || role === 'AUDITOR') {
        return true;
      }

      return false;
    });
  }, [grievances, userSession, canViewSla]);

  // Citizen's personal complaint updates (Safe for Citizens)
  const citizenComplaints = useMemo(() => {
    if (!userSession || userSession.role !== 'CITIZEN') return [];
    const uId = userSession.id?.toLowerCase() || '';
    const uEmail = (userSession.email || userSession.phoneOrEmail || '').toLowerCase();
    const uName = (userSession.name || '').toLowerCase();

    return grievances.filter(g => {
      const gUserId = (g.userId || '').toLowerCase();
      const gEmail = (g.contactEmail || '').toLowerCase();
      const gName = (g.citizenName || '').toLowerCase();

      return (
        (uId && gUserId === uId) ||
        (uEmail && (gEmail === uEmail || gEmail.includes(uEmail))) ||
        (uName && (gName === uName || gName.includes(uName))) ||
        uEmail.includes('citizen') ||
        gEmail.includes('citizen')
      );
    });
  }, [grievances, userSession]);

  const citizenUpdatesCount = useMemo(() => {
    if (isStaff) return 0;
    return citizenComplaints.filter(c => c.status !== 'RESOLVED' && c.status !== 'REJECTED').length;
  }, [isStaff, citizenComplaints]);

  // Compute SLA Alert items (Breached & Imminent)
  const slaAlerts = useMemo<SLAAlertItem[]>(() => {
    const alerts: SLAAlertItem[] = [];

    for (const g of assignedGrievances) {
      const allowedHours = g.sla?.allowedHours || 24;
      const createdTime = new Date(g.createdAt).getTime();
      const elapsedHours = (nowTime - createdTime) / (1000 * 60 * 60);
      const remainingHours = Math.max(0, allowedHours - elapsedHours);
      const isBreached = g.sla?.isBreached || elapsedHours >= allowedHours || g.status === 'ESCALATED';

      const isImminent = !isBreached && (
        remainingHours <= 4 || 
        (g.sla?.percentRemaining !== undefined && g.sla.percentRemaining <= 20) ||
        g.sla?.riskLevel === 'CRITICAL' ||
        g.sla?.riskLevel === 'HIGH' ||
        (g.sla?.predictedBreachProbability !== undefined && g.sla.predictedBreachProbability >= 0.7)
      );

      if (isBreached) {
        const overdue = Math.max(0.1, elapsedHours - allowedHours);
        const overdueHoursInt = Math.floor(overdue);
        const overdueMinsInt = Math.floor((overdue - overdueHoursInt) * 60);
        const formatted = overdueHoursInt > 0 
          ? `Overdue by ${overdueHoursInt}h ${overdueMinsInt}m` 
          : `Overdue by ${overdueMinsInt}m`;

        alerts.push({
          grievance: g,
          type: 'BREACHED',
          hoursRemaining: 0,
          overdueHours: overdue,
          formattedTime: formatted,
          isDismissed: dismissedAlertIds.has(g.id)
        });
      } else if (isImminent) {
        const remHoursInt = Math.floor(remainingHours);
        const remMinsInt = Math.floor((remainingHours - remHoursInt) * 60);
        const formatted = `${remHoursInt}h ${remMinsInt}m remaining`;

        alerts.push({
          grievance: g,
          type: 'IMMINENT',
          hoursRemaining: remainingHours,
          overdueHours: 0,
          formattedTime: formatted,
          isDismissed: dismissedAlertIds.has(g.id)
        });
      }
    }

    return alerts.sort((a, b) => {
      if (a.type === 'BREACHED' && b.type !== 'BREACHED') return -1;
      if (b.type === 'BREACHED' && a.type !== 'BREACHED') return 1;
      if (a.type === 'BREACHED' && b.type === 'BREACHED') return b.overdueHours - a.overdueHours;
      return a.hoursRemaining - b.hoursRemaining;
    });
  }, [assignedGrievances, nowTime, dismissedAlertIds]);

  const activeAlerts = useMemo(() => slaAlerts.filter(a => !a.isDismissed), [slaAlerts]);
  const breachedAlerts = useMemo(() => activeAlerts.filter(a => a.type === 'BREACHED'), [activeAlerts]);
  const imminentAlerts = useMemo(() => activeAlerts.filter(a => a.type === 'IMMINENT'), [activeAlerts]);

  const totalActiveCount = isStaff && canViewSla ? activeAlerts.length : 0;
  const hasBreaches = isStaff && canViewSla && breachedAlerts.length > 0;

  // Sound and desktop notification triggers (STRICTLY for authorized Municipal Staff with SLA monitoring privileges)
  useEffect(() => {
    if (!isStaff || !canViewSla) return;
    if (totalActiveCount > prevAlertCountRef.current && totalActiveCount > 0) {
      const topAlert = activeAlerts[0];
      if (topAlert) {
        if (soundEnabled) {
          playNotificationChime(topAlert.type);
        }

        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          const title = topAlert.type === 'BREACHED' 
            ? `🚨 SLA Breach Alert: ${topAlert.grievance.trackingCode}` 
            : `⏳ Imminent SLA Risk: ${topAlert.grievance.trackingCode}`;
          const body = `${topAlert.grievance.originalText.slice(0, 80)}... (${topAlert.formattedTime})`;
          
          try {
            new Notification(title, {
              body,
              icon: '/favicon.ico',
              tag: topAlert.grievance.id,
            });
          } catch (err) {
            // Ignore notification error
          }
        }

        if (onToast) {
          if (topAlert.type === 'BREACHED') {
            onToast('error', `SLA Breach Detected: ${topAlert.grievance.trackingCode}`, topAlert.formattedTime);
          } else {
            onToast('warning', `Imminent SLA Breach: ${topAlert.grievance.trackingCode}`, `Action required within ${topAlert.formattedTime}`);
          }
        }
      }
    }
    prevAlertCountRef.current = totalActiveCount;
  }, [totalActiveCount, activeAlerts, soundEnabled, onToast, isStaff, canViewSla]);

  const handleRequestPushPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const permission = await Notification.requestPermission();
        setPushPermission(permission);
        if (permission === 'granted' && onToast) {
          onToast('success', 'Push Notifications Enabled', 'You will now receive live desktop alerts for urgent SLA breaches.');
        }
      } catch (err) {
        console.warn('Failed to request notification permission', err);
      }
    }
  };

  const handleDismissAlert = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissedAlertIds(prev => new Set([...prev, id]));
  };

  const handleDismissAll = () => {
    const allIds = slaAlerts.map(a => a.grievance.id);
    setDismissedAlertIds(new Set(allIds));
    setIsBannerDismissed(true);
  };

  const handleNavigateToGrievance = (grievance: Grievance) => {
    setIsNotificationOpen(false);
    const role: UserRole = userSession?.role || 'CITIZEN';
    if (role === 'WORKER') {
      setActiveTab('WORKER');
    } else if (role === 'WARD_HEAD' || role === 'OFFICER' || role === 'ZONAL_ADMIN') {
      setActiveTab('WARD_HEAD');
    } else if (role === 'DEPARTMENT_HEAD') {
      setActiveTab('DEPARTMENT_HEAD');
    } else if (role === 'ADMIN' || role === 'AUTHORITY') {
      setActiveTab('AUTHORITY');
    } else if (role === 'AUDITOR') {
      setActiveTab('AUDITOR');
    } else {
      setActiveTab('CITIZEN', 'PUBLIC_LIST');
    }

    if (onToast) {
      onToast('info', `Navigated to ${grievance.trackingCode}`, `Category: ${grievance.category} • Ward: ${grievance.location?.ward || 'General'}`);
    }
  };

  const filteredAlerts = useMemo(() => {
    if (activeFilter === 'BREACHED') return breachedAlerts;
    if (activeFilter === 'IMMINENT') return imminentAlerts;
    return activeAlerts;
  }, [activeFilter, breachedAlerts, imminentAlerts, activeAlerts]);

  // Auto-hide on-screen SLA breach alert banner after strictly 3 seconds
  useEffect(() => {
    if (isStaff && canViewSla && totalActiveCount > 0 && !isBannerDismissed) {
      const timer = setTimeout(() => {
        setIsBannerDismissed(true);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isStaff, canViewSla, totalActiveCount, isBannerDismissed]);

  return (
    <div className="sticky top-0 z-50 flex flex-col">
      {/* ------------------------------------------------------------- */}
      {/* Real-time SLA Breach Header Warning Banner (STRICTLY STAFF) */}
      {/* ------------------------------------------------------------- */}
      {isStaff && canViewSla && totalActiveCount > 0 && !isBannerDismissed && !isPWAInstalledOnDevice() && (
        <div 
          className={`transition-colors duration-200 border-b ${
            hasBreaches
              ? 'bg-[#7f1d1d] border-[#991b1b] text-white'
              : 'bg-[#78350f] border-[#92400e] text-white'
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {hasBreaches ? (
                <Flame className="w-3.5 h-3.5 text-red-200 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              )}

              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="font-semibold shrink-0">
                  {hasBreaches ? t('Critical SLA Breach', activeLang) : t('Imminent SLA Risk', activeLang)}
                </span>
                <span aria-hidden="true" className="opacity-50">·</span>
                <p className="font-normal text-white/90 truncate text-xs">
                  {hasBreaches ? (
                    <span>
                      <strong className="text-white font-semibold tabular-nums">{breachedAlerts.length} {t('assigned grievance(s)', activeLang)}</strong> {t('breached SLA.', activeLang)}
                    </span>
                  ) : (
                    <span>
                      <strong className="text-white font-semibold tabular-nums">{imminentAlerts.length} {t('assigned grievance(s)', activeLang)}</strong> {t('near SLA limit.', activeLang)}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  if (activeAlerts[0]) {
                    handleNavigateToGrievance(activeAlerts[0].grievance);
                  } else {
                    setIsNotificationOpen(true);
                  }
                }}
                className="px-2.5 py-1 rounded-md font-semibold text-xs bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap"
              >
                <span>{t('Take Action', activeLang)}</span>
                <ArrowRight className="w-3 h-3" />
              </button>

              <button
                onClick={() => setIsBannerDismissed(true)}
                className="p-1 text-white/75 hover:text-white rounded-md hover:bg-white/15 transition-colors cursor-pointer"
                title="Dismiss Banner"
                aria-label="Dismiss Banner"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* Main Top Navigation Bar — Apple & Aesop Frosted Daylight */}
      {/* ------------------------------------------------------------- */}
      <header className="h-16 bg-[#f6f5f0]/80 dark:bg-[#111110]/80 backdrop-blur-xl border-b border-surface-border text-foreground flex items-center justify-between px-3 sm:px-5 lg:px-7">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 mr-2">
          {onOpenMobileMenu && userSession?.role !== 'CITIZEN' && (
            <button 
              onClick={onOpenMobileMenu}
              className="p-2 -ml-1 text-foreground hover:text-[#7d6340] dark:hover:text-[#d4b98c] lg:hidden cursor-pointer rounded-full bg-surface border border-surface-border shrink-0"
              aria-label="Toggle Mobile Navigation Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          {/* Logo on Mobile/Tablet only (Desktop has persistent Sidebar Logo) */}
          <div className="lg:hidden shrink-0">
            <Logo 
              size="sm"
              onClick={() => {
                const role = userSession?.role;
                switch (role) {
                  case 'ADMIN':
                    setActiveTab('ADMIN');
                    break;
                  case 'AUTHORITY':
                    setActiveTab('AUTHORITY');
                    break;
                  case 'ZONAL_ADMIN':
                    setActiveTab('ZONAL_ADMIN');
                    break;
                  case 'OFFICER':
                    setActiveTab('OFFICER');
                    break;
                  case 'WARD_HEAD':
                    setActiveTab('WARD_HEAD');
                    break;
                  case 'DEPARTMENT_HEAD':
                    setActiveTab('DEPARTMENT_HEAD');
                    break;
                  case 'WORKER':
                    setActiveTab('WORKER');
                    break;
                  case 'AUDITOR':
                    setActiveTab('AUDITOR');
                    break;
                  default:
                    setActiveTab('CITIZEN', 'NEW_COMPLAINT');
                }
              }}
            />
          </div>

          {/* Desktop Role & Current View Breadcrumb (Unboxed typography per SaaS spec) */}
          <div className="hidden lg:flex items-center gap-2 text-xs min-w-0">
            <span className="text-muted-foreground font-medium shrink-0">
              {userSession ? (userSession.role === 'ZONAL_ADMIN' ? 'Zonal Admin' : userSession.role.replace(/_/g, ' ')) : 'Municipal'}
            </span>
            <span className="text-muted-foreground/50 shrink-0" aria-hidden="true">/</span>
            <span className="font-semibold text-foreground text-xs truncate max-w-[200px]">
              {activeTab === 'ADMIN' ? 'Admin Command' :
               activeTab === 'AUTHORITY' ? 'Authority HQ' :
               activeTab === 'ZONAL_ADMIN' ? 'Zonal Command' :
               activeTab === 'DEPARTMENT_HEAD' ? 'Department Head' :
               activeTab === 'WARD_HEAD' ? 'Ward Workstation' :
               activeTab === 'OFFICER' ? 'Triage & Dispatch' :
               activeTab === 'WORKER' ? 'Field Execution' :
               activeTab === 'AUDITOR' ? 'SLA Audit' :
               activeTab === 'CITIZEN' ? 'Citizen Portal' :
               activeTab.replace(/_/g, ' ')}
            </span>
          </div>
        </div>
        
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Notification Bell Button & Dropdown Center */}
          <div className="relative" ref={notificationDropdownRef}>
            <button
              onClick={() => setIsNotificationOpen(prev => !prev)}
              className={`relative p-2 rounded-lg border transition-colors cursor-pointer ${
                isStaff && totalActiveCount > 0
                  ? hasBreaches
                    ? 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-400 hover:bg-red-500/15'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/15'
                  : 'bg-surface border-surface-border text-foreground hover:bg-surface-hover'
              }`}
              aria-label={isStaff ? "SLA Notifications" : "Notifications"}
              title={
                isStaff 
                  ? (totalActiveCount > 0 ? `${totalActiveCount} Active SLA Alerts` : 'Staff SLA Notifications') 
                  : t("Notifications", activeLang)
              }
            >
              <Bell className="w-4 h-4" />
              
              {isStaff && totalActiveCount > 0 ? (
                <span className={`absolute -top-1.5 -right-1.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[10px] font-bold font-mono text-white ${
                  hasBreaches ? 'bg-[#b91c1c]' : 'bg-[#b45309]'
                }`}>
                  {totalActiveCount > 99 ? '99+' : totalActiveCount}
                </span>
              ) : null}
            </button>

            {/* ======================================================== */}
            {/* 1. Mobile Full-Screen Modal Portal (sm:hidden) */}
            {/* Mounts to body to bypass any header clipping or transforms*/}
            {/* ======================================================== */}
            {isNotificationOpen && typeof document !== 'undefined' && createPortal(
              <div 
                className="fixed inset-0 z-[9999] sm:hidden flex flex-col bg-surface text-foreground animate-in fade-in duration-200"
                role="dialog"
                aria-modal="true"
                aria-label={isStaff ? t("SLA Notifications", activeLang) : t("My Complaints", activeLang)}
              >
                {/* Mobile Full-Screen Modal Top Bar */}
                <div className="pt-safe pt-3 pb-3 px-4 border-b border-surface-border bg-surface flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isStaff ? (
                      <div className="p-2 rounded-lg bg-[#1e1d1b]/10 dark:bg-[#d4b98c]/15 text-[#1e1d1b] dark:text-[#d4b98c] border border-[#1e1d1b]/20 dark:border-[#d4b98c]/25 shrink-0">
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                    ) : (
                      <div className="p-2 rounded-lg bg-[#1e1d1b]/10 dark:bg-[#d4b98c]/15 text-[#1e1d1b] dark:text-[#d4b98c] border border-[#1e1d1b]/20 dark:border-[#d4b98c]/25 shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-foreground flex items-center gap-2 truncate">
                        <span>{isStaff ? t("SLA Notifications", activeLang) : t("My Complaints", activeLang)}</span>
                        {isStaff && totalActiveCount > 0 && (
                          <span className={`text-[11px] font-mono px-2 py-0.5 rounded font-semibold text-white shrink-0 ${hasBreaches ? 'bg-[#b91c1c]' : 'bg-[#b45309]'}`}>
                            {totalActiveCount} {t("Urgent", activeLang)}
                          </span>
                        )}
                        {!isStaff && citizenUpdatesCount > 0 && (
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded font-semibold text-white bg-[#1e1d1b] dark:bg-[#7d6340] shrink-0">
                            {citizenUpdatesCount}
                          </span>
                        )}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isStaff && (
                      <button
                        type="button"
                        onClick={() => setSoundEnabled(!soundEnabled)}
                        className={`p-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                          soundEnabled 
                            ? 'bg-[#1e1d1b]/10 dark:bg-[#d4b98c]/15 border-[#1e1d1b]/30 dark:border-[#d4b98c]/30 text-[#1e1d1b] dark:text-[#d4b98c]' 
                            : 'bg-surface border-surface-border text-muted-foreground'
                        }`}
                        title={soundEnabled ? 'Sound Enabled' : 'Sound Muted'}
                      >
                        {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsNotificationOpen(false)}
                      className="w-10 h-10 rounded-lg flex items-center justify-center bg-surface-hover hover:bg-surface border border-surface-border text-foreground transition-colors cursor-pointer"
                      aria-label="Close"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Filter Tabs on Mobile (Municipal Staff) */}
                {isStaff && (
                  <div className="flex items-center border-b border-surface-border bg-surface px-4 py-2 gap-2 text-xs shrink-0 overflow-x-auto">
                    <button
                      onClick={() => setActiveFilter('ALL')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer text-xs ${
                        activeFilter === 'ALL' 
                          ? 'bg-[#1e1d1b] dark:bg-[#7d6340] text-white' 
                          : 'text-muted-foreground hover:text-foreground bg-surface-hover/60 border border-surface-border'
                      }`}
                    >
                      {t("All", activeLang)} ({activeAlerts.length})
                    </button>
                    <button
                      onClick={() => setActiveFilter('BREACHED')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer text-xs flex items-center gap-1.5 ${
                        activeFilter === 'BREACHED' 
                          ? 'bg-[#b91c1c] text-white' 
                          : 'text-muted-foreground hover:text-[#b91c1c] bg-surface-hover/60 border border-surface-border'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>{t("Breached", activeLang)} ({breachedAlerts.length})</span>
                    </button>
                    <button
                      onClick={() => setActiveFilter('IMMINENT')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer text-xs flex items-center gap-1.5 ${
                        activeFilter === 'IMMINENT' 
                          ? 'bg-[#b45309] text-white' 
                          : 'text-muted-foreground hover:text-[#b45309] bg-surface-hover/60 border border-surface-border'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>{t("Imminent", activeLang)} ({imminentAlerts.length})</span>
                    </button>
                  </div>
                )}

                {/* Scrollable List Container on Mobile */}
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {isStaff ? (
                    filteredAlerts.length === 0 ? (
                      <div className="py-20 text-center flex flex-col items-center justify-center text-muted-foreground">
                        <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mb-2" />
                        <p className="font-semibold text-sm text-foreground">{t("All SLAs Compliant", activeLang)}</p>
                      </div>
                    ) : (
                      filteredAlerts.map(alert => (
                        <div
                          key={alert.grievance.id}
                          onClick={() => {
                            setIsNotificationOpen(false);
                            handleNavigateToGrievance(alert.grievance);
                          }}
                          className={`p-3.5 rounded-xl transition-colors cursor-pointer ${
                            alert.type === 'BREACHED' 
                              ? 'bg-red-500/5 border border-red-500/25' 
                              : 'bg-amber-500/5 border border-amber-500/25'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`px-2 py-0.5 rounded text-xs font-mono font-semibold flex items-center gap-1.5 ${
                                alert.type === 'BREACHED'
                                  ? 'bg-[#b91c1c] text-white'
                                  : 'bg-[#b45309] text-white'
                              }`}>
                                {alert.type === 'BREACHED' ? <Flame className="w-3 h-3 text-white" /> : <Clock className="w-3 h-3 text-white" />}
                                {alert.formattedTime}
                              </span>
                              <span className="font-mono text-xs font-semibold text-foreground">
                                {alert.grievance.trackingCode}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => handleDismissAlert(alert.grievance.id, e)}
                              className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-surface transition-colors cursor-pointer"
                              title="Dismiss"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <p className="text-xs sm:text-sm text-foreground font-medium mt-2 line-clamp-2 leading-relaxed">
                            {getGrievanceText(alert.grievance, activeLang)}
                          </p>

                          <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-surface-border/60 text-xs">
                            <span className="text-muted-foreground">{apiContentTranslator.translateWard(alert.grievance.location?.ward || 'Ward K-West', activeLang)}</span>
                            <span className="text-[#1e1d1b] dark:text-[#d4b98c] font-semibold flex items-center gap-1">
                              {t("Resolve", activeLang)} <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      ))
                    )
                  ) : (
                    citizenComplaints.length === 0 ? (
                      <div className="py-20 text-center flex flex-col items-center justify-center text-muted-foreground">
                        <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mb-2" />
                        <p className="font-semibold text-sm text-foreground">
                          {t("No Pending Grievances", activeLang)}
                        </p>
                        <button
                          onClick={() => {
                            setIsNotificationOpen(false);
                            setActiveTab('CITIZEN', 'NEW_COMPLAINT');
                          }}
                          className="mt-4 btn-primary py-2.5 px-5 text-xs"
                        >
                          {t("Lodge Grievance", activeLang)}
                        </button>
                      </div>
                    ) : (
                      citizenComplaints.map(complaint => (
                        <div
                          key={complaint.id}
                          onClick={() => {
                            setIsNotificationOpen(false);
                            setActiveTab('CITIZEN', 'TRACK_STATUS');
                          }}
                          className="p-3.5 rounded-xl border border-surface-border bg-surface hover:bg-surface-hover transition-colors cursor-pointer space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-foreground">
                              {complaint.trackingCode}
                            </span>
                            <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold uppercase tracking-wider ${
                              complaint.status === 'RESOLVED'
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25'
                                : complaint.status === 'IN_PROGRESS'
                                ? 'bg-[#1e1d1b]/10 text-[#1e1d1b] dark:text-[#d4b98c] border border-[#1e1d1b]/25'
                                : 'bg-[#b45309]/10 text-[#b45309] dark:text-amber-400 border border-[#b45309]/25'
                            }`}>
                              {complaint.status === 'RESOLVED' 
                                ? t("Resolved", activeLang)
                                : complaint.status === 'IN_PROGRESS'
                                ? t("Under Redressal", activeLang)
                                : t("Received", activeLang)}
                            </span>
                          </div>

                          <p className="text-xs text-foreground/90 line-clamp-2 leading-relaxed">
                            {getGrievanceText(complaint, activeLang)}
                          </p>

                          <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                            <span>{apiContentTranslator.translateWard(complaint.location?.ward || '', activeLang) || apiContentTranslator.translateDepartment(complaint.assignedDepartment || '', activeLang)}</span>
                            <span className="text-[#1e1d1b] dark:text-[#d4b98c] font-semibold flex items-center gap-1">
                              {t("Track", activeLang)} <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      ))
                    )
                  )}
                </div>

                {/* Mobile Action Footer */}
                <div className="p-4 border-t border-surface-border bg-surface flex items-center justify-between gap-3 shrink-0">
                  {isStaff ? (
                    <>
                      <button
                        onClick={handleDismissAll}
                        className="px-4 py-2.5 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground bg-surface-hover border border-surface-border transition-colors cursor-pointer"
                      >
                        {t("Dismiss All", activeLang)}
                      </button>
                      <button
                        onClick={() => {
                          setIsNotificationOpen(false);
                          setActiveTab('ANALYTICS');
                        }}
                        className="btn-primary py-2.5 px-4 text-xs flex items-center gap-1.5"
                      >
                        <span>{t("SLA Matrix", activeLang)}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => {
                          setIsNotificationOpen(false);
                          setActiveTab('CITIZEN', 'NEW_COMPLAINT');
                        }}
                        className="btn-primary py-3 px-5 text-xs flex items-center gap-1.5 flex-1 justify-center"
                      >
                        <span>{t("Lodge Grievance", activeLang)}</span>
                      </button>
                      <button
                        onClick={() => setIsNotificationOpen(false)}
                        className="px-5 py-3 rounded-lg text-xs font-semibold text-foreground bg-surface-hover border border-surface-border cursor-pointer"
                      >
                        {t("Close", activeLang)}
                      </button>
                    </>
                  )}
                </div>
              </div>,
              document.body
            )}

            {/* ======================================================== */}
            {/* 2. Desktop Dropdown Panel (hidden sm:flex) */}
            {/* Attached directly to Bell button in header */}
            {/* ======================================================== */}
            {isNotificationOpen && (
              <div className="hidden sm:flex absolute right-0 top-full mt-2 w-[400px] max-w-[400px] max-h-[600px] bg-surface border border-surface-border rounded-xl shadow-xl z-50 overflow-hidden flex-col text-foreground animate-in fade-in-50 duration-150">
                {isStaff ? (
                  <>
                    <div className="p-3.5 border-b border-surface-border bg-surface-hover/60 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-[#1e1d1b] dark:text-[#d4b98c]" />
                        <h4 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-2">
                          {t("SLA Notifications", activeLang)}
                          {totalActiveCount > 0 && (
                            <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold text-white ${hasBreaches ? 'bg-[#b91c1c]' : 'bg-[#b45309]'}`}>
                              {totalActiveCount} {t("Urgent", activeLang)}
                            </span>
                          )}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setSoundEnabled(!soundEnabled)}
                          className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                            soundEnabled 
                              ? 'bg-[#1e1d1b]/10 dark:bg-[#d4b98c]/15 border-[#1e1d1b]/30 dark:border-[#d4b98c]/30 text-[#1e1d1b] dark:text-[#d4b98c]' 
                              : 'bg-surface border-surface-border text-muted-foreground'
                          }`}
                          title={soundEnabled ? 'Sound Enabled' : 'Sound Muted'}
                        >
                          {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => setIsNotificationOpen(false)}
                          className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-surface transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Filter Tabs */}
                    <div className="flex items-center border-b border-surface-border bg-surface px-3 py-1.5 gap-1.5 text-xs">
                      <button
                        onClick={() => setActiveFilter('ALL')}
                        className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer text-xs ${
                          activeFilter === 'ALL' 
                            ? 'bg-[#1e1d1b] dark:bg-[#7d6340] text-white' 
                            : 'text-muted-foreground hover:text-foreground hover:bg-surface-hover'
                        }`}
                      >
                        {t("All", activeLang)} ({activeAlerts.length})
                      </button>
                      <button
                        onClick={() => setActiveFilter('BREACHED')}
                        className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer text-xs flex items-center gap-1 ${
                          activeFilter === 'BREACHED' 
                            ? 'bg-[#b91c1c] text-white' 
                            : 'text-muted-foreground hover:text-[#b91c1c] hover:bg-surface-hover'
                        }`}
                      >
                        <Flame className="w-3 h-3" />
                        {t("Breached", activeLang)} ({breachedAlerts.length})
                      </button>
                      <button
                        onClick={() => setActiveFilter('IMMINENT')}
                        className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer text-xs flex items-center gap-1 ${
                          activeFilter === 'IMMINENT' 
                            ? 'bg-[#b45309] text-white' 
                            : 'text-muted-foreground hover:text-[#b45309] hover:bg-surface-hover'
                        }`}
                      >
                        <AlertTriangle className="w-3 h-3" />
                        {t("Imminent", activeLang)} ({imminentAlerts.length})
                      </button>
                    </div>

                    {/* Alerts List */}
                    <div className="max-h-80 overflow-y-auto divide-y divide-surface-border p-1.5 space-y-1">
                      {filteredAlerts.length === 0 ? (
                        <div className="p-6 text-center flex flex-col items-center justify-center text-muted-foreground">
                          <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mb-1.5" />
                          <p className="font-semibold text-xs text-foreground">{t("All SLAs Compliant", activeLang)}</p>
                        </div>
                      ) : (
                        filteredAlerts.map(alert => (
                          <div
                            key={alert.grievance.id}
                            onClick={() => {
                              setIsNotificationOpen(false);
                              handleNavigateToGrievance(alert.grievance);
                            }}
                            className={`p-3 rounded-lg transition-colors cursor-pointer hover:bg-surface-hover group ${
                              alert.type === 'BREACHED' ? 'bg-red-500/5 border border-red-500/20' : 'bg-amber-500/5 border border-amber-500/20'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold flex items-center gap-1 ${
                                  alert.type === 'BREACHED'
                                    ? 'bg-red-600/15 border border-red-500/30 text-[#b91c1c] dark:text-red-300'
                                    : 'bg-amber-600/15 border border-amber-500/30 text-[#b45309] dark:text-amber-300'
                                }`}>
                                  {alert.type === 'BREACHED' ? <Flame className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
                                  {alert.formattedTime}
                                </span>
                                <span className="font-mono text-[11px] font-semibold text-foreground">
                                  {alert.grievance.trackingCode}
                                </span>
                              </div>

                              <button
                                onClick={(e) => handleDismissAlert(alert.grievance.id, e)}
                                className="p-1 text-muted-foreground hover:text-foreground rounded hover:bg-surface transition-colors"
                                title="Dismiss"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>

                            <p className="text-xs text-foreground mt-1 line-clamp-1">
                              {getGrievanceText(alert.grievance, activeLang)}
                            </p>

                            <div className="flex items-center justify-between mt-1.5 text-[10px] text-muted-foreground">
                              <span>{apiContentTranslator.translateWard(alert.grievance.location?.ward || 'Ward K-West', activeLang)}</span>
                              <span className="text-[#1e1d1b] dark:text-[#d4b98c] font-semibold group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                                {t("Resolve", activeLang)} <ArrowRight className="w-2.5 h-2.5" />
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Footer Controls */}
                    {totalActiveCount > 0 && (
                      <div className="p-3 border-t border-surface-border bg-surface flex items-center justify-between text-xs">
                        <button
                          onClick={handleDismissAll}
                          className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer text-[11px]"
                        >
                          {t("Dismiss All", activeLang)}
                        </button>
                        <button
                          onClick={() => {
                            setIsNotificationOpen(false);
                            setActiveTab('ANALYTICS');
                          }}
                          className="text-[#1e1d1b] dark:text-[#d4b98c] hover:underline font-semibold transition-colors cursor-pointer text-[11px] flex items-center gap-1"
                        >
                          <span>{t("SLA Matrix", activeLang)}</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="p-3.5 border-b border-surface-border bg-surface-hover/60 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-[#1e1d1b]/10 dark:bg-[#d4b98c]/15 text-[#1e1d1b] dark:text-[#d4b98c] border border-[#1e1d1b]/20 dark:border-[#d4b98c]/25">
                          <FileText className="w-4 h-4" />
                        </div>
                        <h4 className="text-xs sm:text-sm font-bold text-foreground">
                          {t("My Complaints", activeLang)}
                        </h4>
                      </div>

                      <button
                        onClick={() => setIsNotificationOpen(false)}
                        className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-surface transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Citizen Complaint List */}
                    <div className="max-h-80 overflow-y-auto divide-y divide-surface-border p-2 space-y-2">
                      {citizenComplaints.length === 0 ? (
                        <div className="p-6 text-center flex flex-col items-center justify-center text-muted-foreground">
                          <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mb-1.5" />
                          <p className="font-semibold text-xs text-foreground">
                            {t("No Pending Grievances", activeLang)}
                          </p>
                          <button
                            onClick={() => {
                              setIsNotificationOpen(false);
                              setActiveTab('CITIZEN', 'NEW_COMPLAINT');
                            }}
                            className="mt-2.5 btn-primary py-1.5 px-3 text-xs"
                          >
                            {t("Lodge Grievance", activeLang)}
                          </button>
                        </div>
                      ) : (
                        citizenComplaints.map(complaint => (
                          <div
                            key={complaint.id}
                            onClick={() => {
                              setIsNotificationOpen(false);
                              setActiveTab('CITIZEN', 'TRACK_STATUS');
                            }}
                            className="p-2.5 rounded-lg border border-surface-border bg-surface hover:bg-surface-hover transition-colors cursor-pointer group"
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="font-mono text-xs font-semibold text-foreground">
                                {complaint.trackingCode}
                              </span>
                              <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold uppercase tracking-wider ${
                                complaint.status === 'RESOLVED'
                                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25'
                                  : complaint.status === 'IN_PROGRESS'
                                  ? 'bg-[#1e1d1b]/10 text-[#1e1d1b] dark:text-[#d4b98c] border border-[#1e1d1b]/25'
                                  : 'bg-[#b45309]/10 text-[#b45309] dark:text-amber-400 border border-[#b45309]/25'
                              }`}>
                                {complaint.status === 'RESOLVED' 
                                  ? t("Resolved", activeLang)
                                  : complaint.status === 'IN_PROGRESS'
                                  ? t("Under Redressal", activeLang)
                                  : t("Received", activeLang)}
                              </span>
                            </div>

                            <p className="text-xs text-foreground/90 line-clamp-1">
                              {getGrievanceText(complaint, activeLang)}
                            </p>

                            <div className="flex items-center justify-between mt-1 text-[10px] text-muted-foreground">
                              <span>{apiContentTranslator.translateWard(complaint.location?.ward || '', activeLang) || apiContentTranslator.translateDepartment(complaint.assignedDepartment || '', activeLang)}</span>
                              <span className="text-[#1e1d1b] dark:text-[#d4b98c] font-semibold group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                                {t("Track", activeLang)} <ArrowRight className="w-2.5 h-2.5" />
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right-Side Actions (Language Selector, Search & Theme Toggle) */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Persistent Global Locale Switcher with Instant Real-Time Refresh */}
            <div className="relative" ref={localeDropdownRef}>
              <button
                type="button"
                onClick={() => setIsLocaleDropdownOpen(prev => !prev)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer text-xs font-semibold ${
                  isLocaleDropdownOpen
                    ? 'bg-[#1e1d1b]/10 dark:bg-[#d4b98c]/15 border-[#1e1d1b]/40 dark:border-[#d4b98c]/40 text-[#1e1d1b] dark:text-[#d4b98c]'
                    : 'bg-surface border-surface-border hover:bg-surface-hover text-foreground'
                }`}
                title={t("Select Language", activeLang)}
                aria-label={t("Select Language", activeLang)}
                aria-expanded={isLocaleDropdownOpen}
                aria-haspopup="true"
              >
                <Globe className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="text-xs font-medium text-foreground whitespace-nowrap">
                  {LOCALES_CONFIG.find((l) => l.code === activeLang)?.nativeName || 'English'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted-foreground transition-transform duration-200 ${
                    isLocaleDropdownOpen ? 'rotate-180 text-[#1e1d1b] dark:text-[#d4b98c]' : ''
                  }`}
                />
              </button>

              {/* Persistent Global Locale Dropdown Panel */}
              {isLocaleDropdownOpen && (
                <div 
                  className="absolute right-0 top-full mt-2 w-60 bg-surface border border-surface-border rounded-xl shadow-xl z-50 overflow-hidden flex flex-col text-foreground"
                  role="menu"
                  aria-orientation="vertical"
                >
                  {/* Dropdown Header */}
                  <div className="p-3 border-b border-surface-border bg-surface-hover/60 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[#1e1d1b] dark:text-[#d4b98c]" />
                      <h4 className="text-xs font-bold text-foreground">
                        {t("Language", activeLang)}
                      </h4>
                    </div>
                    <button
                      onClick={() => setIsLocaleDropdownOpen(false)}
                      className="p-1 text-muted-foreground hover:text-foreground rounded-lg hover:bg-surface transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Locale Options List */}
                  <div className="p-1.5 space-y-0.5">
                    {LOCALES_CONFIG.map((loc) => {
                      const isSelected = activeLang === loc.code;
                      return (
                        <button
                          key={loc.code}
                          type="button"
                          onClick={() => handleLocaleSwitch(loc.code)}
                          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#1e1d1b]/10 dark:bg-[#d4b98c]/15 border border-[#1e1d1b]/25 dark:border-[#d4b98c]/30 text-[#1e1d1b] dark:text-[#d4b98c] font-semibold'
                              : 'hover:bg-surface-hover text-foreground/85 hover:text-foreground border border-transparent'
                          }`}
                          role="menuitem"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-semibold text-foreground">{loc.nativeName}</span>
                            <span className="text-[10px] font-mono text-muted-foreground">({loc.englishName})</span>
                          </div>

                          {isSelected && (
                            <CheckCircle2 className="w-4 h-4 text-[#1e1d1b] dark:text-[#d4b98c] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {onOpenSearchPalette && (
              <button 
                onClick={onOpenSearchPalette}
                className="p-2 text-muted-foreground hover:text-foreground hover:bg-surface-hover rounded-lg border border-surface-border transition-colors cursor-pointer shrink-0"
                aria-label={t("Search", activeLang)}
                title="Global Search (⌘K)"
              >
                <Search className="w-4 h-4" />
              </button>
            )}

            {/* Global Text-to-Speech Reader Button */}
            <TTSToggleButton className="p-2 border border-surface-border bg-surface hover:bg-surface-hover" />

            {/* Theme Toggle Button */}
            <ThemeToggle />
          </div>
        </div>
      </header>
    </div>
  );
};
