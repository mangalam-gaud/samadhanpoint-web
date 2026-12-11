import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Mic,
  MicOff,
  PhoneOff,
  Volume2,
  MapPin,
  CheckCircle2,
  FileText,
  Search,
  Send,
  Sparkles,
  Loader2,
  Copy,
  Check,
  ArrowRight,
  AlertTriangle,
  X,
  RefreshCw,
} from 'lucide-react';
import { CategoryType, LanguageCode, UrgencyLevel, UserSession } from '../types';
import { LiveAudioEngine } from '../lib/liveAudioEngine';
import { csrfFetch, safeResponseJson } from '../lib/csrf';
import { useLanguage } from '../context/LanguageContext';
import { useTTS } from '../context/TTSContext';

function pickIndianFemaleBrowserVoice(langCode: LanguageCode): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const targetLocales =
    langCode === 'mr'
      ? ['mr-in', 'hi-in', 'en-in']
      : langCode === 'hi' || langCode === 'bho'
      ? ['hi-in', 'en-in']
      : ['en-in', 'hi-in'];

  const femaleHints = /(neerja|swara|heera|aditi|raveena|lekha|veena|aarohi|kavya|ananya|isha|priya|kalpana|shruti|female|woman|google हिन्दी|google मराठी)/i;
  const maleHints = /(ravi|prabhat|madhur|hemant|rishi|male|man\b|david|mark|alex|daniel)/i;

  for (const locale of targetLocales) {
    const localeMatches = voices.filter((v) => v.lang.toLowerCase().startsWith(locale));
    const femaleMatch = localeMatches.find((v) => femaleHints.test(v.name) && !maleHints.test(v.name));
    if (femaleMatch) return femaleMatch;
    const nonMaleMatch = localeMatches.find((v) => !maleHints.test(v.name));
    if (nonMaleMatch) return nonMaleMatch;
  }

  return voices.find((v) => femaleHints.test(v.name) && !maleHints.test(v.name)) || null;
}

interface LiveTranscriptItem {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  timestamp: string;
  action?: { type: string; payload?: any; label: string };
  suggestions?: string[];
}

export interface LiveComplaintDraft {
  step: 'PROBLEM' | 'LOCATION' | 'REVIEW' | 'SUBMITTED';
  issueSummary?: string;
  category?: CategoryType;
  urgency?: UrgencyLevel;
  ward?: string;
  streetAddress?: string;
  landmark?: string;
  pincode?: string;
  isEmergency?: boolean;
}

interface LiveTicketSummary {
  id: string;
  trackingCode: string;
  status: string;
  category?: string;
  urgency?: string;
  ward?: string;
  department?: string;
  assignedWorker?: string;
  remainingHours?: number;
  isBreached?: boolean;
  slaHours?: number;
  summary?: string;
  resolutionNotes?: string;
}

interface LiveVoiceCivicGuideProps {
  userSession: UserSession;
  language: LanguageCode;
  autoConnect?: boolean;
  resetSignal?: number;
  onLanguageChange: (lang: LanguageCode) => void;
  onRefreshGrievances: () => void;
  onOpenFormDraft: (draft: {
    text?: string;
    category?: CategoryType;
    urgency?: UrgencyLevel;
    ward?: string;
    streetAddress?: string;
    landmark?: string;
    pincode?: string;
    isEmergency?: boolean;
  }) => void;
  onAction?: (action: string, payload?: any) => void;
  onNavigate: (destination: string, trackingCode?: string) => void;
  onViewTicketDetails?: (trackingCode: string) => void;
  onSwitchToChat?: () => void;
  onClose?: () => void;
}

const TOOL_LABELS: Record<string, string> = {
  update_complaint_draft: 'Updating complaint draft…',
  detect_my_location: 'Detecting your location…',
  submit_complaint: 'Submitting your complaint…',
  open_complaint_form_with_draft: 'Opening complaint form…',
  track_complaint: 'Checking live ticket status…',
  list_my_complaints: 'Loading your complaints…',
  get_ward_summary: 'Checking ward overview…',
  navigate_app: 'Opening section…',
  change_app_language: 'Switching language…',
  update_complaint_status: 'Updating ticket status…',
};

const DRAFT_STEPS: Array<{ key: LiveComplaintDraft['step']; label: string }> = [
  { key: 'PROBLEM', label: 'Problem' },
  { key: 'LOCATION', label: 'Location' },
  { key: 'REVIEW', label: 'Review' },
  { key: 'SUBMITTED', label: 'Submitted' },
];

function getStepIndex(step?: LiveComplaintDraft['step']): number {
  const idx = DRAFT_STEPS.findIndex((s) => s.key === step);
  return idx === -1 ? 0 : idx;
}

