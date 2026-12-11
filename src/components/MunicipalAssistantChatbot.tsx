import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Bot,
  User,
  X,
  Send,
  RefreshCw,
  Volume2,
  VolumeX,
  Copy,
  Check,
  RotateCcw,
  Globe,
  Zap,
  Brain,
  Mic,
  MicOff,
  HelpCircle,
  Minimize2,
  Maximize2,
  Building2,
  PhoneCall,
  FileText,
  Search,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  AlertTriangle,
  Radio,
  Trash2
} from 'lucide-react';
import { securityGuard, RATE_LIMITS } from '../lib/security';
import { csrfFetch, safeResponseJson } from '../lib/csrf';
import { LiveVoiceCivicGuide } from './LiveVoiceCivicGuide';
import { CivicGuideMark } from './CivicGuideMark';
import { useLanguage } from '../context/LanguageContext';
import type { CategoryType, LanguageCode, UrgencyLevel, UserSession } from '../types';

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  modelUsed?: string;
  quickActions?: Array<{
    label: string;
    action: string;
    payload?: any;
    icon?: 'file' | 'search' | 'call' | 'link';
  }>;
  suggestions?: string[];
}

interface MunicipalAssistantChatbotProps {
  isOpen: boolean;
  onClose: () => void;
  onToggle: () => void;
  preferredLanguage?: string;
  userSession?: UserSession | null;
  initialMode?: 'chat' | 'live';
  autoConnectLive?: boolean;
  onAction?: (action: string, payload?: any) => void;
  onLanguageChange?: (lang: LanguageCode) => void;
  onRefreshGrievances?: () => void;
  onNavigateFromVoice?: (destination: string, trackingCode?: string) => void;
  onViewTicketDetails?: (trackingCode: string) => void;
}

export interface ServiceShortcut {
  id: string;
  label: string;
  desc: string;
  action: 'START_VOICE' | 'PREFILL_GRIEVANCE' | 'TRACK_GRIEVANCE' | 'CALL_HELPLINE';
  payload?: any;
}

export const CIVIC_SERVICE_SHORTCUTS: ServiceShortcut[] = [
  {
    id: 'VOICE',
    label: 'Speak Complaint',
    desc: 'Voice dictate in EN / HI / MR',
    action: 'START_VOICE',
  },
  {
    id: 'LODGE',
    label: 'Lodge Grievance',
    desc: 'Official grievance desk',
    action: 'PREFILL_GRIEVANCE',
  },
  {
    id: 'TRACK',
    label: 'Track Ticket',
    desc: 'Live status check',
    action: 'TRACK_GRIEVANCE',
  },
  {
    id: 'POTHOLE',
    label: 'Road Repair',
    desc: 'Pothole & surface fix',
    action: 'PREFILL_GRIEVANCE',
    payload: {
      category: 'ROADS_POTHOLES',
      title: 'Pothole & road surface damage repair',
      text: 'Hazardous deep pothole on road needing immediate cold-mix asphalt repair.',
      urgency: 'HIGH',
    },
  },
  {
    id: 'WATER',
    label: 'Water Supply',
    desc: 'Leak or quality issue',
    action: 'PREFILL_GRIEVANCE',
    payload: {
      category: 'WATER_SUPPLY',
      title: 'Contaminated tap water / pipeline burst',
      text: 'Brown and foul-smelling tap water supply received since morning.',
      urgency: 'HIGH',
    },
  },
  {
    id: 'GARBAGE',
    label: 'Cleanliness',
    desc: 'Bin & street pickup',
    action: 'PREFILL_GRIEVANCE',
    payload: {
      category: 'WASTE_MANAGEMENT',
      title: 'Overflowing community garbage container',
      text: 'Community waste bins overflowing on street with pungent odor and stray animals.',
      urgency: 'MEDIUM',
    },
  },
  {
    id: 'LIGHT',
    label: 'Streetlight',
    desc: 'Dark street repair',
    action: 'PREFILL_GRIEVANCE',
    payload: {
      category: 'ELECTRICITY_STREETLIGHTS',
      title: 'Defective streetlight / dark public road',
      text: 'Public streetlights defective on main stretch causing dark unsafe walking conditions.',
      urgency: 'MEDIUM',
    },
  },
  {
    id: 'HELPLINE',
    label: 'Helpline 1916',
    desc: '24/7 Mumbai control room',
    action: 'CALL_HELPLINE',
  },
];

const getInitialGreeting = (lang: string): string => {
  if (lang === 'Marathi' || lang === 'mr') {
    return `नमस्कार. **SamadhanPoint नागरी मार्गदर्शक** — बोलून किंवा लिहून तक्रार नोंदवा किंवा स्थिती तपासा.`;
  }
  if (lang === 'Hindi' || lang === 'hi') {
    return `नमस्ते। **SamadhanPoint नागरिक गाइड** — बोलकर या लिखकर शिकायत दर्ज करें या स्थिति जांचें।`;
  }
  if (lang === 'Bhojpuri' || lang === 'bho') {
    return `प्रणाम। **SamadhanPoint नागरिक गाइड** — बोल के चाहे लिख के शिकायत दर्ज करीं या स्टेटस देखीं।`;
  }
  return `**Civic Guide** — Speak or type to file a report, check timelines, or track a ticket.`;
};

interface QuickCategory {
  title: string;
  items: Array<{ label: string; prompt: string; action?: string; icon?: string }>;
}

