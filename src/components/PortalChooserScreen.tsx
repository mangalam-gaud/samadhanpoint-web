import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  User, Shield, Briefcase, ArrowRight, CheckCircle2, LogIn,
  Search, ShieldCheck, Zap, KeyRound, Globe2, ShieldAlert,
  X, RefreshCw, Eye, EyeOff, MapPin, Building, Building2, Lock, FileText,
  Clock, AlertCircle, ArrowLeft, UserPlus, Check, Bot, MessageSquare, Share2,
  Mail, Server, ExternalLink, HelpCircle, Smartphone, Download, WifiOff,
  BookOpen, Mic, Construction, Droplets, Trash2, Lightbulb, Waves, ChevronDown
} from 'lucide-react';
import { Logo } from './Logo';
import { Footer } from './Footer';
import { ThemeToggle } from './ThemeToggle';
import { TTSToggleButton } from './GlobalTTSBar';
import { SpeakButton } from './SpeakButton';
import { csrfFetch, safeResponseJson } from '../lib/csrf';
import { lookupPincode } from '../utils/pincodeLookup';
import { Grievance, LanguageCode, CategoryType, UrgencyLevel } from '../types';
import { CitizenTermsAndConditionsModal } from './CitizenTermsAndConditionsModal';
import { TermsAgreementData } from './CitizenTermsPage';
import { useLanguage } from '../context/LanguageContext';
import { WhatsAppAlertModal } from './WhatsAppAlertModal';
import { requestPasswordReset, confirmPasswordReset, verifyEmailInDbClient, resetPasswordViaSecurityQuestion, sendOtpViaSmtp } from '../lib/dataSync';
import { UserManualModal } from './UserManualModal';
import { usePWAInstall } from '../hooks/usePWAInstall';
import mumbaiDaylightHeroImg from '../assets/images/mumbai_daylight_hero_1796579360031.jpg';
import daylightRoadsImg from '../assets/images/daylight_roads_avenue_1796579359688.jpg';
import daylightWaterImg from '../assets/images/daylight_water_stone_1796579363670.jpg';
import daylightCleanImg from '../assets/images/daylight_clean_promenade_1796579361847.jpg';
import daylightLightsImg from '../assets/images/daylight_heritage_lamp_1796579361826.jpg';

export const SECURITY_QUESTIONS = [
  'What was the name of your first elementary school?',
  'In which city or town were you born?',
  'What is the name of your favorite childhood pet?',
  'What was your childhood nickname?',
  'What is your mother\'s maiden name?'
];

interface QuickDraftPayload {
  category?: CategoryType;
  title?: string;
  text?: string;
  urgency?: UrgencyLevel;
}

interface PortalChooserScreenProps {
  onSelectRole: (role: 'CITIZEN' | 'AUTHORITY' | 'WORKER') => void;
  onLoginSuccess: (session: any) => void;
  onPrefillDraft?: (draft: QuickDraftPayload) => void;
  currentLanguage?: LanguageCode;
  onSelectLanguage?: (lang: LanguageCode) => void;
  onOpenAssistantChat?: () => void;
  onOpenPWAInstall?: () => void;
  onOpenHelpManual?: () => void;
}

const QUICK_ISSUE_TOPICS: {
  id: CategoryType;
  index: string;
  label: string;
  samplePrompt: string;
  department: string;
  deadline: string;
  urgency: UrgencyLevel;
  image: string;
  caption: string;
  icon: React.ElementType;
}[] = [
  {
    id: 'ROADS_POTHOLES',
    index: '01',
    label: 'Roads & Footpaths',
    samplePrompt: 'Pothole near Andheri Station West',
    department: 'Roads & Traffic',
    deadline: '48h',
    urgency: 'HIGH',
    image: daylightRoadsImg,
    caption: 'Surface repair & safe thoroughfares',
    icon: Construction,
  },
  {
    id: 'WATER_SUPPLY',
    index: '02',
    label: 'Water & Drainage',
    samplePrompt: 'Pipeline leak on Hill Road, Bandra',
    department: 'Hydraulics',
    deadline: '12h',
    urgency: 'CRITICAL',
    image: daylightWaterImg,
    caption: 'Rapid leak response & clean pressure',
    icon: Droplets,
  },
  {
    id: 'WASTE_MANAGEMENT',
    index: '03',
    label: 'Street Cleanliness',
    samplePrompt: 'Missed pickup at Dadar East',
    department: 'Solid Waste',
    deadline: '24h',
    urgency: 'MEDIUM',
    image: daylightCleanImg,
    caption: 'Scheduled sweep & bin clearance',
    icon: Trash2,
  },
  {
    id: 'ELECTRICITY_STREETLIGHTS',
    index: '04',
    label: 'Public Lighting',
    samplePrompt: 'Dark streetlamp along SV Road',
    department: 'Public Lighting',
    deadline: '24h',
    urgency: 'MEDIUM',
    image: daylightLightsImg,
    caption: 'Illuminated lanes across every ward',
    icon: Lightbulb,
  },
];

const PRIMARY_PORTALS = [
  {
    roleKey: 'CITIZEN',
    title: 'Citizen Desk',
    subtitle: 'Report & track neighborhood issues',
    badge: 'Public',
    features: [
      'Speak or type in English, Hindi, Marathi, or Bhojpuri',
      'Automatic ward detection from your pincode or location',
      'Guaranteed resolution timelines with before & after repair photos'
    ],
    icon: User,
    iconBg: 'bg-brand-50 text-brand-600 dark:text-brand-400',
    buttonColor: 'bg-brand-600 hover:bg-brand-700 text-white'
  },
  {
    roleKey: 'WORKER',
    title: 'Field Crew Hub',
    subtitle: 'On-site engineers & repair teams',
    badge: 'Field Crew',
    features: [
      'Prioritized daily repair assignments by ward',
      'Direct site navigation and work checklists',
      'Upload verified completion photos directly from the field'
    ],
    icon: Briefcase,
    iconBg: 'bg-brand-50 text-brand-600 dark:text-brand-400',
    buttonColor: 'bg-brand-600 hover:bg-brand-700 text-white'
  },
  {
    roleKey: 'ADMIN',
    title: 'Municipal Office',
    subtitle: 'Ward heads, department officers & leadership',
    badge: 'Administration',
    features: [
      'Live overview across all 24 Mumbai administrative wards',
      'Automatic routing to the right engineering department',
      'Early overdue alerts and quality verification records'
    ],
    icon: ShieldCheck,
    iconBg: 'bg-brand-50 text-brand-600 dark:text-brand-400',
    buttonColor: 'bg-brand-600 hover:bg-brand-700 text-white'
  }
];

const DEMO_ROLE_PRESETS = [
  { roleKey: 'CITIZEN', portalTab: 'CITIZEN', label: 'Citizen' },
  { roleKey: 'WORKER', portalTab: 'WORKER', label: 'Field Engineer' },
  { roleKey: 'OFFICER', portalTab: 'WORKER', label: 'Hydraulics Officer' },
  { roleKey: 'ADMIN', portalTab: 'AUTHORITY', label: 'Commissioner' },
  { roleKey: 'DEPARTMENT_HEAD', portalTab: 'AUTHORITY', label: 'Dept Head (SWM)' },
  { roleKey: 'WARD_HEAD', portalTab: 'AUTHORITY', label: 'Ward Head' },
  { roleKey: 'ZONAL_ADMIN', portalTab: 'AUTHORITY', label: 'Zonal Commissioner' },
  { roleKey: 'AUDITOR', portalTab: 'AUTHORITY', label: 'Quality Auditor' }
];

const SAMPLE_PUBLIC_TICKETS: Record<string, Grievance> = {
  'MUM-2026-X892': {
    id: 'g-1',
    trackingCode: 'MUM-2026-X892',
    citizenName: 'Rahul Sharma',
    contactEmail: 'rahul@example.com',
    originalText: 'Deep pothole on SV road near Andheri Station causing severe traffic and vehicle damage.',
    detectedLanguage: 'en',
    languageConfidence: 1,
    englishTranslation: 'Deep pothole on SV road near Andheri Station causing severe traffic and vehicle damage.',
    category: 'ROADS_POTHOLES',
    categoryConfidence: 0.95,
    location: { ward: 'Ward K-West (Andheri West)', city: 'Mumbai', pincode: '400058' },
    urgency: 'HIGH',
    status: 'IN_PROGRESS',
    createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    updatedAt: new Date().toISOString(),
    assignedDepartment: 'Roads & Infrastructure Engineering',
    assignedWorkerName: 'Ramesh Shinde (Roads Crew 4)',
    aiConfidence: 0.96,
    sla: { allowedHours: 48, remainingHours: 32, percentRemaining: 66, isBreached: false, predictedBreachProbability: 0.08, riskLevel: 'LOW' }
  },
  'MUM-2026-X894': {
    id: 'g-3',
    trackingCode: 'MUM-2026-X894',
    citizenName: 'Amit Patel',
    contactEmail: 'amit@example.com',
    originalText: 'Major water pipeline leakage at Link Road corner wasting thousands of liters.',
    detectedLanguage: 'en',
    languageConfidence: 1,
    englishTranslation: 'Major water pipeline leakage at Link Road corner wasting thousands of liters.',
    category: 'WATER_SUPPLY',
    categoryConfidence: 0.98,
    location: { ward: 'Ward H-West (Bandra West)', city: 'Mumbai', pincode: '400053' },
    urgency: 'CRITICAL',
    status: 'IN_PROGRESS',
    createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
    updatedAt: new Date().toISOString(),
    assignedDepartment: 'Hydraulics & Water Supply',
    assignedWorkerName: 'Sanjay Deshmukh (Hydraulics Rapid Team)',
    aiConfidence: 0.98,
    sla: { allowedHours: 12, remainingHours: 6, percentRemaining: 50, isBreached: false, predictedBreachProbability: 0.15, riskLevel: 'MEDIUM' }
  }
};