export const LiveVoiceCivicGuide: React.FC<LiveVoiceCivicGuideProps> = ({
  userSession,
  language,
  autoConnect = false,
  resetSignal = 0,
  onLanguageChange,
  onRefreshGrievances,
  onOpenFormDraft,
  onAction,
  onNavigate,
  onViewTicketDetails,
  onClose,
}) => {
  const { t, getCategoryLabel, getStatusLabel } = useLanguage();
  const { stop: stopPageTTS } = useTTS();

  const [speakingItemId, setSpeakingItemId] = useState<string | null>(null);
  const [isSendingChat, setIsSendingChat] = useState(false);

  const [connectionState, setConnectionState] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [voiceTransport, setVoiceTransport] = useState<'live' | 'handsfree'>('live');
  const [interimSpeech, setInterimSpeech] = useState<string>('');
  const [isRecordingClip, setIsRecordingClip] = useState(false);
  const [autoSpeakOnText, setAutoSpeakOnText] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [activeToolLabel, setActiveToolLabel] = useState<string | null>(null);

  const [inputLevel, setInputLevel] = useState(0);
  const [outputLevel, setOutputLevel] = useState(0);

  const [transcript, setTranscript] = useState<LiveTranscriptItem[]>([]);
  const [liveDraft, setLiveDraft] = useState<LiveComplaintDraft | null>(null);
  const [activeTicket, setActiveTicket] = useState<LiveTicketSummary | null>(null);
  const [listedTickets, setListedTickets] = useState<LiveTicketSummary[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [typedInput, setTypedInput] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const audioEngineRef = useRef<LiveAudioEngine | null>(null);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);
  const mediaRecordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sharedAudioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const typedInputRef = useRef<HTMLInputElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const languageRef = useRef<LanguageCode>(language);
  const voiceTransportRef = useRef<'live' | 'handsfree'>('live');
  const liveDraftRef = useRef<LiveComplaintDraft | null>(null);
  const transcriptRef = useRef<LiveTranscriptItem[]>([]);
  const liveReadyRef = useRef(false);
  const fallbackTriggeredRef = useRef(false);
  const speechRecFailedRef = useRef(false);
  const sendTextHandlerRef = useRef<(text?: string, speakAloud?: boolean) => Promise<void>>(async () => {});
  const sendAudioHandlerRef = useRef<(audioBase64: string, mimeType: string) => Promise<void>>(async () => {});
  const autoConnectedRef = useRef(false);

  languageRef.current = language;
  voiceTransportRef.current = voiceTransport;
  liveDraftRef.current = liveDraft;
  transcriptRef.current = transcript;

  // Synchronously unlock a reusable <audio> element during a user tap so mobile Safari/Android WebView plays Ananya's replies reliably
  const unlockAudioPlayback = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (!sharedAudioElRef.current) {
      const el = new Audio();
      el.setAttribute('playsinline', 'true');
      sharedAudioElRef.current = el;
    }
    if (!audioUnlockedRef.current && sharedAudioElRef.current) {
      audioUnlockedRef.current = true;
      try {
        // 1-sample silent PCM WAV (44 bytes + 2 bytes) to unlock mobile media gesture
        sharedAudioElRef.current.src =
          'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        const p = sharedAudioElRef.current.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            sharedAudioElRef.current?.pause();
          }).catch(() => {});
        }
      } catch {
        // ignore unlock rejection
      }
    }
  }, []);

  // Scroll live subtitles smoothly
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, liveDraft, activeTicket, listedTickets]);

  // Mid-session language sync when user switches app language while live
  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'update_language', language }));
    }
  }, [language]);

  // Animate output audio level while AI speaks
  useEffect(() => {
    if (connectionState !== 'live') {
      setOutputLevel(0);
      return;
    }
    let mounted = true;
    const tick = () => {
      if (!mounted) return;
      const lvl = audioEngineRef.current?.getOutputLevel() || 0;
      setOutputLevel(lvl);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      mounted = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [connectionState]);

  const appendOrUpdateTranscript = useCallback(
    (role: 'user' | 'assistant' | 'system', chunk: string) => {
      const clean = chunk;
      if (!clean.trim()) return;
      setTranscript((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.role === role && Date.now() - Number(last.id.split('-')[0]) < 8000) {
          const needsSpace =
            last.text.length > 0 &&
            !/\s$/.test(last.text) &&
            !/^[\s.,!?;:।]/.test(clean);
          const updated = {
            ...last,
            text: `${last.text}${needsSpace ? ' ' : ''}${clean}`.replace(/\s+/g, ' ').trim(),
          };
          return [...prev.slice(0, -1), updated];
        }
        return [
          ...prev.slice(-24),
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            role,
            text: clean.trim(),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ];
      });
    },
    []
  );

  // Browser GPS + OpenStreetMap reverse geocoding handler when the Voice AI requests location
  const handleDetectLocationForAgent = useCallback(async (callId: string) => {
    const sendResult = (result: Record<string, any>) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'client_tool_response', callId, result }));
      }
    };

    if (!navigator.geolocation) {
      sendResult({
        ok: false,
        error: 'Location services are unavailable in this browser. Please ask the user for their street or area.',
      });
      return;
    }

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 30000,
        });
      });

      const lat = position.coords.latitude;
      const lng = position.coords.longitude;

      let geoData: any = null;
      try {
        const res = await csrfFetch(
          `/api/geo/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
        );
        if (res.ok) {
          geoData = await safeResponseJson(res, { autoTranslate: false });
        }
      } catch {
        // fallback to coordinates + saved ward
      }

      const ward =
        geoData?.ward ||
        geoData?.municipalWard ||
        userSession.address?.municipalWard ||
        userSession.wardJurisdiction ||
        'Ward K-West (Andheri West)';
      const streetAddress = geoData?.streetAddress || geoData?.road || geoData?.displayName || '';
      const landmark = geoData?.landmark || geoData?.locality || '';
      const pincode = geoData?.pincode || userSession.address?.pincode || '400058';

      setLiveDraft((prev) => ({
        step: prev?.issueSummary ? 'LOCATION' : prev?.step || 'LOCATION',
        ...(prev || {}),
        ward,
        streetAddress: streetAddress || prev?.streetAddress,
        landmark: landmark || prev?.landmark,
        pincode: pincode || prev?.pincode,
      }));

      sendResult({
        ok: true,
        ward,
        streetAddress,
        landmark,
        pincode,
        coordinates: [lat, lng],
      });
    } catch {
      sendResult({
        ok: false,
        error:
          'User declined or could not lock GPS. Politely ask them to speak their street name, landmark, or area in Mumbai.',
      });
    }
  }, [userSession]);

  const stopMediaRecorderFallback = useCallback((discard: boolean = false) => {
    if (mediaRecordTimerRef.current) {
      clearTimeout(mediaRecordTimerRef.current);
      mediaRecordTimerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;
    if (recorder && recorder.state !== 'inactive') {
      try {
        if (discard) {
          recorder.ondataavailable = null;
          recorder.onstop = null;
        }
        recorder.stop();
      } catch {
        // ignore
      }
    }
    if (discard && mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    }
    setIsRecordingClip(false);
  }, []);

  const stopHandsFreeRecognition = useCallback(() => {
    stopMediaRecorderFallback(true);
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.stop();
      } catch {
        // ignore
      }
    }
    setInterimSpeech('');
  }, [stopMediaRecorderFallback]);

  const disconnectSession = useCallback(() => {
    stopHandsFreeRecognition();
    try {
      wsRef.current?.close();
    } catch {
      // ignore
    }
    wsRef.current = null;
    liveReadyRef.current = false;
    audioEngineRef.current?.dispose();
    audioEngineRef.current = null;
    sharedAudioElRef.current?.pause();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setConnectionState('idle');
    setIsAiSpeaking(false);
    setIsThinking(false);
    setActiveToolLabel(null);
    setInputLevel(0);
    setOutputLevel(0);
    setIsMuted(false);
  }, [stopHandsFreeRecognition]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnectSession();
      sharedAudioElRef.current?.pause();
    };
  }, [disconnectSession]);

  // Reset unified conversation when header reset icon is clicked
  useEffect(() => {
    if (resetSignal > 0) {
      disconnectSession();
      sharedAudioElRef.current?.pause();
      setVoiceTransport('live');
      voiceTransportRef.current = 'live';
      speechRecFailedRef.current = false;
      setSpeakingItemId(null);
      setTranscript([]);
      setLiveDraft(null);
      setActiveTicket(null);
      setListedTickets([]);
      setErrorMessage(null);
    }
  }, [resetSignal, disconnectSession]);

  const formatMicPermissionGuidance = useCallback(
    async (err?: any): Promise<string> => {
      const name = String(err?.name || err?.error || '');
      const rawMsg = String(err?.message || '').trim();
      const inEmbeddedFrame = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();

      const featurePolicyBlocked = (() => {
        try {
          const doc = document as any;
          const policy = doc.permissionsPolicy || doc.featurePolicy;
          if (policy && typeof policy.allowsFeature === 'function') {
            return policy.allowsFeature('microphone') === false;
          }
        } catch {
          // ignore
        }
        return false;
      })();

      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return t('No microphone was detected on this device. You can type or tap a quick starter below and Ananya will still respond aloud.', languageRef.current);
      }
      if (name === 'NotReadableError' || name === 'TrackStartError') {
        return t('Your microphone is busy in another app. Close other voice apps and tap Try Again, or type below.', languageRef.current);
      }

      const isPermissionError =
        name === 'NotAllowedError' ||
        name === 'PermissionDeniedError' ||
        name === 'SecurityError' ||
        name === 'not-allowed';

      if (!isPermissionError) {
        return t(
          `Could not initialize microphone audio (${name || rawMsg || 'audio device error'}). Tap Try Again or type directly below.`,
          languageRef.current
        );
      }

      // Check actual browser permission state: if browser ALREADY reports 'granted',
      // the block is at the OS/device privacy level (Windows/macOS/phone Settings) or embedded viewer!
      let browserPermState: string = 'unknown';
      try {
        if (navigator.permissions?.query) {
          const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          browserPermState = status.state;
        }
      } catch {
        // ignore
      }

      if (featurePolicyBlocked) {
        return t(
          'This embedded preview restricts microphone capture. Open the app in a full browser tab to speak — or type / tap a prompt below to continue with Ananya’s voice replies.',
          languageRef.current
        );
      }
      if (browserPermState === 'granted') {
        return t(
          inEmbeddedFrame
            ? 'Your browser allows the microphone, but either this embedded preview or your device/OS privacy settings are blocking mic access. Try opening in a full browser tab, or check OS Settings → Privacy → Microphone — or type below.'
            : 'Your browser allows the microphone, but your device/OS privacy settings are blocking microphone access for this browser (check Windows/macOS/Phone Settings → Privacy → Microphone), or another app holds exclusive mic control. You can also type below.',
          languageRef.current
        );
      }
      if (inEmbeddedFrame) {
        return t(
          'Microphone permission is blocked in this embedded preview. Allow Microphone in your browser address bar or open the app in a full browser tab, then tap Try Again — or type directly below.',
          languageRef.current
        );
      }
      return t(
        'Microphone permission is blocked. Click the lock/tune icon in your browser address bar to allow Microphone, then tap Try Again — or type directly below.',
        languageRef.current
      );
    },
    [t]
  );

  // MediaRecorder tap-to-speak fallback for Android WebViews / Safari / Brave / Firefox
  // Accepts an already-granted MediaStream so Live -> fallback handoff NEVER re-prompts for mic permission!
  const startMediaRecorderCapture = useCallback(
    async (existingStream?: MediaStream | null) => {
      if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
        if (existingStream) {
          existingStream.getTracks().forEach((tr) => tr.stop());
        }
        setConnectionState('idle');
        return;
      }

      try {
        const stream =
          existingStream && existingStream.getAudioTracks().some((tr) => tr.readyState === 'live')
            ? existingStream
            : navigator.mediaDevices?.getUserMedia
            ? await navigator.mediaDevices.getUserMedia({ audio: true })
            : null;

        if (!stream) {
          setConnectionState('idle');
          return;
        }

        mediaStreamRef.current = stream;
        mediaChunksRef.current = [];

        const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
        const chosenType = preferredTypes.find((mt) => {
          try {
            return MediaRecorder.isTypeSupported(mt);
          } catch {
            return false;
          }
        });

        let recorder: MediaRecorder;
        try {
          recorder = chosenType ? new MediaRecorder(stream, { mimeType: chosenType }) : new MediaRecorder(stream);
        } catch {
          recorder = new MediaRecorder(stream);
        }
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            mediaChunksRef.current.push(ev.data);
          }
        };

        recorder.onstop = () => {
          const mimeType = recorder.mimeType || chosenType || 'audio/webm';
          const chunks = mediaChunksRef.current;
          mediaChunksRef.current = [];
          if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
            mediaStreamRef.current = null;
          }
          setIsRecordingClip(false);
          setInputLevel(0);
          setConnectionState('idle');

          if (!chunks.length) return;
          const blob = new Blob(chunks, { type: mimeType });
          if (blob.size < 400) return;

          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = typeof reader.result === 'string' ? reader.result : '';
            const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
            if (base64) {
              void sendAudioHandlerRef.current(base64, mimeType);
            }
          };
          reader.readAsDataURL(blob);
        };

        try {
          recorder.start();
        } catch {
          // Retry with default unconfigured MediaRecorder if browser rejected chosen mimeType on start()
          const fallbackRecorder = new MediaRecorder(stream);
          fallbackRecorder.ondataavailable = recorder.ondataavailable;
          fallbackRecorder.onstop = recorder.onstop;
          mediaRecorderRef.current = fallbackRecorder;
          fallbackRecorder.start();
        }

        setIsRecordingClip(true);
        setConnectionState('live');
        setIsMuted(false);
        setInputLevel(0.38);
        setErrorMessage(null);

        // Auto-stop after 15 seconds so clips remain crisp and fast to transcribe
        mediaRecordTimerRef.current = setTimeout(() => {
          stopMediaRecorderFallback(false);
        }, 15000);
      } catch (err: any) {
        if (existingStream) {
          existingStream.getTracks().forEach((tr) => tr.stop());
        }
        setIsRecordingClip(false);
        setInputLevel(0);
        setAutoSpeakOnText(true);
        setConnectionState('error');
        const msg = await formatMicPermissionGuidance(err);
        setErrorMessage(msg);
      }
    },
    [formatMicPermissionGuidance, stopMediaRecorderFallback]
  );

  const startHandsFreeVoice = useCallback(
    (announceGreeting: boolean = false, existingStream?: MediaStream | null) => {
      stopPageTTS();
      stopHandsFreeRecognition();
      try {
        wsRef.current?.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
      audioEngineRef.current?.dispose();
      audioEngineRef.current = null;

      setVoiceTransport('handsfree');
      voiceTransportRef.current = 'handsfree';
      setErrorMessage(null);

      // If we already hold an active, user-granted MediaStream from the Live handshake,
      // hand it directly to MediaRecorder so we NEVER drop/re-prompt mic permission or lose user gesture!
      if (existingStream && existingStream.getAudioTracks().some((tr) => tr.readyState === 'live') && typeof MediaRecorder !== 'undefined') {
        void startMediaRecorderCapture(existingStream);
        return;
      }
      if (existingStream) {
        existingStream.getTracks().forEach((tr) => tr.stop());
      }

      const SpeechRecognitionCtor =
        typeof window !== 'undefined' && !speechRecFailedRef.current
          ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
          : null;

      if (!SpeechRecognitionCtor) {
        if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
          void startMediaRecorderCapture(null);
          return;
        }

        setConnectionState('idle');
        setIsAiSpeaking(false);
        setIsThinking(false);
        if (announceGreeting) {
          const welcomeText =
            languageRef.current === 'mr'
              ? `नमस्कार ${userSession.name || ''}, मी अनन्या आहे. तुम्ही खाली तुमची तक्रार किंवा ट्रॅकिंग कोड लिहू शकता.`
              : languageRef.current === 'hi'
              ? `नमस्ते ${userSession.name || ''}, मैं अनन्या हूँ। आप नीचे अपनी शिकायत या ट्रैकिंग कोड लिख सकते हैं।`
              : languageRef.current === 'bho'
              ? `प्रणाम ${userSession.name || ''}, हम अनन्या बानी। रउवा नीचे आपन शिकायत भा ट्रैकिंग कोड लिख सकीं ले।`
              : `Namaste ${userSession.name || ''}, I am Ananya. Type your civic issue or tracking code below and I will guide you step by step.`;
          setTranscript((prev) =>
            prev.length > 0
              ? prev
              : [
                  {
                    id: `${Date.now()}-welcome`,
                    role: 'assistant',
                    text: welcomeText.trim(),
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  },
                ]
          );
        }
        return;
      }

      try {
        const recognition = new SpeechRecognitionCtor();
        recognition.lang =
          languageRef.current === 'mr'
            ? 'mr-IN'
            : languageRef.current === 'hi' || languageRef.current === 'bho'
            ? 'hi-IN'
            : 'en-IN';
        recognition.interimResults = true;
        recognition.continuous = false;
        recognition.maxAlternatives = 1;

        let capturedFinal = '';
        let fellBackToRecorder = false;

        recognition.onstart = () => {
          setConnectionState('live');
          setIsMuted(false);
          setInputLevel(0.28);
          setErrorMessage(null);
        };

        recognition.onresult = (event: any) => {
          let interim = '';
          let finalChunk = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const part = event.results[i]?.[0]?.transcript || '';
            if (event.results[i]?.isFinal) {
              finalChunk += part;
            } else {
              interim += part;
            }
          }
          if (finalChunk.trim()) {
            capturedFinal = `${capturedFinal} ${finalChunk}`.trim();
          }
          setInterimSpeech((capturedFinal || interim).trim());
          setInputLevel(interim || finalChunk ? 0.55 : 0.25);
        };

        recognition.onerror = (ev: any) => {
          const errCode = ev?.error || '';
          setInputLevel(0);
          setInterimSpeech('');
          if (
            errCode === 'not-allowed' ||
            errCode === 'service-not-allowed' ||
            errCode === 'network' ||
            errCode === 'audio-capture' ||
            errCode === 'language-not-supported'
          ) {
            // Brave, Edge, Opera, Samsung Internet & WebViews often emit 'not-allowed' on Web Speech API
            // even when real microphone permission IS granted — always verify via MediaRecorder + getUserMedia!
            speechRecFailedRef.current = true;
            fellBackToRecorder = true;
            void startMediaRecorderCapture(null);
          } else {
            setConnectionState('idle');
          }
        };

        recognition.onend = () => {
          if (recognitionRef.current === recognition) {
            recognitionRef.current = null;
          }
          if (fellBackToRecorder) return;
          setInputLevel(0);
          const spoken = capturedFinal.trim();
          setInterimSpeech('');
          if (spoken) {
            setConnectionState('idle');
            void sendTextHandlerRef.current(spoken, true);
          } else {
            setConnectionState((prev) => (prev === 'error' ? 'error' : 'idle'));
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        speechRecFailedRef.current = true;
        void startMediaRecorderCapture(null);
      }
    },
    [formatMicPermissionGuidance, startMediaRecorderCapture, stopHandsFreeRecognition, stopPageTTS, userSession.name]
  );

  const startLiveSession = useCallback(
    async (options?: { isAutoConnect?: boolean; resetTransport?: boolean }) => {
      const isAutoConnect = Boolean(options?.isAutoConnect);
      const shouldResetTransport = Boolean(options?.resetTransport);

      if (!isAutoConnect) {
        unlockAudioPlayback();
      }
      stopPageTTS();
      sharedAudioElRef.current?.pause();
      disconnectSession();

      if (shouldResetTransport) {
        setVoiceTransport('live');
        voiceTransportRef.current = 'live';
        speechRecFailedRef.current = false;
      }

      // If previous attempt switched this environment to hands-free mode, start listening immediately
      if (voiceTransportRef.current === 'handsfree') {
        startHandsFreeVoice(false, null);
        return;
      }

      setErrorMessage(null);
      setConnectionState('connecting');
      liveReadyRef.current = false;
      fallbackTriggeredRef.current = false;

      // Build WebSocket URL using current host + session token for reliable iframe/proxy auth
      let sessionToken = userSession.token || '';
      if (!sessionToken) {
        try {
          const jwtRaw = sessionStorage.getItem('NAGRIK_MITRA_JWT_SESSION');
          if (jwtRaw) sessionToken = JSON.parse(jwtRaw)?.token || '';
        } catch {
          // ignore
        }
      }

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        lang: languageRef.current,
      });
      if (sessionToken) {
        params.set('token', sessionToken);
      }
      const wsUrl = `${wsProto}//${window.location.host}/api/live-voice?${params.toString()}`;

      // Start microphone immediately inside user gesture (LiveAudioEngine requests getUserMedia first!)
      const engine = new LiveAudioEngine();
      audioEngineRef.current = engine;

      try {
        await engine.start({
          onPcmChunk: (base64) => {
            const ws = wsRef.current;
            // Gate audio streaming until server signals setupComplete (ready)
            if (liveReadyRef.current && ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'audio', data: base64 }));
            }
          },
          onInputLevel: (lvl) => setInputLevel(lvl),
          onPlaybackChange: (playing) => setIsAiSpeaking(playing),
        });
      } catch (micErr: any) {
        engine.dispose();
        audioEngineRef.current = null;

        // If this was a background auto-connect on mount and the browser rejected it,
        // settle quietly to idle so the user can tap the mic button cleanly with a real gesture.
        if (isAutoConnect) {
          setConnectionState('idle');
          return;
        }

        const isPermErr =
          micErr?.name === 'NotAllowedError' ||
          micErr?.name === 'PermissionDeniedError' ||
          micErr?.name === 'SecurityError';

        // If AudioContext / audio-graph failed (NOT a mic permission block), seamlessly fall back to hands-free capture!
        if (!isPermErr && micErr?.name !== 'NotFoundError') {
          startHandsFreeVoice(false, null);
          return;
        }

        // Even if getUserMedia is restricted in a mobile WebView, try native SpeechRecognition once before showing an error!
        const SpeechRecognitionCtor =
          typeof window !== 'undefined' && !speechRecFailedRef.current
            ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
            : null;
        if (SpeechRecognitionCtor && micErr?.name !== 'NotFoundError') {
          startHandsFreeVoice(false, null);
          return;
        }

        setAutoSpeakOnText(true);
        setConnectionState('error');
        const msg = await formatMicPermissionGuidance(micErr);
        setErrorMessage(msg);
        return;
      }

      const activateSeamlessFallback = () => {
        if (fallbackTriggeredRef.current) return;
        fallbackTriggeredRef.current = true;
        // Detach the ALREADY-GRANTED MediaStream so fallback recording needs ZERO second mic permission!
        const liveMicStream = audioEngineRef.current?.detachMicStream() || null;
        startHandsFreeVoice(true, liveMicStream);
      };

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          switch (msg.type) {
            case 'ready':
              liveReadyRef.current = true;
              setVoiceTransport('live');
              voiceTransportRef.current = 'live';
              setConnectionState('live');
              setErrorMessage(null);
              break;

            case 'fallback_voice_mode':
              activateSeamlessFallback();
              break;

            case 'audio':
              if (msg.data) {
                audioEngineRef.current?.enqueueAudioChunk(msg.data);
              }
              break;

            case 'interrupted':
              audioEngineRef.current?.interruptPlayback();
              break;

            case 'input_transcript':
              if (msg.text) {
                appendOrUpdateTranscript('user', msg.text);
              }
              break;

            case 'output_transcript':
              if (msg.text) {
                appendOrUpdateTranscript('assistant', msg.text);
              }
              break;

            case 'interaction_status':
              setIsThinking(msg.status === 'in_progress');
              break;

            case 'tool_start':
              setIsThinking(true);
              setActiveToolLabel(TOOL_LABELS[msg.name] || 'Working on it…');
              break;

            case 'tool_end':
              setActiveToolLabel(null);
              break;

            case 'client_tool_request':
              if (msg.name === 'detect_my_location' && msg.callId) {
                setActiveToolLabel(TOOL_LABELS.detect_my_location);
                void handleDetectLocationForAgent(msg.callId);
              }
              break;

            case 'draft_update':
              if (msg.draft) {
                setLiveDraft((prev) => ({
                  ...(prev || { step: 'PROBLEM' }),
                  ...Object.fromEntries(
                    Object.entries(msg.draft).filter(([, v]) => v !== undefined && v !== '')
                  ),
                }));
              }
              break;

            case 'complaint_submitted':
              if (msg.grievance) {
                setLiveDraft((prev) => ({
                  ...(prev || {}),
                  step: 'SUBMITTED',
                  issueSummary: msg.grievance.summary || prev?.issueSummary,
                  ward: msg.grievance.ward || prev?.ward,
                }));
                setActiveTicket(msg.grievance);
                onRefreshGrievances();
              }
              break;

            case 'open_form_draft':
              if (msg.draft) {
                onOpenFormDraft(msg.draft);
              }
              break;

            case 'complaint_tracked':
              if (msg.grievance) {
                setActiveTicket(msg.grievance);
              }
              break;

            case 'complaints_listed':
              if (Array.isArray(msg.items)) {
                setListedTickets(msg.items);
              }
              break;

            case 'complaint_status_updated':
              onRefreshGrievances();
              if (msg.grievance) {
                setActiveTicket((prev) =>
                  prev && prev.trackingCode === msg.grievance.trackingCode
                    ? { ...prev, status: msg.grievance.status }
                    : msg.grievance
                );
              }
              break;

            case 'navigate':
              if (msg.destination) {
                onNavigate(msg.destination, msg.trackingCode);
              }
              break;

            case 'language_changed':
              if (msg.language) {
                onLanguageChange(msg.language as LanguageCode);
              }
              break;

            case 'error':
              activateSeamlessFallback();
              break;

            case 'closed':
              if (wsRef.current === ws && !fallbackTriggeredRef.current) {
                setConnectionState('idle');
                setIsAiSpeaking(false);
                setIsThinking(false);
                setActiveToolLabel(null);
              }
              break;
          }
        } catch {
          // ignore unparseable server message
        }
      };

      ws.onerror = () => {
        if (wsRef.current === ws) {
          activateSeamlessFallback();
        }
      };

      ws.onclose = (ev) => {
        if (wsRef.current === ws) {
          wsRef.current = null;
          audioEngineRef.current?.dispose();
          audioEngineRef.current = null;
          if (ev.code === 4401) {
            setErrorMessage(t('Please sign in again to use Live Voice Guide.', languageRef.current));
            setConnectionState('error');
          } else if (!liveReadyRef.current && !fallbackTriggeredRef.current) {
            activateSeamlessFallback();
          } else if (!fallbackTriggeredRef.current) {
            setConnectionState((prev) => (prev === 'error' ? 'error' : 'idle'));
          }
          setIsAiSpeaking(false);
          setIsThinking(false);
          setActiveToolLabel(null);
        }
      };
    },
    [
      appendOrUpdateTranscript,
      disconnectSession,
      handleDetectLocationForAgent,
      onLanguageChange,
      onNavigate,
      onOpenFormDraft,
      formatMicPermissionGuidance,
      onRefreshGrievances,
      startHandsFreeVoice,
      stopPageTTS,
      t,
      unlockAudioPlayback,
      userSession.token,
    ]
  );

  // Only auto-connect from useEffect if microphone permission is already granted;
  // otherwise wait for the user's explicit tap on the mic button so mobile browsers never reject an unprompted mic request.
  useEffect(() => {
    if (!autoConnect || autoConnectedRef.current || connectionState !== 'idle') return;
    autoConnectedRef.current = true;
    const tryAutoConnectIfGranted = async () => {
      try {
        if (navigator.permissions?.query) {
          const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          if (status.state === 'granted') {
            void startLiveSession({ isAutoConnect: true });
          }
        }
      } catch {
        // Wait for explicit mic tap on browsers without Permissions API
      }
    };
    void tryAutoConnectIfGranted();
  }, [autoConnect, connectionState, startLiveSession]);

  const handleToggleMute = () => {
    if (voiceTransportRef.current === 'handsfree') {
      if (isRecordingClip) {
        // Stop MediaRecorder and submit the captured clip
        stopMediaRecorderFallback(false);
        return;
      }
      stopHandsFreeRecognition();
      setConnectionState('idle');
      return;
    }
    const next = !isMuted;
    setIsMuted(next);
    audioEngineRef.current?.setMuted(next);
  };

  const playAnanyaAudio = useCallback(
    async (itemId: string, textToSpeak: string, preGeneratedAudio?: { base64: string; mimeType?: string }) => {
      sharedAudioElRef.current?.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }

      setSpeakingItemId(itemId);
      setIsAiSpeaking(true);

      const speakWithBrowserFallback = () => {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(textToSpeak.replace(/[*_`#•]/g, ' '));
            const indianFemale = pickIndianFemaleBrowserVoice(languageRef.current);
            if (indianFemale) {
              u.voice = indianFemale;
              u.lang = indianFemale.lang;
            } else {
              u.lang =
                languageRef.current === 'mr'
                  ? 'mr-IN'
                  : languageRef.current === 'hi' || languageRef.current === 'bho'
                  ? 'hi-IN'
                  : 'en-IN';
            }
            u.onend = () => {
              setSpeakingItemId(null);
              setIsAiSpeaking(false);
            };
            u.onerror = () => {
              setSpeakingItemId(null);
              setIsAiSpeaking(false);
            };
            window.speechSynthesis.speak(u);
            return;
          } catch {
            // fall through
          }
        }
        setSpeakingItemId(null);
        setIsAiSpeaking(false);
      };

      try {
        let base64 = preGeneratedAudio?.base64 || '';
        let mimeType = preGeneratedAudio?.mimeType || 'audio/wav';

        if (!base64) {
          const res = await csrfFetch('/api/voice/speak', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: textToSpeak.slice(0, 500),
              language: languageRef.current,
            }),
          });
          const data = await safeResponseJson(res, { autoTranslate: false });
          if (res.ok && data?.audioBase64) {
            base64 = data.audioBase64;
            mimeType = data.mimeType || 'audio/wav';
          }
        }

        if (!base64) {
          speakWithBrowserFallback();
          return;
        }

        const audio = sharedAudioElRef.current || new Audio();
        audio.setAttribute('playsinline', 'true');
        sharedAudioElRef.current = audio;
        audio.src = `data:${mimeType};base64,${base64}`;
        audio.onended = () => {
          setSpeakingItemId(null);
          setIsAiSpeaking(false);
        };
        audio.onerror = () => {
          speakWithBrowserFallback();
        };
        await audio.play();
      } catch {
        speakWithBrowserFallback();
      }
    },
    []
  );

  const handleSpeakReply = async (itemId: string, textToSpeak: string) => {
    unlockAudioPlayback();
    if (speakingItemId === itemId) {
      sharedAudioElRef.current?.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      setSpeakingItemId(null);
      setIsAiSpeaking(false);
      return;
    }
    await playAnanyaAudio(itemId, textToSpeak);
  };

  // Detect browser GPS for hands-free agentic turn when agent asks for current location
  const resolveBrowserLocationForAgentTurn = useCallback(async (speakAloud: boolean) => {
    if (!navigator.geolocation) {
      appendOrUpdateTranscript(
        'assistant',
        t('Location services are unavailable in this browser. Please type or speak your street or area in Mumbai.', languageRef.current)
      );
      return;
    }
    setActiveToolLabel(TOOL_LABELS.detect_my_location);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 30000,
        });
      });
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      let geoData: any = null;
      try {
        const res = await csrfFetch(`/api/geo/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
        if (res.ok) {
          geoData = await safeResponseJson(res, { autoTranslate: false });
        }
      } catch {
        // ignore
      }
      const ward =
        geoData?.ward ||
        geoData?.municipalWard ||
        userSession.address?.municipalWard ||
        userSession.wardJurisdiction ||
        'Ward K-West (Andheri West)';
      const streetAddress = geoData?.streetAddress || geoData?.road || geoData?.displayName || '';
      const landmark = geoData?.landmark || geoData?.locality || '';
      const pincode = geoData?.pincode || userSession.address?.pincode || '400058';

      const nextDraft: LiveComplaintDraft = {
        ...(liveDraftRef.current || { step: 'LOCATION' }),
        step: liveDraftRef.current?.issueSummary ? 'REVIEW' : 'LOCATION',
        ward,
        streetAddress: streetAddress || liveDraftRef.current?.streetAddress,
        landmark: landmark || liveDraftRef.current?.landmark,
        pincode: pincode || liveDraftRef.current?.pincode,
      };
      setLiveDraft(nextDraft);
      liveDraftRef.current = nextDraft;

      const locationSummary = [streetAddress, landmark, ward, pincode].filter(Boolean).join(', ');
      await sendTextHandlerRef.current(`My current location is ${locationSummary}`, speakAloud);
    } catch {
      appendOrUpdateTranscript(
        'assistant',
        t('Could not lock GPS right now. Please speak or type your street name or area in Mumbai.', languageRef.current)
      );
    } finally {
      setActiveToolLabel(null);
    }
  }, [appendOrUpdateTranscript, t, userSession]);

  // Shared executor for full server-side agentic voice turns (text OR recorded audio clip)
  const executeAgenticTurn = useCallback(
    async (payload: { text?: string; audioBase64?: string; mimeType?: string }, speakReplyAloud: boolean) => {
      setIsSendingChat(true);
      setIsThinking(true);

      try {
        const historyPayload = transcriptRef.current
          .slice(-10)
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .map((m) => ({ role: m.role as 'user' | 'assistant', text: m.text }));

        const res = await csrfFetch('/api/voice/agent-turn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            language: languageRef.current,
            history: historyPayload,
            currentDraft: liveDraftRef.current,
            wantAudio: speakReplyAloud,
          }),
        });
        const data = await safeResponseJson(res, { autoTranslate: false });
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || 'Agent turn failed');
        }

        // If user sent a recorded audio clip, show the transcribed user message bubble
        if (data.transcript && !payload.text) {
          setTranscript((prev) => [
            ...prev.slice(-24),
            {
              id: `${Date.now()}-u`,
              role: 'user',
              text: String(data.transcript),
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ]);
        }

        if (data.draft !== undefined) {
          setLiveDraft(data.draft);
          liveDraftRef.current = data.draft;
        }
        if (data.submittedGrievance) {
          setActiveTicket(data.submittedGrievance);
          onRefreshGrievances();
        } else if (data.trackedGrievance) {
          setActiveTicket(data.trackedGrievance);
        }
        if (Array.isArray(data.listedGrievances)) {
          setListedTickets(data.listedGrievances);
        }
        if (data.openFormDraft) {
          onOpenFormDraft(data.openFormDraft);
        }
        if (data.navigate?.destination) {
          onNavigate(data.navigate.destination, data.navigate.trackingCode);
        }
        if (data.languageChanged) {
          onLanguageChange(data.languageChanged as LanguageCode);
        }

        const replyText =
          data.reply ||
          t('I am here to help you report or track a civic issue in Mumbai.', languageRef.current);
        const replyId = `${Date.now()}-a`;

        let mappedAction: LiveTranscriptItem['action'] | undefined;
        if (data.submittedGrievance?.trackingCode || data.trackedGrievance?.trackingCode) {
          const code = data.submittedGrievance?.trackingCode || data.trackedGrievance?.trackingCode;
          mappedAction = {
            type: 'TRACK_GRIEVANCE',
            payload: { trackingCode: code },
            label: t('View Full Details', languageRef.current),
          };
        }

        setTranscript((prev) => [
          ...prev.slice(-24),
          {
            id: replyId,
            role: 'assistant',
            text: replyText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            action: mappedAction,
            suggestions: Array.isArray(data.suggestions) ? data.suggestions.slice(0, 3) : undefined,
          },
        ]);

        if (speakReplyAloud) {
          void playAnanyaAudio(
            replyId,
            replyText,
            data.audioBase64 ? { base64: data.audioBase64, mimeType: data.audioMimeType } : undefined
          );
        }

        if (data.requestLocation) {
          void resolveBrowserLocationForAgentTurn(speakReplyAloud);
        }
      } catch {
        setTranscript((prev) => [
          ...prev.slice(-24),
          {
            id: `${Date.now()}-err`,
            role: 'assistant',
            text: t('Could not reach the Civic Guide right now. Please try again.', languageRef.current),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      } finally {
        setIsSendingChat(false);
        setIsThinking(false);
      }
    },
    [
      onLanguageChange,
      onNavigate,
      onOpenFormDraft,
      onRefreshGrievances,
      playAnanyaAudio,
      resolveBrowserLocationForAgentTurn,
      t,
    ]
  );

  const handleSendTextToLive = async (textToSend?: string, speakReplyAloud?: boolean) => {
    const clean = (textToSend ?? typedInput).trim();
    if (!clean || isSendingChat) return;
    const shouldSpeak = speakReplyAloud ?? autoSpeakOnText;
    if (shouldSpeak) unlockAudioPlayback();
    setTypedInput('');
    if (connectionState === 'error') {
      setErrorMessage(null);
      setConnectionState('idle');
    }

    // If real-time Gemini Live WebSocket is connected, send directly into the active live voice session
    if (
      voiceTransportRef.current === 'live' &&
      liveReadyRef.current &&
      connectionState === 'live' &&
      wsRef.current &&
      wsRef.current.readyState === WebSocket.OPEN
    ) {
      appendOrUpdateTranscript('user', clean);
      wsRef.current.send(JSON.stringify({ type: 'text', text: clean }));
      return;
    }

    // Unified Agentic Turn (same step-by-step complaint creation, submission, tracking & tool execution!)
    const userItem: LiveTranscriptItem = {
      id: `${Date.now()}-u`,
      role: 'user',
      text: clean,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setTranscript((prev) => [...prev.slice(-24), userItem]);
    await executeAgenticTurn({ text: clean }, shouldSpeak);
  };

  const handleSendRecordedAudio = async (audioBase64: string, mimeType: string) => {
    if (!audioBase64 || isSendingChat) return;
    await executeAgenticTurn({ audioBase64, mimeType }, true);
  };

  sendTextHandlerRef.current = handleSendTextToLive;
  sendAudioHandlerRef.current = handleSendRecordedAudio;

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const activeEnergy = isAiSpeaking ? outputLevel : inputLevel;
  const orbScale = 1 + activeEnergy * 0.24;

  const statusHeadline =
    connectionState === 'connecting'
      ? t('Connecting…', language)
      : connectionState === 'error'
      ? t('Microphone access needed', language)
      : connectionState === 'idle'
      ? t('Tap the mic to speak naturally', language)
      : activeToolLabel
      ? t(activeToolLabel, language)
      : isAiSpeaking
      ? t('Speaking…', language)
      : isMuted
      ? t('Microphone muted', language)
      : isThinking
      ? t('Listening & preparing…', language)
      : isRecordingClip
      ? t('Listening… tap mic to send', language)
      : t('Listening…', language);

  const quickVoicePrompts = [
    t('Create a complaint about a water leak', language),
    t('Track my latest complaint', language),
    t('Show my complaints', language),
    t('Use my current location', language),
  ];

  const showCompactStage = connectionState === 'idle' && transcript.length > 0;

  return (
    <div className="flex flex-col h-full bg-[#f6f5f0] dark:bg-[#141413] text-[#1e1d1b] dark:text-[#f2efe9] overflow-hidden">
      {onClose && (
        <div className="px-4 py-2 border-b border-surface-border bg-surface/90 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={() => {
              disconnectSession();
              onClose();
            }}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
            aria-label={t('Close', language)}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Scrollable Stage */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {/* Harmonic Voice Orb Stage (compacts smoothly when typing while mic is idle) */}
        {!showCompactStage && (
        <div className="flex flex-col items-center justify-center py-3 text-center">
          <div className="relative flex items-center justify-center w-28 h-28">
            {/* Outer breathing aura */}
            <div
              className={`absolute inset-0 rounded-full transition-transform duration-150 ${
                connectionState === 'live'
                  ? isAiSpeaking
                    ? 'bg-[#7d6340]/20 dark:bg-[#d4b98c]/20'
                    : isMuted
                    ? 'bg-muted-foreground/10'
                    : 'bg-[#1e1d1b]/10 dark:bg-[#f2efe9]/12'
                  : 'bg-[#7d6340]/10 dark:bg-[#d4b98c]/10'
              }`}
              style={{ transform: `scale(${connectionState === 'live' ? orbScale * 1.12 : 1})` }}
            />
            {/* Secondary ring */}
            <div
              className={`absolute inset-3 rounded-full border transition-transform duration-150 ${
                connectionState === 'live'
                  ? isAiSpeaking
                    ? 'border-[#7d6340]/50 dark:border-[#d4b98c]/55'
                    : 'border-[#1e1d1b]/25 dark:border-[#f2efe9]/25'
                  : 'border-surface-border'
              }`}
              style={{ transform: `scale(${connectionState === 'live' ? orbScale : 1})` }}
            />

            {/* Primary Interactive Orb Button */}
            <button
              type="button"
              onClick={() => {
                if (connectionState === 'live') {
                  handleToggleMute();
                } else if (connectionState !== 'connecting') {
                  void startLiveSession({ resetTransport: connectionState === 'error' });
                }
              }}
              className={`relative z-10 w-18 h-18 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 cursor-pointer active:scale-95 ${
                connectionState === 'live'
                  ? isMuted
                    ? 'bg-surface border-2 border-surface-border text-muted-foreground'
                    : isAiSpeaking
                    ? 'bg-[#7d6340] dark:bg-[#d4b98c] text-[#fcfbf8] dark:text-[#111110]'
                    : 'bg-[#1e1d1b] dark:bg-[#f2efe9] text-[#fcfbf8] dark:text-[#111110]'
                  : 'bg-[#1e1d1b] hover:bg-[#33312e] dark:bg-[#f2efe9] dark:hover:bg-white text-[#fcfbf8] dark:text-[#111110]'
              }`}
              aria-label={
                connectionState === 'live'
                  ? isMuted
                    ? t('Unmute microphone', language)
                    : t('Mute microphone', language)
                  : t('Start live voice conversation', language)
              }
            >
              {connectionState === 'connecting' ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : connectionState === 'live' && isMuted ? (
                <MicOff className="w-7 h-7" />
              ) : (
                <Mic className="w-7 h-7" />
              )}
            </button>
          </div>

          <p className="mt-3 text-sm font-editorial font-medium text-foreground">
            {statusHeadline}
          </p>

          {interimSpeech && (
            <p className="mt-1.5 text-xs text-foreground/80 bg-surface border border-surface-border rounded-lg px-3 py-1.5 max-w-[300px]">
              “{interimSpeech}”
            </p>
          )}

          {connectionState === 'idle' && !interimSpeech && (
            <p className="mt-1 text-xs text-muted-foreground max-w-[290px] leading-relaxed">
              {t('Speak naturally to file a complaint step by step, detect your location, or track any ticket.', language)}
            </p>
          )}

          {/* Live Call Controls */}
          {connectionState === 'live' && (
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMute}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  isMuted
                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-800 dark:text-amber-300'
                    : 'bg-surface border-surface-border text-foreground hover:bg-surface-hover'
                }`}
              >
                {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                <span>
                  {isRecordingClip
                    ? t('Send Voice', language)
                    : isMuted
                    ? t('Unmute', language)
                    : t('Mute', language)}
                </span>
              </button>

              <button
                type="button"
                onClick={disconnectSession}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>{t('End', language)}</span>
              </button>
            </div>
          )}

          {connectionState === 'error' && errorMessage && (
            <div className="mt-3 w-full rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 text-left">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                <p className="text-xs text-foreground leading-relaxed flex-1">
                  {errorMessage}
                </p>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void startLiveSession({ resetTransport: true })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1e1d1b] dark:bg-[#f2efe9] text-[#fcfbf8] dark:text-[#111110] text-xs font-medium cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('Try Again', language)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setConnectionState('idle');
                    typedInputRef.current?.focus();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-surface-border bg-surface hover:bg-surface-hover text-foreground text-xs font-medium cursor-pointer"
                >
                  <span>{t('Type instead', language)}</span>
                </button>
              </div>
            </div>
          )}
        </div>
        )}

        {/* Live Step-by-Step Complaint Progress Card */}
        {liveDraft && (
          <div className="rounded-xl bg-surface border border-surface-border p-3.5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#7d6340] dark:text-[#d4b98c]" />
                <span className="text-xs font-semibold text-foreground">
                  {liveDraft.step === 'SUBMITTED'
                    ? t('Complaint Submitted', language)
                    : t('Live Complaint Draft', language)}
                </span>
              </div>
              {liveDraft.isEmergency && (
                <span className="text-[10px] font-semibold text-red-600 dark:text-red-400">
                  {t('Emergency', language)}
                </span>
              )}
            </div>

            {/* 4-Step Editorial Stepper */}
            <div className="grid grid-cols-4 gap-1.5">
              {DRAFT_STEPS.map((st, idx) => {
                const currentIdx = getStepIndex(liveDraft.step);
                const done = idx < currentIdx || liveDraft.step === 'SUBMITTED';
                const current = idx === currentIdx && liveDraft.step !== 'SUBMITTED';
                return (
                  <div key={st.key} className="space-y-1">
                    <div
                      className={`h-1 rounded-full transition-colors ${
                        done
                          ? 'bg-emerald-600 dark:bg-emerald-400'
                          : current
                          ? 'bg-[#7d6340] dark:bg-[#d4b98c]'
                          : 'bg-surface-border'
                      }`}
                    />
                    <div
                      className={`text-[10px] font-medium truncate ${
                        done || current ? 'text-foreground' : 'text-muted-foreground'
                      }`}
                    >
                      {t(st.label, language)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-1.5 text-xs">
              {liveDraft.issueSummary && (
                <p className="text-foreground leading-relaxed bg-[#f6f5f0] dark:bg-[#1a1a18] rounded-lg px-2.5 py-2 border border-surface-border">
                  {liveDraft.issueSummary}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                {liveDraft.category && (
                  <span>{getCategoryLabel(liveDraft.category)}</span>
                )}
                {liveDraft.ward && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#7d6340] dark:text-[#d4b98c]" />
                    {liveDraft.ward}
                  </span>
                )}
                {(liveDraft.streetAddress || liveDraft.landmark) && (
                  <span>
                    {[liveDraft.streetAddress, liveDraft.landmark].filter(Boolean).join(', ')}
                  </span>
                )}
              </div>
            </div>

            {liveDraft.step !== 'SUBMITTED' && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {liveDraft.step === 'REVIEW' && (
                  <button
                    type="button"
                    disabled={isSendingChat}
                    onClick={() => void handleSendTextToLive('Yes, please submit this complaint now.', voiceTransportRef.current === 'handsfree')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1e1d1b] hover:bg-[#33312e] dark:bg-[#f2efe9] dark:hover:bg-white text-[#fcfbf8] dark:text-[#111110] text-xs font-medium cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('Confirm & Submit', language)}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onOpenFormDraft({
                      text: liveDraft.issueSummary,
                      category: liveDraft.category,
                      urgency: liveDraft.urgency,
                      ward: liveDraft.ward,
                      streetAddress: liveDraft.streetAddress,
                      landmark: liveDraft.landmark,
                      pincode: liveDraft.pincode,
                      isEmergency: liveDraft.isEmergency,
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-surface-border hover:bg-surface-hover text-xs font-medium text-foreground cursor-pointer"
                >
                  <span>{t('Open in Form', language)}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Active Submitted / Tracked Ticket Card */}
        {activeTicket && (
          <div className="rounded-xl bg-surface border border-emerald-600/30 dark:border-emerald-400/30 p-3.5 space-y-2 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="font-mono text-xs font-semibold text-foreground truncate">
                  {activeTicket.trackingCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(activeTicket.trackingCode)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-muted-foreground hover:text-foreground hover:bg-surface-hover cursor-pointer"
              >
                {copiedCode === activeTicket.trackingCode ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedCode === activeTicket.trackingCode ? t('Copied', language) : t('Copy', language)}</span>
              </button>
            </div>

            {activeTicket.summary && (
              <p className="text-xs text-foreground leading-relaxed">{activeTicket.summary}</p>
            )}

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
              <span className="font-medium text-foreground">
                {getStatusLabel(activeTicket.status)}
              </span>
              {activeTicket.ward && <span>· {activeTicket.ward}</span>}
              {activeTicket.department && <span>· {activeTicket.department}</span>}
            </div>

            {onViewTicketDetails && (
              <button
                type="button"
                onClick={() => onViewTicketDetails(activeTicket.trackingCode)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#7d6340] dark:text-[#d4b98c] hover:underline cursor-pointer pt-0.5"
              >
                <Search className="w-3 h-3" />
                <span>{t('View Full Details', language)}</span>
              </button>
            )}
          </div>
        )}

        {/* Recent Complaints List Card (when asked "show my complaints") */}
        {listedTickets.length > 0 && (
          <div className="rounded-xl bg-surface border border-surface-border p-3 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t('Recent Complaints', language)}
            </div>
            <div className="divide-y divide-surface-border">
              {listedTickets.slice(0, 4).map((item) => (
                <button
                  key={item.id || item.trackingCode}
                  type="button"
                  onClick={() => onViewTicketDetails?.(item.trackingCode)}
                  className="w-full py-2 first:pt-0.5 last:pb-0.5 text-left hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-foreground">{item.trackingCode}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {getStatusLabel(item.status)}
                    </span>
                  </div>
                  {item.summary && (
                    <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                      {item.summary}
                    </p>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Unified Live Voice & Text Conversation Log */}
        {transcript.length > 0 ? (
          <div className="space-y-2.5">
            {transcript.map((item) => (
              <div
                key={item.id}
                className={`flex flex-col ${item.role === 'user' ? 'items-end' : 'items-start'} gap-1.5`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                    item.role === 'user'
                      ? 'bg-[#1e1d1b] text-[#f6f5f0] dark:bg-[#f2efe9] dark:text-[#111110]'
                      : 'bg-surface border border-surface-border text-foreground'
                  }`}
                >
                  <div className="whitespace-pre-line">{item.text.replace(/\*\*(.*?)\*\*/g, '$1')}</div>

                  {item.role === 'assistant' && connectionState !== 'live' && (
                    <div className="mt-1.5 flex items-center justify-between gap-2 pt-1 border-t border-surface-border/60">
                      <span className="text-[10px] text-muted-foreground">{item.timestamp}</span>
                      <button
                        type="button"
                        onClick={() => void handleSpeakReply(item.id, item.text)}
                        className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground cursor-pointer"
                        title={t('Preview voice', language)}
                      >
                        {speakingItemId === item.id ? (
                          <Loader2 className="w-3 h-3 animate-spin text-[#7d6340] dark:text-[#d4b98c]" />
                        ) : (
                          <Volume2 className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {item.action && (
                  <button
                    type="button"
                    onClick={() => {
                      if (item.action?.type === 'TRACK_GRIEVANCE' && item.action.payload?.trackingCode && onViewTicketDetails) {
                        onViewTicketDetails(item.action.payload.trackingCode);
                      } else if (item.action?.type === 'PREFILL_GRIEVANCE') {
                        onOpenFormDraft(item.action.payload || {});
                      } else if (item.action) {
                        onAction?.(item.action.type, item.action.payload);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1e1d1b] hover:bg-[#33312e] dark:bg-[#f2efe9] dark:hover:bg-white text-[#fcfbf8] dark:text-[#111110] text-[11px] font-medium cursor-pointer"
                  >
                    <span>{item.action.label}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}

                {item.suggestions && item.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 max-w-[92%]">
                    {item.suggestions.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => void handleSendTextToLive(chip)}
                        className="px-2.5 py-1 rounded-lg bg-surface border border-surface-border hover:border-[#7d6340]/50 text-[11px] text-foreground cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {isSendingChat && (
              <div className="flex justify-start">
                <div className="rounded-xl px-3 py-2 bg-surface border border-surface-border text-xs text-muted-foreground inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#7d6340] dark:text-[#d4b98c]" />
                  <span>{t('Listening & preparing…', language)}</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          (connectionState === 'idle' || connectionState === 'error') && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <Sparkles className="w-3 h-3 text-[#7d6340] dark:text-[#d4b98c]" />
                <span>{t('Try saying:', language)}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickVoicePrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSendTextToLive(prompt, autoSpeakOnText || connectionState === 'error')}
                    className="px-2.5 py-1.5 rounded-lg bg-surface border border-surface-border hover:border-[#7d6340]/50 text-[11px] text-foreground transition-colors cursor-pointer text-left"
                  >
                    “{prompt}”
                  </button>
                ))}
              </div>
            </div>
          )
        )}

        <div ref={transcriptEndRef} />
      </div>

      {/* Unified Voice + Keyboard Bar (speak anytime or type right away) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSendTextToLive();
        }}
        className="px-3.5 py-2.5 border-t border-surface-border bg-surface flex items-center gap-2 shrink-0"
      >
        <button
          type="button"
          onClick={() => {
            if (connectionState === 'live') {
              handleToggleMute();
            } else if (connectionState !== 'connecting') {
              void startLiveSession({ resetTransport: connectionState === 'error' });
            }
          }}
          className={`p-2 rounded-lg transition-colors cursor-pointer shrink-0 ${
            connectionState === 'live'
              ? isMuted
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35'
                : 'bg-[#7d6340] text-[#fcfbf8]'
              : 'bg-surface-hover hover:bg-surface border border-surface-border text-foreground'
          }`}
          aria-label={
            connectionState === 'live'
              ? isMuted
                ? t('Unmute microphone', language)
                : t('Mute microphone', language)
              : t('Start live voice conversation', language)
          }
          title={t('Live Voice', language)}
        >
          {connectionState === 'connecting' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : connectionState === 'live' && isMuted ? (
            <MicOff className="w-3.5 h-3.5" />
          ) : (
            <Mic className="w-3.5 h-3.5" />
          )}
        </button>

        <input
          ref={typedInputRef}
          type="text"
          value={typedInput}
          onChange={(e) => setTypedInput(e.target.value)}
          disabled={isSendingChat}
          placeholder={t('Speak freely, or type an address / tracking code…', language)}
          className="flex-1 bg-[#f6f5f0] dark:bg-[#1a1a18] border border-surface-border rounded-lg px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#7d6340] disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isSendingChat || !typedInput.trim()}
          className="p-2 rounded-lg bg-[#1e1d1b] hover:bg-[#33312e] dark:bg-[#f2efe9] dark:hover:bg-white text-[#fcfbf8] dark:text-[#111110] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
          aria-label={t('Send', language)}
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