const CATEGORIZED_SUGGESTIONS: Record<string, QuickCategory[]> = {
  English: [
    {
      title: 'Quick Starters',
      items: [
        { label: 'Draft a road pothole complaint', prompt: 'There is a deep hazardous pothole on our main street causing traffic and skids. Help me draft a complaint.' },
        { label: 'Check statutory BMC SLA timelines', prompt: 'What are the guaranteed turnaround times (SLAs) for different civic complaints in Mumbai?' },
        { label: 'Report contaminated water supply', prompt: 'Our tap water is brown and smelling bad since yesterday. How quickly will BMC fix this?' },
      ],
    },
  ],
  Hindi: [
    {
      title: 'शुरुआत करें',
      items: [
        { label: 'सड़क पर गड्ढे की शिकायत ड्राफ्ट करें', prompt: 'हमारी सड़क पर बड़ा और गहरा गड्ढा है, दुर्घटना का खतरा है। इसे कैसे ठीक कराएं?' },
        { label: 'बीएमसी SLA समय सीमा जानें', prompt: 'मुंबई में नगर निगम की विभिन्न समस्याओं के समाधान की आधिकारिक समय सीमा (SLA) क्या है?' },
        { label: 'गंदे पानी की शिकायत दर्ज करें', prompt: 'हमारे इलाके में नलों में गंदा और बदबूदार पानी आ रहा है। बीएमसी कब तक ठीक करेगी?' },
      ],
    },
  ],
  Marathi: [
    {
      title: 'संवाद सुरू करा',
      items: [
        { label: 'रस्त्यावरील खड्ड्याची तक्रार तयार करा', prompt: 'आमच्या मुख्य रस्त्यावर मोठा खड्डा पडला असून वाहने घसरत आहेत. काय करावे?' },
        { label: 'मनपा SLA कालमर्यादा तपासा', prompt: 'मुंबई महानगरपालिकेत वेगवेगळ्या तक्रारींच्या निवारणासाठी हमी दिलेली कालमर्यादा (SLA) काय आहे?' },
        { label: 'गढूळ पाणीपुरवठ्याची तक्रार', prompt: 'गेल्या दोन दिवसांपासून नळाला गढूळ व दुर्गंधीयुक्त पाणी येत आहे. मनपा किती वेळात दुरुस्त करेल?' },
      ],
    },
  ],
  Bhojpuri: [
    {
      title: 'सहायता शुरू करीं',
      items: [
        { label: 'सड़किया पर गड्ढा के शिकायत ड्राफ्ट करीं', prompt: 'हमार सड़किया पर बहुत बड़हन गड्ढा हो गइल बा। एकर शिकायत कैसे करीं?' },
        { label: 'गंदा पानी के शिकायत करीं', prompt: 'नलिया में गंदा पानी आवत बा। एकर समाधान कब ले होई?' },
        { label: 'कचरा उठावे खातिर शिकायत', prompt: 'हमनी के मोहल्ला में कचरा 3 दिन से नइखे उठल।' },
      ],
    },
  ],
};

const SUPPORTED_LANGUAGES = [
  { code: 'English', label: 'EN · English', flag: '' },
  { code: 'Hindi', label: 'HI · हिंदी', flag: '' },
  { code: 'Marathi', label: 'MR · मराठी', flag: '' },
  { code: 'Bhojpuri', label: 'BHO · भोजपुरी', flag: '' },
  { code: 'Gujarati', label: 'GU · ગુજરાતી', flag: '' },
  { code: 'Tamil', label: 'TA · தமிழ்', flag: '' },
  { code: 'Bengali', label: 'BN · বাংলা', flag: '' },
];

const VOICE_SUPPORTED_LANGUAGES = [
  { code: 'English', label: 'EN', flag: '' },
  { code: 'Hindi', label: 'HI · हिंदी', flag: '' },
  { code: 'Marathi', label: 'MR · मराठी', flag: '' },
  { code: 'Bhojpuri', label: 'BHO', flag: '' },
];

const normalizeDisplayLanguage = (lang?: string): string => {
  const lower = String(lang || 'en').trim().toLowerCase();
  if (lower === 'hi' || lower === 'hindi') return 'Hindi';
  if (lower === 'mr' || lower === 'marathi') return 'Marathi';
  if (lower === 'bho' || lower === 'bhojpuri') return 'Bhojpuri';
  if (lower === 'gu' || lower === 'gujarati') return 'Gujarati';
  if (lower === 'ta' || lower === 'tamil') return 'Tamil';
  if (lower === 'bn' || lower === 'bengali') return 'Bengali';
  return 'English';
};

const toAppLanguageCode = (lang?: string): LanguageCode => {
  const lower = String(lang || 'en').trim().toLowerCase();
  if (lower === 'hi' || lower === 'hindi') return 'hi';
  if (lower === 'mr' || lower === 'marathi') return 'mr';
  if (lower === 'bho' || lower === 'bhojpuri') return 'bho';
  return 'en';
};

const getInitialSuggestions = (lang: string): string[] => {
  if (lang === 'Marathi' || lang === 'mr') {
    return [
      'रस्त्यावरील खड्ड्याची तक्रार तयार करा',
      'मनपाची हमी दिलेली SLA कालमर्यादा काय आहे?',
      'गढूळ पाणीपुरवठ्याची तक्रार नोंदवा'
    ];
  }
  if (lang === 'Hindi' || lang === 'hi') {
    return [
      'सड़क पर गड्ढे की शिकायत ड्राफ्ट करें',
      'बीएमसी की आधिकारिक SLA समय सीमा क्या है?',
      'गंदे पानी की समस्या की शिकायत करें'
    ];
  }
  if (lang === 'Bhojpuri' || lang === 'bho') {
    return [
      'सड़किया पर गड्ढा के शिकायत ड्राफ्ट करीं',
      'मनपा के SLA समय सीमा का बा?',
      'गंदा पानी के समाधान कब ले होई?'
    ];
  }
  return [
    'Draft a pothole repair complaint',
    'What are the statutory BMC SLAs?',
    'Report contaminated tap water supply'
  ];
};

