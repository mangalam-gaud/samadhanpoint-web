import React from 'react';
import { 
  Building2, 
  PlusCircle, 
  FileText, 
  Search, 
  UserCircle, 
  Activity, 
  MapPin, 
  Users, 
  ShieldAlert, 
  ShieldCheck, 
  Briefcase, 
  Layers, 
  CheckCircle2, 
  BarChart3,
  HelpCircle,
  Clock,
  ClipboardList
} from 'lucide-react';
import { CivicGuideMark } from './CivicGuideMark';
import { UserRole, UserSession, LanguageCode } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface AppBottomNavProps {
  activeTab: string;
  citizenSubTab?: string;
  onNavigateTab: (tab: string, subTab?: string) => void;
  onOpenAssistantChat: () => void;
  userSession: UserSession | null;
  currentLanguage?: LanguageCode;
  myComplaintsCount?: number;
  criticalSlaCount?: number;
  pendingDuplicatesCount?: number;
  workerActiveTasksCount?: number;
}

export const AppBottomNav: React.FC<AppBottomNavProps> = ({
  activeTab,
  citizenSubTab,
  onNavigateTab,
  onOpenAssistantChat,
  userSession,
  currentLanguage,
  myComplaintsCount = 0,
  criticalSlaCount = 0,
  pendingDuplicatesCount = 0,
  workerActiveTasksCount = 0,
}) => {
  const { language: contextLang, t } = useLanguage();
  const activeLang = currentLanguage || contextLang;
  const role: UserRole = (userSession?.role as UserRole) || 'CITIZEN';

  // Config items per role
  const getNavItems = () => {
    switch (role) {
      case 'ADMIN':
        return [
          {
            key: 'ADMIN',
            label: 'Overview',
            icon: Building2,
            isActive: activeTab === 'ADMIN',
            onClick: () => onNavigateTab('ADMIN'),
          },
          {
            key: 'WARD_MANAGEMENT',
            label: '24 Wards',
            icon: MapPin,
            isActive: activeTab === 'WARD_MANAGEMENT' || activeTab === '24_WARDS',
            onClick: () => onNavigateTab('WARD_MANAGEMENT'),
          },
          {
            key: 'USER_MANAGEMENT',
            label: 'Staff',
            icon: Users,
            isActive: activeTab === 'USER_MANAGEMENT' || activeTab === 'MANAGE_AUTHORITIES' || activeTab === 'MANAGE_DEPARTMENTS' || activeTab === 'MANAGE_AUDITORS',
            onClick: () => onNavigateTab('USER_MANAGEMENT'),
          },
          {
            key: 'AUTH_AUDIT',
            label: 'Security',
            icon: ShieldCheck,
            isActive: activeTab === 'AUTH_AUDIT' || activeTab === 'AUDIT_LOGS' || activeTab === 'SECURITY' || activeTab === 'SECURITY_AUDIT',
            onClick: () => onNavigateTab('AUTH_AUDIT'),
          },
        ];

      case 'AUTHORITY':
        return [
          {
            key: 'AUTHORITY',
            label: 'Overview',
            icon: Building2,
            isActive: activeTab === 'AUTHORITY',
            onClick: () => onNavigateTab('AUTHORITY'),
          },
          {
            key: 'ANALYTICS',
            label: 'SLA Radar',
            icon: Activity,
            isActive: activeTab === 'ANALYTICS',
            badge: criticalSlaCount > 0 ? criticalSlaCount : undefined,
            badgeColor: 'bg-red-500 text-white',
            onClick: () => onNavigateTab('ANALYTICS'),
          },
          {
            key: 'REPORTS',
            label: 'Reports',
            icon: FileText,
            isActive: activeTab === 'REPORTS',
            onClick: () => onNavigateTab('REPORTS'),
          },
          {
            key: 'AUTH_AUDIT',
            label: 'Security',
            icon: ShieldCheck,
            isActive: activeTab === 'AUTH_AUDIT' || activeTab === 'AUDIT_LOGS' || activeTab === 'SECURITY' || activeTab === 'SECURITY_AUDIT',
            onClick: () => onNavigateTab('AUTH_AUDIT'),
          },
        ];

      case 'WORKER':
        return [
          {
            key: 'WORKER',
            label: 'My Tasks',
            icon: Briefcase,
            isActive: activeTab === 'WORKER',
            badge: workerActiveTasksCount > 0 ? workerActiveTasksCount : undefined,
            badgeColor: 'bg-emerald-500 text-white',
            onClick: () => onNavigateTab('WORKER'),
          },
          {
            key: 'ANALYTICS',
            label: 'My SLA',
            icon: Activity,
            isActive: activeTab === 'ANALYTICS',
            onClick: () => onNavigateTab('ANALYTICS'),
          },
          {
            key: 'AI_BOT',
            label: 'Civic Guide',
            icon: CivicGuideMark,
            isActive: false,
            highlight: true,
            onClick: onOpenAssistantChat,
          },
          {
            key: 'HELP',
            label: 'Helpdesk',
            icon: HelpCircle,
            isActive: activeTab === 'HELP',
            onClick: () => onNavigateTab('HELP'),
          },
          {
            key: 'PROFILE',
            label: 'Profile',
            icon: UserCircle,
            isActive: activeTab === 'PROFILE',
            onClick: () => onNavigateTab('PROFILE'),
          },
        ];

      case 'WARD_HEAD':
      case 'ZONAL_ADMIN':
        return [
          {
            key: 'WARD_HEAD',
            label: 'Ward Hub',
            icon: MapPin,
            isActive: activeTab === 'WARD_HEAD',
            onClick: () => onNavigateTab('WARD_HEAD'),
          },
          {
            key: 'MANAGE_WARDS',
            label: 'All Wards',
            icon: Layers,
            isActive: activeTab === 'MANAGE_WARDS',
            onClick: () => onNavigateTab('MANAGE_WARDS'),
          },
          {
            key: 'ANALYTICS',
            label: 'SLA Health',
            icon: Activity,
            isActive: activeTab === 'ANALYTICS',
            badge: criticalSlaCount > 0 ? criticalSlaCount : undefined,
            badgeColor: 'bg-red-500 text-white',
            onClick: () => onNavigateTab('ANALYTICS'),
          },
          {
            key: 'USER_MANAGEMENT',
            label: 'Officers',
            icon: Users,
            isActive: activeTab === 'USER_MANAGEMENT',
            onClick: () => onNavigateTab('USER_MANAGEMENT'),
          },
          {
            key: 'PROFILE',
            label: 'Profile',
            icon: UserCircle,
            isActive: activeTab === 'PROFILE',
            onClick: () => onNavigateTab('PROFILE'),
          },
        ];

      case 'DEPARTMENT_HEAD':
        return [
          {
            key: 'DEPARTMENT_HEAD',
            label: 'Dept Desk',
            icon: Building2,
            isActive: activeTab === 'DEPARTMENT_HEAD',
            onClick: () => onNavigateTab('DEPARTMENT_HEAD'),
          },
          {
            key: 'WORK_REPORTS',
            label: 'Reports',
            icon: ClipboardList,
            isActive: activeTab === 'WORK_REPORTS',
            onClick: () => onNavigateTab('WORK_REPORTS'),
          },
          {
            key: 'DUPLICATES',
            label: 'Duplicates',
            icon: ShieldAlert,
            isActive: activeTab === 'DUPLICATES',
            badge: pendingDuplicatesCount > 0 ? pendingDuplicatesCount : undefined,
            badgeColor: 'bg-amber-500 text-slate-900',
            onClick: () => onNavigateTab('DUPLICATES'),
          },
          {
            key: 'ANALYTICS',
            label: 'SLA Radar',
            icon: Activity,
            isActive: activeTab === 'ANALYTICS',
            badge: criticalSlaCount > 0 ? criticalSlaCount : undefined,
            badgeColor: 'bg-red-500 text-white',
            onClick: () => onNavigateTab('ANALYTICS'),
          },
          {
            key: 'PROFILE',
            label: 'Profile',
            icon: UserCircle,
            isActive: activeTab === 'PROFILE',
            onClick: () => onNavigateTab('PROFILE'),
          },
        ];

      case 'OFFICER':
        return [
          {
            key: 'OFFICER',
            label: 'Triage',
            icon: ShieldCheck,
            isActive: activeTab === 'OFFICER',
            onClick: () => onNavigateTab('OFFICER'),
          },
          {
            key: 'DUPLICATES',
            label: 'Duplicates',
            icon: ShieldAlert,
            isActive: activeTab === 'DUPLICATES',
            badge: pendingDuplicatesCount > 0 ? pendingDuplicatesCount : undefined,
            badgeColor: 'bg-amber-500 text-slate-900',
            onClick: () => onNavigateTab('DUPLICATES'),
          },
          {
            key: 'WORK_REPORTS',
            label: 'Field Proof',
            icon: ClipboardList,
            isActive: activeTab === 'WORK_REPORTS',
            onClick: () => onNavigateTab('WORK_REPORTS'),
          },
          {
            key: 'ANALYTICS',
            label: 'SLA Radar',
            icon: Activity,
            isActive: activeTab === 'ANALYTICS',
            badge: criticalSlaCount > 0 ? criticalSlaCount : undefined,
            badgeColor: 'bg-red-500 text-white',
            onClick: () => onNavigateTab('ANALYTICS'),
          },
          {
            key: 'PROFILE',
            label: 'Profile',
            icon: UserCircle,
            isActive: activeTab === 'PROFILE',
            onClick: () => onNavigateTab('PROFILE'),
          },
        ];

      case 'AUDITOR':
        return [
          {
            key: 'AUDITOR',
            label: 'Audit Hub',
            icon: ShieldCheck,
            isActive: activeTab === 'AUDITOR',
            onClick: () => onNavigateTab('AUDITOR'),
          },
          {
            key: 'AUTH_AUDIT',
            label: 'Auth Logs',
            icon: ShieldAlert,
            isActive: activeTab === 'AUTH_AUDIT' || activeTab === 'AUDIT_LOGS' || activeTab === 'SECURITY',
            onClick: () => onNavigateTab('AUTH_AUDIT'),
          },
          {
            key: 'ANALYTICS',
            label: 'SLA Trends',
            icon: Activity,
            isActive: activeTab === 'ANALYTICS',
            onClick: () => onNavigateTab('ANALYTICS'),
          },
          {
            key: 'AI_BOT',
            label: 'Civic Guide',
            icon: CivicGuideMark,
            isActive: false,
            highlight: true,
            onClick: onOpenAssistantChat,
          },
          {
            key: 'PROFILE',
            label: 'Profile',
            icon: UserCircle,
            isActive: activeTab === 'PROFILE',
            onClick: () => onNavigateTab('PROFILE'),
          },
        ];

      case 'CITIZEN':
      default:
        return [
          {
            key: 'REPORT',
            label: 'Report',
            icon: PlusCircle,
            isActive: activeTab === 'CITIZEN' && (citizenSubTab === 'NEW_COMPLAINT' || !citizenSubTab),
            onClick: () => onNavigateTab('CITIZEN', 'NEW_COMPLAINT'),
          },
          {
            key: 'MY_REPORTS',
            label: 'My Reports',
            icon: FileText,
            isActive: activeTab === 'CITIZEN' && (citizenSubTab === 'PUBLIC_LIST' || citizenSubTab === 'MY_COMPLAINTS'),
            badge: myComplaintsCount > 0 ? myComplaintsCount : undefined,
            badgeColor: 'bg-[#1e1d1b] dark:bg-[#d4b98c] text-[#f6f5f0] dark:text-[#111110]',
            onClick: () => onNavigateTab('CITIZEN', 'PUBLIC_LIST'),
          },
          {
            key: 'TRACK',
            label: 'Track Status',
            icon: Search,
            isActive: activeTab === 'CITIZEN' && (citizenSubTab === 'TRACK_STATUS' || citizenSubTab === 'TRACK'),
            onClick: () => onNavigateTab('CITIZEN', 'TRACK_STATUS'),
          },
          {
            key: 'AI_BOT',
            label: 'Civic Guide',
            icon: CivicGuideMark,
            isActive: false,
            highlight: true,
            onClick: onOpenAssistantChat,
          },
          {
            key: 'PROFILE',
            label: 'Profile',
            icon: UserCircle,
            isActive: activeTab === 'PROFILE',
            onClick: () => onNavigateTab('PROFILE'),
          },
        ];
    }
  };

  const navItems = getNavItems();

  return (
    <nav 
      aria-label="Mobile Navigation Bar"
      data-tts-ignore="true"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#f6f5f0]/88 dark:bg-[#111110]/88 backdrop-blur-xl border-t border-surface-border safe-area-pb"
    >
      <div className="max-w-lg mx-auto px-2 py-1.5 flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.isActive;
          const isHighlight = item.highlight;

          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-colors cursor-pointer min-w-[56px] relative select-none ${
                isActive
                  ? 'text-[#1e1d1b] dark:text-[#f2efe9] font-semibold'
                  : isHighlight
                  ? 'text-[#7d6340] dark:text-[#d4b98c] font-medium'
                  : 'text-muted-foreground hover:text-foreground font-medium'
              }`}
              aria-label={t(item.label, activeLang)}
            >
              <div className={`p-1.5 rounded-full transition-colors relative ${
                isActive 
                  ? 'bg-[#1e1d1b]/10 dark:bg-[#d4b98c]/18 text-[#7d6340] dark:text-[#d4b98c]' 
                  : isHighlight 
                  ? 'bg-surface-hover text-[#7d6340] dark:text-[#d4b98c]' 
                  : ''
              }`}>
                <Icon className="w-5 h-5" />
                {item.badge !== undefined && (
                  <span className={`absolute -top-1 -right-2 min-w-4 h-4 px-1 rounded-full text-[9px] font-mono font-bold flex items-center justify-center ${item.badgeColor || 'bg-[#1e1d1b] text-[#f6f5f0]'}`}>
                    {typeof item.badge === 'number' && item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>

              <span className="text-[10px] tracking-tight mt-0.5 whitespace-nowrap">
                {t(item.label, activeLang)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