export const PortalChooserScreen: React.FC<PortalChooserScreenProps> = ({ 
  onSelectRole, 
  onLoginSuccess,
  onPrefillDraft,
  currentLanguage,
  onSelectLanguage,
  onOpenAssistantChat,
  onOpenPWAInstall,
  onOpenHelpManual
}) => {
  const { language: contextLang, setLanguage: setContextLang, t } = useLanguage();
  const [landingLang, setLandingLang] = useState<LanguageCode>(currentLanguage || contextLang || 'en');
  const activeLang = currentLanguage || contextLang || landingLang;
  const { isInstalled } = usePWAInstall();

  // Floating Command Bar & Instant Guided Issue Triage State
  const [heroMode, setHeroMode] = useState<'REPORT' | 'TRACK'>('REPORT');
  const [quickIssueText, setQuickIssueText] = useState('');
  const [selectedQuickTopic, setSelectedQuickTopic] = useState<CategoryType>('ROADS_POTHOLES');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isLangMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setIsLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isLangMenuOpen]);

  const LANDING_LANGUAGES: { code: LanguageCode; label: string }[] = [
    { code: 'en', label: 'English' },
    { code: 'hi', label: 'हिंदी' },
    { code: 'mr', label: 'मराठी' },
    { code: 'bho', label: 'भोजपुरी' },
  ];
  const activeLandingLangLabel = LANDING_LANGUAGES.find((l) => l.code === activeLang)?.label || 'English';

  const matchedQuickTopic = useMemo(() => {
    const q = quickIssueText.toLowerCase();
    if (q.trim().length >= 3) {
      if (q.includes('water') || q.includes('pipe') || q.includes('leak') || q.includes('drain') || q.includes('sewer') || q.includes('flood') || q.includes('पानी') || q.includes('पाणी') || q.includes('नाला')) {
        return QUICK_ISSUE_TOPICS.find(t => t.id === 'WATER_SUPPLY') || QUICK_ISSUE_TOPICS[1];
      }
      if (q.includes('garbage') || q.includes('trash') || q.includes('waste') || q.includes('bin') || q.includes('कचरा')) {
        return QUICK_ISSUE_TOPICS.find(t => t.id === 'WASTE_MANAGEMENT') || QUICK_ISSUE_TOPICS[2];
      }
      if (q.includes('light') || q.includes('lamp') || q.includes('dark') || q.includes('pole') || q.includes('electric') || q.includes('लाइट')) {
        return QUICK_ISSUE_TOPICS.find(t => t.id === 'ELECTRICITY_STREETLIGHTS') || QUICK_ISSUE_TOPICS[3];
      }
      if (q.includes('road') || q.includes('pothole') || q.includes('crater') || q.includes('footpath') || q.includes('खड्डा') || q.includes('सड़क')) {
        return QUICK_ISSUE_TOPICS.find(t => t.id === 'ROADS_POTHOLES') || QUICK_ISSUE_TOPICS[0];
      }
    }
    return QUICK_ISSUE_TOPICS.find(t => t.id === selectedQuickTopic) || QUICK_ISSUE_TOPICS[0];
  }, [quickIssueText, selectedQuickTopic]);

  const handleContinueQuickReport = (overrideTopic?: typeof QUICK_ISSUE_TOPICS[number]) => {
    const targetTopic = overrideTopic || matchedQuickTopic;
    if (onPrefillDraft) {
      onPrefillDraft({
        category: targetTopic.id,
        text: overrideTopic ? overrideTopic.samplePrompt : (quickIssueText.trim() || targetTopic.samplePrompt),
        urgency: targetTopic.urgency,
      });
    }
    openAuth('LOGIN', 'CITIZEN');
  };

  const handleLanguageChange = (code: LanguageCode) => {
    setLandingLang(code);
    setContextLang(code);
    if (onSelectLanguage) {
      onSelectLanguage(code);
    }
  };

  useEffect(() => {
    if (currentLanguage) {
      setLandingLang(currentLanguage);
    }
  }, [currentLanguage]);

  const [instantLoadingRole, setInstantLoadingRole] = useState<string | null>(null);
  const [authConfig, setAuthConfig] = useState<{ demoAuthEnabled: boolean; needsAdminSetup: boolean }>({
    demoAuthEnabled: false,
    needsAdminSetup: false,
  });

  // Auth Modal State
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'LOGIN' | 'REGISTER' | 'FORGOT_PASSWORD' | 'BOOTSTRAP_ADMIN'>('LOGIN');
  const [authRole, setAuthRole] = useState<'CITIZEN' | 'AUTHORITY' | 'WORKER'>('CITIZEN');

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-Run Admin Bootstrap State
  const [adminSetupName, setAdminSetupName] = useState('Municipal Commissioner');
  const [adminSetupUsername, setAdminSetupUsername] = useState('admin');
  const [adminSetupEmail, setAdminSetupEmail] = useState('');
  const [adminSetupPassword, setAdminSetupPassword] = useState('');
  const [adminSetupConfirm, setAdminSetupConfirm] = useState('');

  // Forgot Password & Recovery State
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotRecoveryMethod, setForgotRecoveryMethod] = useState<'SECURITY_QUESTION' | 'MAIL_OTP'>('SECURITY_QUESTION');
  const [forgotSecurityQuestion, setForgotSecurityQuestion] = useState('');
  const [forgotSecurityAnswer, setForgotSecurityAnswer] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [forgotStep, setForgotStep] = useState<1 | 2 | 3>(1);
  const [forgotResetToken, setForgotResetToken] = useState('');
  const [forgotMaskedDestination, setForgotMaskedDestination] = useState('');
  const [forgotDemoOtp, setForgotDemoOtp] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotCountdown, setForgotCountdown] = useState<number>(600);
  const [forgotVerifiedAccount, setForgotVerifiedAccount] = useState<{
    username: string;
    fullName: string;
    role: string;
    maskedEmail: string;
    securityQuestion?: string;
  } | null>(null);

  // WhatsApp Alert Modal Showcase State
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  // Citizen User Manual & Visual Guide Modal State
  const [isUserManualOpen, setIsUserManualOpen] = useState(false);
  const [whatsAppModalData, setWhatsAppModalData] = useState<{
    trackingCode: string;
    citizenName: string;
    categoryName: string;
    slaHours: number;
  }>({
    trackingCode: 'MUM-2026-X892',
    citizenName: 'Aarav Sharma',
    categoryName: 'Roads & Potholes Engineering',
    slaHours: 48,
  });

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regSecurityQuestion, setRegSecurityQuestion] = useState('What was the name of your first elementary school?');
  const [regSecurityAnswer, setRegSecurityAnswer] = useState('');
  const [regRoomNo, setRegRoomNo] = useState('');
  const [regStreet, setRegStreet] = useState('');
  const [regLandmark, setRegLandmark] = useState('');
  const [regPincode, setRegPincode] = useState('400058');
  const [regWard, setRegWard] = useState('Ward K-West (Andheri West)');
  const [regArea, setRegArea] = useState('Andheri West');

  // Terms state
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const [termsAgreementData, setTermsAgreementData] = useState<TermsAgreementData | null>(null);

  // Quick Tracker State
  const [trackSearchQuery, setTrackSearchQuery] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackedGrievance, setTrackedGrievance] = useState<Grievance | null>(null);
  const [isTrackModalOpen, setIsTrackModalOpen] = useState(false);
  const [trackError, setTrackError] = useState('');

  // General loading & feedback
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Auto-detect ward from pincode during registration
  useEffect(() => {
    if (regPincode && regPincode.length === 6 && /^\d+$/.test(regPincode)) {
      lookupPincode(regPincode).then(res => {
        if (res && res.success) {
          if (res.municipalWard) setRegWard(res.municipalWard);
          if (res.locality) setRegArea(res.locality);
        }
      }).catch(() => {});
    }
  }, [regPincode]);

  // Live OTP countdown timer for professional SMTP recovery
  useEffect(() => {
    if (forgotOtpSent && forgotCountdown > 0) {
      const timer = setInterval(() => {
        setForgotCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [forgotOtpSent, forgotCountdown]);

  // Query backend auth configuration (demo gating & first-run admin setup availability)
  useEffect(() => {
    let active = true;
    fetch('/api/auth/config', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.success) {
          setAuthConfig({
            demoAuthEnabled: Boolean(data.demoAuthEnabled),
            needsAdminSetup: Boolean(data.needsAdminSetup),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Optional 1-Tap Demo Login (ONLY active when server explicitly enables ENABLE_DEMO_AUTH=true)
  const handleInstantDemoLogin = async (roleKey: string) => {
    if (!authConfig.demoAuthEnabled) {
      setAuthError('Demo sign-in is disabled in this environment. Please sign in with your registered account.');
      return;
    }
    setAuthError('');
    setInstantLoadingRole(roleKey);
    try {
      const res = await csrfFetch('/api/auth/demo-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: roleKey })
      });
      const data = await safeResponseJson(res);
      if (res.ok && data?.success && data.userSession) {
        onLoginSuccess(data.userSession);
        if (roleKey === 'CITIZEN') onSelectRole('CITIZEN');
        else if (roleKey === 'WORKER') onSelectRole('WORKER');
        else onSelectRole('AUTHORITY');
      } else {
        setAuthError(data?.error || 'Demo sign-in is disabled in this environment.');
      }
    } catch {
      setAuthError('Unable to reach the authentication service. Please try again.');
    } finally {
      setInstantLoadingRole(null);
    }
  };

  // First-Run Administrator Bootstrap
  const handleBootstrapAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!adminSetupName.trim() || !adminSetupUsername.trim() || !adminSetupEmail.trim() || !adminSetupPassword) {
      setAuthError('Please complete all required administrator fields.');
      return;
    }
    if (adminSetupPassword.length < 8) {
      setAuthError('Administrator password must be at least 8 characters long.');
      return;
    }
    if (adminSetupPassword !== adminSetupConfirm) {
      setAuthError('Passwords do not match. Please verify both entries.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await csrfFetch('/api/auth/bootstrap-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: adminSetupName.trim(),
          username: adminSetupUsername.trim(),
          email: adminSetupEmail.trim(),
          password: adminSetupPassword,
        }),
      });
      const data = await safeResponseJson(res);
      if (res.ok && data?.success && data.userSession) {
        setAuthConfig((prev) => ({ ...prev, needsAdminSetup: false }));
        onLoginSuccess(data.userSession);
        onSelectRole('AUTHORITY');
      } else {
        setAuthError(data?.error || 'Could not initialize administrator account.');
      }
    } catch {
      setAuthError('Network error while initializing administrator account. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Standard Login
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!username.trim() || !password.trim()) {
      setAuthError('Please enter your username and password.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await csrfFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password: password.trim() })
      });
      const data = await safeResponseJson(res);
      if (res.ok && data?.success) {
        onLoginSuccess(data.userSession || data.session);
        const role = data.userSession?.role || data.session?.role;
        if (role === 'CITIZEN') onSelectRole('CITIZEN');
        else if (role === 'WORKER') onSelectRole('WORKER');
        else onSelectRole('AUTHORITY');
      } else {
        setAuthError(data?.error || 'Invalid username or password. Please verify your credentials.');
      }
    } catch {
      setAuthError('Unable to reach the authentication service. Please check your connection and try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Register Citizen
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!regUsername || !regPassword || !regConfirmPassword || !regName || !regEmail || !regMobile) {
      setAuthError('Please fill in all mandatory profile fields including password confirmation.');
      return;
    }
    if (!regSecurityAnswer.trim()) {
      setAuthError('Please provide your secret answer to the Security Question for account recovery.');
      return;
    }
    if (regPassword.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setAuthError('Passwords do not match. Please verify both password entries.');
      return;
    }
    if (!termsAgreed) {
      setAuthError('Please agree to the Citizen Terms & DPDP Charter to register.');
      setIsTermsModalOpen(true);
      return;
    }
    setAuthLoading(true);
    try {
      const res = await csrfFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: regUsername.trim(),
          password: regPassword,
          name: regName.trim(),
          mobile: regMobile.trim(),
          email: regEmail.trim(),
          pincode: regPincode.trim(),
          securityQuestion: regSecurityQuestion,
          securityAnswer: regSecurityAnswer.trim(),
          termsAgreement: termsAgreementData || {
            agreedAt: new Date().toISOString(),
            version: 'v2026.4-DPDPA',
            dpdpConsent: true,
            identityAffirmed: true
          },
          address: {
            roomNo: regRoomNo.trim(),
            streetName: regStreet.trim(),
            landmark: regLandmark.trim(),
            municipalWard: regWard || 'Ward K-West (Andheri West)',
            areaLocality: regArea.trim() || 'Mumbai',
            district: 'Mumbai Suburban',
            state: 'Maharashtra',
            pincode: regPincode.trim()
          }
        })
      });
      const data = await safeResponseJson(res);
      if (res.ok && data?.success) {
        onLoginSuccess(data.userSession || data.session);
        onSelectRole('CITIZEN');
      } else {
        setAuthError(data?.error || 'Could not complete registration. Please check your details and try again.');
      }
    } catch {
      setAuthError('Unable to reach the registration service. Please check your connection and try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Track Code Handler
  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = trackSearchQuery.trim().toUpperCase();
    if (!query) return;

    setTrackingLoading(true);
    setTrackError('');
    setTrackedGrievance(null);
    setIsTrackModalOpen(true);

    if (SAMPLE_PUBLIC_TICKETS[query]) {
      setTrackedGrievance(SAMPLE_PUBLIC_TICKETS[query]);
      setTrackingLoading(false);
      return;
    }

    try {
      const res = await fetch(`/api/grievances/${encodeURIComponent(query)}`);
      const data = await res.json();
      if (data?.success && data.data) {
        setTrackedGrievance(data.data);
      } else {
        setTrackError(`No record found for tracking ID "${query}". Please check the ID and try again.`);
      }
    } catch (err) {
      setTrackError('Could not fetch tracking status. Please verify your connection.');
    } finally {
      setTrackingLoading(false);
    }
  };

  const openAuth = (mode: 'LOGIN' | 'REGISTER' | 'FORGOT_PASSWORD', role: 'CITIZEN' | 'AUTHORITY' | 'WORKER' | 'ADMIN' = 'CITIZEN') => {
    setAuthMode(mode);
    setAuthRole(role === 'ADMIN' ? 'AUTHORITY' : role);
    setAuthError('');
    setForgotError('');
    setForgotMessage('');
    if (mode === 'FORGOT_PASSWORD') {
      setForgotStep(1);
      setForgotRecoveryMethod('SECURITY_QUESTION');
      setForgotVerifiedAccount(null);
      setForgotOtpSent(false);
      setForgotSecurityAnswer('');
      setForgotOtp('');
    }
    setIsAuthModalOpen(true);
  };

  // Step 1: Verify Account Available in Database First
  const handleVerifyAccountInDb = async (e: React.FormEvent) => {
    e.preventDefault();
    const idToSearch = (forgotIdentifier || username).trim();
    if (!idToSearch) {
      setForgotError(t('Please enter your registered username or official email address.', activeLang));
      return;
    }
    setForgotLoading(true);
    setForgotError('');
    setForgotMessage('');
    try {
      const checkRes = await verifyEmailInDbClient(idToSearch);
      if (!checkRes.exists) {
        setForgotError(checkRes.message || t('No account found with that email or username. Please check it or create a new Citizen account.', activeLang));
        setForgotLoading(false);
        return;
      }

      // Verified in DB!
      const user = checkRes.user;
      const question = checkRes.securityQuestion || user?.securityQuestion || 'What was the name of your first elementary school?';
      setForgotVerifiedAccount({
        username: user?.username || idToSearch,
        fullName: user?.fullName || idToSearch,
        role: user?.role || 'CITIZEN',
        maskedEmail: user?.maskedEmail || idToSearch,
        securityQuestion: question,
      });
      setForgotSecurityQuestion(question);
      setForgotRecoveryMethod('SECURITY_QUESTION'); // PRIORITY #1 TO SECURITY QUESTION
      setForgotStep(2);
      setForgotMessage(`✓ Account found: ${user?.fullName || idToSearch}. Answer your security question below or request an email code.`);
    } catch (err: any) {
      setForgotError(err?.message || t('Could not verify your account right now. Please try again.', activeLang));
    } finally {
      setForgotLoading(false);
    }
  };

  // Priority #1: Reset Password via Security Question
  const handleResetViaSecurityQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotSecurityAnswer.trim()) {
      setForgotError(t('Please enter your security question answer.', activeLang));
      return;
    }
    if (!forgotNewPassword || forgotNewPassword.length < 6) {
      setForgotError(t('New password must be at least 6 characters long.', activeLang));
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError(t('Passwords do not match. Please verify both entries.', activeLang));
      return;
    }
    setForgotLoading(true);
    setForgotError('');
    try {
      const res = await resetPasswordViaSecurityQuestion({
        identifier: forgotVerifiedAccount?.username || forgotIdentifier,
        securityAnswer: forgotSecurityAnswer.trim(),
        newPassword: forgotNewPassword,
        confirmPassword: forgotConfirmPassword,
      });
      if (res.success) {
        setForgotStep(3);
        setForgotMessage(res.message || t('Password successfully reset via Security Question! You can now sign in immediately.', activeLang));
        setUsername(forgotVerifiedAccount?.username || forgotIdentifier);
        setPassword(forgotNewPassword);
      } else {
        setForgotError(res.error || t('Incorrect answer. Please check or switch to Mail OTP recovery below.', activeLang));
      }
    } catch (err: any) {
      setForgotError(err?.message || t('Error verifying security question.', activeLang));
    } finally {
      setForgotLoading(false);
    }
  };

  // Option #2: Dispatch 6-Digit OTP via Professional SMTP
  const handleDispatchMailOtp = async () => {
    setForgotLoading(true);
    setForgotError('');
    setForgotMessage('');
    try {
      const res = await sendOtpViaSmtp({
        email: forgotVerifiedAccount?.username || forgotIdentifier,
        purpose: 'Password Reset & Account Recovery',
      });
      if (res.success && res.resetToken) {
        setForgotResetToken(res.resetToken);
        setForgotMaskedDestination(res.maskedDestination || forgotVerifiedAccount?.maskedEmail || forgotIdentifier);
        setForgotDemoOtp(res.demoOtp || '');
        setForgotOtpSent(true);
        setForgotCountdown(600);
        setForgotMessage(res.message || t('6-digit verification code sent to your email.', activeLang));
      } else {
        setForgotError(res.error || t('Failed to dispatch OTP. Please try again.', activeLang));
      }
    } catch (err: any) {
      setForgotError(err?.message || t('Could not send the verification code right now. Please try again.', activeLang));
    } finally {
      setForgotLoading(false);
    }
  };

  // Option #2: Confirm Password Reset with OTP Handler
  const handleConfirmForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotOtp.trim()) {
      setForgotError(t('Please enter the 6-digit verification code.', activeLang));
      return;
    }
    if (!forgotNewPassword || forgotNewPassword.length < 6) {
      setForgotError(t('New password must be at least 6 characters long.', activeLang));
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError(t('Passwords do not match. Please verify both entries.', activeLang));
      return;
    }
    setForgotLoading(true);
    setForgotError('');
    try {
      const res = await confirmPasswordReset({
        resetToken: forgotResetToken,
        otp: forgotOtp.trim(),
        newPassword: forgotNewPassword,
        confirmPassword: forgotConfirmPassword
      });
      if (res.success) {
        setForgotStep(3);
        setForgotMessage(res.message || t('Password successfully reset with OTP! You can now sign in with your new password.', activeLang));
        setUsername(forgotVerifiedAccount?.username || forgotIdentifier || username);
        setPassword(forgotNewPassword);
      } else {
        setForgotError(res.error || t('Password reset failed. Please check the OTP code.', activeLang));
      }
    } catch (err: any) {
      setForgotError(err?.message || t('Network error resetting password.', activeLang));
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-background text-foreground font-sans flex flex-col justify-between relative selection:bg-[#1e1d1b] selection:text-[#f6f5f0] dark:selection:bg-[#d4b98c] dark:selection:text-[#111110] transition-colors duration-200">

      {/* Translucent 3-Zone Apple/Aesop Top Bar */}
      <header className="fixed top-0 inset-x-0 z-30 bg-[#f6f5f0]/75 dark:bg-[#111110]/75 backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.08] transition-colors">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a href="#top" className="flex items-center shrink-0">
            <Logo size="md" variant="plain" showTagline={false} />
          </a>

          {/* Zone 2: Minimalist Single-Line Navigation */}
          <nav className="hidden md:flex items-center gap-9 text-[13px] font-medium text-muted-foreground">
            <a href="#services" className="hover:text-foreground transition-colors whitespace-nowrap shrink-0">
              {t("Services", activeLang)}
            </a>
            <a
              href="#top"
              onClick={() => setHeroMode('TRACK')}
              className="hover:text-foreground transition-colors whitespace-nowrap shrink-0"
            >
              {t("Track", activeLang)}
            </a>
            <a href="#process" className="hover:text-foreground transition-colors whitespace-nowrap shrink-0">
              {t("Process", activeLang)}
            </a>
            <a href="#portals" className="hover:text-foreground transition-colors whitespace-nowrap shrink-0">
              {t("Portals", activeLang)}
            </a>
            <button
              type="button"
              onClick={onOpenHelpManual || (() => setIsUserManualOpen(true))}
              className="hover:text-foreground transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t("Guide", activeLang)}
            </button>
          </nav>

          {/* Zone 3: Quiet Controls + Single Primary Sign In */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative" ref={langMenuRef}>
              <button
                type="button"
                onClick={() => setIsLangMenuOpen((prev) => !prev)}
                aria-label={t("Select Language", activeLang)}
                aria-expanded={isLangMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Globe2 className="w-3.5 h-3.5 shrink-0" />
                <span>{activeLandingLangLabel}</span>
                <ChevronDown className={`w-3 h-3 transition-transform duration-150 ${isLangMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {isLangMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-2 w-36 rounded-xl bg-surface border border-surface-border shadow-lg py-1 z-50"
                >
                  {LANDING_LANGUAGES.map((opt) => {
                    const selected = activeLang === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          handleLanguageChange(opt.code);
                          setIsLangMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                          selected
                            ? 'text-foreground font-semibold bg-surface-hover'
                            : 'text-muted-foreground hover:text-foreground hover:bg-surface-hover/60'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <TTSToggleButton />

            <ThemeToggle className="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors" />

            <button
              type="button"
              onClick={() => openAuth('LOGIN', 'CITIZEN')}
              className="px-4 py-2 rounded-full text-xs font-medium bg-[#1e1d1b] text-[#fcfbf8] hover:bg-[#33312e] dark:bg-[#f2efe9] dark:text-[#111110] dark:hover:bg-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t("Sign In", activeLang)}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 w-full">

        {/* ============================================================= */}
        {/* SECTION 1: FULL-SCREEN DAYLIGHT HERO + FLOATING COMMAND BAR  */}
        {/* ============================================================= */}
        <section id="track-grievance" className="relative min-h-[92svh] w-full flex flex-col justify-between overflow-hidden pt-16">
          {/* Full-Bleed Architectural Daylight Photograph */}
          {!heroImgFailed ? (
            <img
              src={mumbaiDaylightHeroImg}
              alt="Sunlit morning view of Mumbai Marine Drive waterfront promenade and calm Arabian Sea"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-b from-[#efece4] via-[#f6f5f0] to-[#e5dfd3] dark:from-[#1b1a18] dark:to-[#111110]" />
          )}

          {/* Soft Daylight Veil (light mode preserves sunlit sky; dark mode eases gently into obsidian) */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#f6f5f0]/82 via-[#f6f5f0]/38 to-[#f6f5f0]/95 dark:from-[#111110]/80 dark:via-[#111110]/55 dark:to-[#111110]" />

          {/* Centered Editorial Statement + Single Floating Report/Track Command Bar */}
          <div className="relative z-10 flex-1 max-w-4xl mx-auto w-full px-5 sm:px-8 flex flex-col items-center justify-center text-center py-20 sm:py-28">
            <div className="flex items-center justify-center gap-2 mb-5">
              <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#635f59] dark:text-[#d4b98c]">
                {t("Mumbai · 24 Administrative Wards", activeLang)}
              </p>
              <SpeakButton
                text={`${t("SamadhanPoint", activeLang)}. ${t("Mumbai · 24 Administrative Wards", activeLang)}. ${t("Mumbai, in", activeLang)} ${t("quiet order.", activeLang)} ${t("12h Water · 24h Cleanliness · 48h Roads", activeLang)}. ${t("24/7 Helpline", activeLang)} 1916.`}
                label={t("Listen", activeLang)}
              />
            </div>

            <h1 className="font-editorial text-5xl sm:text-7xl lg:text-[5.25rem] font-normal text-[#1e1d1b] dark:text-[#f2efe9] leading-[0.98] tracking-[-0.025em] text-balance max-w-3xl">
              {t("Mumbai, in", activeLang)} <span className="italic">{t("quiet order.", activeLang)}</span>
            </h1>

            {/* Signature Apple-Grade Frosted-Glass Floating Command Bar */}
            <div className="w-full max-w-2xl mt-10 sm:mt-12">
              <div className="frosted-glass rounded-2xl sm:rounded-full p-2 transition-all duration-200">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  {/* Seamless Mode Switcher */}
                  <div
                    className="inline-flex items-center p-1 rounded-xl sm:rounded-full bg-black/[0.05] dark:bg-white/[0.08] shrink-0"
                    role="tablist"
                    aria-label={t("Choose action", activeLang)}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={heroMode === 'REPORT'}
                      onClick={() => setHeroMode('REPORT')}
                      className={`flex-1 sm:flex-none px-4 py-2 rounded-lg sm:rounded-full text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap ${
                        heroMode === 'REPORT'
                          ? 'bg-[#1e1d1b] text-[#fcfbf8] dark:bg-[#f2efe9] dark:text-[#111110] shadow-xs'
                          : 'text-[#635f59] dark:text-[#9e9990] hover:text-foreground'
                      }`}
                    >
                      {t("Report", activeLang)}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={heroMode === 'TRACK'}
                      onClick={() => setHeroMode('TRACK')}
                      className={`flex-1 sm:flex-none px-4 py-2 rounded-lg sm:rounded-full text-xs font-medium transition-all duration-200 cursor-pointer whitespace-nowrap ${
                        heroMode === 'TRACK'
                          ? 'bg-[#1e1d1b] text-[#fcfbf8] dark:bg-[#f2efe9] dark:text-[#111110] shadow-xs'
                          : 'text-[#635f59] dark:text-[#9e9990] hover:text-foreground'
                      }`}
                    >
                      {t("Track", activeLang)}
                    </button>
                  </div>

                  {heroMode === 'REPORT' ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleContinueQuickReport();
                      }}
                      className="flex-1 flex items-center gap-2 pl-2 pr-1"
                    >
                      <input
                        id="quick-issue-input"
                        type="text"
                        value={quickIssueText}
                        onChange={(e) => setQuickIssueText(e.target.value)}
                        placeholder={t("Describe an issue or street (e.g. leak on Hill Road)", activeLang)}
                        aria-label={t("Describe the issue", activeLang)}
                        className="flex-1 bg-transparent py-2.5 text-sm text-[#1e1d1b] dark:text-[#f2efe9] placeholder-[#635f59]/80 dark:placeholder-[#9e9990] focus:outline-none min-w-0"
                      />
                      {onOpenAssistantChat && (
                        <button
                          type="button"
                          onClick={onOpenAssistantChat}
                          aria-label={t("Civic Guide", activeLang)}
                          title={t("Civic Guide", activeLang)}
                          className="p-2.5 rounded-full text-[#635f59] dark:text-[#9e9990] hover:text-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
                        >
                          <Mic className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="submit"
                        aria-label={t("Continue", activeLang)}
                        className="w-10 h-10 rounded-full bg-[#1e1d1b] text-[#fcfbf8] hover:bg-[#33312e] dark:bg-[#f2efe9] dark:text-[#111110] dark:hover:bg-white transition-all duration-150 flex items-center justify-center cursor-pointer shrink-0 active:scale-95"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </form>
                  ) : (
                    <form
                      onSubmit={handleTrackSubmit}
                      className="flex-1 flex items-center gap-2 pl-2 pr-1"
                    >
                      <Search className="w-4 h-4 text-[#635f59] dark:text-[#9e9990] shrink-0" />
                      <input
                        type="text"
                        value={trackSearchQuery}
                        onChange={(e) => setTrackSearchQuery(e.target.value)}
                        placeholder={t("Enter Ticket ID (e.g. MUM-2026-X892)", activeLang)}
                        aria-label={t("Track Status", activeLang)}
                        className="flex-1 bg-transparent py-2.5 text-sm font-mono text-[#1e1d1b] dark:text-[#f2efe9] placeholder-[#635f59]/80 dark:placeholder-[#9e9990] focus:outline-none min-w-0"
                      />
                      <button
                        type="submit"
                        aria-label={t("Track Status", activeLang)}
                        className="w-10 h-10 rounded-full bg-[#1e1d1b] text-[#fcfbf8] hover:bg-[#33312e] dark:bg-[#f2efe9] dark:text-[#111110] dark:hover:bg-white transition-all duration-150 flex items-center justify-center cursor-pointer shrink-0 active:scale-95"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* Subtle Single-Line Helper Below Command Bar */}
              <div className="mt-4 flex items-center justify-center gap-4 text-[12px] text-[#635f59] dark:text-[#9e9990]">
                {heroMode === 'TRACK' ? (
                  <button
                    type="button"
                    onClick={() => setTrackSearchQuery('MUM-2026-X892')}
                    className="font-mono hover:text-foreground transition-colors underline underline-offset-4 decoration-black/20 dark:decoration-white/25 cursor-pointer"
                  >
                    {t("Try sample ID", activeLang)} MUM-2026-X892
                  </button>
                ) : (
                  <span className="font-mono tabular-nums tracking-tight">
                    {t("12h Water · 24h Cleanliness · 48h Roads", activeLang)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quiet Bottom Architectural Bar */}
          <div className="relative z-10 max-w-7xl mx-auto w-full px-5 sm:px-8 pb-8 flex items-center justify-between gap-4 text-[11px] text-[#635f59] dark:text-[#9e9990]">
            <div className="flex items-center gap-2 flex-wrap">
              {LANDING_LANGUAGES.map((opt, idx) => (
                <React.Fragment key={opt.code}>
                  {idx > 0 && <span aria-hidden="true" className="opacity-40">·</span>}
                  <button
                    type="button"
                    onClick={() => handleLanguageChange(opt.code)}
                    className={`transition-colors cursor-pointer ${
                      activeLang === opt.code
                        ? 'text-foreground font-semibold underline underline-offset-4 decoration-black/25 dark:decoration-white/30'
                        : 'hover:text-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                </React.Fragment>
              ))}
            </div>
            <a href="tel:1916" className="font-mono hover:text-foreground transition-colors tabular-nums shrink-0">
              {t("24/7 Helpline", activeLang)} · 1916
            </a>
          </div>
        </section>

        {/* ============================================================= */}
        {/* SECTION 2: AESOP ASYMMETRIC DAYLIGHT EDITORIAL GALLERY        */}
        {/* ============================================================= */}
        <section id="services" className="max-w-7xl mx-auto px-5 sm:px-8 py-24 sm:py-36 scroll-mt-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-12 sm:pb-16 border-b border-surface-border">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 mb-3">
                <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#7d6340] dark:text-[#d4b98c]">
                  {t("Municipal Services", activeLang)}
                </p>
                <SpeakButton
                  text={`${t("Municipal Services", activeLang)}. ${t("Every street,", activeLang)} ${t("accounted for.", activeLang)} ${t("Select a civic discipline to begin a pre-routed report with guaranteed ward timelines.", activeLang)}`}
                  label={t("Listen", activeLang)}
                />
              </div>
              <h2 className="font-editorial text-4xl sm:text-5xl font-normal text-foreground leading-[1.04]">
                {t("Every street,", activeLang)} <span className="italic">{t("accounted for.", activeLang)}</span>
              </h2>
            </div>
            <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
              {t("Select a civic discipline to begin a pre-routed report with guaranteed ward timelines.", activeLang)}
            </p>
          </div>

          {/* Unboxed 2x2 Gallery Plates (Zero overlays covering the photography) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 lg:gap-x-14 gap-y-16 sm:gap-y-20 pt-14 sm:pt-16">
            {QUICK_ISSUE_TOPICS.map((topic, idx) => (
              <div
                key={topic.id}
                data-tts-container="true"
                className={`group text-left ${
                  idx % 2 === 1 ? 'md:mt-14' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedQuickTopic(topic.id);
                    handleContinueQuickReport(topic);
                  }}
                  className="block w-full text-left cursor-pointer focus-visible:outline-none"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-[#efece4] dark:bg-[#191817]">
                    <img
                      src={topic.image}
                      alt={t(topic.label, activeLang)}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.035]"
                    />
                  </div>
                </button>

                <div className="pt-5 flex items-baseline justify-between gap-4 border-b border-surface-border pb-4">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedQuickTopic(topic.id);
                      handleContinueQuickReport(topic);
                    }}
                    className="flex items-baseline gap-4 min-w-0 text-left cursor-pointer"
                  >
                    <span className="font-mono text-xs text-[#7d6340] dark:text-[#d4b98c] tabular-nums shrink-0">
                      {topic.index}
                    </span>
                    <h3 className="font-editorial text-2xl sm:text-3xl font-normal text-foreground group-hover:text-[#7d6340] dark:group-hover:text-[#d4b98c] transition-colors truncate">
                      {t(topic.label, activeLang)}
                    </h3>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {topic.deadline} {t("SLA", activeLang)}
                    </span>
                    <SpeakButton
                      text={`${topic.index}. ${t(topic.label, activeLang)}. ${t(topic.caption, activeLang)}. ${topic.deadline}.`}
                      label={t("Listen", activeLang)}
                    />
                  </div>
                </div>

                <div className="pt-3 flex items-center justify-between gap-4 text-xs text-muted-foreground">
                  <span data-tts-point="true">{t(topic.caption, activeLang)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedQuickTopic(topic.id);
                      handleContinueQuickReport(topic);
                    }}
                    className="inline-flex items-center gap-1 text-foreground font-medium opacity-75 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0 cursor-pointer"
                  >
                    <span>{t("Report", activeLang)}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ============================================================= */}
        {/* SECTION 3: SERENE LINEN BAND — THREE-MOMENT RESOLUTION        */}
        {/* ============================================================= */}
        <section id="process" className="w-full bg-[#efece4] dark:bg-[#161514] border-y border-surface-border scroll-mt-16">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-24 sm:py-36 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center gap-2">
                <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#7d6340] dark:text-[#d4b98c]">
                  {t("How It Works", activeLang)}
                </p>
                <SpeakButton
                  text={`${t("How It Works", activeLang)}. ${t("From notice to", activeLang)} ${t("verified repair.", activeLang)} ${t("Capture in seconds", activeLang)}. ${t("Direct ward dispatch", activeLang)}. ${t("Visual proof of work", activeLang)}.`}
                  label={t("Listen", activeLang)}
                />
              </div>
              <h2 className="font-editorial text-4xl sm:text-5xl font-normal text-foreground leading-[1.05]">
                {t("From notice to", activeLang)} <span className="italic">{t("verified repair.", activeLang)}</span>
              </h2>
            </div>

            <div className="lg:col-span-7 divide-y divide-black/10 dark:divide-white/10 border-t border-black/10 dark:border-white/10">
              {[
                {
                  num: '01',
                  title: t('Capture in seconds', activeLang),
                  desc: t('Photograph the site or speak naturally in English, Hindi, Marathi, or Bhojpuri.', activeLang),
                },
                {
                  num: '02',
                  title: t('Direct ward dispatch', activeLang),
                  desc: t('Matched to the responsible engineering team with an official response window.', activeLang),
                },
                {
                  num: '03',
                  title: t('Visual proof of work', activeLang),
                  desc: t('Inspect before-and-after completion photography before your ticket closes.', activeLang),
                },
              ].map((step) => (
                <div
                  key={step.num}
                  data-tts-container="true"
                  className="py-8 sm:py-10 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 items-baseline"
                >
                  <span className="sm:col-span-2 font-editorial text-3xl text-[#7d6340] dark:text-[#d4b98c] tabular-nums">
                    {step.num}
                  </span>
                  <h3 className="sm:col-span-4 font-display text-base font-semibold text-foreground">
                    {step.title}
                  </h3>
                  <div className="sm:col-span-6 flex items-start justify-between gap-3">
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {step.desc}
                    </p>
                    <SpeakButton
                      text={`${step.num}. ${step.title}. ${step.desc}`}
                      label={t("Listen", activeLang)}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============================================================= */}
        {/* SECTION 4: QUIET WORKSPACE DIRECTORY (ZERO DEMO CLUTTER)      */}
        {/* ============================================================= */}
        <section id="portals" className="max-w-7xl mx-auto px-5 sm:px-8 py-24 sm:py-36 scroll-mt-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-10 border-b border-surface-border">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#7d6340] dark:text-[#d4b98c] mb-3">
                {t("Access", activeLang)}
              </p>
              <h2 className="font-editorial text-4xl sm:text-5xl font-normal text-foreground leading-none">
                {t("Workspaces", activeLang)}
              </h2>
            </div>
            {!isInstalled && onOpenPWAInstall && (
              <button
                type="button"
                onClick={onOpenPWAInstall}
                className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t("Install on device", activeLang)}</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-surface-border">
            {PRIMARY_PORTALS.map((portal) => {
              const modalRole = portal.roleKey === 'CITIZEN' ? 'CITIZEN' : portal.roleKey === 'WORKER' ? 'WORKER' : 'AUTHORITY';
              const roleSummary =
                modalRole === 'CITIZEN'
                  ? t('File grievances, upload site photos, and monitor repair timelines.', activeLang)
                  : modalRole === 'WORKER'
                  ? t('Review daily ward assignments and submit verified completion proof.', activeLang)
                  : t('Oversee 24-ward compliance, routing, and department resolution.', activeLang);
              return (
                <div
                  key={portal.roleKey}
                  data-tts-container="true"
                  className="py-8 sm:py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6 group"
                >
                  <div className="flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-10">
                    <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground w-24 shrink-0">
                      {modalRole === 'CITIZEN' ? t('Residents', activeLang) : modalRole === 'WORKER' ? t('Field Crew', activeLang) : t('Office', activeLang)}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-editorial text-2xl sm:text-3xl font-normal text-foreground">
                          {t(portal.title, activeLang)}
                        </h3>
                        <SpeakButton
                          text={`${t(portal.title, activeLang)}. ${roleSummary}`}
                          label={t("Listen", activeLang)}
                        />
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {roleSummary}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {modalRole === 'CITIZEN' && (
                      <button
                        type="button"
                        onClick={() => openAuth('REGISTER', 'CITIZEN')}
                        className="btn-secondary text-xs py-2.5 px-5"
                      >
                        {t("Register", activeLang)}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openAuth('LOGIN', modalRole)}
                      className="btn-primary text-xs py-2.5 px-6 gap-2"
                    >
                      <span>{t("Sign In", activeLang)}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

      </main>

      {/* Whisper-Quiet Editorial Footer */}
      <Footer 
        variant="compact" 
        onOpenHelpManual={onOpenHelpManual}
        onNavigateTab={(tab) => {
          if (tab === 'HELP') {
            if (onOpenHelpManual) onOpenHelpManual();
            else setIsUserManualOpen(true);
          }
        }}
      />

      {/* ============================================================= */}
      {/* SERENE AUTH MODAL (DEMO ACCESS STRICTLY INSIDE MODAL ONLY)    */}
      {/* ============================================================= */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111110]/55 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-surface border border-surface-border rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-surface-border pb-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#7d6340] dark:text-[#d4b98c] mb-1">
                  {authRole === 'CITIZEN' ? t('Citizen Desk', activeLang) : authRole === 'WORKER' ? t('Field Crew', activeLang) : t('Municipal Office', activeLang)}
                </p>
                <h3 className="font-editorial text-2xl sm:text-3xl font-normal text-foreground leading-tight">
                  {authMode === 'LOGIN' 
                    ? t('Sign in to continue', activeLang)
                    : authMode === 'FORGOT_PASSWORD'
                    ? t('Account recovery', activeLang)
                    : authMode === 'BOOTSTRAP_ADMIN'
                    ? t('First-run admin setup', activeLang)
                    : t('Create citizen account', activeLang)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAuthModalOpen(false)}
                aria-label="Close modal"
                className="p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Role Selection Tabs */}
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-muted-foreground">
                {t("Choose Access Portal:", activeLang)}
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-surface-hover border border-surface-border text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => { setAuthRole('CITIZEN'); setAuthError(''); }}
                  className={`py-2 px-2 rounded-md transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1.5 ${
                    authRole === 'CITIZEN' 
                      ? 'bg-surface text-brand-600 dark:text-brand-400 border border-surface-border font-bold' 
                      : 'text-muted-foreground hover:text-foreground border border-transparent'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>{t("Citizen", activeLang)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setAuthRole('WORKER'); setAuthMode('LOGIN'); setAuthError(''); }}
                  className={`py-2 px-2 rounded-md transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1.5 ${
                    authRole === 'WORKER' 
                      ? 'bg-surface text-brand-600 dark:text-brand-400 border border-surface-border font-bold' 
                      : 'text-muted-foreground hover:text-foreground border border-transparent'
                  }`}
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>{t("Field Staff", activeLang)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setAuthRole('AUTHORITY'); setAuthMode('LOGIN'); setAuthError(''); }}
                  className={`py-2 px-2 rounded-md transition-colors cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1.5 ${
                    authRole === 'AUTHORITY' 
                      ? 'bg-surface text-brand-600 dark:text-brand-400 border border-surface-border font-bold' 
                      : 'text-muted-foreground hover:text-foreground border border-transparent'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{t("Authority HQ", activeLang)}</span>
                </button>
              </div>
            </div>

            {/* Error Message */}
            {authError && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-[#b91c1c] dark:text-red-300 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {/* Mode Switcher (Sign In vs Register - only for Citizen role) */}
            {authRole === 'CITIZEN' ? (
              <div className="flex rounded-lg bg-surface-hover p-1 border border-surface-border text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => { setAuthMode('LOGIN'); setAuthError(''); }}
                  className={`flex-1 py-1.5 rounded-md transition-colors cursor-pointer ${
                    authMode === 'LOGIN' ? 'bg-brand-600 text-white' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t("Sign In", activeLang)}
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('REGISTER'); setAuthError(''); }}
                  className={`flex-1 py-1.5 rounded-md transition-colors cursor-pointer ${
                    authMode === 'REGISTER' ? 'bg-brand-600 text-white' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t("Register New Citizen Account", activeLang)}
                </button>
              </div>
            ) : (
              <div className="p-2.5 rounded-lg bg-surface-hover/60 border border-surface-border flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Lock className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                  <span>
                    {authRole === 'WORKER' 
                      ? t('Field ops & crew portal', activeLang) 
                      : t('Municipal administration & authority access', activeLang)}
                  </span>
                </div>
                <span className="font-mono text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                  {t("Official Portal", activeLang)}
                </span>
              </div>
            )}

            {/* FORGOT PASSWORD FORM */}
            {authMode === 'FORGOT_PASSWORD' ? (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-surface-border">
                  <button
                    type="button"
                    onClick={() => { setAuthMode('LOGIN'); setForgotError(''); }}
                    className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground font-semibold cursor-pointer text-xs"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{t("Back to Sign In", activeLang)}</span>
                  </button>
                  <span className="text-[11px] font-mono font-semibold text-brand-600 dark:text-brand-400 flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{forgotStep === 1 ? t("Step 1: Identify Account", activeLang) : forgotStep === 2 ? t("Step 2: Verify & Reset", activeLang) : t("Completed", activeLang)}</span>
                  </span>
                </div>

                {forgotMessage && (
                  <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{forgotMessage}</span>
                  </div>
                )}

                {forgotError && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-[#b91c1c] dark:text-red-300 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{forgotError}</span>
                  </div>
                )}

                {forgotStep === 1 && (
                  <form onSubmit={handleVerifyAccountInDb} className="space-y-3.5">
                    <div className="p-3 rounded-lg bg-surface-hover/70 border border-surface-border text-[11px] text-foreground leading-relaxed flex items-start gap-2">
                      <ShieldCheck className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0 mt-0.5" />
                      <div>
                        <strong>{t("Step 1: Find Your Account", activeLang)}</strong>
                        <p className="text-muted-foreground mt-0.5">
                          {t("Enter your registered email address or username to recover access to your account.", activeLang)}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-semibold text-foreground">
                        {t("Registered Email Address or Username", activeLang)} *
                      </label>
                      <input
                        type="text"
                        required
                        value={forgotIdentifier}
                        onChange={(e) => setForgotIdentifier(e.target.value)}
                        placeholder="e.g. citizen@mumbai.gov.in or citizen"
                        className="w-full px-3.5 py-2.5 rounded-lg bg-background border border-surface-border text-foreground text-xs placeholder-muted-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400 font-mono"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="w-full py-2.5 rounded-lg text-white text-xs font-semibold bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {forgotLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                      <span>{t("Find My Account", activeLang)}</span>
                    </button>

                    {forgotError && forgotError.toLowerCase().includes('not') && (
                      <div className="pt-1 text-center">
                        <button
                          type="button"
                          onClick={() => { setAuthMode('REGISTER'); setForgotError(''); }}
                          className="text-xs text-brand-600 dark:text-brand-400 font-semibold hover:underline cursor-pointer"
                        >
                          + {t("Register New Citizen Account", activeLang)}
                        </button>
                      </div>
                    )}
                  </form>
                )}

                {forgotStep === 2 && forgotVerifiedAccount && (
                  <div className="space-y-3.5">
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs space-y-1">
                      <div className="font-bold text-foreground flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>{forgotVerifiedAccount.fullName}</span>
                        </span>
                        <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-300 font-bold uppercase">
                          {forgotVerifiedAccount.role}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground flex items-center justify-between">
                        <span>Email: <span className="font-mono font-medium text-foreground">{forgotVerifiedAccount.maskedEmail}</span></span>
                        <button
                          type="button"
                          onClick={() => { setForgotStep(1); setForgotError(''); setForgotMessage(''); }}
                          className="text-[10px] text-brand-600 dark:text-brand-400 hover:underline cursor-pointer"
                        >
                          Change Account
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-surface-hover rounded-lg border border-surface-border">
                      <button
                        type="button"
                        onClick={() => {
                          setForgotRecoveryMethod('SECURITY_QUESTION');
                          setForgotError('');
                        }}
                        className={`py-2 px-2.5 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                          forgotRecoveryMethod === 'SECURITY_QUESTION'
                            ? 'bg-surface text-brand-600 dark:text-brand-400 border border-surface-border'
                            : 'text-muted-foreground hover:text-foreground border border-transparent'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{t("Priority 1: Security Q&A", activeLang)}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotRecoveryMethod('MAIL_OTP');
                          setForgotError('');
                          if (!forgotOtpSent) {
                            handleDispatchMailOtp();
                          }
                        }}
                        className={`py-2 px-2.5 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                          forgotRecoveryMethod === 'MAIL_OTP'
                            ? 'bg-surface text-brand-600 dark:text-brand-400 border border-surface-border'
                            : 'text-muted-foreground hover:text-foreground border border-transparent'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{t("Option 2: Mail OTP", activeLang)}</span>
                      </button>
                    </div>

                    {forgotRecoveryMethod === 'SECURITY_QUESTION' ? (
                      <form onSubmit={handleResetViaSecurityQuestion} className="space-y-3 pt-1">
                        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-[11px] space-y-1">
                          <div className="font-bold text-foreground flex items-center gap-1.5">
                            <HelpCircle className="w-3.5 h-3.5 text-[#b45309] dark:text-amber-400 shrink-0" />
                            <span>{t("Security Question Registered on Account:", activeLang)}</span>
                          </div>
                          <p className="font-semibold text-foreground text-xs">
                            "{forgotSecurityQuestion}"
                          </p>
                        </div>

                        <div className="space-y-1">
                          <label className="font-semibold text-foreground">
                            {t("Your Secret Answer", activeLang)} *
                          </label>
                          <input
                            type="text"
                            required
                            value={forgotSecurityAnswer}
                            onChange={(e) => setForgotSecurityAnswer(e.target.value)}
                            placeholder="Type your secret answer"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-background border border-surface-border text-foreground text-xs focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="font-semibold text-foreground">
                            {t("New Password (min 6 chars)", activeLang)} *
                          </label>
                          <div className="relative">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={6}
                              value={forgotNewPassword}
                              onChange={(e) => setForgotNewPassword(e.target.value)}
                              placeholder="••••••••"
                              className="w-full px-3.5 py-2.5 rounded-lg bg-background border border-surface-border text-foreground text-xs focus:outline-none focus:border-brand-600 dark:focus:border-brand-400 pr-10"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                            >
                              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="font-semibold text-foreground">
                            {t("Confirm New Password", activeLang)} *
                          </label>
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={forgotConfirmPassword}
                            onChange={(e) => setForgotConfirmPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-background border border-surface-border text-foreground text-xs focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={forgotLoading}
                          className="w-full py-2.5 rounded-lg text-white text-xs font-semibold bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer flex items-center justify-center gap-2"
                        >
                          {forgotLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                          <span>{t("Verify Answer & Reset Password Now", activeLang)}</span>
                        </button>

                        <div className="text-center pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setForgotRecoveryMethod('MAIL_OTP');
                              setForgotError('');
                              if (!forgotOtpSent) {
                                handleDispatchMailOtp();
                              }
                            }}
                            className="text-[11px] text-brand-600 dark:text-brand-400 hover:underline cursor-pointer font-medium"
                          >
                            {t("Don't remember answer? Switch to 6-Digit Mail OTP →", activeLang)}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="space-y-3 pt-1">
                        {!forgotOtpSent ? (
                          <div className="p-3 rounded-lg bg-surface-hover/60 border border-surface-border text-center space-y-3">
                            <Mail className="w-7 h-7 text-brand-600 dark:text-brand-400 mx-auto" />
                            <p className="text-xs text-muted-foreground">
                              {t("Dispatch a secure 6-digit verification code to", activeLang)}{' '}
                              <span className="font-semibold text-foreground font-mono">{forgotVerifiedAccount.maskedEmail}</span>{' '}
                              {t("to your registered email.", activeLang)}
                            </p>
                            <button
                              type="button"
                              disabled={forgotLoading}
                              onClick={handleDispatchMailOtp}
                              className="w-full py-2.5 rounded-lg text-white text-xs font-semibold bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer flex items-center justify-center gap-2"
                            >
                              {forgotLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                              <span>{t("Send 6-Digit Verification Code", activeLang)}</span>
                            </button>
                          </div>
                        ) : (
                          <form onSubmit={handleConfirmForgotReset} className="space-y-3">
                            <div className="p-2.5 rounded-lg bg-surface-hover/70 border border-surface-border text-[11px] text-foreground space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span>{t("OTP sent to:", activeLang)} <span className="font-mono font-semibold">{forgotMaskedDestination}</span></span>
                                <span className="font-mono text-[10px] text-[#b45309] dark:text-amber-400">10m valid</span>
                              </div>
                              {forgotDemoOtp && (
                                <div className="flex items-center justify-between pt-1 border-t border-surface-border">
                                  <span className="text-[10px] text-muted-foreground">Preview Demo Helper:</span>
                                  <button
                                    type="button"
                                    onClick={() => setForgotOtp(forgotDemoOtp)}
                                    className="px-2 py-0.5 rounded bg-brand-600 text-white font-mono text-[10px] font-semibold cursor-pointer"
                                  >
                                    Auto-Fill OTP ({forgotDemoOtp})
                                  </button>
                                </div>
                              )}
                            </div>

                            <div className="space-y-1">
                              <label className="font-semibold text-foreground">
                                {t("6-Digit Verification Code", activeLang)} *
                              </label>
                              <input
                                type="text"
                                required
                                maxLength={6}
                                value={forgotOtp}
                                onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ''))}
                                placeholder="123456"
                                className="w-full px-3.5 py-2.5 rounded-lg bg-background border border-surface-border text-foreground text-sm font-mono tracking-widest text-center focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="font-semibold text-foreground">
                                {t("New Password (min 6 chars)", activeLang)} *
                              </label>
                              <div className="relative">
                                <input
                                  type={showPassword ? 'text' : 'password'}
                                  required
                                  minLength={6}
                                  value={forgotNewPassword}
                                  onChange={(e) => setForgotNewPassword(e.target.value)}
                                  placeholder="••••••••"
                                  className="w-full px-3.5 py-2.5 rounded-lg bg-background border border-surface-border text-foreground text-xs focus:outline-none focus:border-brand-600 dark:focus:border-brand-400 pr-10"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowPassword(!showPassword)}
                                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                                >
                                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label className="font-semibold text-foreground">
                                {t("Confirm New Password", activeLang)} *
                              </label>
                              <input
                                type={showPassword ? 'text' : 'password'}
                                required
                                minLength={6}
                                value={forgotConfirmPassword}
                                onChange={(e) => setForgotConfirmPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full px-3.5 py-2.5 rounded-lg bg-background border border-surface-border text-foreground text-xs focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                              />
                            </div>

                            <button
                              type="submit"
                              disabled={forgotLoading}
                              className="w-full py-2.5 rounded-lg text-white text-xs font-semibold bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer flex items-center justify-center gap-2"
                            >
                              {forgotLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                              <span>{t("Verify OTP & Update Password", activeLang)}</span>
                            </button>

                            <div className="flex items-center justify-between text-[11px] pt-1">
                              <button
                                type="button"
                                onClick={handleDispatchMailOtp}
                                disabled={forgotLoading}
                                className="text-brand-600 dark:text-brand-400 hover:underline cursor-pointer font-medium"
                              >
                                {t("Resend OTP Code", activeLang)}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setForgotRecoveryMethod('SECURITY_QUESTION');
                                  setForgotError('');
                                }}
                                className="text-muted-foreground hover:text-foreground hover:underline cursor-pointer font-medium"
                              >
                                ← {t("Back to Security Question", activeLang)}
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {forgotStep === 3 && (
                  <div className="text-center py-4 space-y-3">
                    <div className="w-11 h-11 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
                      <Check className="w-5 h-5 stroke-[3]" />
                    </div>
                    <h4 className="font-bold text-foreground text-sm">
                      {t("Password Updated Successfully!", activeLang)}
                    </h4>
                    <p className="text-muted-foreground text-xs">
                      {t("Your new password is now active. Click below to sign in immediately.", activeLang)}
                    </p>
                    <button
                      type="button"
                      onClick={() => { setAuthMode('LOGIN'); setForgotStep(1); }}
                      className="w-full py-2.5 rounded-lg text-white text-xs font-semibold bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer"
                    >
                      {t("Continue to Sign In", activeLang)}
                    </button>
                  </div>
                )}
              </div>
            ) : authMode === 'BOOTSTRAP_ADMIN' ? (
              <form onSubmit={handleBootstrapAdminSubmit} className="space-y-3.5 text-xs">
                <div className="p-3 rounded-lg bg-surface-hover/70 border border-surface-border text-[11px] text-foreground leading-relaxed flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0 mt-0.5" />
                  <div>
                    <strong>{t("Initialize Administrator Account", activeLang)}</strong>
                    <p className="text-muted-foreground mt-0.5">
                      {t("Create the initial municipal administrator account for this deployment. This one-time setup locks automatically once completed.", activeLang)}
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-foreground font-semibold">{t("Full Name", activeLang)} *</label>
                  <input
                    type="text"
                    required
                    value={adminSetupName}
                    onChange={(e) => setAdminSetupName(e.target.value)}
                    placeholder="Municipal Commissioner"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-foreground font-semibold">{t("Admin Username", activeLang)} *</label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={adminSetupUsername}
                      onChange={(e) => setAdminSetupUsername(e.target.value)}
                      placeholder="admin"
                      className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-foreground font-semibold">{t("Official Email", activeLang)} *</label>
                    <input
                      type="email"
                      required
                      value={adminSetupEmail}
                      onChange={(e) => setAdminSetupEmail(e.target.value)}
                      placeholder="admin@yourcity.gov.in"
                      className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-foreground font-semibold">{t("Password (min 8 chars)", activeLang)} *</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={adminSetupPassword}
                      onChange={(e) => setAdminSetupPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-foreground font-semibold">{t("Confirm Password", activeLang)} *</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={adminSetupConfirm}
                      onChange={(e) => setAdminSetupConfirm(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  {authLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  <span>{t("Claim Admin Account & Sign In", activeLang)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setAuthMode('LOGIN'); setAuthError(''); }}
                  className="w-full text-center text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  ← {t("Back to Sign In", activeLang)}
                </button>
              </form>
            ) : authMode === 'LOGIN' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    {authRole === 'CITIZEN' 
                      ? t('Citizen Username, Mobile (+91), or Email', activeLang) 
                      : authRole === 'WORKER' 
                      ? t('Field Worker Employee ID or Username', activeLang) 
                      : t('Officer Username or Official ID', activeLang)}
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={
                      authRole === 'CITIZEN' 
                        ? t('Enter your registered username or email', activeLang) 
                        : authRole === 'WORKER' 
                        ? t('Enter your field staff username or email', activeLang) 
                        : t('Enter your official username or email', activeLang)
                    }
                    className="w-full px-3.5 py-2.5 rounded-lg bg-background border border-surface-border text-foreground text-xs placeholder-muted-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">{t("Password / Passphrase", activeLang)}</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-background border border-surface-border text-foreground text-xs placeholder-muted-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="pt-1 space-y-2.5">
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-2.5 rounded-lg text-white text-xs font-semibold bg-brand-600 hover:bg-brand-700 transition-colors cursor-pointer flex items-center justify-center gap-2"
                  >
                    {authLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
                    <span>
                      {authRole === 'CITIZEN' ? t('Sign In to Citizen Portal', activeLang) :
                       authRole === 'WORKER' ? t('Sign In to Field Ops Hub', activeLang) :
                       t('Sign In to Authority HQ', activeLang)}
                    </span>
                  </button>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground px-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('FORGOT_PASSWORD');
                        setForgotIdentifier(username || '');
                        setForgotError('');
                        setForgotMessage('');
                        setForgotStep(1);
                      }}
                      className="text-brand-600 dark:text-brand-400 hover:underline font-semibold cursor-pointer"
                    >
                      {t("Forgot password? Reset via OTP", activeLang)}
                    </button>

                    {authConfig.demoAuthEnabled && (
                      <button
                        type="button"
                        disabled={Boolean(instantLoadingRole)}
                        onClick={() => {
                          const targetPreset = authRole === 'CITIZEN' ? 'CITIZEN' : authRole === 'WORKER' ? 'WORKER' : 'ADMIN';
                          handleInstantDemoLogin(targetPreset);
                        }}
                        className="text-brand-600 dark:text-brand-400 hover:underline font-semibold cursor-pointer"
                      >
                        {t("Quick Demo Access →", activeLang)}
                      </button>
                    )}

                    {!authConfig.demoAuthEnabled && authRole === 'AUTHORITY' && authConfig.needsAdminSetup && (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('BOOTSTRAP_ADMIN');
                          setAuthError('');
                        }}
                        className="text-brand-600 dark:text-brand-400 hover:underline font-semibold cursor-pointer"
                      >
                        {t("First-Run Admin Setup →", activeLang)}
                      </button>
                    )}
                  </div>

                  {authConfig.demoAuthEnabled && (
                    <details className="rounded-lg bg-surface-hover/50 border border-surface-border">
                      <summary className="px-3 py-2 text-[11px] font-medium text-muted-foreground cursor-pointer select-none flex items-center justify-between list-none">
                        <span className="flex items-center gap-1.5">
                          <KeyRound className="w-3 h-3 text-brand-600 dark:text-brand-400" />
                          <span>Demo Role Switcher</span>
                        </span>
                        <span className="font-mono text-[10px] text-brand-600 dark:text-brand-400">1-Tap</span>
                      </summary>
                      <div className="px-3 pb-2.5 pt-2 border-t border-surface-border flex flex-wrap gap-1.5">
                        {DEMO_ROLE_PRESETS.filter(acc => acc.portalTab === authRole).map((acc) => (
                          <button
                            key={acc.roleKey}
                            type="button"
                            disabled={Boolean(instantLoadingRole)}
                            onClick={() => handleInstantDemoLogin(acc.roleKey)}
                            className="px-2.5 py-1 rounded-md bg-surface hover:bg-brand-50 dark:hover:bg-brand-100 border border-surface-border hover:border-brand-300 text-[11px] font-medium text-foreground transition-colors cursor-pointer"
                          >
                            {acc.label}
                          </button>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              </form>
            ) : (
              /* REGISTRATION FORM */
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5 text-xs">
                <div className="space-y-1">
                  <label className="text-foreground font-semibold">{t("Full Name", activeLang)} *</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-foreground font-semibold">{t("Email", activeLang)} *</label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="aarav@example.com"
                      className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-foreground font-semibold">{t("Mobile", activeLang)} *</label>
                    <input
                      type="tel"
                      required
                      value={regMobile}
                      onChange={(e) => setRegMobile(e.target.value)}
                      placeholder="9876543210"
                      className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-foreground font-semibold text-xs">{t("Username", activeLang)} *</label>
                  <input
                    type="text"
                    required
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value)}
                    placeholder="aarav.sharma"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400 text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-foreground font-semibold text-xs">{t("Password", activeLang)} *</label>
                      {regPassword.length > 0 && (
                        <span className={`text-[10px] font-mono font-semibold ${regPassword.length >= 6 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#b45309]'}`}>
                          {regPassword.length >= 6 ? 'Valid' : 'Min 6 chars'}
                        </span>
                      )}
                    </div>
                    <input
                      type="password"
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-foreground font-semibold text-xs">{t("Confirm Password", activeLang)} *</label>
                      {regConfirmPassword.length > 0 && (
                        <span className={`text-[10px] font-mono font-semibold ${regPassword === regConfirmPassword ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#b91c1c]'}`}>
                          {regPassword === regConfirmPassword ? 'Matches' : 'Mismatch'}
                        </span>
                      )}
                    </div>
                    <input
                      type="password"
                      required
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className={`w-full px-3 py-2 rounded-lg bg-background border text-foreground focus:outline-none text-xs transition-colors ${
                        regConfirmPassword.length > 0
                          ? regPassword === regConfirmPassword
                            ? 'border-emerald-600'
                            : 'border-[#b91c1c]'
                          : 'border-surface-border focus:border-brand-600 dark:focus:border-brand-400'
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-foreground font-semibold">{t("Pincode (Mumbai)", activeLang)} *</label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={regPincode}
                      onChange={(e) => setRegPincode(e.target.value)}
                      placeholder="400058"
                      className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-foreground font-semibold">{t("Auto-Ward", activeLang)}</label>
                    <input
                      type="text"
                      readOnly
                      value={regWard}
                      className="w-full px-3 py-2 rounded-lg bg-surface-hover border border-surface-border text-muted-foreground"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-surface-border">
                  <div className="flex items-center gap-1.5 text-foreground font-semibold text-xs">
                    <ShieldCheck className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                    <span>{t("Security Question (For Instant Password Recovery)", activeLang)} *</span>
                  </div>
                  <select
                    value={regSecurityQuestion}
                    onChange={(e) => setRegSecurityQuestion(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400 text-xs"
                  >
                    {SECURITY_QUESTIONS.map((q, idx) => (
                      <option key={idx} value={q}>{q}</option>
                    ))}
                    <option value="custom">Custom Security Question...</option>
                  </select>
                  {regSecurityQuestion === 'custom' && (
                    <input
                      type="text"
                      required
                      placeholder="Type your custom security question"
                      onChange={(e) => setRegSecurityQuestion(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400 text-xs"
                    />
                  )}
                  <input
                    type="text"
                    required
                    value={regSecurityAnswer}
                    onChange={(e) => setRegSecurityAnswer(e.target.value)}
                    placeholder="Your Secret Answer (keep this safe for account recovery)"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-surface-border text-foreground focus:outline-none focus:border-brand-600 dark:focus:border-brand-400 text-xs"
                  />
                </div>

                <div className="pt-2">
                  <label className="flex items-start gap-2.5 text-[11px] text-muted-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={termsAgreed}
                      onChange={(e) => setTermsAgreed(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-surface-border accent-brand-600 cursor-pointer"
                    />
                    <span>
                      {t("I agree to the", activeLang)}{' '}
                      <button
                        type="button"
                        onClick={(e) => { e.preventDefault(); setIsTermsModalOpen(true); }}
                        className="text-brand-600 dark:text-brand-400 hover:underline font-semibold cursor-pointer"
                      >
                        {t("Citizen Redressal Charter & DPDP Act 2023 Consent", activeLang)}
                      </button>
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 mt-2"
                >
                  {authLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
                  <span>{t("Create Account & Enter", activeLang)}</span>
                </button>
              </form>
            )}

          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* QUICK TRACK RESULT MODAL */}
      {/* ============================================================= */}
      {isTrackModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div className="w-full max-w-lg bg-surface border border-surface-border rounded-xl p-6 shadow-xl space-y-4">
            
            <div className="flex items-center justify-between border-b border-surface-border pb-3">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                <h3 className="text-sm font-bold text-foreground font-mono">
                  {t("Grievance Status", activeLang)}: {trackSearchQuery}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsTrackModalOpen(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {trackingLoading ? (
              <div className="py-8 flex flex-col items-center justify-center gap-3 text-muted-foreground">
                <RefreshCw className="w-6 h-6 animate-spin text-brand-600 dark:text-brand-400" />
                <span className="text-xs">{t("Checking complaint status...", activeLang)}</span>
              </div>
            ) : trackError ? (
              <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/25 text-[#b91c1c] dark:text-red-300 text-xs">
                {trackError}
              </div>
            ) : trackedGrievance ? (
              <div className="space-y-4 text-xs">
                <div className="p-3.5 rounded-lg bg-surface-hover/60 border border-surface-border space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t("Status", activeLang)}</span>
                    <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-semibold uppercase ${
                      trackedGrievance.status === 'RESOLVED'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-[#b45309]/15 text-[#b45309] dark:text-amber-300'
                    }`}>
                      {t(trackedGrievance.status.replace(/_/g, ' '), activeLang)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t("Category", activeLang)}</span>
                    <span className="font-semibold text-foreground">{t(trackedGrievance.category.replace(/_/g, ' '), activeLang)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t("Location", activeLang)}</span>
                    <span className="text-foreground">{trackedGrievance.location?.ward || 'Mumbai'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">{t("Assigned Department", activeLang)}</span>
                    <span className="text-brand-600 dark:text-brand-400 font-semibold">{trackedGrievance.assignedDepartment || 'Municipal Operations'}</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-surface-hover/40 border border-surface-border text-muted-foreground text-[11px] flex items-center justify-between">
                  <span>{t("Statutory SLA Window:", activeLang)}</span>
                  <span className="font-mono font-bold text-foreground tabular-nums">{trackedGrievance.sla?.remainingHours ?? 24} {t("Hours Remaining", activeLang)}</span>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setWhatsAppModalData({
                        trackingCode: trackedGrievance.trackingCode,
                        citizenName: trackedGrievance.citizenName,
                        categoryName: trackedGrievance.category,
                        slaHours: trackedGrievance.sla?.allowedHours || 24,
                      });
                      setIsWhatsAppModalOpen(true);
                    }}
                    className="w-full py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{t("Receive WhatsApp Updates for this Ticket", activeLang)}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsTrackModalOpen(false);
                      openAuth('LOGIN', 'CITIZEN');
                    }}
                    className="w-full py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>{t("Sign In to Citizen Portal for Follow-up", activeLang)}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : null}

          </div>
        </div>
      )}

      {/* Statutory Terms Modal */}
      <CitizenTermsAndConditionsModal
        isOpen={isTermsModalOpen}
        onClose={() => setIsTermsModalOpen(false)}
        onAgree={(data) => {
          setTermsAgreed(true);
          setTermsAgreementData(data);
          setIsTermsModalOpen(false);
        }}
      />

      {/* WhatsApp Milestone Alert Showcase Modal */}
      {isWhatsAppModalOpen && (
        <WhatsAppAlertModal
          isOpen={isWhatsAppModalOpen}
          onClose={() => setIsWhatsAppModalOpen(false)}
          trackingCode={whatsAppModalData.trackingCode}
          citizenName={whatsAppModalData.citizenName}
          categoryName={whatsAppModalData.categoryName}
          slaHours={whatsAppModalData.slaHours}
          language={activeLang}
        />
      )}

      {/* Citizen Operations Manual & Feature Guide Modal */}
      <UserManualModal
        isOpen={isUserManualOpen}
        onClose={() => setIsUserManualOpen(false)}
      />

    </div>
  );
};