export const MunicipalAssistantChatbot: React.FC<MunicipalAssistantChatbotProps> = ({
  isOpen,
  onClose,
  onToggle,
  preferredLanguage = 'English',
  userSession = null,
  initialMode = 'chat',
  autoConnectLive = false,
  onAction,
  onLanguageChange,
  onRefreshGrievances,
  onNavigateFromVoice,
  onViewTicketDetails,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'MSG-INIT',
      role: 'model',
      text: getInitialGreeting(preferredLanguage),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      quickActions: [
        { label: 'Draft Complaint', action: 'PREFILL_GRIEVANCE', icon: 'file' },
        { label: 'Track Ticket', action: 'TRACK_GRIEVANCE', icon: 'search' },
        { label: 'Helpline 1916', action: 'CALL_HELPLINE', icon: 'call' },
      ],
      suggestions: getInitialSuggestions(preferredLanguage),
    },
  ]);

  const [inputQuery, setInputQuery] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState(() => normalizeDisplayLanguage(preferredLanguage));
  const [isSending, setIsSending] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const studioAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (isOpen && userSession) {
      setIsMinimized(false);
    }
  }, [initialMode, userSession, isOpen]);

  useEffect(() => {
    setSelectedLanguage(normalizeDisplayLanguage(preferredLanguage));
  }, [preferredLanguage]);

  useEffect(() => {
    return () => {
      studioAudioRef.current?.pause();
    };
  }, []);

  // Safely close chatbot drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Auto-scroll to bottom of conversation
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isSending, isMinimized]);

  // Update greeting & propagate language change to app + live voice agent
  const handleLanguageChange = (newLang: string) => {
    const normalized = normalizeDisplayLanguage(newLang);
    setSelectedLanguage(normalized);
    if (['English', 'Hindi', 'Marathi', 'Bhojpuri'].includes(normalized)) {
      onLanguageChange?.(toAppLanguageCode(normalized));
    }
    if (messages.length <= 1) {
      setMessages([
        {
          id: 'MSG-INIT',
          role: 'model',
          text: getInitialGreeting(normalized),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          quickActions: [
            { label: 'Draft Complaint', action: 'PREFILL_GRIEVANCE', icon: 'file' },
            { label: 'Track Ticket', action: 'TRACK_GRIEVANCE', icon: 'search' },
            { label: 'Helpline 1916', action: 'CALL_HELPLINE', icon: 'call' },
          ],
          suggestions: getInitialSuggestions(normalized),
        },
      ]);
    }
  };

  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [isSpeechSupported, setIsSpeechSupported] = useState<boolean>(true);

  useEffect(() => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setIsSpeechSupported(Boolean(SpeechRec));
  }, []);

  const getSpeechLangCode = (lang: string) => {
    if (lang === 'Marathi' || lang === 'mr') return 'mr-IN';
    if (lang === 'Hindi' || lang === 'hi' || lang === 'Bhojpuri' || lang === 'bho') return 'hi-IN';
    if (lang === 'Gujarati' || lang === 'gu') return 'gu-IN';
    if (lang === 'Tamil' || lang === 'ta') return 'ta-IN';
    if (lang === 'Bengali' || lang === 'bn') return 'bn-IN';
    return 'en-IN';
  };

  // Web Speech API: Continuous Speech Recognition with Live Interim Feedback
  const startVoiceInput = () => {
    setSpeechError(null);
    if (isListening) {
      stopVoiceInput();
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechError('Voice input is unavailable in this browser.');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = getSpeechLangCode(selectedLanguage);

      recognition.onstart = () => {
        setIsListening(true);
        setInterimTranscript('');
      };

      recognition.onresult = (event: any) => {
        let currentInterim = '';
        let finalChunk = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalChunk += transcript + ' ';
          } else {
            currentInterim += transcript;
          }
        }

        if (finalChunk) {
          setInputQuery(prev => (prev ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()));
        }
        setInterimTranscript(currentInterim);
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition notice:', event.error);
        if (event.error === 'not-allowed') {
          setSpeechError('Microphone permission was denied. Please allow microphone access to speak your complaint.');
        } else if (event.error === 'no-speech') {
          // Softly disregard timeout
        } else {
          setSpeechError(`Voice input notice (${event.error}). Please speak clearly into your microphone.`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.error('Speech initialization error:', err);
      setSpeechError('Could not initialize microphone. Please check browser settings.');
      setIsListening(false);
    }
  };

  const stopVoiceInput = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setIsListening(false);
  };

  const toggleSpeechRecognition = () => {
    if (isListening) {
      stopVoiceInput();
    } else {
      startVoiceInput();
    }
  };

  const handleSendSpokenComplaint = () => {
    stopVoiceInput();
    const queryToSend = (inputQuery + (interimTranscript ? ' ' + interimTranscript : '')).trim();
    if (queryToSend) {
      setInterimTranscript('');
      handleSendMessage(queryToSend);
    }
  };

  const handleFileSpokenComplaintDraft = () => {
    stopVoiceInput();
    const complaintText = (inputQuery + (interimTranscript ? ' ' + interimTranscript : '')).trim();
    if (complaintText && onAction) {
      setInterimTranscript('');
      onAction('PREFILL_GRIEVANCE', {
        title: 'Voice-Lodged Civic Grievance',
        text: complaintText,
        urgency: 'HIGH',
      });
    }
  };

  const handleServiceShortcutClick = (sc: ServiceShortcut) => {
    if (sc.action === 'START_VOICE') {
      startVoiceInput();
      return;
    }
    if (sc.action === 'CALL_HELPLINE') {
      window.location.href = 'tel:1916';
      return;
    }
    if (sc.action === 'TRACK_GRIEVANCE') {
      if (onAction) {
        onAction('TRACK_GRIEVANCE');
      } else {
        handleSendMessage('How can I track the live status and SLA of my grievance ticket?');
      }
      return;
    }
    if (sc.action === 'PREFILL_GRIEVANCE') {
      if (sc.payload && onAction) {
        onAction('PREFILL_GRIEVANCE', sc.payload);
      } else if (onAction) {
        onAction('PREFILL_GRIEVANCE', { text: inputQuery || 'Municipal civic issue' });
      } else {
        handleSendMessage('Please help me draft an official municipal complaint for this issue.');
      }
    }
  };

  // Speak message aloud: uses studio Gemini 3.8 TTS voice when logged in, with instant browser fallback
  const speakMessage = async (id: string, text: string) => {
    if (speakingMsgId === id) {
      studioAudioRef.current?.pause();
      studioAudioRef.current = null;
      window.speechSynthesis?.cancel();
      setSpeakingMsgId(null);
      return;
    }

    studioAudioRef.current?.pause();
    studioAudioRef.current = null;
    window.speechSynthesis?.cancel();

    const cleanText = text.replace(/[*_#`]/g, '').trim();
    if (!cleanText) return;

    setSpeakingMsgId(id);

    if (userSession) {
      try {
        const langCode: LanguageCode =
          selectedLanguage === 'Marathi' || selectedLanguage === 'mr'
            ? 'mr'
            : selectedLanguage === 'Hindi' || selectedLanguage === 'hi'
            ? 'hi'
            : selectedLanguage === 'Bhojpuri' || selectedLanguage === 'bho'
            ? 'bho'
            : 'en';

        const res = await csrfFetch('/api/voice/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: cleanText.slice(0, 550),
            language: langCode,
          }),
        });
        const data = await safeResponseJson(res, { autoTranslate: false });
        if (res.ok && data?.audioBase64) {
          const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
          studioAudioRef.current = audio;
          audio.onended = () => setSpeakingMsgId(null);
          audio.onerror = () => setSpeakingMsgId(null);
          await audio.play();
          return;
        }
      } catch {
        // Fall through cleanly to browser SpeechSynthesis
      }
    }

    const utterance = new SpeechSynthesisUtterance(cleanText);
    let targetLang = 'en-IN';
    if (selectedLanguage === 'Marathi' || selectedLanguage === 'mr') {
      targetLang = 'mr-IN';
    } else if (selectedLanguage === 'Hindi' || selectedLanguage === 'hi' || selectedLanguage === 'Bhojpuri' || selectedLanguage === 'bho') {
      targetLang = 'hi-IN';
    } else if (selectedLanguage === 'Gujarati') {
      targetLang = 'gu-IN';
    } else if (selectedLanguage === 'Tamil') {
      targetLang = 'ta-IN';
    } else if (selectedLanguage === 'Bengali') {
      targetLang = 'bn-IN';
    }
    utterance.lang = targetLang;
    const browserVoices = window.speechSynthesis?.getVoices?.() || [];
    const femaleHints = /(neerja|swara|heera|aditi|raveena|lekha|veena|aarohi|kavya|ananya|isha|priya|kalpana|shruti|female|woman|google हिन्दी|google मराठी)/i;
    const maleHints = /(ravi|prabhat|madhur|hemant|rishi|male|man\b|david|mark|alex|daniel)/i;
    const localePrefix = targetLang.toLowerCase();
    const indianFemale =
      browserVoices.find((v) => v.lang.toLowerCase().startsWith(localePrefix) && femaleHints.test(v.name) && !maleHints.test(v.name)) ||
      browserVoices.find((v) => v.lang.toLowerCase().startsWith(localePrefix) && !maleHints.test(v.name)) ||
      browserVoices.find((v) => v.lang.toLowerCase().startsWith('en-in') && !maleHints.test(v.name));
    if (indianFemale) {
      utterance.voice = indianFemale;
    }

    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);
    window.speechSynthesis.speak(utterance);
  };

  // Copy text to clipboard
  const copyToClipboard = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedMsgId(id);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  // Handle direct Quick Action Button click
  const handleQuickAction = (action: string, payload?: any) => {
    if (action === 'CALL_HELPLINE') {
      window.location.href = 'tel:1916';
      return;
    }

    if (onAction) {
      onAction(action, payload);
    }
  };

  // Send message to server-side assistant endpoint
  const handleSendMessage = async (textToSend?: string) => {
    const rawQuery = (textToSend || inputQuery).trim();
    if (!rawQuery || isSending) return;

    // Check rate limit for assistant queries
    const rateCheck = securityGuard.checkRateLimit('chatbot_query', RATE_LIMITS.CHATBOT_QUERY);
    if (!rateCheck.allowed) {
      const throttledMsg: ChatMessage = {
        id: `SYS-${Date.now()}`,
        role: 'model',
        text: `⚠️ ${rateCheck.reason || 'You are sending messages too quickly. Please wait a few seconds.'}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages(prev => [...prev, throttledMsg]);
      return;
    }

    const query = securityGuard.sanitizeText(rawQuery, 1000);
    if (!query) return;

    const userMsg: ChatMessage = {
      id: `USER-${Date.now()}`,
      role: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const newThread = [...messages, userMsg];
    setMessages(newThread);
    setInputQuery('');
    setIsSending(true);

    try {
      const payload = {
        messages: newThread.map(m => ({ role: m.role, text: m.text })),
        language: selectedLanguage,
        complexity: 'fast',
      };

      const res = await csrfFetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await safeResponseJson(res);

      if (json?.success && json?.reply) {
        let replyText = (json.reply || '').trim();
        let extractedAction = json.action;
        const dynamicSuggestions: string[] = Array.isArray(json.suggestions) ? json.suggestions : [];
        let attachedActions: Array<{ label: string; action: string; payload?: any; icon?: any }> = [];

        // 1. Parse suggestions if still present in raw text
        const sugRegex = /\[\[SUGGESTIONS:\s*([^\]]+)\]\]/gi;
        replyText = replyText.replace(sugRegex, (_, group) => {
          if (group && dynamicSuggestions.length === 0) {
            group.split('|').forEach((s: string) => {
              const clean = s.trim().replace(/^["'`]|["'`]$/g, '');
              if (clean && clean.length > 0 && clean.length < 70) dynamicSuggestions.push(clean);
            });
          }
          return '';
        }).trim();

        // 2. Strip any action tags [[ACTION:...]]
        const tagRegex = /\[\[ACTION:([A-Z_]+)(?::([^\]]+))?\]\]/g;
        replyText = replyText.replace(tagRegex, (_, actName, actParam) => {
          if (actName) extractedAction = actName;
          return '';
        }).trim();

        // 3. Ensure replyText is not empty
        if (!replyText) {
          replyText = selectedLanguage === 'Marathi'
            ? 'मी तुमच्या सेवेसाठी उपलब्ध आहे. आपण नवीन तक्रार नोंदवू शकता किंवा थेट स्थिती ट्रॅक करू शकता.'
            : selectedLanguage === 'Hindi'
              ? 'मैं आपकी सेवा के लिए तैयार हूं। आप नई शिकायत दर्ज कर सकते हैं या स्थिति ट्रैक कर सकते हैं।'
              : selectedLanguage === 'Bhojpuri'
                ? 'हमार सेवा रउवा खातिर हाजिर बा। आपन समस्या या सवाल पूछीं।'
                : 'I am here to assist you. You can ask any civic question, lodge an official grievance, or track ticket status.';
        }

        const replyLower = replyText.toLowerCase();
        const queryLower = rawQuery.toLowerCase();

        // Attach interactive buttons for problems, grievances, and emergency
        if (
          extractedAction === 'PREFILL_GRIEVANCE' ||
          json.action === 'PREFILL_GRIEVANCE' ||
          (json.actionPayload && json.actionPayload.category)
        ) {
          const draftPayload = json.actionPayload || { text: rawQuery };
          const prefillLabel = selectedLanguage === 'Marathi'
            ? '✨ तक्रार अर्जात भरा व नोंदवा'
            : selectedLanguage === 'Hindi'
              ? '✨ शिकायत फॉर्म में भरें (Pre-fill)'
              : selectedLanguage === 'Bhojpuri'
                ? '✨ शिकायत फॉर्म में भरीं (Draft)'
                : '✨ Pre-fill & Lodge This Grievance';
          attachedActions.push({ label: prefillLabel, action: 'PREFILL_GRIEVANCE', payload: draftPayload, icon: 'file' });
        } else if (
          extractedAction === 'LOG_GRIEVANCE' ||
          replyLower.includes('lodge') ||
          replyLower.includes('complaint') ||
          replyLower.includes('तक्रार नोंदवा') ||
          replyLower.includes('शिकायत दर्ज') ||
          queryLower.includes('complaint') ||
          queryLower.includes('तक्रार') ||
          queryLower.includes('शिकायत')
        ) {
          const lodgeLabel = selectedLanguage === 'Marathi'
            ? '📝 तक्रार नोंदवा (Lodge Grievance)'
            : selectedLanguage === 'Hindi'
              ? '📝 शिकायत दर्ज करें (Lodge Grievance)'
              : selectedLanguage === 'Bhojpuri'
                ? '📝 शिकायत दर्ज करीं'
                : '📝 Lodge Grievance';
          attachedActions.push({ label: lodgeLabel, action: 'LOG_GRIEVANCE', payload: { text: rawQuery }, icon: 'file' });
        }

        if (
          extractedAction === 'CALL_HELPLINE' ||
          replyLower.includes('1916') ||
          replyLower.includes('emergency') ||
          replyLower.includes('आपत्कालीन') ||
          replyLower.includes('आपातकाल') ||
          queryLower.includes('emergency') ||
          queryLower.includes('1916')
        ) {
          attachedActions.push({ label: '📞 Call BMC 1916 (Emergency)', action: 'CALL_HELPLINE', icon: 'call' });
        }

        if (
          extractedAction === 'SEARCH_GRIEVANCE' ||
          extractedAction === 'TRACK_GRIEVANCE' ||
          replyLower.includes('track') ||
          replyLower.includes('status') ||
          replyLower.includes('स्थिती') ||
          replyLower.includes('स्थिति') ||
          replyText.includes('MUM-') ||
          queryLower.includes('track') ||
          queryLower.includes('mum-')
        ) {
          const trackLabel = selectedLanguage === 'Marathi'
            ? 'स्थिती ट्रॅक करा'
            : selectedLanguage === 'Hindi'
              ? 'स्थिति ट्रैक करें'
              : selectedLanguage === 'Bhojpuri'
                ? 'स्टेटस जांचीं'
                : 'Track Ticket Status';
          attachedActions.push({ label: trackLabel, action: 'TRACK_GRIEVANCE', payload: json.actionPayload, icon: 'search' });
        }

        const botMsg: ChatMessage = {
          id: `BOT-${Date.now()}`,
          role: 'model',
          text: replyText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          modelUsed: json.modelUsed || 'municipal-ai',
          quickActions: attachedActions.length > 0 ? attachedActions : undefined,
          suggestions: dynamicSuggestions.length > 0 ? dynamicSuggestions : undefined,
        };
        setMessages(prev => [...prev, botMsg]);
      } else {
        throw new Error(json?.error || 'Server error generating response');
      }
    } catch (err: any) {
      console.error('Error calling Assistant Chat:', err);
      const errorMsg: ChatMessage = {
        id: `BOT-ERR-${Date.now()}`,
        role: 'model',
        text: `Unable to reach the assistant right now. Here is quick guidance:\n\n• **Lodge Grievance:** Open Citizen Portal to submit complaints with GPS & photos.\n• **Track Status:** Enter your MUM-2026 ticket code for live SLA progress.\n• **Emergency 24/7:** Call BMC Control Room at **1916**.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        quickActions: [
          { label: 'Open Grievance Form', action: 'LOG_GRIEVANCE', icon: 'file' },
          { label: 'Call Helpline 1916', action: 'CALL_HELPLINE', icon: 'call' },
        ],
        suggestions: [
          'Draft a pothole repair complaint',
          'Report contaminated water supply',
          'Check BMC SLA timelines'
        ],
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsSending(false);
    }
  };

  const handleReset = () => {
    setResetSignal((n) => n + 1);
    setMessages([
      {
        id: 'MSG-INIT',
        role: 'model',
        text: getInitialGreeting(selectedLanguage),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        quickActions: [
          { label: 'Draft Complaint', action: 'PREFILL_GRIEVANCE', icon: 'file' },
          { label: 'Track Ticket', action: 'TRACK_GRIEVANCE', icon: 'search' },
          { label: 'Helpline 1916', action: 'CALL_HELPLINE', icon: 'call' },
        ],
        suggestions: getInitialSuggestions(selectedLanguage),
      },
    ]);
  };

  // Helper to format bot message text with rich highlights, bolding, and bullet styling
  const renderMessageContent = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) {
        return <div key={idx} className="h-1.5" />;
      }

      // Filter out any raw JSON fragments, code markers, or action tags
      if (
        trimmed === 'code' ||
        trimmed === 'JSON' ||
        trimmed === 'json' ||
        trimmed === 'Code' ||
        trimmed === '```' ||
        trimmed.startsWith('```') ||
        trimmed.startsWith('{ "action"') ||
        trimmed.startsWith('{"action"') ||
        trimmed.startsWith('{ "replyText"') ||
        trimmed.startsWith('{"replyText"') ||
        trimmed.startsWith('[[ACTION:') ||
        trimmed.startsWith('[[SUGGESTIONS:') ||
        (trimmed.startsWith('{') && trimmed.endsWith('}') && (trimmed.includes('action') || trimmed.includes('replyText')))
      ) {
        return null;
      }

      // Check if line is a numbered item (e.g. "1. ", "2. ")
      const numMatch = trimmed.match(/^(\d+)[\.\)]\s+(.*)$/);
      if (numMatch) {
        const num = numMatch[1];
        const numContent = numMatch[2];
        const numParts = numContent.split(/(\*\*.*?\*\*)/g).map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={pIdx} className="font-bold text-foreground">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return part;
        });
        return (
          <div key={idx} className="flex items-start gap-2 text-xs leading-relaxed py-0.5">
            <span className="w-4 h-4 rounded-full bg-brand-100 dark:bg-brand-900/80 text-brand-700 dark:text-brand-300 border border-brand-300 dark:border-brand-800 font-bold text-[9px] flex items-center justify-center shrink-0 mt-0.5">
              {num}
            </span>
            <span className="flex-1">{numParts}</span>
          </div>
        );
      }

      // Check if line is a bullet item
      const isBullet = trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.startsWith('*');
      const cleanLine = isBullet ? trimmed.replace(/^[•\-*]\s*/, '') : trimmed;

      // Parse bold segments **text**
      const parts = cleanLine.split(/(\*\*.*?\*\*)/g);
      const renderedParts = parts.map((part, pIdx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={pIdx} className="font-bold text-foreground">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return part;
      });

      if (isBullet) {
        return (
          <div key={idx} className="flex items-start gap-2 text-xs leading-relaxed py-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0 mt-1.5" />
            <span className="flex-1">{renderedParts}</span>
          </div>
        );
      }

      return (
        <p key={idx} className="text-xs leading-relaxed py-0.5">
          {renderedParts}
        </p>
      );
    });
  };

  const suggestions = CATEGORIZED_SUGGESTIONS[selectedLanguage] || CATEGORIZED_SUGGESTIONS['English'];

  const { t, language: appLanguage } = useLanguage();
  const activeUiLang: LanguageCode =
    selectedLanguage === 'mr' || selectedLanguage === 'Marathi'
      ? 'mr'
      : selectedLanguage === 'hi' || selectedLanguage === 'Hindi'
      ? 'hi'
      : selectedLanguage === 'bho' || selectedLanguage === 'Bhojpuri'
      ? 'bho'
      : appLanguage || 'en';

  return (
    <>
      {/* Clean Executive AI Drawer */}
      {isOpen && (
        isMinimized ? (
          <div
            onClick={() => setIsMinimized(false)}
            className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-50 px-4 py-2.5 rounded-full bg-surface/95 backdrop-blur-xl border border-surface-border shadow-xl text-foreground flex items-center gap-3 cursor-pointer hover:bg-surface-hover transition-colors"
            title={t('Civic Guide', activeUiLang)}
          >
            <div className="w-6 h-6 rounded-full bg-[#1e1d1b] dark:bg-[#f2efe9] text-[#fcfbf8] dark:text-[#111110] shrink-0 flex items-center justify-center">
              <CivicGuideMark className="w-4 h-4" />
            </div>
            <span className="text-sm font-medium font-editorial">{t('Civic Guide', activeUiLang)}</span>
            <div className="flex items-center gap-0.5 pl-2 border-l border-surface-border">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMinimized(false);
                }}
                className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
                title="Expand"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Mobile backdrop */}
            <div
              className="fixed inset-0 bg-black/45 backdrop-blur-xs z-40 sm:hidden"
              onClick={onClose}
              aria-hidden="true"
            />

            <div className="fixed z-50 bottom-4 right-4 sm:bottom-6 sm:right-6 w-[calc(100vw-2rem)] sm:w-[400px] h-[80vh] sm:h-[560px] max-h-[88vh] rounded-2xl bg-surface text-foreground border border-surface-border shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-200">
              
              {/* Serene Apple & Aesop Drawer Header */}
              <div className="px-4 py-3.5 bg-surface/95 backdrop-blur-xl border-b border-surface-border text-foreground flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full shrink-0 bg-[#1e1d1b] dark:bg-[#f2efe9] text-[#fcfbf8] dark:text-[#111110] flex items-center justify-center">
                    <CivicGuideMark className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-medium tracking-tight font-editorial leading-none truncate">
                      {t('Civic Guide', activeUiLang)}
                    </h3>
                    <p className="text-[9.5px] text-muted-foreground font-mono uppercase tracking-[0.09em] truncate mt-1">
                      {t('Mumbai · 24 Wards', activeUiLang)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {/* Compact inline language picker */}
                  <label className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-surface-hover border border-surface-border text-[11px] font-mono transition-colors cursor-pointer mr-0.5">
                    <Globe className="w-3 h-3 text-[#7d6340] dark:text-[#d4b98c] shrink-0" />
                    <select
                      aria-label={t('Language', activeUiLang)}
                      value={
                        userSession && !['English', 'Hindi', 'Marathi', 'Bhojpuri'].includes(selectedLanguage)
                          ? 'English'
                          : selectedLanguage
                      }
                      onChange={e => handleLanguageChange(e.target.value)}
                      className="bg-transparent text-[11px] font-medium text-foreground focus:outline-none cursor-pointer"
                    >
                      {(userSession ? VOICE_SUPPORTED_LANGUAGES : SUPPORTED_LANGUAGES).map(lang => (
                        <option key={lang.code} value={lang.code} className="bg-surface text-foreground">
                          {lang.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
                    title={t('New conversation', activeUiLang)}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMinimized(true)}
                    className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
                    title={t('Minimize', activeUiLang)}
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
                    title={t('Close', activeUiLang)}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {userSession ? (
                <div className="flex-1 min-h-0 flex flex-col">
                  <LiveVoiceCivicGuide
                    userSession={userSession}
                    language={
                      selectedLanguage === 'mr' || selectedLanguage === 'Marathi'
                        ? 'mr'
                        : selectedLanguage === 'hi' || selectedLanguage === 'Hindi'
                        ? 'hi'
                        : selectedLanguage === 'bho' || selectedLanguage === 'Bhojpuri'
                        ? 'bho'
                        : 'en'
                    }
                    autoConnect={autoConnectLive}
                    resetSignal={resetSignal}
                    onLanguageChange={(lang) => {
                      setSelectedLanguage(normalizeDisplayLanguage(lang));
                      onLanguageChange?.(lang);
                    }}
                    onRefreshGrievances={() => onRefreshGrievances?.()}
                    onOpenFormDraft={(draft) => {
                      onAction?.('PREFILL_GRIEVANCE', draft as {
                        text?: string;
                        category?: CategoryType;
                        urgency?: UrgencyLevel;
                        ward?: string;
                        streetAddress?: string;
                        landmark?: string;
                        pincode?: string;
                        isEmergency?: boolean;
                      });
                    }}
                    onAction={onAction}
                    onNavigate={(destination, trackingCode) => {
                      onNavigateFromVoice?.(destination, trackingCode);
                    }}
                    onViewTicketDetails={(code) => {
                      onViewTicketDetails?.(code);
                    }}
                  />
                </div>
              ) : (
              <>
              {/* Airy Chat Thread */}
              <div className="flex-1 px-4 py-4 overflow-y-auto space-y-4 bg-background/50">
                {messages.map((msg, msgIndex) => {
                  const isUser = msg.role === 'user';
                  const isInitialFreshState = msgIndex === 0 && messages.length === 1;

                  return (
                    <div
                      key={msg.id}
                      className={`group flex flex-col gap-1 ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[88%] px-3.5 py-2.5 text-xs leading-relaxed ${
                          isUser
                            ? 'bg-brand-600 text-white rounded-2xl rounded-br-sm font-medium'
                            : 'bg-surface text-foreground border border-surface-border rounded-2xl rounded-bl-sm shadow-2xs'
                        }`}
                      >
                        {renderMessageContent(msg.text)}

                        {/* Clean Inline Action Buttons (only when provided) */}
                        {!isUser && msg.quickActions && msg.quickActions.length > 0 && (
                          <div className="mt-2.5 pt-2.5 border-t border-surface-border/80 flex flex-wrap gap-1.5">
                            {msg.quickActions.map((qa, qaIdx) => {
                              const isPrefill = qa.action === 'PREFILL_GRIEVANCE';
                              return (
                                <button
                                  key={qaIdx}
                                  type="button"
                                  onClick={() => handleQuickAction(qa.action, qa.payload)}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                                    isPrefill
                                      ? 'bg-brand-600 hover:bg-brand-700 text-white'
                                      : 'bg-surface-hover hover:bg-brand-50 dark:hover:bg-brand-100 hover:text-brand-600 dark:hover:text-brand-400 border border-surface-border text-foreground'
                                  }`}
                                >
                                  {qa.icon === 'search' ? (
                                    <Search className="w-3 h-3" />
                                  ) : qa.icon === 'call' ? (
                                    <PhoneCall className="w-3 h-3" />
                                  ) : (
                                    <FileText className="w-3 h-3" />
                                  )}
                                  <span>{qa.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Quiet Metadata & Hover Audio/Copy Controls */}
                      <div className={`flex items-center gap-1.5 px-1 text-[10px] text-muted-foreground ${isUser ? 'justify-end' : 'justify-start'}`}>
                        <span className="font-mono">{msg.timestamp}</span>
                        {!isUser && (
                          <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => speakMessage(msg.id, msg.text)}
                              className={`p-1 rounded hover:bg-surface-hover transition-colors cursor-pointer ${
                                speakingMsgId === msg.id ? 'text-brand-600 dark:text-brand-400 opacity-100' : ''
                              }`}
                              title={speakingMsgId === msg.id ? 'Stop reading' : 'Read aloud'}
                            >
                              {speakingMsgId === msg.id ? (
                                <VolumeX className="w-3 h-3" />
                              ) : (
                                <Volume2 className="w-3 h-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(msg.id, msg.text)}
                              className="p-1 rounded hover:bg-surface-hover transition-colors cursor-pointer"
                              title="Copy"
                            >
                              {copiedMsgId === msg.id ? (
                                <Check className="w-3 h-3 text-brand-600 dark:text-brand-400" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Clean Starter Prompts — Shown ONLY on a fresh empty conversation */}
                      {isInitialFreshState && (
                        <div className="w-full pt-2 space-y-1.5">
                          <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-muted-foreground px-1">
                            Try asking
                          </div>
                          {(msg.suggestions && msg.suggestions.length > 0
                            ? msg.suggestions.slice(0, 3)
                            : suggestions.flatMap(c => c.items.map(i => i.label)).slice(0, 3)
                          ).map((promptText, sIdx) => (
                            <button
                              key={sIdx}
                              type="button"
                              onClick={() => handleSendMessage(promptText)}
                              className="w-full text-left px-3 py-2 rounded-xl bg-surface hover:bg-brand-50 dark:hover:bg-brand-100 border border-surface-border hover:border-brand-300 dark:hover:border-brand-500/40 text-xs text-foreground font-medium transition-colors cursor-pointer flex items-center justify-between gap-2"
                            >
                              <span className="truncate">{promptText}</span>
                              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Compact Thinking Indicator */}
                {isSending && (
                  <div className="flex items-start">
                    <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-surface border border-surface-border flex items-center gap-2 text-xs text-muted-foreground">
                      <RefreshCw className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 animate-spin" />
                      <span>Thinking...</span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Sleek Voice Dictation Strip (Visible ONLY while actively listening) */}
              {isListening && (
                <div className="px-3.5 py-2.5 bg-surface border-t border-surface-border space-y-2 shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#b91c1c] dark:text-red-400">
                      <Mic className="w-3.5 h-3.5 shrink-0" />
                      <span>Listening ({selectedLanguage})...</span>
                    </div>
                    <button
                      type="button"
                      onClick={stopVoiceInput}
                      className="px-2 py-0.5 rounded-md bg-surface-hover border border-surface-border text-[11px] font-semibold text-foreground cursor-pointer"
                    >
                      Stop
                    </button>
                  </div>

                  {(inputQuery || interimTranscript) && (
                    <div className="px-2.5 py-1.5 rounded-lg bg-background border border-surface-border text-xs text-foreground">
                      <span>{inputQuery} </span>
                      {interimTranscript && (
                        <span className="text-brand-600 dark:text-brand-400 italic">{interimTranscript}</span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSendSpokenComplaint}
                      disabled={!(inputQuery || interimTranscript).trim()}
                      className="flex-1 py-1.5 rounded-lg text-[11px] font-semibold bg-brand-600 hover:bg-brand-700 text-white disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Send className="w-3 h-3" />
                      <span>Send</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleFileSpokenComplaintDraft}
                      disabled={!(inputQuery || interimTranscript).trim()}
                      className="flex-1 py-1.5 rounded-lg text-[11px] font-semibold bg-surface-hover hover:bg-brand-50 dark:hover:bg-brand-100 border border-surface-border text-foreground disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <FileText className="w-3 h-3" />
                      <span>Pre-fill Form</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopVoiceInput();
                        setInputQuery('');
                        setInterimTranscript('');
                      }}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-[#b91c1c] hover:bg-red-500/10 cursor-pointer"
                      title="Clear"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Speech Error Notice */}
              {speechError && (
                <div className="px-3.5 py-2 bg-red-500/10 border-t border-red-500/25 flex items-center justify-between text-[11px] text-[#b91c1c] dark:text-red-300 shrink-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{speechError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSpeechError(null)}
                    className="font-semibold hover:underline cursor-pointer ml-2 shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Clean Single-Row Unified Composer */}
              <div className="p-3 bg-surface border-t border-surface-border shrink-0">
                <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-background border border-surface-border focus-within:border-brand-600 dark:focus-within:border-brand-400 transition-colors">
                  <button
                    type="button"
                    onClick={toggleSpeechRecognition}
                    className={`p-2 rounded-lg transition-colors cursor-pointer shrink-0 ${
                      isListening
                        ? 'bg-[#b91c1c] text-white'
                        : 'text-muted-foreground hover:text-brand-600 dark:hover:text-brand-400 hover:bg-surface-hover'
                    }`}
                    title={isListening ? 'Stop voice input' : 'Voice input'}
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>

                  <input
                    type="text"
                    value={inputQuery}
                    onChange={e => setInputQuery(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                    placeholder={
                      isListening
                        ? 'Listening...'
                        : `Ask or speak in ${selectedLanguage}...`
                    }
                    disabled={isSending}
                    className="flex-1 bg-transparent px-1.5 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none min-w-0"
                  />

                  <button
                    type="button"
                    onClick={() => handleSendMessage()}
                    disabled={!inputQuery.trim() || isSending}
                    className="p-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-35 text-white rounded-lg transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    title="Send message"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              </>
              )}
            </div>
          </>
        )
      )}
    </>
  );
};
