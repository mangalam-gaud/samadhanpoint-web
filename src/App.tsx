import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { PortalChooserScreen } from './components/PortalChooserScreen';
import { CitizenPortal } from './components/CitizenPortal';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { AppBottomNav } from './components/AppBottomNav';
import { SplashScreen } from './components/SplashScreen';
import { GlobalKeyboardShortcutsModal } from './components/GlobalKeyboardShortcutsModal';
import { LanguageStartModal } from './components/LanguageStartModal';
import { ToastNotificationSystem, ToastMessage } from './components/ToastNotificationSystem';
import { RateLimitCountdownBanner } from './components/RateLimitCountdownBanner';
import { OfflineSyncManager } from './components/OfflineSyncManager';
import { PWAInstallPopup } from './components/PWAInstallPopup';
import { shouldShowOnScreenNotification } from './utils/notificationSettings';
import { UserSession, Grievance, LanguageCode, UserRole } from './types';
import { useLanguage } from './context/LanguageContext';
import { csrfFetch, safeResponseJson } from './lib/csrf';
import { setAuthToken, clearAuthToken, purgeLegacyBrowserAuthStorage } from './lib/authMemory';
import { apiContentTranslator } from './lib/apiContentTranslator';
import { isMunicipalStaffRole, canAccessTab } from './lib/rbac';
import { lazyWithRetry } from './lib/lazyWithRetry';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { CivicGuideMark } from './components/CivicGuideMark';
import { Logo } from './components/Logo';
import { useDocumentSEO } from './hooks/useDocumentSEO';
import { GlobalTTSBar } from './components/GlobalTTSBar';
import { useTTS } from './context/TTSContext';

