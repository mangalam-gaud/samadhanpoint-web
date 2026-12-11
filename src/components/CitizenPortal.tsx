import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  PlusCircle, Search, Mic, MicOff, MapPin, CheckCircle2, Clock, 
  AlertTriangle, ArrowRight, ArrowLeft, ShieldAlert, ImageIcon, Camera, 
  FileText, Check, ShieldCheck, X, RefreshCw, Star, 
  Filter, Building2, HelpCircle, Phone, Tag, Calendar,
  Navigation, Crosshair, ExternalLink, Globe, Compass, CheckSquare, Square, ChevronDown,
  WifiOff, Wifi, CloudUpload, HardDrive, MessageSquare,
  Construction, Droplets, Trash2, Lightbulb, HeartPulse, Waves, Bus, ScanEye
} from 'lucide-react';
import { Grievance, UserSession, CategoryType, UrgencyLevel, MediaAttachment, LanguageCode } from '../types';
import { csrfFetch, safeResponseJson } from '../lib/csrf';
import { MediaUploader } from './MediaUploader';
import { FeedbackRatingForm } from './FeedbackRatingForm';
import { lookupPincode, MUNICIPAL_WARDS, BMC_DEPARTMENTS } from '../utils/pincodeLookup';
import { useGrievanceClassifier } from '../hooks/useGrievanceClassifier';
import { saveOfflineComplaint, getPendingOfflineComplaints, syncPendingComplaints, OfflineGrievancePayload } from '../utils/offlineQueue';
import { useLanguage } from '../context/LanguageContext';
import { GrievanceLanguageView } from './GrievanceLanguageView';
import { SpeechComplaintInput, NlpRefinedResult } from './SpeechComplaintInput';
import { LocationMinimap, ResolvedLocationPayload } from './LocationMinimap';
import { findCoordinatesForWard } from '../utils/mumbaiWardsGeo';
import { getGrievanceText } from '../utils/grievanceTranslator';
import { WhatsAppAlertModal } from './WhatsAppAlertModal';
import { SpeakButton } from './SpeakButton';

interface CitizenPortalProps {
  userSession: UserSession;
  grievances: Grievance[];
  refreshGrievances: () => void;
  lang: LanguageCode;
  initialSubTab?: 'NEW_COMPLAINT' | 'PUBLIC_LIST' | 'TRACK_STATUS' | string;
  onChangeSubTab?: (tab: 'NEW_COMPLAINT' | 'PUBLIC_LIST' | 'TRACK_STATUS') => void;
  initialDraft?: {
    category?: CategoryType;
    title?: string;
    text?: string;
    ward?: string;
    suggestedWard?: string;
    urgency?: UrgencyLevel;
    streetAddress?: string;
    landmark?: string;
    pincode?: string;
    isEmergency?: boolean;
  } | null;
  onDraftUsed?: () => void;
}

const CATEGORIES: { id: CategoryType; label: string; icon: React.ElementType; dept: string }[] = [
  { id: 'ROADS_POTHOLES', label: 'Roads & Potholes', icon: Construction, dept: 'Roads & Potholes Engineering' },
  { id: 'WATER_SUPPLY', label: 'Water Supply & Pipelines', icon: Droplets, dept: 'Water Supply & Sewerage (Hydraulic)' },
  { id: 'WASTE_MANAGEMENT', label: 'Solid Waste & Garbage', icon: Trash2, dept: 'Solid Waste Management (SWM)' },
  { id: 'ELECTRICITY_STREETLIGHTS', label: 'Streetlights & Electrical', icon: Lightbulb, dept: 'Street Lighting & Electrical' },
  { id: 'PUBLIC_HEALTH', label: 'Public Health & Sanitation', icon: HeartPulse, dept: 'Public Health & Sanitation' },
  { id: 'URBAN_SANITATION', label: 'Drainage & Storm Drains', icon: Waves, dept: 'Storm Water Drains (SWD)' },
  { id: 'PUBLIC_TRANSPORT', label: 'Public Transport & Traffic', icon: Bus, dept: 'Public Transport & Traffic Infrastructure' },
  { id: 'OTHER', label: 'Other', icon: FileText, dept: 'General Municipal Administration' },
];