// Route-level & modal-level code splitting with automatic retry & stale-chunk recovery
const AdminDashboard = lazyWithRetry(() => import('./components/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const AuthorityDashboard = lazyWithRetry(() => import('./components/AuthorityDashboard').then(m => ({ default: m.AuthorityDashboard })));
const DepartmentHeadDashboard = lazyWithRetry(() => import('./components/DepartmentHeadDashboard').then(m => ({ default: m.DepartmentHeadDashboard })));
const WardHeadDashboard = lazyWithRetry(() => import('./components/WardHeadDashboard').then(m => ({ default: m.WardHeadDashboard })));
const WorkerDashboard = lazyWithRetry(() => import('./components/WorkerDashboard').then(m => ({ default: m.WorkerDashboard })));
const OfficerDashboard = lazyWithRetry(() => import('./components/OfficerDashboard').then(m => ({ default: m.OfficerDashboard })));
const ZonalAdminDashboard = lazyWithRetry(() => import('./components/ZonalAdminDashboard').then(m => ({ default: m.ZonalAdminDashboard })));
const AuditorDashboard = lazyWithRetry(() => import('./components/AuditorDashboard').then(m => ({ default: m.AuditorDashboard })));
const SLAAndAnalytics = lazyWithRetry(() => import('./components/SLAAndAnalytics').then(m => ({ default: m.SLAAndAnalytics })));
const GrievanceDetailModal = lazyWithRetry(() => import('./components/GrievanceDetailModal').then(m => ({ default: m.GrievanceDetailModal })));
const UserManagementPanel = lazyWithRetry(() => import('./components/UserManagementPanel').then(m => ({ default: m.UserManagementPanel })));
const WardManagementPanel = lazyWithRetry(() => import('./components/WardManagementPanel').then(m => ({ default: m.WardManagementPanel })));
const AuthenticationAuditLog = lazyWithRetry(() => import('./components/AuthenticationAuditLog').then(m => ({ default: m.AuthenticationAuditLog })));
const WorkReportsView = lazyWithRetry(() => import('./components/WorkReportsView').then(m => ({ default: m.WorkReportsView })));
const DuplicateDetectionView = lazyWithRetry(() => import('./components/DuplicateDetectionView').then(m => ({ default: m.DuplicateDetectionView })));
const TelemetryAndC4View = lazyWithRetry(() => import('./components/TelemetryAndC4View').then(m => ({ default: m.TelemetryAndC4View })));
const HelpPage = lazyWithRetry(() => import('./components/HelpPage').then(m => ({ default: m.HelpPage })));
const EditProfileView = lazyWithRetry(() => import('./components/EditProfileView').then(m => ({ default: m.EditProfileView })));
const CitizenTermsPage = lazyWithRetry(() => import('./components/CitizenTermsPage').then(m => ({ default: m.CitizenTermsPage })));
const MunicipalAssistantChatbot = lazyWithRetry(() => import('./components/MunicipalAssistantChatbot').then(m => ({ default: m.MunicipalAssistantChatbot })));
const GlobalSearchModal = lazyWithRetry(() => import('./components/GlobalSearchModal').then(m => ({ default: m.GlobalSearchModal })));
const RBACMatrixModal = lazyWithRetry(() => import('./components/RBACMatrixModal').then(m => ({ default: m.RBACMatrixModal })));

const ModuleLoadingFallback: React.FC = () => {
  const { language, t } = useLanguage();
  return (
    <div className="min-h-[45vh] flex items-center justify-center p-8" role="status" aria-label={t("Loading workspace...", language)}>
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-8 h-8 rounded-full border-2 border-brand-600 border-t-transparent animate-spin" />
        <span className="text-xs font-medium text-muted-foreground">
          {t("Loading workspace...", language)}
        </span>
      </div>
    </div>
  );
};

const INITIAL_MOCK_GRIEVANCES: Grievance[] = [
  {
    id: "g-1",
    trackingCode: "MUM-2026-X892",
    citizenName: "Rahul Sharma",
    contactEmail: "rahul@example.com",
    originalText: "Deep pothole on SV road near Andheri Station causing severe traffic and vehicle damage.",
    detectedLanguage: "en",
    languageConfidence: 1,
    englishTranslation: "Deep pothole on SV road near Andheri Station causing severe traffic and vehicle damage.",
    translations: {
      hi: { text: "अंधेरी स्टेशन के पास एसवी रोड पर गहरा गड्ढा, जिससे भारी ट्रैफिक और वाहनों को नुकसान हो रहा है।" },
      mr: { text: "अंधेरी स्थानकाजवळ एसव्ही रोडवर मोठा खड्डा, ज्यामुळे तीव्र वाहतूक कोंडी आणि वाहनांचे नुकसान होत आहे." },
      bho: { text: "अंधेरी स्टेशन लगे एसवी रोड पर बड़हन गड्ढा बा, जेकरा से भारी जाम आ गाड़ी के नोकसान हो रहल बा।" }
    },
    category: "ROADS_POTHOLES",
    categoryConfidence: 0.95,
    location: { ward: "Ward K-West (Andheri West)", city: "Mumbai", pincode: "400058" },
    urgency: "HIGH",
    status: "IN_PROGRESS",
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    updatedAt: new Date().toISOString(),
    assignedDepartment: "Department of Roads & Traffic Infrastructure",
    assignedWorkerName: "Ramesh Shinde (Roads Crew 4)",
    assignedWorkerId: "worker.ramesh",
    aiConfidence: 0.95,
    sla: { allowedHours: 48, remainingHours: 32, percentRemaining: 66, isBreached: false, predictedBreachProbability: 0.1, riskLevel: 'LOW' }
  },
  {
    id: "g-2",
    trackingCode: "MUM-2026-X893",
    citizenName: "Priya Desai",
    contactEmail: "priya@example.com",
    originalText: "Streetlight not working near Lokhandwala Garden entrance for 4 days.",
    detectedLanguage: "en",
    languageConfidence: 1,
    englishTranslation: "Streetlight not working near Lokhandwala Garden entrance for 4 days.",
    translations: {
      hi: { text: "लोखंडवाला गार्डन प्रवेश द्वार के पास स्ट्रीट लाइट 4 दिनों से बंद है।" },
      mr: { text: "लोखंडवाला गार्डन प्रवेशद्वाराजवळ पथदिवा ४ दिवसांपासून बंद आहे." },
      bho: { text: "लोखंडवाला गार्डन गेट लगे स्ट्रीट लाइट ४ दिन से बंद बा।" }
    },
    category: "ELECTRICITY_STREETLIGHTS",
    categoryConfidence: 0.88,
    location: { ward: "Ward K-West (Andheri West)", city: "Mumbai", pincode: "400053" },
    urgency: "LOW",
    status: "SUBMITTED",
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    updatedAt: new Date().toISOString(),
    assignedDepartment: "Department of Electrical & Public Lighting",
    assignedOfficer: "Rahul Sharma (AE)",
    aiConfidence: 0.88,
    sla: { allowedHours: 24, remainingHours: 20, percentRemaining: 83, isBreached: false, predictedBreachProbability: 0.05, riskLevel: 'LOW' }
  },
  {
    id: "g-3",
    trackingCode: "MUM-2026-X894",
    citizenName: "Amit Patel",
    contactEmail: "amit@example.com",
    originalText: "Major water pipeline leakage at Link Road corner wasting thousands of liters.",
    detectedLanguage: "en",
    languageConfidence: 1,
    englishTranslation: "Major water pipeline leakage at Link Road corner wasting thousands of liters.",
    translations: {
      hi: { text: "लिंक रोड के कोने पर मुख्य पानी की पाइपलाइन में रिसाव, हजारों लीटर पानी बर्बाद हो रहा है।" },
      mr: { text: "लिंक रोडच्या कोपऱ्यावरील मुख्य जलवाहिनी फुटून हजारो लिटर पाणी वाया जात आहे." },
      bho: { text: "लिंक रोड कोना पर बड़का पानी के पाइपलाइन फूट गइल बा, हजारन लीटर पानी बर्बाद हो रहल बा।" }
    },
    category: "WATER_SUPPLY",
    categoryConfidence: 0.94,
    location: { ward: "Ward K-West (Andheri West)", city: "Mumbai", pincode: "400053" },
    urgency: "CRITICAL",
    status: "ESCALATED",
    createdAt: new Date(Date.now() - 3600000 * 30).toISOString(),
    updatedAt: new Date().toISOString(),
    assignedDepartment: "Department of Hydraulic Engineering & Water Supply",
    assignedOfficer: "Sanjay Deshmukh (Hydraulics Officer)",
    aiConfidence: 0.94,
    sla: { allowedHours: 24, remainingHours: -6, percentRemaining: 0, isBreached: true, predictedBreachProbability: 0.95, riskLevel: 'CRITICAL' }
  },
  {
    id: "g-4",
    trackingCode: "MUM-2026-X895",
    citizenName: "Sunita More",
    contactEmail: "sunita@example.com",
    originalText: "Garbage bin overflowing near Versova Metro station.",
    detectedLanguage: "en",
    languageConfidence: 1,
    englishTranslation: "Garbage bin overflowing near Versova Metro station.",
    translations: {
      hi: { text: "वर्सोवा मेट्रो स्टेशन के पास कचरे का डिब्बा भर कर बाहर फैल रहा है।" },
      mr: { text: "वर्सोव्हा मेट्रो स्थानकाजवळ कचराकुंडी भरून वाहू लागली आहे." },
      bho: { text: "वर्सोवा मेट्रो इस्टेशन लगे कचरा के डिब्बा भर के छलक रहल बा।" }
    },
    category: "WASTE_MANAGEMENT",
    categoryConfidence: 0.92,
    location: { ward: "Ward K-West (Andheri West)", city: "Mumbai", pincode: "400061" },
    urgency: "MEDIUM",
    status: "RESOLVED",
    createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
    updatedAt: new Date().toISOString(),
    assignedDepartment: "Department of Solid Waste Management",
    assignedWorkerName: "Santosh Sawant (Sanitation Crew)",
    assignedWorkerId: "worker-santosh",
    aiConfidence: 0.92,
    sla: { allowedHours: 24, remainingHours: 0, percentRemaining: 0, isBreached: false, predictedBreachProbability: 0, riskLevel: 'LOW' }
  },
  {
    id: "g-5",
    trackingCode: "MUM-2026-X896",
    citizenName: "Aarav Sharma",
    contactEmail: "citizen@mumbai.gov.in",
    userId: "CIT-DEMO-AARAV",
    originalText: "Water contamination and foul odor in municipal pipeline supply near SV Road junction, Ward K-West.",
    detectedLanguage: "en",
    languageConfidence: 0.98,
    englishTranslation: "Water contamination and foul odor in municipal pipeline supply near SV Road junction, Ward K-West.",
    translations: {
      hi: { text: "एसवी रोड जंक्शन के पास नगर निगम पाइपलाइन जलापूर्ति में गंदा पानी और दुर्गंध आ रही है, वार्ड के-वेस्ट।" },
      mr: { text: "एसव्ही रोड जंक्शनजवळ महापालिकेच्या पाणीपुरवठ्यात दूषित पाणी आणि दुर्गंधी येत आहे, प्रभाग के-पश्चिम." },
      bho: { text: "एसवी रोड लगे म्युनिसिपल पानी के पाइपलाइन में गंदा पानी आ बदबू आ रहल बा, वार्ड के-वेस्ट।" }
    },
    category: "WATER_SUPPLY",
    categoryConfidence: 0.96,
    location: { ward: "Ward K-West (Andheri West)", city: "Mumbai", pincode: "400058", streetAddress: "Flat 402, Sea Breeze Apts, SV Road" },
    urgency: "HIGH",
    status: "IN_PROGRESS",
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    updatedAt: new Date().toISOString(),
    assignedDepartment: "Department of Hydraulic Engineering & Water Supply",
    assignedWorkerName: "Prakash Yadav (Hydraulics Rapid Crew)",
    assignedWorkerId: "worker-prakash",
    aiConfidence: 0.96,
    sla: { allowedHours: 24, remainingHours: 19, percentRemaining: 79, isBreached: false, predictedBreachProbability: 0.12, riskLevel: 'LOW' }
  },
  {
    id: "g-6",
    trackingCode: "MUM-2026-X898",
    citizenName: "Kavita Rao",
    contactEmail: "kavita.rao@example.com",
    originalText: "Deep crater and broken asphalt near Juhu Circle creating accident hazard.",
    detectedLanguage: "en",
    languageConfidence: 0.96,
    englishTranslation: "Deep crater and broken asphalt near Juhu Circle creating accident hazard.",
    translations: {
      hi: { text: "जुहू सर्कल के पास गहरा गड्ढा और टूटी डामर सड़क, दुर्घटना का खतरा।" },
      mr: { text: "जुहू सर्कलजवळ मोठा खड्डा आणि तुटलेला डांबरी रस्ता, अपघाताचा धोका निर्माण झाला आहे." },
      bho: { text: "जुहू सर्किल लगे बड़हन गड्ढा आ टूटहल सड़क, दुर्घटना के खतरा बा।" }
    },
    category: "ROADS_POTHOLES",
    categoryConfidence: 0.97,
    location: { ward: "Ward K-West (Andheri West)", city: "Mumbai", pincode: "400049", streetAddress: "Near Juhu Circle Signal" },
    urgency: "HIGH",
    status: "IN_PROGRESS",
    createdAt: new Date(Date.now() - 3600000 * 14).toISOString(),
    updatedAt: new Date().toISOString(),
    assignedDepartment: "Department of Roads & Traffic Infrastructure",
    assignedWorkerName: "Ramesh Shinde (Roads Crew 4)",
    assignedWorkerId: "worker.ramesh",
    aiConfidence: 0.97,
    sla: { allowedHours: 48, remainingHours: 22, percentRemaining: 45, isBreached: false, predictedBreachProbability: 0.15, riskLevel: 'LOW' }
  }
];

export default function App() {
  const [userSession, setUserSession] = useState<UserSession | null>(null);
  const { language: currentLanguage, setLanguage: setCurrentLanguage, t } = useLanguage();
  const [grievances, setGrievances] = useState<Grievance[]>(() =>
    apiContentTranslator.translateGrievanceList(INITIAL_MOCK_GRIEVANCES, apiContentTranslator.getCurrentLocale())
  );
  const [activeTab, setActiveTab] = useState<string>('CITIZEN');
  const [citizenSubTab, setCitizenSubTab] = useState<'NEW_COMPLAINT' | 'PUBLIC_LIST' | 'TRACK_STATUS'>('NEW_COMPLAINT');

  useDocumentSEO(activeTab, userSession);
  const { stop: stopTTS } = useTTS();

  // Stop active page narration cleanly whenever the user navigates between tabs or workspaces
  useEffect(() => {
    stopTTS();
  }, [activeTab, citizenSubTab, userSession?.id, stopTTS]);

  // Reactively re-translate all in-memory database entities in real-time when the active locale setting changes
  useEffect(() => {
    setGrievances(prev => apiContentTranslator.translateGrievanceList(prev, currentLanguage));
    setSelectedDetailGrievance(prev => (prev ? apiContentTranslator.translateGrievance(prev, currentLanguage) : null));
  }, [currentLanguage]);

  // Listen for background AI dynamic translations and re-render seamlessly
  useEffect(() => {
    const handleAsyncTranslated = () => {
      setGrievances(prev => apiContentTranslator.translateGrievanceList(prev, currentLanguage));
      setSelectedDetailGrievance(prev => (prev ? apiContentTranslator.translateGrievance(prev, currentLanguage) : null));
    };
    window.addEventListener('samadhan-content-translated', handleAsyncTranslated);
    return () => {
      window.removeEventListener('samadhan-content-translated', handleAsyncTranslated);
    };
  }, [currentLanguage]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);
  const [chatbotMode, setChatbotMode] = useState<'chat' | 'live'>('chat');
  const [chatbotAutoConnectLive, setChatbotAutoConnectLive] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [isRbacModalOpen, setIsRbacModalOpen] = useState(false);
  const [isLanguageModalOpen, setIsLanguageModalOpen] = useState(false);
  const [isPWAInstallModalOpen, setIsPWAInstallModalOpen] = useState(false);
  const [isLandingHelpManualOpen, setIsLandingHelpManualOpen] = useState(false);
  const [selectedDetailGrievance, setSelectedDetailGrievance] = useState<Grievance | null>(null);
  const [prefilledGrievance, setPrefilledGrievance] = useState<{
    category?: any;
    title?: string;
    text?: string;
    ward?: string;
    suggestedWard?: string;
    urgency?: any;
    streetAddress?: string;
    landmark?: string;
    pincode?: string;
    isEmergency?: boolean;
  } | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(1800);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((type: 'success' | 'warning' | 'error' | 'info', title: string, message?: string, durationMs: number = 3000) => {
    // Check Global Notifications toggle and Quiet Hours schedule
    if (!shouldShowOnScreenNotification(type, type === 'error')) {
      return;
    }
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    // Strict 3-second auto-dismissal
    const effectiveDuration = 3000;
    setToasts(prev => [...prev.slice(-2), { id, type, title, message, durationMs: effectiveDuration }]);
  }, []);

  const userSessionRef = useRef<UserSession | null>(userSession);
  useEffect(() => {
    userSessionRef.current = userSession;
  }, [userSession]);

  const fetchInFlightRef = useRef<boolean>(false);

  // Fetch Grievances from Backend with Role-Based Endpoint Routing & Viewer Language Projection
  const fetchGrievances = useCallback(async (session?: UserSession | null, isBackgroundPoll = false) => {
    if (fetchInFlightRef.current) return;
    fetchInFlightRef.current = true;
    try {
      const activeSession = session !== undefined ? session : userSessionRef.current;
      const activeLocale = apiContentTranslator.getCurrentLocale();
      let endpoint = '/api/grievances';

      if (activeSession?.role === 'WORKER') {
        endpoint = '/api/grievances/my-tasks';
      } else if (activeSession?.role === 'WARD_HEAD') {
        endpoint = '/api/grievances/ward';
      } else if (activeSession?.role === 'DEPARTMENT_HEAD') {
        endpoint = '/api/grievances/department';
      } else if (activeSession?.role === 'CITIZEN') {
        endpoint = '/api/grievances/my-complaints';
      }

      const separator = endpoint.includes('?') ? '&' : '?';
      const localizedEndpoint = `${endpoint}${separator}lang=${encodeURIComponent(activeLocale)}`;

      const res = await csrfFetch(
        localizedEndpoint,
        isBackgroundPoll ? { headers: { 'X-Silent-Poll': '1' } } : undefined
      );
      if (!res.ok) return;
      const data = await safeResponseJson(res);
      if (data?.success && Array.isArray(data.data)) {
        const latestLocale = apiContentTranslator.getCurrentLocale();
        const localizedList = apiContentTranslator.translateGrievanceList(data.data, latestLocale);
        setGrievances(localizedList);
        setSelectedDetailGrievance(prev => {
          if (!prev) return null;
          const updated = localizedList.find(item => item.id === prev.id || item.trackingCode === prev.trackingCode);
          return updated || apiContentTranslator.translateGrievance(prev, latestLocale);
        });
      }
    } catch (err) {
      console.warn('Backend grievance sync fallback to local store:', err);
    } finally {
      fetchInFlightRef.current = false;
    }
  }, []);

  // Re-fetch server-projected localized grievances whenever the viewer switches language
  const prevLangRef = useRef<LanguageCode>(currentLanguage);
  useEffect(() => {
    if (prevLangRef.current !== currentLanguage) {
      prevLangRef.current = currentLanguage;
      if (userSessionRef.current) {
        fetchGrievances(userSessionRef.current, true);
      }
    }
  }, [currentLanguage, fetchGrievances]);

  // Real-time network connectivity monitor for quick online/offline 3-second toasts
  useEffect(() => {
    let wasOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false;

    const handleOnline = () => {
      if (wasOffline) {
        addToast('success', 'Back Online', 'Network connection restored.');
        wasOffline = false;
        if (userSessionRef.current) {
          fetchGrievances(undefined, true);
        }
      }
    };

    const handleOffline = () => {
      wasOffline = true;
      addToast('warning', 'You are Offline', 'Drafts will be saved on your device.');
    };

    const handleGrievanceCreated = () => {
      fetchGrievances();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('grievance-created', handleGrievanceCreated);
    window.addEventListener('offline-tickets-synced', handleGrievanceCreated);

    // Visibility-aware background sync every 60s only when signed in and tab is active
    const syncInterval = setInterval(() => {
      const isVisible = typeof document === 'undefined' || document.visibilityState === 'visible';
      const isOnline = typeof navigator === 'undefined' || navigator.onLine;
      if (isVisible && isOnline && userSessionRef.current) {
        fetchGrievances(undefined, true);
      }
    }, 60000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('grievance-created', handleGrievanceCreated);
      window.removeEventListener('offline-tickets-synced', handleGrievanceCreated);
      clearInterval(syncInterval);
    };
  }, [addToast, fetchGrievances]);

  // Determine Default Tab on Login to dedicated role panel
  const getDefaultTabForRole = useCallback((role: UserRole): string => {
    switch (role) {
      case 'ADMIN':
        return 'ADMIN';
      case 'AUTHORITY':
        return 'AUTHORITY';
      case 'ZONAL_ADMIN':
        return 'ZONAL_ADMIN';
      case 'DEPARTMENT_HEAD':
        return 'DEPARTMENT_HEAD';
      case 'WARD_HEAD':
        return 'WARD_HEAD';
      case 'OFFICER':
        return 'OFFICER';
      case 'WORKER':
        return 'WORKER';
      case 'AUDITOR':
        return 'AUDITOR';
      case 'CITIZEN':
      default:
        return 'CITIZEN';
    }
  }, []);

  // Restore Session on Mount strictly from HttpOnly server cookie (/api/auth/me)
  useEffect(() => {
    purgeLegacyBrowserAuthStorage();
    let cancelled = false;

    (async () => {
      let sessionToUse: UserSession | null = null;
      try {
        const res = await fetch('/api/auth/me', { credentials: 'include' });
        if (res.ok) {
          const data = await safeResponseJson(res, { autoTranslate: false });
          if (data?.authenticated && data.userSession?.role) {
            sessionToUse = data.userSession;
            setAuthToken(sessionToUse.token);
            if (!cancelled) {
              setUserSession(sessionToUse);
              setActiveTab(getDefaultTabForRole(sessionToUse.role));
            }
          }
        }
      } catch (e) {
        console.warn('Session check skipped:', e);
      }
      if (!cancelled) {
        fetchGrievances(sessionToUse);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fetchGrievances, getDefaultTabForRole]);

  // Session Timeout Countdown
  useEffect(() => {
    if (!userSession) return;
    const interval = setInterval(() => {
      setRemainingSeconds(prev => {
        if (prev <= 1) {
          handleLogout();
          addToast('warning', 'Session Expired', 'Your session has ended due to inactivity.');
          return 1800;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [userSession, addToast]);

  // Global Keyboard Shortcuts (Cmd+K / Ctrl+K for search, ? for shortcuts, Esc to close modals/drawer)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchModalOpen(prev => !prev);
        return;
      }
      if (e.key === '?' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        setIsShortcutsModalOpen(prev => !prev);
        return;
      }
      if (e.key === 'Escape') {
        // Safely close any open modal or navigation drawer
        setIsSearchModalOpen(false);
        setIsShortcutsModalOpen(false);
        setIsChatbotOpen(false);
        setIsLanguageModalOpen(false);
        setIsPWAInstallModalOpen(false);
        setIsRbacModalOpen(false);
        setIsLandingHelpManualOpen(false);
        setIsMobileMenuOpen(false);
        setSelectedDetailGrievance(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLoginSuccess = (session: UserSession) => {
    if (!session) return;
    purgeLegacyBrowserAuthStorage();
    setAuthToken(session.token);
    setUserSession(session);
    setActiveTab(getDefaultTabForRole(session.role));
    setRemainingSeconds(1800);
    addToast('success', `Welcome, ${session.name}!`, `Authenticated as ${session.role}`);
    fetchGrievances(session);
  };

  const handleChatbotAction = (action: string, payload?: any) => {
    if (action === 'PREFILL_GRIEVANCE' || action === 'LOG_GRIEVANCE') {
      if (payload) {
        if (typeof payload === 'object') {
          setPrefilledGrievance(payload);
        } else if (typeof payload === 'string' && payload.trim().length > 0) {
          setPrefilledGrievance({ text: payload.trim() });
        }
      }
      if (!userSession) {
        setIsChatbotOpen(false);
        addToast('info', 'Citizen Redressal', 'Please sign in or register to submit your official grievance ticket.');
      } else {
        setActiveTab('CITIZEN');
        setCitizenSubTab('NEW_COMPLAINT');
        setIsChatbotOpen(false);
        if (payload?.text || payload?.title || (typeof payload === 'string' && payload.length > 0)) {
          addToast('success', 'Grievance Draft Loaded', 'AI Assistant pre-filled your complaint into the form!');
        } else {
          addToast('success', 'Grievance Form', 'Switched to official grievance lodging desk.');
        }
      }
    } else if (action === 'TRACK_GRIEVANCE' || action === 'SEARCH_GRIEVANCE') {
      if (userSession) {
        setActiveTab('CITIZEN');
        setCitizenSubTab('TRACK_STATUS');
      }
      setIsChatbotOpen(false);
    } else if (action === 'CALL_HELPLINE') {
      window.location.href = 'tel:1916';
    }
  };

  const openCivicGuide = useCallback((mode: 'chat' | 'live' = 'chat', autoConnect: boolean = false) => {
    if (!userSession) return;
    setChatbotMode(mode);
    setChatbotAutoConnectLive(mode === 'live' && autoConnect);
    setIsChatbotOpen(true);
  }, [userSession]);

  const handleViewTicketByCode = useCallback(async (trackingCode: string) => {
    const clean = (trackingCode || '').trim();
    if (!clean) return;
    const compact = clean.replace(/[\s\-_]+/g, '').toUpperCase();
    const localMatch = grievances.find(
      (g) => (g.trackingCode || '').replace(/[\s\-_]+/g, '').toUpperCase() === compact
    );
    if (localMatch) {
      setSelectedDetailGrievance(localMatch);
      return;
    }
    try {
      const res = await csrfFetch(`/api/grievances/track/${encodeURIComponent(clean)}`);
      if (res.ok) {
        const data = await safeResponseJson(res);
        if (data?.grievance) {
          setSelectedDetailGrievance(apiContentTranslator.translateGrievance(data.grievance, currentLanguage));
          return;
        }
      }
    } catch {
      // fallback to tracking view
    }
    if (userSession?.role === 'CITIZEN') {
      setActiveTab('CITIZEN');
      setCitizenSubTab('TRACK_STATUS');
    }
  }, [grievances, currentLanguage, userSession]);

  const handleVoiceNavigate = useCallback((destination: string, trackingCode?: string) => {
    if (!userSession) return;
    const dest = (destination || '').toUpperCase();
    if (trackingCode) {
      void handleViewTicketByCode(trackingCode);
    }
    if (dest === 'NEW_COMPLAINT' && userSession.role === 'CITIZEN') {
      setActiveTab('CITIZEN');
      setCitizenSubTab('NEW_COMPLAINT');
    } else if (dest === 'TRACK_STATUS' && userSession.role === 'CITIZEN') {
      setActiveTab('CITIZEN');
      setCitizenSubTab('TRACK_STATUS');
    } else if (dest === 'PUBLIC_LIST' && userSession.role === 'CITIZEN') {
      setActiveTab('CITIZEN');
      setCitizenSubTab('PUBLIC_LIST');
    } else if (dest === 'PROFILE') {
      setActiveTab('PROFILE');
    } else if (dest === 'HELP') {
      setActiveTab('HELP');
    } else if (dest === 'ANALYTICS' && canAccessTab(userSession.role, 'ANALYTICS')) {
      setActiveTab('ANALYTICS');
    } else {
      setActiveTab(getDefaultTabForRole(userSession.role));
    }
  }, [userSession, getDefaultTabForRole, handleViewTicketByCode]);

  const handleLogout = () => {
    void csrfFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    clearAuthToken();
    purgeLegacyBrowserAuthStorage();
    setIsChatbotOpen(false);
    setChatbotMode('chat');
    setChatbotAutoConnectLive(false);
    setUserSession(null);
    setActiveTab('CITIZEN');
    addToast('info', 'Signed Out', 'You have been safely signed out.');
  };

  const handleNavigateTab = (tab: string, subTab?: any) => {
    if (userSession && !canAccessTab(userSession.role, tab)) {
      setActiveTab(getDefaultTabForRole(userSession.role));
      setIsMobileMenuOpen(false);
      return;
    }
    setActiveTab(tab);
    if (subTab) setCitizenSubTab(subTab);
    setIsMobileMenuOpen(false);
    fetchGrievances();
  };

  // If visitor is viewing the dedicated Help Manual from the landing page
  if (!userSession && isLandingHelpManualOpen) {
    return (
      <div className="min-h-screen bg-surface text-foreground flex flex-col font-sans relative selection:bg-brand-500 selection:text-white">
        <RateLimitCountdownBanner onToast={addToast} />

        {/* Dedicated HelpPage Component */}
        <main className="flex-1">
          <Suspense fallback={<ModuleLoadingFallback />}>
          <HelpPage
            userSession={null}
            onBackToLanding={() => setIsLandingHelpManualOpen(false)}
            onNavigateToCitizen={(subTab) => {
              setIsLandingHelpManualOpen(false);
              handleLoginSuccess({
                id: 'citizen-demo',
                name: 'Aarav Sharma',
                role: 'CITIZEN',
                phoneOrEmail: 'citizen@mcgm.gov.in',
                wardJurisdiction: 'Ward K-West',
                preferredLanguage: currentLanguage
              });
              if (subTab) setCitizenSubTab(subTab);
            }}
          />
          </Suspense>
        </main>

        {/* Clean Compact Footer */}
        <Footer 
          variant="compact" 
          onOpenHelpManual={() => setIsLandingHelpManualOpen(true)}
          onNavigateTab={(tab) => {
            if (tab === 'HELP') setIsLandingHelpManualOpen(true);
            else setIsLandingHelpManualOpen(false);
          }}
        />

        <ToastNotificationSystem toasts={toasts} onDismiss={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
      </div>
    );
  }

  // If user is not logged in, show the comprehensive Portal Chooser & Authentication Gateway
  if (!userSession) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col font-sans relative">
        <RateLimitCountdownBanner onToast={addToast} />
        <SplashScreen onFinish={() => {}} />
        <PortalChooserScreen 
          onSelectRole={() => {}} 
          onLoginSuccess={handleLoginSuccess}
          onPrefillDraft={(draft) => setPrefilledGrievance(draft)}
          currentLanguage={currentLanguage}
          onSelectLanguage={(lang) => setCurrentLanguage(lang)}
          onOpenPWAInstall={() => setIsPWAInstallModalOpen(true)}
          onOpenHelpManual={() => setIsLandingHelpManualOpen(true)}
        />

        {/* Global PWA Install Popup on Landing Page (Shows periodically time to time, or when forced) */}
        <PWAInstallPopup 
          forceOpen={isPWAInstallModalOpen}
          onClose={() => setIsPWAInstallModalOpen(false)}
        />

        <GlobalTTSBar hasBottomNav={false} />

        <ToastNotificationSystem toasts={toasts} onDismiss={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
      </div>
    );
  }

  // Render the appropriate dashboard or tool based on active navigation tab
  const renderActiveModule = () => {
    // Enforce UI-level RBAC route guard
    if (!canAccessTab(userSession?.role, activeTab)) {
      return (
        <div className="flex-1 flex items-center justify-center p-6 min-h-[60vh]">
          <div className="max-w-md w-full bg-surface border border-surface-border rounded-xl p-6 sm:p-8 text-center shadow-xl space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-foreground">{t("Restricted Section", currentLanguage)}</h3>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                {t("Your current account does not have permission to open this section. Return to your workspace to continue.", currentLanguage)}
              </p>
            </div>
            <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
              <button
                onClick={() => setActiveTab(getDefaultTabForRole(userSession?.role || 'CITIZEN'))}
                className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                {t("Return to My Workspace", currentLanguage)}
              </button>
              {userSession?.role && userSession.role !== 'CITIZEN' && (
                <button
                  onClick={() => setIsRbacModalOpen(true)}
                  className="px-4 py-2 bg-surface-hover hover:bg-surface text-foreground border border-surface-border rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  {t("View Access Roles", currentLanguage)}
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    switch (activeTab) {
      case 'CITIZEN':
        // Municipal staff must never see or route to Citizen Desk
        if (userSession && userSession.role !== 'CITIZEN') {
          switch (userSession.role) {
            case 'ADMIN':
              return <AdminDashboard userSession={userSession} grievances={grievances} onRefresh={fetchGrievances} />;
            case 'AUTHORITY':
              return <AuthorityDashboard userSession={userSession} grievances={grievances} onRefresh={fetchGrievances} onSelectGrievance={(g) => setSelectedDetailGrievance(g)} />;
            case 'ZONAL_ADMIN':
              return <ZonalAdminDashboard userSession={userSession} grievances={grievances} onRefresh={fetchGrievances} onSelectGrievance={(g) => setSelectedDetailGrievance(g)} />;
            case 'DEPARTMENT_HEAD':
              return <DepartmentHeadDashboard userSession={userSession} grievances={grievances} onRefresh={fetchGrievances} onSelectGrievance={(g) => setSelectedDetailGrievance(g)} />;
            case 'WARD_HEAD':
              return <WardHeadDashboard userSession={userSession} grievances={grievances} onUpdateGrievances={fetchGrievances} onRefresh={fetchGrievances} onSelectGrievance={(g) => setSelectedDetailGrievance(g)} />;
            case 'OFFICER':
              return <OfficerDashboard userSession={userSession} grievances={grievances} onRefresh={fetchGrievances} onSelectGrievance={(g) => setSelectedDetailGrievance(g)} />;
            case 'WORKER':
              return <WorkerDashboard userSession={userSession} grievances={grievances} onUpdateGrievances={fetchGrievances} />;
            case 'AUDITOR':
              return <AuditorDashboard userSession={userSession} grievances={grievances} />;
            default:
              break;
          }
        }
        return (
          <CitizenPortal 
            userSession={userSession} 
            grievances={grievances}
            refreshGrievances={fetchGrievances}
            lang={currentLanguage}
            initialSubTab={citizenSubTab as any}
            onChangeSubTab={(sub) => setCitizenSubTab(sub)}
            initialDraft={prefilledGrievance}
            onDraftUsed={() => setPrefilledGrievance(null)}
          />
        );
      
      case 'ADMIN':
        return (
          <AdminDashboard 
            userSession={userSession}
            grievances={grievances}
            onRefresh={fetchGrievances}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        );

      case 'AUTHORITY':
        return (
          <AuthorityDashboard 
            userSession={userSession}
            grievances={grievances}
            onRefresh={fetchGrievances}
            onSelectGrievance={(g) => setSelectedDetailGrievance(g)}
          />
        );

      case 'DEPARTMENT_HEAD':
        return (
          <DepartmentHeadDashboard 
            userSession={userSession}
            grievances={grievances}
            onRefresh={fetchGrievances}
            onSelectGrievance={(g) => setSelectedDetailGrievance(g)}
          />
        );

      case 'ZONAL_ADMIN':
        return (
          <ZonalAdminDashboard 
            userSession={userSession}
            grievances={grievances}
            onRefresh={fetchGrievances}
            onSelectGrievance={(g) => setSelectedDetailGrievance(g)}
          />
        );

      case 'WARD_HEAD':
        return (
          <WardHeadDashboard 
            userSession={userSession}
            grievances={grievances}
            onUpdateGrievances={fetchGrievances}
            onRefresh={fetchGrievances}
            onSelectGrievance={(g) => setSelectedDetailGrievance(g)}
          />
        );

      case 'OFFICER':
        return (
          <OfficerDashboard 
            userSession={userSession}
            grievances={grievances}
            onUpdateGrievances={fetchGrievances}
            onRefresh={fetchGrievances}
            onSelectGrievance={(g) => setSelectedDetailGrievance(g)}
          />
        );

      case 'WORKER':
        return (
          <WorkerDashboard 
            userSession={userSession}
            grievances={grievances}
            onUpdateGrievances={fetchGrievances}
          />
        );

      case 'AUDITOR':
        return (
          <AuditorDashboard 
            userSession={userSession}
            grievances={grievances}
          />
        );

      case 'ANALYTICS':
        return (
          <SLAAndAnalytics 
            userSession={userSession}
            grievances={grievances}
          />
        );

      case 'MANAGE_AUTHORITIES':
        return (
          <UserManagementPanel 
            currentUserSession={userSession}
            initialTab="AUTHORITIES"
            onUsersUpdated={fetchGrievances}
          />
        );

      case 'MANAGE_DEPARTMENTS':
        return (
          <UserManagementPanel 
            currentUserSession={userSession}
            initialTab="DEPARTMENTS"
            onUsersUpdated={fetchGrievances}
          />
        );

      case 'MANAGE_AUDITORS':
        return (
          <UserManagementPanel 
            currentUserSession={userSession}
            initialTab="AUDITORS"
            onUsersUpdated={fetchGrievances}
          />
        );

      case 'MANAGE_WARDS':
        return (
          <UserManagementPanel 
            currentUserSession={userSession}
            initialTab="WARDS"
            onUsersUpdated={fetchGrievances}
          />
        );

      case '24_WARDS':
      case 'WARD_MANAGEMENT':
        return (
          <WardManagementPanel 
            userSession={userSession}
            grievances={grievances}
            onRefresh={fetchGrievances}
          />
        );

      case 'USER_MANAGEMENT':
        return (
          <UserManagementPanel 
            currentUserSession={userSession}
            initialTab="ALL"
            onUsersUpdated={fetchGrievances}
          />
        );

      case 'AUTH_AUDIT':
      case 'AUDIT_LOGS':
      case 'SECURITY':
      case 'SECURITY_AUDIT':
        return (
          <AuthenticationAuditLog 
            userSession={userSession}
          />
        );

      case 'REPORTS':
        return (
          <WorkReportsView 
            grievances={grievances}
            userSession={userSession}
          />
        );

      case 'DUPLICATES':
        return (
          <DuplicateDetectionView 
            grievances={grievances}
            onRefresh={fetchGrievances}
            userSession={userSession}
          />
        );

      case 'TELEMETRY':
        return (
          <TelemetryAndC4View 
            userSession={userSession}
          />
        );

      case 'HELP':
        return (
          <HelpPage 
            userSession={userSession}
            onNavigateToCitizen={(subTab) => {
              setActiveTab('CITIZEN');
              if (subTab) setCitizenSubTab(subTab);
            }}
          />
        );

      case 'SETTINGS':
      case 'NOTIFICATIONS':
      case 'PROFILE':
      case 'PWA':
      case 'PWA_DOWNLOAD':
      case 'DOWNLOAD':
        return (
          <EditProfileView 
            userSession={userSession}
            initialTab={
              activeTab === 'NOTIFICATIONS'
                ? 'NOTIFICATIONS'
                : (activeTab === 'PWA' || activeTab === 'PWA_DOWNLOAD' || activeTab === 'DOWNLOAD')
                ? 'PWA'
                : 'PROFILE'
            }
            onUpdateSession={(updated) => {
              setUserSession(updated);
              addToast('success', 'Profile Updated', 'Your profile details have been saved.');
            }}
            onBack={() => setActiveTab(getDefaultTabForRole(userSession.role))}
            onLogout={handleLogout}
            addToast={addToast}
            onOpenPWAInstall={() => setIsPWAInstallModalOpen(true)}
          />
        );

      case 'TERMS':
      case 'TERMS_AND_CONDITIONS':
      case 'CHARTER':
        return (
          <CitizenTermsPage 
            citizenName={userSession?.name || 'Citizen User'}
            citizenEmail={userSession?.email || ''}
            citizenMobile={userSession?.mobile || userSession?.mobileNumber || ''}
            citizenWard={userSession?.wardJurisdiction || 'Ward K-West'}
            citizenId={userSession?.id}
            lang={currentLanguage}
            variant="page"
            onAgree={(_data) => {
              addToast('success', 'Citizen Charter Acknowledged', 'Terms & DPDP Act consent recorded successfully.');
              setActiveTab('CITIZEN');
            }}
            onBack={() => setActiveTab(getDefaultTabForRole(userSession?.role || 'CITIZEN'))}
          />
        );

      default:
        // NEVER leak CitizenPortal to authenticated municipal officers/staff
        if (userSession && userSession.role !== 'CITIZEN') {
          switch (userSession.role) {
            case 'ADMIN':
              return <AdminDashboard userSession={userSession} grievances={grievances} onRefresh={fetchGrievances} />;
            case 'AUTHORITY':
              return <AuthorityDashboard userSession={userSession} grievances={grievances} onRefresh={fetchGrievances} onSelectGrievance={(g) => setSelectedDetailGrievance(g)} />;
            case 'ZONAL_ADMIN':
              return <ZonalAdminDashboard userSession={userSession} grievances={grievances} onRefresh={fetchGrievances} onSelectGrievance={(g) => setSelectedDetailGrievance(g)} />;
            case 'DEPARTMENT_HEAD':
              return <DepartmentHeadDashboard userSession={userSession} grievances={grievances} onRefresh={fetchGrievances} onSelectGrievance={(g) => setSelectedDetailGrievance(g)} />;
            case 'WARD_HEAD':
              return <WardHeadDashboard userSession={userSession} grievances={grievances} onUpdateGrievances={fetchGrievances} onRefresh={fetchGrievances} onSelectGrievance={(g) => setSelectedDetailGrievance(g)} />;
            case 'OFFICER':
              return <OfficerDashboard userSession={userSession} grievances={grievances} onRefresh={fetchGrievances} onSelectGrievance={(g) => setSelectedDetailGrievance(g)} />;
            case 'WORKER':
              return <WorkerDashboard userSession={userSession} grievances={grievances} onUpdateGrievances={fetchGrievances} />;
            case 'AUDITOR':
              return <AuditorDashboard userSession={userSession} grievances={grievances} />;
            default:
              break;
          }
        }
        return (
          <CitizenPortal 
            userSession={userSession} 
            grievances={grievances}
            refreshGrievances={fetchGrievances}
            lang={currentLanguage}
            initialDraft={prefilledGrievance}
            onDraftUsed={() => setPrefilledGrievance(null)}
          />
        );
    }
  };

  const isStaff = isMunicipalStaffRole(userSession?.role);
  const criticalSlaCount = isStaff ? grievances.filter(g => g.sla?.isBreached).length : 0;
  const pendingDuplicatesCount = grievances.filter(g => g.status === 'DUPLICATE_FLAGGED').length;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans flex flex-col antialiased selection:bg-brand-600 selection:text-white">
      <SplashScreen onFinish={() => {}} />

      {/* Global Navigation Sidebar */}
      <Sidebar 
        activeTab={activeTab}
        citizenSubTab={citizenSubTab}
        onNavigateTab={handleNavigateTab}
        userSession={userSession}
        onOpenEditProfile={() => setActiveTab('PROFILE')}
        onLogout={handleLogout}
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        currentLanguage={currentLanguage}
        onOpenLanguageModal={() => setIsLanguageModalOpen(true)}
        onOpenPWAInstall={() => setIsPWAInstallModalOpen(true)}
        criticalSlaCount={criticalSlaCount}
        pendingDuplicatesCount={pendingDuplicatesCount}
      />

      {/* Main Content Area (Offset by lg:pl-64 for fixed sidebar) */}
      <div className="lg:pl-64 flex flex-col flex-1 min-w-0 transition-all duration-300">
        {/* Global Rate Limit (429) Countdown Banner */}
        <RateLimitCountdownBanner onToast={addToast} />

        {/* Top Header Bar */}
        <Header 
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          activeTab={activeTab}
          setActiveTab={handleNavigateTab}
          userSession={userSession}
          onLogout={handleLogout}
          onOpenLanguageModal={() => setIsLanguageModalOpen(true)}
          onOpenSearchPalette={() => setIsSearchModalOpen(true)}
          onOpenKeyboardShortcuts={() => setIsShortcutsModalOpen(true)}
          onOpenAssistantChat={() => openCivicGuide('live', false)}
          currentLanguage={currentLanguage}
          onSelectLanguage={(lang) => setCurrentLanguage(lang)}
          pendingDuplicatesCount={pendingDuplicatesCount}
          criticalSlaCount={criticalSlaCount}
          grievances={grievances}
          onToast={addToast}
          remainingSessionSeconds={remainingSeconds}
          onOpenPWAInstall={() => setIsPWAInstallModalOpen(true)}
        />

        {/* Dynamic Page View Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full pb-24 lg:pb-8">
          <Suspense fallback={<ModuleLoadingFallback />}>
            {renderActiveModule()}
          </Suspense>
        </main>

        {/* Compact Clean Footer for Active Roles */}
        <Footer 
          userSession={userSession}
          variant="compact"
          onNavigateTab={handleNavigateTab}
          onOpenRbacModal={() => setIsRbacModalOpen(true)}
          onOpenShortcutsModal={() => setIsShortcutsModalOpen(true)}
          onOpenAssistantChat={() => openCivicGuide('live', false)}
          onOpenLanguageModal={() => setIsLanguageModalOpen(true)}
          currentLanguage={currentLanguage}
        />
      </div>

      {/* Universal Mobile/Tablet Bottom Navigation Bar (Active for all roles) */}
      <AppBottomNav 
        activeTab={activeTab}
        citizenSubTab={citizenSubTab}
        onNavigateTab={handleNavigateTab}
        onOpenAssistantChat={() => openCivicGuide('live', false)}
        userSession={userSession}
        myComplaintsCount={grievances.filter(g => g.citizenName === userSession?.name || g.contactEmail === userSession?.email || (userSession?.id && g.citizenName?.toLowerCase() === userSession.name?.toLowerCase())).length}
        criticalSlaCount={criticalSlaCount}
        pendingDuplicatesCount={pendingDuplicatesCount}
        workerActiveTasksCount={grievances.filter(g => (g.assignedWorkerName === userSession?.name || (userSession?.id && g.assignedWorkerId === userSession.id)) && g.status !== 'RESOLVED').length}
      />

      {/* Unified Post-Login Floating Civic Guide Button */}
      {!isChatbotOpen && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-40">
          <button
            type="button"
            onClick={() => openCivicGuide('live', false)}
            className="group relative px-3.5 py-2.5 bg-[#1e1d1b] hover:bg-[#33312e] dark:bg-[#f2efe9] dark:hover:bg-white text-[#fcfbf8] dark:text-[#111110] rounded-full shadow-lg hover:-translate-y-0.5 transition-all duration-200 cursor-pointer flex items-center gap-2 border border-white/10 dark:border-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7d6340]"
            aria-label={t('Civic Guide', currentLanguage)}
          >
            <CivicGuideMark className="w-5 h-5 shrink-0" />
            <span className="font-medium text-xs pr-1 hidden sm:inline whitespace-nowrap">
              {t('Civic Guide', currentLanguage)}
            </span>
          </button>
        </div>
      )}

      {/* Global Modals & Dialogs */}
      <Suspense fallback={null}>
        {isChatbotOpen && (
          <MunicipalAssistantChatbot 
            isOpen={isChatbotOpen}
            onClose={() => {
              setIsChatbotOpen(false);
              setChatbotAutoConnectLive(false);
            }}
            onToggle={() => setIsChatbotOpen(!isChatbotOpen)}
            preferredLanguage={currentLanguage}
            userSession={userSession}
            initialMode={chatbotMode}
            autoConnectLive={chatbotAutoConnectLive}
            onAction={handleChatbotAction}
            onLanguageChange={(lang) => setCurrentLanguage(lang)}
            onRefreshGrievances={fetchGrievances}
            onNavigateFromVoice={handleVoiceNavigate}
            onViewTicketDetails={handleViewTicketByCode}
          />
        )}

        {isSearchModalOpen && (
          <GlobalSearchModal 
            isOpen={isSearchModalOpen}
            onClose={() => setIsSearchModalOpen(false)}
            grievances={grievances}
            userSession={userSession}
            onNavigateTab={(tab) => {
              setActiveTab(tab);
              setIsSearchModalOpen(false);
            }}
          />
        )}

        {isRbacModalOpen && (
          <RBACMatrixModal 
            isOpen={isRbacModalOpen}
            onClose={() => setIsRbacModalOpen(false)}
            userSession={userSession}
          />
        )}

        {selectedDetailGrievance && (
          <GrievanceDetailModal 
            grievance={selectedDetailGrievance}
            onClose={() => setSelectedDetailGrievance(null)}
            userSession={userSession}
            onStatusUpdate={async (id, newStatus, notes) => {
              try {
                await csrfFetch(`/api/grievances/${id}`, {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ status: newStatus, resolutionNotes: notes })
                });
                addToast('success', 'Ticket Updated', `Grievance status marked as ${newStatus}`);
                fetchGrievances();
                setSelectedDetailGrievance(null);
              } catch (e) {
                addToast('error', 'Update Failed', 'Could not update grievance status.');
              }
            }}
          />
        )}
      </Suspense>

      <GlobalKeyboardShortcutsModal 
        isOpen={isShortcutsModalOpen}
        onClose={() => setIsShortcutsModalOpen(false)}
      />

      <LanguageStartModal 
        isOpen={isLanguageModalOpen}
        onClose={() => setIsLanguageModalOpen(false)}
        onSelectLanguage={(lang) => {
          setCurrentLanguage(lang);
          setIsLanguageModalOpen(false);
        }}
        selectedLanguage={currentLanguage}
      />

      <OfflineSyncManager 
        headless={true}
        isFloating={false}
        onGrievancesSynced={() => fetchGrievances()}
        onNotification={(type, title, message) => addToast(type, title, message)}
      />

      <ToastNotificationSystem 
        toasts={toasts}
        onDismiss={(id) => setToasts(prev => prev.filter(t => t.id !== id))}
      />

      <GlobalTTSBar hasBottomNav={true} />

      <PWAInstallPopup 
        forceOpen={isPWAInstallModalOpen}
        onClose={() => setIsPWAInstallModalOpen(false)}
      />
    </div>
  );
}