export const CitizenPortal: React.FC<CitizenPortalProps> = ({ 
  userSession, 
  grievances, 
  refreshGrievances, 
  lang,
  initialSubTab = 'NEW_COMPLAINT',
  onChangeSubTab,
  initialDraft,
  onDraftUsed
}) => {
  const { 
    language: contextLang, 
    t, 
    getStatusLabel, 
    getCategoryLabel, 
    translateApiDepartment, 
    translateApiWard, 
    translateApiMessage 
  } = useLanguage();
  const activeLang = lang || contextLang;

  const getNormalizedTab = (tab: string | undefined): 'NEW_COMPLAINT' | 'PUBLIC_LIST' | 'TRACK_STATUS' => {
    if (tab === 'PUBLIC_LIST' || tab === 'MY_COMPLAINTS') return 'PUBLIC_LIST';
    if (tab === 'TRACK_STATUS' || tab === 'TRACK') return 'TRACK_STATUS';
    return 'NEW_COMPLAINT';
  };

  const [activeTab, setActiveTab] = useState<'NEW_COMPLAINT' | 'PUBLIC_LIST' | 'TRACK_STATUS'>(getNormalizedTab(initialSubTab));

  useEffect(() => {
    if (initialSubTab) {
      setActiveTab(getNormalizedTab(initialSubTab));
    }
  }, [initialSubTab]);

  const handleSelectTab = (tab: 'NEW_COMPLAINT' | 'PUBLIC_LIST' | 'TRACK_STATUS') => {
    setActiveTab(tab);
    if (onChangeSubTab) {
      onChangeSubTab(tab);
    }
  };

  // Form Fields - Initialized with logged in user data or clean empty slate
  const [citizenName, setCitizenName] = useState(userSession?.name || '');
  const [contactEmail, setContactEmail] = useState(userSession?.email || userSession?.phoneOrEmail || '');
  const [contactMobile, setContactMobile] = useState(userSession?.mobileNumber || userSession?.mobile || '');
  const [roomNo, setRoomNo] = useState(userSession?.address?.roomNo || '');
  const [streetAddress, setStreetAddress] = useState(userSession?.address?.streetName || '');
  const [landmark, setLandmark] = useState(userSession?.address?.landmark || '');
  const [pincode, setPincode] = useState(userSession?.pincode || userSession?.address?.pincode || '');
  const [ward, setWard] = useState(userSession?.wardJurisdiction || userSession?.address?.municipalWard || '');
  const [locality, setLocality] = useState(userSession?.address?.areaLocality || '');
  
  // Geolocation & Location Confirmation State
  const [coords, setCoords] = useState<[number, number] | null>(null);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [geoTimestamp, setGeoTimestamp] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [geoSuccess, setGeoSuccess] = useState<boolean>(false);
  const [locationMatchMode, setLocationMatchMode] = useState<'ON_SITE_GPS' | 'VERIFIED_SITE_ADDRESS'>('ON_SITE_GPS');
  const [locationConfirmed, setLocationConfirmed] = useState<boolean>(false);
  const [locationConfirmAttempted, setLocationConfirmAttempted] = useState<boolean>(false);

  const [category, setCategory] = useState<CategoryType>('ROADS_POTHOLES');
  const [otherCategoryDetail, setOtherCategoryDetail] = useState<string>('');
  const [urgency, setUrgency] = useState<UrgencyLevel>('MEDIUM');
  const [urgencyOverridden, setUrgencyOverridden] = useState<boolean>(false);
  const [isEmergency, setIsEmergency] = useState<boolean>(false);
  const [text, setText] = useState('');
  const [refinedMeta, setRefinedMeta] = useState<{
    canonicalEnglish?: string;
    detectedLanguage?: LanguageCode;
  } | null>(null);
  const [attachments, setAttachments] = useState<MediaAttachment[]>([]);

  // Gemini 4 Multimodal Vision Photo Inspection State
  const [visionInspecting, setVisionInspecting] = useState<boolean>(false);
  const [visionError, setVisionError] = useState<string | null>(null);
  const [visionApplied, setVisionApplied] = useState<boolean>(false);
  const [visionResult, setVisionResult] = useState<{
    category: CategoryType;
    urgency: UrgencyLevel;
    detectedIssue: string;
    recommendedDepartment: string;
    slaHours: number;
    safetyHazard: boolean;
    hazardNote: string;
    confidence: number;
    modelUsed?: string;
  } | null>(null);
  
  // Streamlined 3-Step Wizard State & Cooldowns
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [showAllCategories, setShowAllCategories] = useState<boolean>(false);
  const [rateLimitCooldown, setRateLimitCooldown] = useState<number>(0);

  const firstImageAttachment = useMemo(
    () => attachments.find((a) => a.type === 'IMAGE') || null,
    [attachments]
  );

  // Reset vision inspection state if uploaded image changes or is removed
  useEffect(() => {
    if (!firstImageAttachment) {
      setVisionResult(null);
      setVisionError(null);
      setVisionApplied(false);
    }
  }, [firstImageAttachment?.id]);

  const handleInspectPhotoWithVision = async () => {
    if (!firstImageAttachment) return;
    setVisionInspecting(true);
    setVisionError(null);
    setVisionApplied(false);
    try {
      const payloadData = firstImageAttachment.dataUrl || firstImageAttachment.url;
      const res = await csrfFetch('/api/ai/analyze-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: payloadData,
          notes: text.trim().slice(0, 300),
        }),
      });
      const data = await safeResponseJson(res, { autoTranslate: false });
      if (!res.ok || !data?.success || !data.analysis) {
        setVisionError(
          data?.error || t('Could not read details from this photo. You can type directly.', activeLang)
        );
        return;
      }
      const findings = data.analysis;
      if (findings.isCivicIssue === false) {
        setVisionResult(null);
        setVisionApplied(false);
        setVisionError(
          findings.rejectionReason ||
            t('Please upload a clear photo showing the civic or neighborhood issue.', activeLang)
        );
        return;
      }
      setVisionResult({
        ...findings,
        modelUsed: data.modelUsed,
      });
      // Silently apply category, urgency, and description without exposing AI diagnostics
      if (findings.category) setCategory(findings.category);
      if (findings.urgency) {
        setUrgency(findings.urgency);
        setUrgencyOverridden(true);
        setIsEmergency(findings.urgency === 'CRITICAL');
      }
      if (!text.trim() && findings.detectedIssue) {
        setText(findings.detectedIssue);
      }
      setVisionApplied(true);
    } catch {
      setVisionError(t('Could not read details from this photo. You can type directly.', activeLang));
    } finally {
      setVisionInspecting(false);
    }
  };

  // Populate form fields if initialDraft was supplied (e.g. from Live Voice Guide or Civic Guide)
  useEffect(() => {
    if (initialDraft) {
      if (initialDraft.text) setText(initialDraft.text);
      if (initialDraft.category) setCategory(initialDraft.category);
      if (initialDraft.ward || initialDraft.suggestedWard) {
        setWard(initialDraft.ward || initialDraft.suggestedWard || '');
      }
      if (initialDraft.streetAddress) setStreetAddress(initialDraft.streetAddress);
      if (initialDraft.landmark) setLandmark(initialDraft.landmark);
      if (initialDraft.pincode) setPincode(initialDraft.pincode);
      if (typeof initialDraft.isEmergency === 'boolean') setIsEmergency(initialDraft.isEmergency);
      if (initialDraft.urgency) {
        setUrgency(initialDraft.urgency);
        setUrgencyOverridden(true);
        if (initialDraft.urgency === 'CRITICAL') setIsEmergency(true);
      }
      setActiveTab('NEW_COMPLAINT');
      setWizardStep(1);
      if (onDraftUsed) onDraftUsed();
    }
  }, [initialDraft]);

  // Rate-limit countdown timer effect
  useEffect(() => {
    if (rateLimitCooldown <= 0) return;
    const timer = setInterval(() => {
      setRateLimitCooldown(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [rateLimitCooldown]);
  
  // Real-time AI NLU Classification Hook
  const {
    isClassifying,
    suggestedCategory,
    categoryConfidence,
    suggestedDepartment,
    suggestedUrgency,
    analysisResult,
  } = useGrievanceClassifier({
    text,
    ward,
    grievances,
    debounceMs: 400,
    minTextLength: 6,
  });

  // Automatically update Urgency and Priority based on AI NLU classification
  useEffect(() => {
    if (suggestedUrgency && !urgencyOverridden) {
      setUrgency(suggestedUrgency);
      if (suggestedUrgency === 'CRITICAL') {
        setIsEmergency(true);
      } else {
        setIsEmergency(false);
      }
    }
  }, [suggestedUrgency, urgencyOverridden]);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<any | null>(null);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [isOfflineQueued, setIsOfflineQueued] = useState<boolean>(false);
  const [pendingOfflineItems, setPendingOfflineItems] = useState<OfflineGrievancePayload[]>([]);
  const [isSyncingOffline, setIsSyncingOffline] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);

  // Monitor online / offline state and pending IndexedDB queue
  const refreshPendingOfflineQueue = async () => {
    try {
      const items = await getPendingOfflineComplaints();
      setPendingOfflineItems(items);
    } catch (e) {
      console.warn('Could not read offline complaints:', e);
    }
  };

  const handleSyncNow = async () => {
    if (!navigator.onLine || isSyncingOffline) return;
    setIsSyncingOffline(true);
    try {
      const { syncedCount, syncedRecords } = await syncPendingComplaints((syncedItem, serverGrievance) => {
        // If current viewing screen was the offline complaint, update it with server sequence
        if (successResult && successResult.isOfflineQueued && successResult.tempId === syncedItem.id) {
          setSuccessResult(serverGrievance);
          setIsOfflineQueued(false);
        }
      });
      if (syncedCount > 0) {
        refreshGrievances();
        await refreshPendingOfflineQueue();
      }
    } catch (e) {
      console.error('Offline sync failed:', e);
    } finally {
      setIsSyncingOffline(false);
    }
  };

  useEffect(() => {
    refreshPendingOfflineQueue();

    const handleOnlineEvent = () => {
      setIsOnline(true);
      // Auto-trigger sync when connectivity is restored
      handleSyncNow();
    };

    const handleOfflineEvent = () => {
      setIsOnline(false);
    };

    const handleQueueUpdated = () => {
      refreshPendingOfflineQueue();
    };

    const handleSyncedEvent = () => {
      refreshPendingOfflineQueue();
      refreshGrievances();
    };

    window.addEventListener('online', handleOnlineEvent);
    window.addEventListener('offline', handleOfflineEvent);
    window.addEventListener('offline-queue-updated', handleQueueUpdated);
    window.addEventListener('offline-tickets-synced', handleSyncedEvent);
    window.addEventListener('grievances-synced', handleSyncedEvent);

    return () => {
      window.removeEventListener('online', handleOnlineEvent);
      window.removeEventListener('offline', handleOfflineEvent);
      window.removeEventListener('offline-queue-updated', handleQueueUpdated);
      window.removeEventListener('offline-tickets-synced', handleSyncedEvent);
      window.removeEventListener('grievances-synced', handleSyncedEvent);
    };
  }, []);

  // Tracking tab state
  const [searchTrackingCode, setSearchTrackingCode] = useState('');
  const [trackedGrievance, setTrackedGrievance] = useState<Grievance | null>(null);
  const [trackSearched, setTrackSearched] = useState(false);

  // Filter state for my complaints
  const [listCategory, setListCategory] = useState<string>('ALL');
  const [listStatus, setListStatus] = useState<string>('ALL');
  const [listSearch, setListSearch] = useState('');
  const [ratingModalGrievance, setRatingModalGrievance] = useState<Grievance | null>(null);

  // Pincode auto-lookup
  useEffect(() => {
    if (pincode && pincode.length === 6 && /^\d+$/.test(pincode)) {
      lookupPincode(pincode).then(res => {
        if (res && res.success) {
          if (res.municipalWard) setWard(res.municipalWard);
          if (res.locality) setLocality(res.locality);
        }
      });
    }
  }, [pincode]);

  const handleMinimapLocationSelect = (loc: ResolvedLocationPayload) => {
    setCoords([loc.lat, loc.lng]);
    setGpsAccuracy(loc.accuracy ?? null);
    setGeoTimestamp(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    setGeoSuccess(true);
    setGeoError(null);
    setLocationMatchMode(loc.source === 'GPS' ? 'ON_SITE_GPS' : 'VERIFIED_SITE_ADDRESS');
    setLocationConfirmed(true);

    if (loc.ward) setWard(loc.ward);
    if (loc.pincode) setPincode(loc.pincode);
    if (loc.locality) setLocality(loc.locality);
    if (loc.streetAddress) setStreetAddress(loc.streetAddress);
    if (loc.landmark) setLandmark(loc.landmark);
  };

  const handleNlpRefineApplied = (res: NlpRefinedResult) => {
    setRefinedMeta({
      canonicalEnglish: res.canonicalEnglish,
      detectedLanguage: res.detectedLanguage,
    });
    if (res.suggestedCategory) {
      setCategory(res.suggestedCategory);
    }
    if (res.suggestedUrgency && !urgencyOverridden) {
      setUrgency(res.suggestedUrgency);
      setIsEmergency(res.suggestedUrgency === 'CRITICAL');
    }
    if (res.extractedLandmark && !streetAddress.trim()) {
      setStreetAddress(res.extractedLandmark);
      if (!landmark.trim()) setLandmark(res.extractedLandmark);
    }
  };

  const clearLocation = () => {
    setCoords(null);
    setGpsAccuracy(null);
    setGeoTimestamp(null);
    setGeoSuccess(false);
    setGeoError(null);
  };

  const handleComplaintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setLocationConfirmAttempted(true);

    if (!text.trim()) {
      setSubmitError('Please enter a description of your civic grievance.');
      return;
    }

    // LOCATION CONFIRMATION REQUIREMENT CHECK
    if (!locationConfirmed) {
      setSubmitError('Location Confirmation Required: You must verify that your location details match the physical incident site to ensure field worker dispatch accuracy.');
      // Scroll to location confirmation if needed
      const locElement = document.getElementById('location-confirmation-box');
      if (locElement) {
        locElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setIsSubmitting(true);

    const rawEmailOrPhone = (contactEmail.trim() || userSession?.email || userSession?.phoneOrEmail || '').trim();
    const isEmail = rawEmailOrPhone.includes('@');
    const finalEmail = isEmail ? rawEmailOrPhone : (userSession?.email || 'citizen@mumbai.gov.in');
    const finalMobile = contactMobile.trim() || (!isEmail ? rawEmailOrPhone : (userSession?.mobileNumber || userSession?.mobile || ''));

    const payload = {
      citizenName: citizenName.trim() || userSession?.name || 'Aarav Sharma',
      contactEmail: finalEmail,
      contactMobile: finalMobile,
      originalText: text.trim(),
      category,
      otherCategoryDetail: category === 'OTHER' ? otherCategoryDetail.trim() : undefined,
      urgency: isEmergency ? 'CRITICAL' : urgency,
      priority: isEmergency ? 'CRITICAL' : urgency,
      isEmergency,
      ward: ward || 'Ward K-West (Andheri West)',
      city: 'Mumbai',
      pincode: pincode.trim(),
      streetAddress: streetAddress.trim(),
      roomNo: roomNo.trim(),
      landmark: landmark.trim(),
      locality: locality.trim(),
      coordinates: coords || undefined,
      gpsAccuracyMeters: gpsAccuracy || undefined,
      locationConfirmed: true,
      locationMatchMode,
      geoTimestamp: geoTimestamp || undefined,
      attachments,
      analysis: {
        ...(analysisResult || {}),
        ...(refinedMeta?.canonicalEnglish ? { englishTranslation: refinedMeta.canonicalEnglish } : {}),
        detectedLanguage: refinedMeta?.detectedLanguage || analysisResult?.detectedLanguage || activeLang,
      },
    };

    // OFFLINE CHECK: If user is offline, save to local IndexedDB queue
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      try {
        const queuedItem = await saveOfflineComplaint(payload);
        setIsOfflineQueued(true);
        setSuccessResult({
          isOfflineQueued: true,
          tempId: queuedItem.id,
          citizenName: queuedItem.citizenName,
          category: queuedItem.category,
          ward: queuedItem.ward,
          originalText: queuedItem.originalText,
          status: 'PENDING_OFFLINE_SYNC',
          createdAt: queuedItem.createdAt,
          message: 'Saved in offline storage queue. Official tracking code & SLA calculations will be securely generated in sequence as soon as connection is restored.',
        });
        await refreshPendingOfflineQueue();
        setText('');
        setRefinedMeta(null);
        setOtherCategoryDetail('');
        setUrgencyOverridden(false);
        setAttachments([]);
        clearLocation();
        setLocationConfirmed(false);
        setLocationConfirmAttempted(false);
      } catch (offlineErr: any) {
        setSubmitError(t('Failed to save complaint locally in offline queue.', activeLang));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    try {
      if (rateLimitCooldown > 0) {
        setSubmitError(`${t('Please wait before submitting again.', activeLang)} (${rateLimitCooldown}s)`);
        setIsSubmitting(false);
        return;
      }

      const res = await csrfFetch('/api/grievances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.status === 429) {
        const retryHeader = res.headers?.get?.('retry-after');
        const seconds = parseInt(retryHeader || '45', 10) || 45;
        setRateLimitCooldown(seconds);
        setSubmitError(`${t('Please wait before submitting again.', activeLang)} (${seconds}s)`);
        setIsSubmitting(false);
        return;
      }

      const data = await safeResponseJson(res);

      if (res.ok && data?.success) {
        setIsOfflineQueued(false);
        setSuccessResult(data.data);
        setWizardStep(1);
        setText('');
        setRefinedMeta(null);
        setOtherCategoryDetail('');
        setUrgencyOverridden(false);
        setAttachments([]);
        clearLocation();
        setLocationConfirmed(false);
        setLocationConfirmAttempted(false);
        refreshGrievances();
        refreshPendingOfflineQueue();
      } else {
        setSubmitError(data?.error || t('Failed to submit grievance. Please try again.', activeLang));
      }
    } catch (err: any) {
      console.warn('Network submission failed, fallback to offline queue:', err);
      try {
        const queuedItem = await saveOfflineComplaint(payload);
        setIsOfflineQueued(true);
        setSuccessResult({
          isOfflineQueued: true,
          tempId: queuedItem.id,
          citizenName: queuedItem.citizenName,
          category: queuedItem.category,
          ward: queuedItem.ward,
          originalText: queuedItem.originalText,
          status: 'PENDING_OFFLINE_SYNC',
          createdAt: queuedItem.createdAt,
          message: t('Will submit automatically once online.', activeLang),
        });
        await refreshPendingOfflineQueue();
        setText('');
        setRefinedMeta(null);
        setOtherCategoryDetail('');
        setUrgencyOverridden(false);
        setAttachments([]);
        clearLocation();
        setLocationConfirmed(false);
        setLocationConfirmAttempted(false);
      } catch (queueErr) {
        setSubmitError(err?.message || t('Network error and failed to queue offline.', activeLang));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter user's complaints (safely preserves server-scoped list if already personal)
  const myGrievances = useMemo(() => {
    if (!userSession) return grievances;
    const sessionEmail = (userSession.email || userSession.phoneOrEmail || '').toLowerCase();
    const sessionAltEmail = (userSession.phoneOrEmail || '').toLowerCase();
    const sessionId = (userSession.id || '').toLowerCase();
    const sessionName = (userSession.name || '').toLowerCase();

    const matched = grievances.filter(g => {
      const gEmail = (g.contactEmail || '').toLowerCase();
      const gUserId = (g.userId || '').toLowerCase();
      const gName = (g.citizenName || '').toLowerCase();

      return (
        (sessionId && gUserId === sessionId) ||
        (sessionEmail && (gEmail === sessionEmail || gEmail.includes(sessionEmail))) ||
        (sessionAltEmail && (gEmail === sessionAltEmail || gEmail.includes(sessionAltEmail))) ||
        (sessionName && gName.includes(sessionName))
      );
    });

    return matched.length > 0 ? matched : grievances;
  }, [grievances, userSession]);

  const filteredMyGrievances = myGrievances.filter(g => {
    const matchesSearch = !listSearch || 
      g.trackingCode.toLowerCase().includes(listSearch.toLowerCase()) ||
      g.originalText.toLowerCase().includes(listSearch.toLowerCase()) ||
      (g.englishTranslation && g.englishTranslation.toLowerCase().includes(listSearch.toLowerCase()));
    const matchesCat = listCategory === 'ALL' || g.category === listCategory;
    const matchesStat = listStatus === 'ALL' || g.status === listStatus;
    return matchesSearch && matchesCat && matchesStat;
  });

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = searchTrackingCode.trim().toUpperCase();
    if (!code) return;
    
    setTrackSearched(true);
    const found = grievances.find(g => g.trackingCode.toUpperCase() === code || g.id === code);
    setTrackedGrievance(found || null);
  };

  return (
    <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 animate-fade-in text-foreground">
      
      {/* Header Section — Apple & Aesop Editorial */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pb-5 border-b border-surface-border">
        <div className="flex items-center gap-2.5">
          <h1 className="font-editorial text-4xl sm:text-5xl font-normal tracking-tight text-foreground leading-none">
            {t("Citizen Portal", activeLang)}
          </h1>
          <SpeakButton
            size="md"
            text={`${t("Citizen Portal", activeLang)}. File a new complaint, view your complaints, or track progress.`}
            label="Listen to Citizen Portal overview"
          />
        </div>

        {/* Hairline Underline Tab Navigation (Desktop; Mobile uses CitizenBottomNav) */}
        <div className="hidden lg:flex items-center gap-7 -mb-[21px]">
          <button
            onClick={() => { handleSelectTab('NEW_COMPLAINT'); setSuccessResult(null); }}
            className={`pb-4 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap border-b-2 ${
              activeTab === 'NEW_COMPLAINT'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {t("File Complaint", activeLang)}
          </button>

          <button
            onClick={() => handleSelectTab('PUBLIC_LIST')}
            className={`pb-4 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap border-b-2 flex items-center gap-1.5 ${
              activeTab === 'PUBLIC_LIST'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <span>{t("My Complaints", activeLang)}</span>
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              {myGrievances.length}
            </span>
          </button>

          <button
            onClick={() => handleSelectTab('TRACK_STATUS')}
            className={`pb-4 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap border-b-2 ${
              activeTab === 'TRACK_STATUS'
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {t("Track Status", activeLang)}
          </button>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* TAB 1: FILE NEW COMPLAINT */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'NEW_COMPLAINT' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-up">
          
          <div className="lg:col-span-8">
            {/* Offline Status & Pending Queue Header Banner */}
            {pendingOfflineItems.length > 0 && (
              <div className="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-in shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                    <CloudUpload className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold flex items-center gap-1.5">
                      <span>{t("Offline Grievance Queue", activeLang)} ({pendingOfflineItems.length} {t("Pending", activeLang)})</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300">
                        {t("Saved on Device", activeLang)}
                      </span>
                    </h4>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSyncNow}
                  disabled={!isOnline || isSyncingOffline}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs transition-all ${
                    isOnline
                      ? 'bg-amber-600 hover:bg-amber-500 text-white'
                      : 'bg-muted text-muted-foreground opacity-60 cursor-not-allowed'
                  }`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingOffline ? 'animate-spin' : ''}`} />
                  <span>{isSyncingOffline ? t('Syncing...', activeLang) : isOnline ? t('Sync Queue Now', activeLang) : t('Waiting for Internet', activeLang)}</span>
                </button>
              </div>
            )}

            {successResult ? (
              <div className="bg-surface rounded-2xl p-8 border border-surface-border shadow-sm text-center animate-fade-in">
                {successResult.isOfflineQueued ? (
                  <>
                    <div className="w-16 h-16 bg-amber-500/10 text-amber-500 border border-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                      <HardDrive className="w-8 h-8" />
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 mb-2">
                      <WifiOff className="w-3.5 h-3.5" />
                      <span>{t("Queued in Offline Storage", activeLang)}</span>
                    </div>
                    <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-foreground">{t("Saved on Device", activeLang)}</h2>
                    <p className="text-muted-foreground text-xs mt-1 mb-5">
                      {t("Will submit automatically once online.", activeLang)}
                    </p>

                    <div className="bg-surface-hover p-5 rounded-xl border border-surface-border max-w-md mx-auto mb-6 text-left space-y-3">
                      <div className="flex justify-between items-center pb-3 border-b border-surface-border">
                        <span className="text-xs font-medium text-muted-foreground">{t("Draft Ref", activeLang)}</span>
                        <span className="font-mono text-sm font-semibold text-[#7d6340] dark:text-[#d4b98c]">{successResult.tempId}</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-muted-foreground block">{t("Citizen", activeLang)}</span>
                          <span className="font-semibold text-foreground">{successResult.citizenName}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">{t("Ward", activeLang)}</span>
                          <span className="font-semibold text-foreground">{successResult.ward}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">{t("Category", activeLang)}</span>
                          <span className="font-semibold text-foreground capitalize">{t(successResult.category?.replace(/_/g, ' ') || 'General', activeLang)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">{t("Status", activeLang)}</span>
                          <span className="font-semibold text-[#7d6340] dark:text-[#d4b98c]">{t("Pending Sync", activeLang)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        onClick={handleSyncNow}
                        disabled={!isOnline || isSyncingOffline}
                        className="btn-primary flex items-center gap-2 text-xs"
                      >
                        <RefreshCw className={`w-4 h-4 ${isSyncingOffline ? 'animate-spin' : ''}`} />
                        <span>{isSyncingOffline ? t('Syncing to Server...', activeLang) : t('Sync to Server Now', activeLang)}</span>
                      </button>
                      <button
                        onClick={() => setSuccessResult(null)}
                        className="btn-secondary text-xs"
                      >
                        {t("File Another Complaint", activeLang)}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="w-16 h-16 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <h2 className="text-2xl font-bold font-display text-foreground">{t("Grievance Registered Successfully", activeLang)}</h2>
                    <p className="text-muted-foreground text-sm mt-1 mb-6">
                      {t("Your grievance has been matched and routed to the assigned municipal department.", activeLang)}
                    </p>

                    <div className="bg-surface-hover p-5 rounded-2xl border border-surface-border max-w-md mx-auto mb-6 text-left space-y-3">
                      <div className="flex justify-between items-center pb-3 border-b border-surface-border">
                        <span className="text-xs font-medium text-muted-foreground">{t("Tracking Reference ID", activeLang)}:</span>
                        <span className="font-mono text-base font-black text-brand-500 dark:text-brand-400">{successResult.trackingCode}</span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-muted-foreground block">{t("Category", activeLang)}:</span>
                          <span className="font-bold text-foreground capitalize">{t(successResult.category?.replace(/_/g, ' ') || '', activeLang)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">{t("Detected Dept", activeLang)}:</span>
                          <span className="font-bold text-foreground">{t(successResult.assignedDepartment, activeLang)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">{t("Expected Resolution", activeLang)}:</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">{successResult.sla?.allowedHours || 24} {t("Hours", activeLang)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground block">{t("Status", activeLang)}:</span>
                          <span className="font-bold text-brand-500 dark:text-brand-400">{t(successResult.status, activeLang)}</span>
                        </div>
                      </div>

                      {/* Geolocation Tag in Confirmation */}
                      <div className="pt-3 border-t border-surface-border text-xs flex items-center justify-between gap-2 flex-wrap bg-surface/60 p-2.5 rounded-xl">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <Crosshair className="w-3.5 h-3.5 text-emerald-500" />
                          <span>
                            {successResult.location?.coordinates 
                              ? `GPS: ${successResult.location.coordinates[0]}, ${successResult.location.coordinates[1]}`
                              : `${t("Ward", activeLang)}: ${successResult.location?.ward || 'Ward K-West'}`}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold border border-emerald-500/20">
                          ✓ {t("Site Match Confirmed", activeLang)}
                        </span>
                      </div>
                    </div>

                    {/* Compact WhatsApp Alert Bar */}
                    <div className="bg-emerald-500/8 dark:bg-emerald-950/30 border border-emerald-500/20 rounded-xl px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3 max-w-md mx-auto mb-6">
                      <div className="flex items-center gap-2.5 text-left">
                        <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-semibold text-foreground">
                          {t("WhatsApp milestone alerts", activeLang)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsWhatsAppModalOpen(true)}
                        className="w-full sm:w-auto px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        <span>{t("Send to WhatsApp", activeLang)}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        onClick={() => {
                          setSearchTrackingCode(successResult.trackingCode);
                          setTrackedGrievance(successResult);
                          setTrackSearched(true);
                          setActiveTab('TRACK_STATUS');
                        }}
                        className="btn-primary flex items-center gap-2 text-xs"
                      >
                        <span>{t("Track Real-Time Status", activeLang)}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setSuccessResult(null)}
                        className="btn-secondary text-xs"
                      >
                        {t("File Another Complaint", activeLang)}
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="bg-surface rounded-2xl p-5 sm:p-8 border border-surface-border space-y-7">
                
                {/* Hairline 3-Step Editorial Progress Rail */}
                <div className="border-b border-surface-border pb-4">
                  <div className="grid grid-cols-3 gap-4">
                    <button
                      type="button"
                      onClick={() => setWizardStep(1)}
                      className={`flex items-center gap-2.5 pb-2 text-xs transition-colors cursor-pointer border-b-2 -mb-[17px] ${
                        wizardStep === 1
                          ? 'border-foreground text-foreground font-semibold'
                          : wizardStep > 1
                          ? 'border-transparent text-foreground/80 font-medium'
                          : 'border-transparent text-muted-foreground'
                      }`}
                    >
                      <span className={`font-mono text-[11px] tabular-nums ${
                        wizardStep === 1 ? 'text-[#7d6340] dark:text-[#d4b98c] font-semibold' : wizardStep > 1 ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'
                      }`}>
                        {wizardStep > 1 ? '✓' : '01'}
                      </span>
                      <span className="truncate">{t("Describe", activeLang)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!text.trim()) {
                          setSubmitError(t('Please enter a description first before proceeding to Step 2.', activeLang));
                          return;
                        }
                        setSubmitError(null);
                        setWizardStep(2);
                      }}
                      className={`flex items-center gap-2.5 pb-2 text-xs transition-colors cursor-pointer border-b-2 -mb-[17px] ${
                        wizardStep === 2
                          ? 'border-foreground text-foreground font-semibold'
                          : wizardStep > 2
                          ? 'border-transparent text-foreground/80 font-medium'
                          : 'border-transparent text-muted-foreground'
                      }`}
                    >
                      <span className={`font-mono text-[11px] tabular-nums ${
                        wizardStep === 2 ? 'text-[#7d6340] dark:text-[#d4b98c] font-semibold' : wizardStep > 2 ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'
                      }`}>
                        {wizardStep > 2 ? '✓' : '02'}
                      </span>
                      <span className="truncate">{t("Location", activeLang)}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!text.trim()) {
                          setSubmitError(t('Please enter a description first.', activeLang));
                          return;
                        }
                        if (!locationConfirmed) {
                          setSubmitError(t('Please verify location in Step 2 before proceeding.', activeLang));
                          return;
                        }
                        setSubmitError(null);
                        setWizardStep(3);
                      }}
                      className={`flex items-center gap-2.5 pb-2 text-xs transition-colors cursor-pointer border-b-2 -mb-[17px] ${
                        wizardStep === 3
                          ? 'border-foreground text-foreground font-semibold'
                          : 'border-transparent text-muted-foreground'
                      }`}
                    >
                      <span className={`font-mono text-[11px] tabular-nums ${
                        wizardStep === 3 ? 'text-[#7d6340] dark:text-[#d4b98c] font-semibold' : 'text-muted-foreground'
                      }`}>
                        03
                      </span>
                      <span className="truncate">{t("Confirm", activeLang)}</span>
                    </button>
                  </div>
                </div>

                {!isOnline && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-surface-hover border border-surface-border text-foreground flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <WifiOff className="w-4 h-4 text-[#7d6340] dark:text-[#d4b98c] shrink-0" />
                      <span className="font-medium">
                        {t("Offline mode — saved on device, sends once online.", activeLang)}
                      </span>
                    </div>
                  </div>
                )}

                {submitError && (
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs sm:text-sm font-medium flex items-start gap-2.5 animate-fade-in">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-500" />
                    <div className="flex-1">
                      <strong className="block font-bold">{t("Action Needed", activeLang)}</strong>
                      <span className="text-xs">{submitError}</span>
                    </div>
                  </div>
                )}

                {/* STEP 1: DESCRIBE & PHOTO */}
                {wizardStep === 1 && (
                  <div className="space-y-6 animate-fade-in">
                    <SpeechComplaintInput
                      value={text}
                      onChange={setText}
                      portalLang={activeLang}
                      ward={ward}
                      maxWords={75}
                      onRefineApplied={handleNlpRefineApplied}
                      t={t}
                    />

                    {/* Minimal Photo Attachment */}
                    <div className="pt-2 space-y-3">
                      <MediaUploader
                        attachments={attachments}
                        onChange={setAttachments}
                        uploaderRole="CITIZEN"
                        label={t("Add photo", activeLang)}
                      />

                      {firstImageAttachment && (
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={handleInspectPhotoWithVision}
                            disabled={visionInspecting}
                            className="text-xs font-medium text-[#7d6340] dark:text-[#d4b98c] hover:underline disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
                          >
                            {visionInspecting ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                <span>{t("Reading photo...", activeLang)}</span>
                              </>
                            ) : visionApplied ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>{t("Details filled from photo", activeLang)}</span>
                              </>
                            ) : (
                              <span>{t("Fill details from photo", activeLang)}</span>
                            )}
                          </button>

                          {visionError && (
                            <span className="text-xs text-rose-600 dark:text-rose-400">{visionError}</span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Step 1 Next Button */}
                    <div className="pt-4 border-t border-surface-border flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          if (!text.trim()) {
                            setSubmitError(t('Please describe the issue before continuing.', activeLang));
                            return;
                          }
                          setSubmitError(null);
                          setWizardStep(2);
                        }}
                        className="btn-primary w-full sm:w-auto flex items-center justify-center gap-2 py-2.5 px-6 text-xs sm:text-sm font-medium cursor-pointer"
                      >
                        <span>{t("Continue", activeLang)}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 2: CATEGORY & LOCATION */}
                {wizardStep === 2 && (
                  <div className="space-y-6 animate-fade-in">
                    {/* Category Selection: Top 4 Quick Tiles + Optional Full List */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-foreground">
                          {t("Category", activeLang)}
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowAllCategories(!showAllCategories)}
                          className="text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          {showAllCategories ? t('Fewer', activeLang) : t('More', activeLang)}
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          { id: 'ROADS_POTHOLES', label: 'Roads', icon: Construction },
                          { id: 'WATER_SUPPLY', label: 'Water', icon: Droplets },
                          { id: 'WASTE_MANAGEMENT', label: 'Cleanliness', icon: Trash2 },
                          { id: 'ELECTRICITY_STREETLIGHTS', label: 'Lighting', icon: Lightbulb },
                        ].map((chip) => {
                          const ChipIcon = chip.icon;
                          const isSelected = category === chip.id;
                          return (
                            <button
                              key={chip.id}
                              type="button"
                              onClick={() => setCategory(chip.id as CategoryType)}
                              className={`p-3.5 rounded-xl border text-xs font-medium transition-colors flex flex-col items-start gap-2 cursor-pointer ${
                                isSelected
                                  ? 'bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f6f5f0] dark:text-[#111110] border-foreground'
                                  : 'bg-surface hover:bg-surface-hover border-surface-border text-foreground'
                              }`}
                            >
                              <ChipIcon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#d4b98c] dark:text-[#7d6340]' : 'text-[#7d6340] dark:text-[#d4b98c]'}`} />
                              <span className="truncate">{t(chip.label, activeLang)}</span>
                            </button>
                          );
                        })}
                      </div>

                      {showAllCategories && (
                        <div className="pt-1 animate-fade-in">
                          <select
                            id="problem-category-dropdown"
                            value={category}
                            onChange={(e) => setCategory(e.target.value as CategoryType)}
                            className="input-field text-xs font-medium"
                          >
                            {CATEGORIES.map(cat => (
                              <option key={cat.id} value={cat.id}>
                                {t(cat.label, activeLang)}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {/* Location Section with Interactive Minimap */}
                    <div className="space-y-4 pt-4 border-t border-surface-border">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="text-sm font-medium text-foreground">
                          {t("Location", activeLang)}
                        </h3>
                        {coords && (
                          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            <span>{t("Location added", activeLang)}</span>
                          </span>
                        )}
                      </div>

                      <LocationMinimap
                        coordinates={coords}
                        focusCenter={findCoordinatesForWard(ward)}
                        accuracyMeters={gpsAccuracy}
                        onLocationSelect={handleMinimapLocationSelect}
                        onClear={clearLocation}
                        activeLang={activeLang}
                        t={t}
                      />

                      {geoError && (
                        <p className="text-xs text-amber-700 dark:text-amber-300">{geoError}</p>
                      )}

                      {/* Ward & Address Details */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs text-muted-foreground block mb-1.5">
                            {t("Pincode", activeLang)}
                          </label>
                          <input
                            type="text"
                            maxLength={6}
                            value={pincode}
                            onChange={(e) => setPincode(e.target.value)}
                            placeholder="400058"
                            className="input-field text-xs font-mono"
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-muted-foreground block mb-1">
                            {t("Municipal Ward", activeLang)} <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={ward}
                            onChange={(e) => setWard(e.target.value)}
                            className="input-field text-xs"
                            required
                          >
                            <option value="">{t("Select Municipal Ward", activeLang)}</option>
                            {MUNICIPAL_WARDS.map(w => (
                              <option key={w} value={w}>{translateApiWard(w, activeLang)}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                        <div>
                          <label className="text-[11px] font-bold text-muted-foreground block mb-1">
                            {t("Area / Locality", activeLang)}
                          </label>
                          <input
                            type="text"
                            value={locality}
                            onChange={(e) => setLocality(e.target.value)}
                            placeholder="e.g. Andheri West"
                            className="input-field text-xs"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[11px] font-bold text-muted-foreground block mb-1">
                            {t("Street Address & Landmark", activeLang)} <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={streetAddress}
                            onChange={(e) => setStreetAddress(e.target.value)}
                            placeholder="e.g. Near Star Bazaar, Link Road Junction"
                            className="input-field text-xs"
                            required
                          />
                        </div>
                      </div>

                      {/* Clean 1-Tap Site Confirmation Checkbox */}
                      <div 
                        id="location-confirmation-box"
                        className={`p-3 sm:p-4 rounded-2xl border transition-all ${
                          locationConfirmed 
                            ? 'bg-emerald-500/5 border-emerald-500/40 ring-1 ring-emerald-500/20' 
                            : locationConfirmAttempted 
                            ? 'bg-rose-500/5 border-rose-500/60 ring-2 ring-rose-500/30' 
                            : 'bg-surface-hover/70 border-surface-border'
                        }`}
                      >
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={locationConfirmed}
                            onChange={(e) => setLocationConfirmed(e.target.checked)}
                            className="w-4 h-4 mt-0.5 rounded text-brand-600 dark:text-brand-400 focus:ring-brand-500 border-surface-border cursor-pointer shrink-0"
                          />
                          <div className="text-xs">
                            <span className="font-bold text-foreground block">
                              {t("I confirm this location accurately matches where the issue is located", activeLang)} <span className="text-rose-500">*</span>
                            </span>
                          </div>
                        </label>
                      </div>
                    </div>

                    {/* Step 2 Nav Buttons */}
                    <div className="pt-4 border-t border-surface-border flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setWizardStep(1)}
                        className="btn-secondary py-2.5 px-4 text-xs font-bold flex items-center gap-1.5"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>{t("Back", activeLang)}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!locationConfirmed) {
                            setLocationConfirmAttempted(true);
                            setSubmitError(t('Please confirm the location before continuing.', activeLang));
                            return;
                          }
                          setSubmitError(null);
                          setWizardStep(3);
                        }}
                        className="btn-primary flex items-center gap-2 py-2.5 px-6 text-xs sm:text-sm font-medium cursor-pointer"
                      >
                        <span>{t("Review", activeLang)}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* STEP 3: REVIEW & SUBMIT */}
                {wizardStep === 3 && (
                  <form onSubmit={handleComplaintSubmit} className="space-y-6 animate-fade-in">
                    {/* Calm Unboxed Summary */}
                    <div className="rounded-xl p-5 bg-surface-hover/60 border border-surface-border space-y-4">
                      <div className="flex items-center justify-between border-b border-surface-border pb-3 text-xs">
                        <span className="font-medium text-muted-foreground">
                          {t("Summary", activeLang)}
                        </span>
                        <span className="font-medium text-foreground">
                          {getCategoryLabel(category, activeLang)}
                        </span>
                      </div>

                      <p className="text-sm text-foreground leading-relaxed">
                        {text}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 border-t border-surface-border text-xs text-muted-foreground">
                        <span>{translateApiWard(ward || 'Ward K-West', activeLang)}</span>
                        <span aria-hidden="true" className="opacity-40">·</span>
                        <span>{isEmergency ? t('12h target', activeLang) : t('24h target', activeLang)}</span>
                        {attachments.length > 0 && (
                          <>
                            <span aria-hidden="true" className="opacity-40">·</span>
                            <span>{attachments.length} {t("photo(s)", activeLang)}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Citizen Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="text-xs text-muted-foreground block mb-1.5">
                          {t("Name", activeLang)}
                        </label>
                        <input
                          type="text"
                          value={citizenName}
                          onChange={(e) => setCitizenName(e.target.value)}
                          placeholder={t("Your Name", activeLang)}
                          className="input-field text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground block mb-1.5">
                          {t("Mobile number", activeLang)}
                        </label>
                        <input
                          type="tel"
                          value={contactMobile}
                          onChange={(e) => setContactMobile(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="input-field text-xs"
                        />
                      </div>
                    </div>

                    {rateLimitCooldown > 0 && (
                      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-900 dark:text-amber-300 text-xs flex items-center justify-between gap-3">
                        <span>{t("Please wait before submitting again.", activeLang)}</span>
                        <span className="font-mono font-semibold tabular-nums">{rateLimitCooldown}s</span>
                      </div>
                    )}

                    {/* Step 3 Action Buttons */}
                    <div className="pt-4 border-t border-surface-border flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setWizardStep(2)}
                        className="btn-secondary py-2.5 px-4 text-xs font-medium flex items-center gap-1.5"
                      >
                        <ArrowLeft className="w-4 h-4" />
                        <span>{t("Back", activeLang)}</span>
                      </button>

                      <button
                        type="submit"
                        disabled={isSubmitting || !text.trim() || rateLimitCooldown > 0}
                        className="btn-primary flex items-center justify-center gap-2 py-2.5 px-7 text-xs sm:text-sm font-medium cursor-pointer disabled:opacity-50"
                      >
                        {isSubmitting ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>{t("Submitting...", activeLang)}</span>
                          </>
                        ) : rateLimitCooldown > 0 ? (
                          <span>{rateLimitCooldown}s</span>
                        ) : (
                          <span>{isOnline ? t("Submit", activeLang) : t("Save for later", activeLang)}</span>
                        )}
                      </button>
                    </div>
                  </form>
                )}

              </div>
            )}
          </div>

          {/* Right Editorial SLA & Helpline Column */}
          <div className="lg:col-span-4 space-y-5">
            <div data-tts-container="true" className="bg-surface rounded-2xl p-6 border border-surface-border">
              <div className="flex items-center justify-between gap-2 mb-5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#7d6340] dark:text-[#d4b98c]" />
                  <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-muted-foreground">
                    {t("Response Guarantee", activeLang)}
                  </span>
                </div>
                <SpeakButton
                  text={`${t("Response Guarantee", activeLang)}. Water 12 hours. Cleanliness 24 hours. Roads 48 hours. 24 7 Helpline 1916.`}
                  label="Listen to response timelines"
                />
              </div>
              <div className="grid grid-cols-3 divide-x divide-surface-border text-center">
                <div className="px-2 py-1">
                  <div className="font-editorial text-3xl font-normal text-foreground leading-none tabular-nums">12h</div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground mt-2">{t("Water", activeLang)}</div>
                </div>
                <div className="px-2 py-1">
                  <div className="font-editorial text-3xl font-normal text-foreground leading-none tabular-nums">24h</div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground mt-2">{t("Clean", activeLang)}</div>
                </div>
                <div className="px-2 py-1">
                  <div className="font-editorial text-3xl font-normal text-foreground leading-none tabular-nums">48h</div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground mt-2">{t("Roads", activeLang)}</div>
                </div>
              </div>
            </div>

            <div className="bg-[#1e1d1b] dark:bg-[#191817] text-[#f6f5f0] rounded-2xl p-6 border border-surface-border">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#d4b98c]">
                  {t("24/7 Helpline", activeLang)}
                </span>
                <Phone className="w-4 h-4 text-[#d4b98c]" />
              </div>
              <div className="font-editorial text-4xl font-normal tracking-tight text-white mt-3 tabular-nums">
                1916
              </div>
              <div className="text-[11px] font-mono text-white/60 mt-1 tabular-nums">
                022-22694727
              </div>
            </div>
          </div>

        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 2: MY COMPLAINTS & HISTORY */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'PUBLIC_LIST' && (
        <div className="space-y-6 animate-fade-up">
          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder={t("Search complaints...", activeLang)}
                className="input-field pl-10 text-xs"
              />
            </div>

            <select
              value={listCategory}
              onChange={(e) => setListCategory(e.target.value)}
              className="input-field sm:w-48 text-xs"
            >
              <option value="ALL">{t("All Categories", activeLang)}</option>
              {CATEGORIES.map(c => (
                <option key={c.id} value={c.id}>{t(c.label, activeLang)}</option>
              ))}
            </select>

            <select
              value={listStatus}
              onChange={(e) => setListStatus(e.target.value)}
              className="input-field sm:w-40 text-xs"
            >
              <option value="ALL">{t("All Statuses", activeLang)}</option>
              <option value="SUBMITTED">{t("Submitted", activeLang)}</option>
              <option value="IN_PROGRESS">{t("In Progress", activeLang)}</option>
              <option value="RESOLVED">{t("Resolved", activeLang)}</option>
              <option value="ESCALATED">{t("Escalated", activeLang)}</option>
            </select>
          </div>

          {/* Unboxed Editorial Complaint Ledger */}
          <div className="bg-surface rounded-2xl border border-surface-border overflow-hidden">
            {filteredMyGrievances.length === 0 ? (
              <div className="p-14 text-center text-muted-foreground">
                <FileText className="w-9 h-9 text-muted-foreground/40 mx-auto mb-3" />
                <h3 className="font-editorial text-2xl font-normal text-foreground">{t("No Complaints Found", activeLang)}</h3>
                <p className="text-xs text-muted-foreground mt-1.5 max-w-sm mx-auto">
                  {t("No complaints match your current filter.", activeLang)}
                </p>
                <button
                  onClick={() => setActiveTab('NEW_COMPLAINT')}
                  className="btn-primary mt-5 text-xs"
                >
                  {t("File Complaint", activeLang)}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-surface-border">
                {filteredMyGrievances.map((g) => {
                  const cleanWard = translateApiWard(g.location?.ward || 'Ward K-West', activeLang);
                  const cleanStatus = getStatusLabel(g.status, activeLang);
                  return (
                    <div 
                      key={g.id}
                      className="px-6 py-5 hover:bg-surface-hover/50 transition-colors flex flex-col sm:flex-row justify-between gap-4"
                    >
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap text-xs">
                          <span className="font-mono font-medium text-foreground tabular-nums">
                            {g.trackingCode}
                          </span>
                          <span aria-hidden="true" className="text-muted-foreground/40">·</span>
                          <span className={`font-medium ${
                            g.status === 'RESOLVED' ? 'text-emerald-700 dark:text-emerald-400' :
                            g.status === 'IN_PROGRESS' ? 'text-[#7d6340] dark:text-[#d4b98c]' :
                            g.status === 'ESCALATED' ? 'text-red-700 dark:text-red-400' :
                            'text-amber-700 dark:text-amber-400'
                          }`}>
                            {cleanStatus}
                          </span>
                        </div>

                        <div className="text-sm font-normal text-foreground leading-relaxed">
                          <GrievanceLanguageView 
                            grievance={g} 
                            activeLang={activeLang} 
                            showOriginalToggle={false}
                            truncateLength={170} 
                          />
                        </div>

                        <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap pt-0.5">
                          <span>{cleanWard}</span>
                          <span aria-hidden="true" className="opacity-40">·</span>
                          <span className="font-mono tabular-nums">{new Date(g.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>

                      {/* Actions on right */}
                      <div className="flex sm:flex-col items-end justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-1.5">
                          <SpeakButton
                            text={`${g.trackingCode}. ${cleanStatus}. ${getGrievanceText(g, activeLang)}. ${cleanWard}.`}
                            label={t("Listen", activeLang)}
                          />
                          <button
                            onClick={() => {
                              setSearchTrackingCode(g.trackingCode);
                              setTrackedGrievance(g);
                              setTrackSearched(true);
                              setActiveTab('TRACK_STATUS');
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground hover:text-[#7d6340] dark:hover:text-[#d4b98c] transition-colors cursor-pointer py-1"
                          >
                            <span>{t("Track", activeLang)}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {g.status === 'RESOLVED' && (
                          <button
                            onClick={() => setRatingModalGrievance(g)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7d6340] dark:text-[#d4b98c] hover:underline transition-colors cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                            <span>{g.feedback ? `${g.feedback.rating}★` : t('Rate', activeLang)}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* TAB 3: TRACK STATUS & LIVE AUDIT TRAIL */}
      {/* ------------------------------------------------------------- */}
      {activeTab === 'TRACK_STATUS' && (
        <div className="space-y-6 animate-fade-up max-w-4xl mx-auto">
          {/* Tracking Search Input */}
          <form onSubmit={handleTrackSubmit} className="bg-surface p-6 rounded-2xl border border-surface-border shadow-sm">
            <h3 className="font-bold text-sm uppercase tracking-wider text-muted-foreground mb-3">
              {t("Enter Tracking Reference Number", activeLang)}
            </h3>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <input
                  type="text"
                  value={searchTrackingCode}
                  onChange={(e) => setSearchTrackingCode(e.target.value)}
                  placeholder={t("e.g. MUM-2026-X892 or grievance ID...", activeLang)}
                  className="input-field pl-12 font-mono text-sm uppercase"
                  required
                />
              </div>
              <button type="submit" className="btn-primary text-xs">
                {t("Track Progress", activeLang)}
              </button>
            </div>
          </form>

          {trackSearched && !trackedGrievance && (
            <div className="bg-surface rounded-2xl p-8 text-center border border-surface-border text-muted-foreground">
              <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-2" />
              <h4 className="font-bold text-foreground">{t("No Grievance Found", activeLang)}</h4>
              <p className="text-xs text-muted-foreground mt-1">
                {t("No matching record found for", activeLang)} "{searchTrackingCode}". {t("Please verify your reference number.", activeLang)}
              </p>
            </div>
          )}

          {trackedGrievance && (
            <div className="bg-surface rounded-2xl p-6 sm:p-8 border border-surface-border space-y-7 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 border-b border-surface-border">
                <div>
                  <span className="font-mono text-xs font-semibold tracking-[0.14em] text-[#7d6340] dark:text-[#d4b98c] uppercase">
                    {trackedGrievance.trackingCode}
                  </span>
                  <h3 className="font-editorial text-3xl font-normal text-foreground capitalize mt-1">
                    {getCategoryLabel(trackedGrievance.category, activeLang)}
                  </h3>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className={`font-mono text-xs uppercase tracking-[0.16em] font-semibold ${
                    trackedGrievance.status === 'RESOLVED' ? 'text-emerald-700 dark:text-emerald-400' :
                    trackedGrievance.status === 'IN_PROGRESS' ? 'text-[#7d6340] dark:text-[#d4b98c]' :
                    'text-amber-700 dark:text-amber-400'
                  }`}>
                    {getStatusLabel(trackedGrievance.status, activeLang)}
                  </span>
                  <SpeakButton
                    size="md"
                    text={`${trackedGrievance.trackingCode}. ${getStatusLabel(trackedGrievance.status, activeLang)}. ${getCategoryLabel(trackedGrievance.category, activeLang)}. ${translateApiDepartment(trackedGrievance.assignedDepartment, activeLang)}. ${translateApiWard(trackedGrievance.location?.ward || 'Ward K-West', activeLang)}. ${getGrievanceText(trackedGrievance, activeLang)}.`}
                    label={t("Listen", activeLang)}
                  />
                </div>
              </div>

              {/* Unboxed Hairline Status Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-surface-border border-b border-surface-border pb-6 text-xs">
                <div className="py-2 sm:pr-4">
                  <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-muted-foreground block mb-1">{t("Department", activeLang)}</span>
                  <span className="font-medium text-foreground">{translateApiDepartment(trackedGrievance.assignedDepartment, activeLang)}</span>
                </div>
                <div className="py-2 sm:px-4">
                  <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-muted-foreground block mb-1">{t("Area", activeLang)}</span>
                  <span className="font-medium text-foreground">{translateApiWard(trackedGrievance.location?.ward || 'Ward K-West', activeLang)}</span>
                </div>
                <div className="py-2 sm:px-4">
                  <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-muted-foreground block mb-1">{t("Timeline", activeLang)}</span>
                  <span className="font-medium text-[#7d6340] dark:text-[#d4b98c] tabular-nums">{trackedGrievance.sla?.allowedHours || 24} {t("Hours", activeLang)}</span>
                </div>
                <div className="py-2 sm:pl-4">
                  <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-muted-foreground block mb-1">{t("Assigned To", activeLang)}</span>
                  <span className="font-medium text-foreground">{trackedGrievance.assignedWorkerName || trackedGrievance.assignedOfficer || t('Field Team', activeLang)}</span>
                </div>
              </div>

              {/* Address & Interactive Minimap Preview */}
              {(trackedGrievance.location?.streetAddress || trackedGrievance.location?.landmark || trackedGrievance.location?.coordinates) && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {trackedGrievance.location?.streetAddress || trackedGrievance.location?.landmark || translateApiWard(trackedGrievance.location?.ward || '', activeLang)}
                    </span>
                    {trackedGrievance.location?.coordinates && (
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${trackedGrievance.location.coordinates[0]}&mlon=${trackedGrievance.location.coordinates[1]}#map=17/${trackedGrievance.location.coordinates[0]}/${trackedGrievance.location.coordinates[1]}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:text-[#7d6340] dark:hover:text-[#d4b98c] underline underline-offset-4"
                      >
                        <span>{t("Open in Maps", activeLang)}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {trackedGrievance.location?.coordinates && (
                    <LocationMinimap
                      coordinates={trackedGrievance.location.coordinates}
                      activeLang={activeLang}
                      t={t}
                      readOnly
                      heightClass="h-44"
                    />
                  )}
                </div>
              )}

              {/* Complaint Text & Multilingual Outcome */}
              <div>
                <h4 className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground mb-2">{t("Details", activeLang)}</h4>
                <div className="text-sm text-foreground leading-relaxed">
                  <GrievanceLanguageView 
                    grievance={trackedGrievance} 
                    activeLang={activeLang} 
                    showResolutionNotes={true}
                  />
                </div>
              </div>

              {/* Media Proof Preview */}
              {trackedGrievance.attachments && trackedGrievance.attachments.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground mb-2">{t("Photos", activeLang)}</h4>
                  <div className="flex flex-wrap gap-3">
                    {trackedGrievance.attachments.map(att => (
                      <div key={att.id} className="relative rounded-xl overflow-hidden border border-surface-border w-24 h-24 bg-surface-hover">
                        {att.url?.startsWith('data:image') || att.type === 'IMAGE' ? (
                          <img src={att.url || att.dataUrl} alt={att.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="flex items-center justify-center h-full text-xs font-medium text-muted-foreground">
                            {att.name}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Progress Updates */}
              {trackedGrievance.auditTrail && trackedGrievance.auditTrail.length > 0 && (
                <div className="pt-4 border-t border-surface-border">
                  <h4 className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground mb-3">{t("Updates", activeLang)}</h4>
                  <div className="divide-y divide-surface-border">
                    {trackedGrievance.auditTrail.map((entry, idx) => (
                      <div key={idx} className="flex items-start justify-between gap-3 text-xs py-2.5">
                        <div className="flex-1 min-w-0">
                          <span className="font-medium text-foreground">{translateApiMessage(entry.action, activeLang) || t(entry.action, activeLang)}</span>
                          <span className="text-muted-foreground mx-1.5">·</span>
                          <span className="text-muted-foreground">{translateApiMessage(entry.details, activeLang) || entry.details}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground font-mono tabular-nums shrink-0">
                          {new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Citizen Feedback Rating Modal */}
      {ratingModalGrievance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-surface rounded-2xl border border-surface-border p-6 max-w-lg w-full shadow-lg relative">
            <button
              onClick={() => setRatingModalGrievance(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <FeedbackRatingForm
              grievance={ratingModalGrievance}
              onFeedbackSubmitted={() => {
                setRatingModalGrievance(null);
                refreshGrievances();
              }}
              currentLanguage={lang}
            />
          </div>
        </div>
      )}

      {/* WhatsApp Milestone Alert Modal */}
      {isWhatsAppModalOpen && successResult && (
        <WhatsAppAlertModal
          isOpen={isWhatsAppModalOpen}
          onClose={() => setIsWhatsAppModalOpen(false)}
          trackingCode={successResult.trackingCode}
          citizenName={successResult.citizenName || userSession.name}
          categoryName={successResult.category}
          slaHours={successResult.sla?.allowedHours || 24}
          language={activeLang}
        />
      )}

    </div>
  );
};
