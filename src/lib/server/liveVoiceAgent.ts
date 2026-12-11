import type { Server as HttpServer, IncomingMessage } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  Behavior,
  FunctionDeclaration,
  GoogleGenAI,
  InteractionStatus,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
} from '@google/genai';
import type {
  CategoryType,
  Grievance,
  LanguageCode,
  UrgencyLevel,
  UserSession,
} from '../../types';
import {
  ALLOWED_VOICE_DESTINATIONS,
  GEMINI_CIVIC_SAFETY_SETTINGS,
  IMMUTABLE_CIVIC_GUARDRAIL_BLOCK,
  enforceMaxWordsSafe,
  evaluateCivicInputGuardrail,
  neutralizeUntrustedInput,
  normalizeCategory,
  normalizeLanguageCode,
  normalizeMumbaiWard,
  normalizeUrgency,
  redactSensitivePII,
  sanitizeForNaturalSpeech,
  scrubAiOutput,
} from './aiGuardrails';

export interface VoicePersona {
  id: string;
  name: string;
  gender: 'female';
  accent: string;
  tone: string;
  tagline: string;
}

const FALLBACK_INDIAN_FEMALE_VOICE = 'Aoede';

export const INDIAN_FEMALE_VOICE_PROFILE: VoicePersona = {
  id: FALLBACK_INDIAN_FEMALE_VOICE,
  name: 'Ananya',
  gender: 'female',
  accent: 'Indian (en-IN)',
  tone: 'Warm & Natural',
  tagline: 'Indian female civic guide voice',
};

export const CURATED_VOICES: VoicePersona[] = [INDIAN_FEMALE_VOICE_PROFILE];

let cachedIndianFemaleVoiceId: string | null = null;
let indianVoiceLookupAttempted = false;
let ttsFallbackToCoreVoice = false;

async function resolveIndianFemaleVoice(ai: GoogleGenAI): Promise<string> {
  if (cachedIndianFemaleVoiceId) return cachedIndianFemaleVoiceId;
  if (indianVoiceLookupAttempted) return FALLBACK_INDIAN_FEMALE_VOICE;
  indianVoiceLookupAttempted = true;

  try {
    const voicesApi = (ai as any).voices;
    if (!voicesApi || typeof voicesApi.list !== 'function') {
      cachedIndianFemaleVoiceId = FALLBACK_INDIAN_FEMALE_VOICE;
      return cachedIndianFemaleVoiceId;
    }

    const searchAttempts = [
      { type: ['prebuilt'], language_code: ['en-IN'], gender: ['female'], page_size: 50 },
      { type: ['prebuilt'], language_code: ['hi-IN'], gender: ['female'], page_size: 50 },
      { type: ['prebuilt'], gender: ['female'], search: 'Indian', page_size: 50 },
    ];

    let candidates: any[] = [];
    const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Voice lookup timeout')), ms);
        p.then(
          (v) => {
            clearTimeout(timer);
            resolve(v);
          },
          (e) => {
            clearTimeout(timer);
            reject(e);
          }
        );
      });

    for (const query of searchAttempts) {
      try {
        const res = await withTimeout(voicesApi.list(query), 2500);
        const list = Array.isArray((res as any)?.voices) ? (res as any).voices : [];
        if (list.length > 0) {
          candidates = list;
          break;
        }
      } catch {
        // Try next filter
      }
    }

    if (candidates.length > 0) {
      const scoreVoice = (v: any): number => {
        const id = String(v?.id || '').toLowerCase();
        const lang = String(v?.language_code || '').toLowerCase();
        const accent = String(v?.accent || '').toLowerCase();
        const gender = String(v?.gender || '').toLowerCase();
        const desc = `${v?.display_name || ''} ${v?.description || ''}`.toLowerCase();
        if (!id || (gender && gender !== 'female')) return -100;
        let score = 0;
        if (lang.includes('en-in') || accent.includes('indian') || accent.includes('india')) score += 40;
        if (lang.includes('hi-in') || lang.includes('mr-in')) score += 25;
        if (/warm|calm|friendly|natural|clear|polite|gentle|conversational/.test(desc)) score += 20;
        if (/whisper|raspy|deep|child|robot|cartoon|angry|dramatic/.test(desc)) score -= 35;
        return score;
      };

      const ranked = [...candidates]
        .filter((v) => typeof v?.id === 'string' && v.id.trim().length > 0)
        .sort((a, b) => scoreVoice(b) - scoreVoice(a));

      const best = ranked[0];
      if (best?.id && scoreVoice(best) >= 0) {
        cachedIndianFemaleVoiceId = String(best.id).trim();
        return cachedIndianFemaleVoiceId;
      }
    }
  } catch {
    // Gracefully fall back to Aoede
  }

  cachedIndianFemaleVoiceId = FALLBACK_INDIAN_FEMALE_VOICE;
  return cachedIndianFemaleVoiceId;
}

// Dedicated module-scope v1beta clients for Live API (BidiGenerateContent) and Gemini 3.8 TTS
let cachedLiveAi: GoogleGenAI | null = null;
let cachedLiveAiKey = '';

export function getLiveAiClient(): GoogleGenAI | null {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  if (!cachedLiveAi || cachedLiveAiKey !== key) {
    cachedLiveAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedLiveAiKey = key;
  }
  return cachedLiveAi;
}

export interface VoiceComplaintCreateInput {
  issueSummary: string;
  category?: CategoryType;
  urgency?: UrgencyLevel;
  ward?: string;
  streetAddress?: string;
  landmark?: string;
  locality?: string;
  pincode?: string;
  isEmergency?: boolean;
  coordinates?: [number, number];
  language?: LanguageCode;
}

export interface LiveVoiceServerDeps {
  authenticateUpgrade: (req: IncomingMessage) => UserSession | null;
  createGrievance: (input: VoiceComplaintCreateInput, user: UserSession) => Promise<Grievance>;
  trackGrievance: (query: string, user: UserSession) => Promise<Grievance | null>;
  listGrievances: (
    user: UserSession,
    filter?: { status?: string; limit?: number }
  ) => Promise<Grievance[]>;
  getWardSummary: (wardQuery?: string) => Promise<{
    total: number;
    open: number;
    inProgress: number;
    resolved: number;
    critical: number;
    topWards: Array<{ ward: string; count: number }>;
  }>;
  updateGrievanceStatus: (
    trackingCodeOrId: string,
    status: string,
    notes: string | undefined,
    user: UserSession
  ) => Promise<Grievance | null>;
  logTelemetry?: (component: string, message: string, level?: 'INFO' | 'WARN' | 'ERROR') => void;
}

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'Hindi (हिंदी)',
  mr: 'Marathi (मराठी)',
  bho: 'Bhojpuri (भोजपुरी)',
};

function isStaffRole(role?: string): boolean {
  return !!role && role !== 'CITIZEN';
}

function buildLiveSystemInstruction(user: UserSession, language: LanguageCode): string {
  const langLabel = LANGUAGE_LABELS[language] || 'English';
  const safeName = neutralizeUntrustedInput(user.name || 'Citizen', 80);
  const savedAddressParts = [
    user.address?.roomNo,
    user.address?.streetName,
    user.address?.landmark,
    user.address?.areaLocality,
  ]
    .filter(Boolean)
    .map((p) => neutralizeUntrustedInput(String(p), 80));
  const savedAddress = savedAddressParts.join(', ');
  const savedWard = user.address?.municipalWard || user.wardJurisdiction || '';
  const safeWard = savedWard && savedWard !== 'ALL_WARDS' ? normalizeMumbaiWard(savedWard) : '';
  const savedPincode = neutralizeUntrustedInput(user.address?.pincode || '', 12);
  const staff = isStaffRole(user.role);

  return `You are Ananya, SamadhanPoint's Civic Guide for Mumbai's 24 municipal wards.
You are a warm, polite Indian female civic desk guide having a real-time spoken voice conversation with a signed-in user.

Signed-in user profile (trusted context):
- Name: ${safeName}
- Role: ${user.role}
- Saved Ward: ${safeWard || 'Not set'}
- Saved Address: ${savedAddress || 'Not set'}
- Saved Pincode: ${savedPincode || 'Not set'}
- Current App Language: ${langLabel}

Voice, accent & gender rules:
- Always speak in a warm, natural Indian female voice with an authentic, clear Indian English accent when speaking English, and natural Mumbai pronunciation when speaking Hindi, Marathi, or Bhojpuri.
- Always use proper feminine first-person grammar when speaking Indian languages (for example, in Hindi use "मैं मदद कर सकती हूँ", "मैंने नोट कर लिया है", "मैं देख रही हूँ"; in Marathi use "मी मदत करू शकते", "मी पाहत आहे"; never use masculine self-reference).

Core conversation style:
1. Speak warmly, concisely, and naturally — 1 to 3 short spoken sentences per turn. Never read out markdown, bullet symbols, code, or technical jargon.
2. Start speaking in ${langLabel}. If the user speaks in Hindi, Marathi, Bhojpuri, or English, naturally match their language right away. If they ask to switch the app language, call change_app_language.
3. Ask ONE clear question at a time so the conversation feels effortless and human, like a helpful Mumbai civic desk officer guiding them step by step.

Step-by-step complaint creation workflow (when the user wants to report/create a complaint):
- Step 1 (Problem): If they haven't described the exact issue yet, ask what the problem is and how serious or urgent it is. As soon as you learn the problem, call update_complaint_draft with step="PROBLEM" and a clean, concise issueSummary (under 50 words), inferred category, and urgency.
- Step 2 (Location): Ask where in Mumbai the issue is located (street, landmark, or area). Offer that they can say "use my current location" (then call detect_my_location) OR confirm their saved address${safeWard ? ` (${safeWard}${savedAddress ? `, ${savedAddress}` : ''})` : ''}. Update the live draft via update_complaint_draft with step="LOCATION" as soon as location details arrive.
- Step 3 (Review & Confirm): Once you have BOTH the problem description AND location/ward, ALWAYS call update_complaint_draft with step="REVIEW", briefly summarize the complaint in one natural sentence (problem, location/ward, priority), and ask: "Should I submit this complaint right now, or would you like to change anything or open the form to add a photo?"
- Step 4 (Submit or Prefill):
  * Only call submit_complaint AFTER you have already called update_complaint_draft(step="REVIEW") AND the user explicitly confirms they want to submit (e.g., "yes", "submit", "go ahead", "हाँ", "हो", "दर्ज कर दो").
  * If they want to attach a photo or adjust the map pin first, call open_complaint_form_with_draft so the form opens pre-filled for them.
  * After submit_complaint succeeds, clearly speak the tracking code digit-by-digit / chunk-by-chunk and tell them the assigned department and expected resolution window.

Tracking & everyday civic help:
- If the user asks to track a complaint or mentions a tracking code (even spoken with spaces like "X 8 9 2" or "MUM 2026 X892"), call track_complaint right away and speak only the live status, department, assigned crew, and next step returned by the tool.
- If the user asks "what are my complaints", "show my reports", or "my open tasks", call list_my_complaints and summarize the most relevant ones aloud.
- If the user asks about city/ward statistics or open complaints in a ward, call get_ward_summary.
- If the user asks to open a section (new complaint form, tracking page, public complaints, profile, help${staff ? ', dashboard, analytics' : ''}), call navigate_app.
${
  staff
    ? `- Because this user is signed in as municipal staff (${user.role}), they can also ask you to update a ticket's status (IN_PROGRESS, RESOLVED, ESCALATED) using update_complaint_status after confirming the tracking code.`
    : `- This user is a citizen, so do not attempt staff-only status changes or open staff-only dashboards.`
}

${IMMUTABLE_CIVIC_GUARDRAIL_BLOCK}`;
}

function buildLiveTools(isStaff: boolean, nonBlocking: boolean = true): FunctionDeclaration[] {
  const maybeBehavior = nonBlocking ? { behavior: Behavior.NON_BLOCKING } : {};
  const tools: FunctionDeclaration[] = [
    {
      name: 'update_complaint_draft',
      description:
        'Updates the live on-screen complaint draft card step by step as the user shares details during the voice conversation.',
      ...maybeBehavior,
      parameters: {
        type: Type.OBJECT,
        properties: {
          step: {
            type: Type.STRING,
            description: 'Current stage: PROBLEM, LOCATION, REVIEW, or SUBMITTED',
          },
          issueSummary: {
            type: Type.STRING,
            description: 'Clear, concise summary of the civic issue (max 50 words)',
          },
          category: {
            type: Type.STRING,
            description:
              'One of: WATER_SUPPLY, ROADS_POTHOLES, WASTE_MANAGEMENT, ELECTRICITY_STREETLIGHTS, PUBLIC_HEALTH, URBAN_SANITATION, PUBLIC_TRANSPORT, OTHER',
          },
          urgency: {
            type: Type.STRING,
            description: 'One of: LOW, MEDIUM, HIGH, CRITICAL',
          },
          ward: {
            type: Type.STRING,
            description: 'Mumbai BMC ward name, e.g. Ward K-West (Andheri West)',
          },
          streetAddress: {
            type: Type.STRING,
            description: 'Road, street, or building address',
          },
          landmark: {
            type: Type.STRING,
            description: 'Nearby landmark',
          },
          pincode: {
            type: Type.STRING,
            description: '6-digit Mumbai pincode if known',
          },
          isEmergency: {
            type: Type.BOOLEAN,
            description: 'True if immediate public safety hazard',
          },
        },
        required: ['step'],
      },
    },
    {
      name: 'detect_my_location',
      description:
        'Uses the user browser GPS and Mumbai ward lookup to automatically detect their current location, road, landmark, pincode, and municipal ward.',
      ...maybeBehavior,
      parameters: {
        type: Type.OBJECT,
        properties: {
          reason: {
            type: Type.STRING,
            description: 'Brief reason for requesting location',
          },
        },
      },
    },
    {
      name: 'submit_complaint',
      description:
        'Submits the confirmed civic complaint to the official SamadhanPoint database and generates a real tracking ID. Call only after the user confirms the summary.',
      ...maybeBehavior,
      parameters: {
        type: Type.OBJECT,
        properties: {
          issueSummary: {
            type: Type.STRING,
            description: 'Clear, proper description of the civic problem (under 50 words)',
          },
          category: {
            type: Type.STRING,
            description:
              'One of: WATER_SUPPLY, ROADS_POTHOLES, WASTE_MANAGEMENT, ELECTRICITY_STREETLIGHTS, PUBLIC_HEALTH, URBAN_SANITATION, PUBLIC_TRANSPORT, OTHER',
          },
          urgency: {
            type: Type.STRING,
            description: 'One of: LOW, MEDIUM, HIGH, CRITICAL',
          },
          ward: {
            type: Type.STRING,
            description: 'Mumbai BMC ward, e.g. Ward K-West (Andheri West)',
          },
          streetAddress: {
            type: Type.STRING,
            description: 'Road or street address',
          },
          landmark: {
            type: Type.STRING,
            description: 'Nearby landmark',
          },
          pincode: {
            type: Type.STRING,
            description: '6-digit pincode',
          },
          isEmergency: {
            type: Type.BOOLEAN,
            description: 'True if urgent public safety emergency',
          },
        },
        required: ['issueSummary', 'ward'],
      },
    },
    {
      name: 'open_complaint_form_with_draft',
      description:
        'Opens the complaint form in the app pre-filled with the collected problem and location so the user can attach photos or pin the exact spot on the map.',
      ...maybeBehavior,
      parameters: {
        type: Type.OBJECT,
        properties: {
          issueSummary: { type: Type.STRING },
          category: { type: Type.STRING },
          urgency: { type: Type.STRING },
          ward: { type: Type.STRING },
          streetAddress: { type: Type.STRING },
          landmark: { type: Type.STRING },
          pincode: { type: Type.STRING },
          isEmergency: { type: Type.BOOLEAN },
        },
      },
    },
    {
      name: 'track_complaint',
      description:
        'Looks up a civic complaint by tracking code (full or partial, e.g. MUM-2026-X892 or X892) or keyword, returns live status, and highlights it on screen.',
      ...maybeBehavior,
      parameters: {
        type: Type.OBJECT,
        properties: {
          query: {
            type: Type.STRING,
            description: 'Tracking code or search phrase for the complaint',
          },
        },
        required: ['query'],
      },
    },
    {
      name: 'list_my_complaints',
      description:
        'Lists recent complaints filed by the signed-in citizen (or assigned queue for municipal staff) so you can read their status aloud.',
      ...maybeBehavior,
      parameters: {
        type: Type.OBJECT,
        properties: {
          status: {
            type: Type.STRING,
            description: 'Optional status filter: ALL, SUBMITTED, IN_PROGRESS, ESCALATED, RESOLVED',
          },
          limit: {
            type: Type.INTEGER,
            description: 'Maximum complaints to return (default 5)',
          },
        },
      },
    },
    {
      name: 'get_ward_summary',
      description:
        'Gets live complaint statistics across Mumbai municipal wards or a specific ward.',
      ...maybeBehavior,
      parameters: {
        type: Type.OBJECT,
        properties: {
          ward: {
            type: Type.STRING,
            description: 'Optional specific ward name or code (e.g. K-West, Bandra, Andheri)',
          },
        },
      },
    },
    {
      name: 'navigate_app',
      description:
        'Navigates the web app screen to a requested destination (new complaint form, track complaint, my complaints, profile, help, or staff dashboard).',
      ...maybeBehavior,
      parameters: {
        type: Type.OBJECT,
        properties: {
          destination: {
            type: Type.STRING,
            description:
              'One of: NEW_COMPLAINT, TRACK_STATUS, PUBLIC_LIST, PROFILE, HELP, DASHBOARD, ANALYTICS',
          },
          trackingCode: {
            type: Type.STRING,
            description: 'Optional tracking code to open directly',
          },
        },
        required: ['destination'],
      },
    },
    {
      name: 'change_app_language',
      description:
        'Switches the entire SamadhanPoint interface language to English (en), Hindi (hi), Marathi (mr), or Bhojpuri (bho).',
      ...maybeBehavior,
      parameters: {
        type: Type.OBJECT,
        properties: {
          language: {
            type: Type.STRING,
            description: 'Language code: en, hi, mr, or bho',
          },
        },
        required: ['language'],
      },
    },
  ];

  if (isStaff) {
    tools.push({
      name: 'update_complaint_status',
      description:
        'Updates a municipal ticket status (IN_PROGRESS, RESOLVED, or ESCALATED) with optional resolution notes. Available for authorized municipal staff only.',
      ...maybeBehavior,
      parameters: {
        type: Type.OBJECT,
        properties: {
          trackingCode: {
            type: Type.STRING,
            description: 'The ticket tracking code or ID',
          },
          status: {
            type: Type.STRING,
            description: 'New status: IN_PROGRESS, RESOLVED, or ESCALATED',
          },
          notes: {
            type: Type.STRING,
            description: 'Brief work or resolution note',
          },
        },
        required: ['trackingCode', 'status'],
      },
    });
  }

  return tools;
}

function buildIndianFemaleTtsStyle(language?: LanguageCode, customStyle?: string): string {
  if (customStyle && customStyle.trim()) return customStyle.trim();
  switch (language) {
    case 'hi':
      return 'Warm, polite Indian female voice speaking clear, natural Mumbai Hindi with an authentic Indian accent and gentle conversational pacing';
    case 'mr':
      return 'Warm, polite Maharashtrian Indian female voice speaking clear, natural Mumbai Marathi with an authentic Indian accent and gentle conversational pacing';
    case 'bho':
      return 'Warm, polite Indian female voice speaking clear, natural Bhojpuri with an authentic North Indian accent and gentle conversational pacing';
    default:
      return 'Warm, polite Indian female voice speaking clear English with a natural, authentic Indian (Mumbai) accent and calm conversational pacing';
  }
}

export async function synthesizeVoiceAudio(params: {
  text: string;
  voiceName?: string;
  language?: LanguageCode;
  style?: string;
}): Promise<{ audioBase64: string; mimeType: string; voiceName: string }> {
  const ai = getLiveAiClient();
  if (!ai) {
    throw new Error('Voice synthesis service is not configured on the server.');
  }

  const cleanText = sanitizeForNaturalSpeech(params.text || '', 600);
  if (!cleanText) {
    throw new Error('No text provided for voice synthesis.');
  }

  const preferredVoice = ttsFallbackToCoreVoice
    ? FALLBACK_INDIAN_FEMALE_VOICE
    : await resolveIndianFemaleVoice(ai);
  const styleHint = buildIndianFemaleTtsStyle(params.language, params.style);

  const callTts = async (voiceToUse: string) =>
    ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: cleanText,
              speechMetadata: {
                style: styleHint,
              },
            } as any,
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voiceToUse },
          },
        },
      },
    });

  const voiceCandidates = Array.from(
    new Set(
      ttsFallbackToCoreVoice
        ? ['Kore', FALLBACK_INDIAN_FEMALE_VOICE]
        : [preferredVoice, 'Kore', FALLBACK_INDIAN_FEMALE_VOICE]
    )
  );

  let chosenVoice = voiceCandidates[0];
  let response: any;
  let lastErr: any = null;
  for (const candidate of voiceCandidates) {
    try {
      chosenVoice = candidate;
      response = await callTts(candidate);
      lastErr = null;
      break;
    } catch (err) {
      lastErr = err;
      if (candidate === preferredVoice && candidate !== 'Kore' && candidate !== FALLBACK_INDIAN_FEMALE_VOICE) {
        ttsFallbackToCoreVoice = true;
      }
    }
  }
  if (!response) {
    throw lastErr || new Error('Voice synthesis failed.');
  }

  const audioPart = response.candidates?.[0]?.content?.parts?.find(
    (p: any) => p?.inlineData?.data
  ) as any;

  if (!audioPart?.inlineData?.data) {
    throw new Error('Voice model returned an empty audio response.');
  }

  return {
    audioBase64: audioPart.inlineData.data,
    mimeType: audioPart.inlineData.mimeType || 'audio/wav',
    voiceName: chosenVoice,
  };
}

export function attachLiveVoiceServer(httpServer: HttpServer, deps: LiveVoiceServerDeps): void {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const host = req.headers.host || 'localhost:3000';
      const parsedUrl = new URL(req.url || '/', `http://${host}`);
      if (parsedUrl.pathname !== '/api/live-voice') {
        return; // Let Vite or other upgrade listeners handle non-voice sockets
      }

      const user = deps.authenticateUpgrade(req);
      if (!user) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nContent-Type: text/plain\r\n\r\nSign in required for Live Voice Guide.');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req, user, parsedUrl);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on(
    'connection',
    async (clientWs: WebSocket, _req: IncomingMessage, user: UserSession, parsedUrl: URL) => {
      const safeSend = (payload: Record<string, any>) => {
        if (clientWs.readyState === WebSocket.OPEN) {
          try {
            clientWs.send(JSON.stringify(payload));
          } catch {
            // ignore closed socket race
          }
        }
      };

      const ai = getLiveAiClient();
      if (!ai) {
        safeSend({
          type: 'fallback_voice_mode',
          reason: 'live_api_unavailable',
        });
        clientWs.close(1000, 'Fallback to hands-free voice mode');
        return;
      }

      const rawLang = (parsedUrl.searchParams.get('lang') || user.preferredLanguage || 'en')
        .toLowerCase()
        .trim();
      let currentLang: LanguageCode =
        rawLang === 'hi' || rawLang === 'mr' || rawLang === 'bho' ? rawLang : 'en';

      // Always use the single warm Indian female civic guide voice
      let voiceName = await resolveIndianFemaleVoice(ai);

      // Track pending client-executed tool requests (e.g. browser GPS detect_my_location)
      const pendingClientTools = new Map<
        string,
        { resolve: (result: any) => void; timer: ReturnType<typeof setTimeout> }
      >();

      // Track latest live draft coordinates from browser GPS so submit_complaint includes them
      let latestDetectedCoordinates: [number, number] | undefined;

      // Server-enforced agentic guardrails state (confirmation gate, duplicate submit guard, loop cap)
      let reviewShownForDraft = false;
      const submittedDraftRecords = new Map<string, { trackingCode: string; department: string; ward: string; expectedHours: number; status: string }>();
      const toolCallTimestamps: number[] = [];
      const MAX_TOOLS_PER_MINUTE = 18;
      const SESSION_IDLE_MS = 10 * 60 * 1000;

      let liveSession: any = null;
      let isClosed = false;
      let idleTimer: ReturnType<typeof setTimeout> | null = null;

      const resetIdleTimer = () => {
        if (idleTimer) clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
          if (!isClosed) {
            safeSend({ type: 'closed', reason: 'Session ended after inactivity.' });
            cleanup();
            try {
              clientWs.close(1000, 'Idle timeout');
            } catch {
              // ignore
            }
          }
        }, SESSION_IDLE_MS);
      };

      const cleanup = () => {
        if (isClosed) return;
        isClosed = true;
        if (idleTimer) {
          clearTimeout(idleTimer);
          idleTimer = null;
        }
        for (const [, pending] of pendingClientTools) {
          clearTimeout(pending.timer);
          pending.resolve({ success: false, error: 'Session closed before location returned.' });
        }
        pendingClientTools.clear();
        try {
          liveSession?.close?.();
        } catch {
          // ignore close errors
        }
        liveSession = null;
      };

      resetIdleTimer();
      clientWs.on('close', cleanup);
      clientWs.on('error', cleanup);

      const handleToolCall = async (call: { id?: string; name?: string; args?: Record<string, any> }) => {
        const callId = call.id || `tool-${Date.now()}`;
        const name = call.name || '';
        const args = call.args || {};

        // Guardrail: prevent runaway agent tool loops
        const nowMs = Date.now();
        while (toolCallTimestamps.length > 0 && nowMs - toolCallTimestamps[0] > 60_000) {
          toolCallTimestamps.shift();
        }
        if (toolCallTimestamps.length >= MAX_TOOLS_PER_MINUTE) {
          try {
            liveSession?.sendToolResponse({
              functionResponses: [
                {
                  id: callId,
                  name,
                  response: {
                    ok: false,
                    error: 'Too many rapid actions in a row. Pause briefly and continue speaking with the user.',
                  },
                },
              ],
            });
          } catch {
            // ignore
          }
          return;
        }
        toolCallTimestamps.push(nowMs);
        resetIdleTimer();

        safeSend({ type: 'tool_start', name, args });

        let responsePayload: Record<string, any> = { ok: true };

        try {
          switch (name) {
            case 'update_complaint_draft': {
              const rawSummary = args.issueSummary ? redactSensitivePII(String(args.issueSummary)).cleaned : '';
              const safeSummary = rawSummary ? enforceMaxWordsSafe(neutralizeUntrustedInput(rawSummary, 420), 50) : undefined;
              const emergencyDetected = safeSummary ? evaluateCivicInputGuardrail(safeSummary, currentLang).isLifeSafetyEmergency : false;
              const safeStep = ['PROBLEM', 'LOCATION', 'REVIEW', 'SUBMITTED'].includes(String(args.step || '').toUpperCase())
                ? String(args.step).toUpperCase()
                : 'PROBLEM';

              const draft = {
                step: safeStep,
                issueSummary: safeSummary,
                category: args.category ? normalizeCategory(String(args.category)) : undefined,
                urgency: emergencyDetected
                  ? ('CRITICAL' as UrgencyLevel)
                  : args.urgency
                  ? normalizeUrgency(String(args.urgency))
                  : undefined,
                ward: args.ward ? normalizeMumbaiWard(String(args.ward), user.address?.municipalWard || user.wardJurisdiction) : undefined,
                streetAddress: args.streetAddress ? neutralizeUntrustedInput(String(args.streetAddress), 160) : undefined,
                landmark: args.landmark ? neutralizeUntrustedInput(String(args.landmark), 120) : undefined,
                pincode: args.pincode ? String(args.pincode).replace(/\D/g, '').slice(0, 6) || undefined : undefined,
                isEmergency: emergencyDetected || (typeof args.isEmergency === 'boolean' ? args.isEmergency : undefined),
              };
              if (safeStep === 'REVIEW' && safeSummary) {
                reviewShownForDraft = true;
              } else if (safeStep === 'PROBLEM') {
                reviewShownForDraft = false;
              }
              safeSend({ type: 'draft_update', draft });
              responsePayload = {
                ok: true,
                updated: true,
                step: draft.step,
                normalizedWard: draft.ward,
                emergencyAlert: emergencyDetected
                  ? 'Life-safety emergency detected: remind the user to also call 112 or 1916 immediately.'
                  : undefined,
              };
              break;
            }

            case 'detect_my_location': {
              const geoResult = await new Promise<any>((resolve) => {
                const timer = setTimeout(() => {
                  pendingClientTools.delete(callId);
                  resolve({
                    ok: false,
                    error: 'Location detection timed out. Ask the user for their street or area name instead.',
                  });
                }, 14000);
                pendingClientTools.set(callId, { resolve, timer });
                safeSend({ type: 'client_tool_request', callId, name: 'detect_my_location' });
              });

              if (
                geoResult?.coordinates &&
                Array.isArray(geoResult.coordinates) &&
                geoResult.coordinates.length === 2
              ) {
                latestDetectedCoordinates = [
                  Number(geoResult.coordinates[0]),
                  Number(geoResult.coordinates[1]),
                ];
              }
              if (geoResult?.ward) {
                geoResult.ward = normalizeMumbaiWard(String(geoResult.ward), user.address?.municipalWard || user.wardJurisdiction);
              }
              responsePayload = geoResult;
              break;
            }

            case 'submit_complaint': {
              const rawSummary = String(args.issueSummary || '').trim();
              const inputCheck = evaluateCivicInputGuardrail(rawSummary, currentLang);
              if (!inputCheck.allowed) {
                responsePayload = {
                  ok: false,
                  error: 'Only genuine Mumbai civic complaints can be submitted. Please ask the user to describe a real municipal issue.',
                };
                break;
              }

              const safeSummary = enforceMaxWordsSafe(inputCheck.sanitizedText, 50);
              if (safeSummary.length < 8) {
                responsePayload = {
                  ok: false,
                  error: 'The complaint description is too short. Ask the user for a brief, clear description of the civic problem first.',
                };
                break;
              }

              const safeWard = normalizeMumbaiWard(
                String(args.ward || ''),
                user.address?.municipalWard || user.wardJurisdiction
              );
              const safeCategory = normalizeCategory(args.category ? String(args.category) : undefined);
              const safeEmergency = Boolean(args.isEmergency) || inputCheck.isLifeSafetyEmergency;
              const safeUrgency: UrgencyLevel = safeEmergency
                ? 'CRITICAL'
                : normalizeUrgency(args.urgency ? String(args.urgency) : undefined);

              // Server-enforced confirmation guardrail: ensure user reviewed the draft before submitting
              if (!reviewShownForDraft) {
                reviewShownForDraft = true;
                safeSend({
                  type: 'draft_update',
                  draft: {
                    step: 'REVIEW',
                    issueSummary: safeSummary,
                    category: safeCategory,
                    urgency: safeUrgency,
                    ward: safeWard,
                    streetAddress: args.streetAddress ? neutralizeUntrustedInput(String(args.streetAddress), 160) : undefined,
                    landmark: args.landmark ? neutralizeUntrustedInput(String(args.landmark), 120) : undefined,
                    pincode: args.pincode ? String(args.pincode).replace(/\D/g, '').slice(0, 6) || undefined : undefined,
                    isEmergency: safeEmergency,
                  },
                });
                responsePayload = {
                  ok: false,
                  requiresConfirmation: true,
                  message:
                    'Before submitting, briefly read back the problem, ward/location, and priority to the user and ask them to confirm submission.',
                };
                break;
              }

              // Session duplicate-submit guardrail: avoid accidentally filing the same ticket twice
              const draftSignature = `${safeSummary.toLowerCase().slice(0, 80)}::${safeWard.toLowerCase()}`;
              const alreadySubmitted = submittedDraftRecords.get(draftSignature);
              if (alreadySubmitted) {
                responsePayload = {
                  ok: true,
                  alreadySubmitted: true,
                  ...alreadySubmitted,
                  message: `This complaint was already submitted with tracking code ${alreadySubmitted.trackingCode}.`,
                };
                break;
              }

              const created = await deps.createGrievance(
                {
                  issueSummary: safeSummary,
                  category: safeCategory,
                  urgency: safeUrgency,
                  ward: safeWard,
                  streetAddress: args.streetAddress ? neutralizeUntrustedInput(String(args.streetAddress), 160) : undefined,
                  landmark: args.landmark ? neutralizeUntrustedInput(String(args.landmark), 120) : undefined,
                  pincode: args.pincode ? String(args.pincode).replace(/\D/g, '').slice(0, 6) || undefined : undefined,
                  isEmergency: safeEmergency,
                  coordinates: latestDetectedCoordinates,
                  language: currentLang,
                },
                user
              );

              reviewShownForDraft = false;
              const submittedMeta = {
                trackingCode: created.trackingCode,
                department: created.assignedDepartment,
                ward: created.location?.ward || safeWard,
                expectedHours: created.sla?.allowedHours || 48,
                status: created.status,
              };
              submittedDraftRecords.set(draftSignature, submittedMeta);

              safeSend({
                type: 'complaint_submitted',
                grievance: {
                  id: created.id,
                  trackingCode: created.trackingCode,
                  status: created.status,
                  category: created.category,
                  urgency: created.urgency,
                  ward: created.location?.ward,
                  department: created.assignedDepartment,
                  slaHours: created.sla?.allowedHours,
                  summary: created.displayText || created.originalText,
                },
              });

              responsePayload = {
                ok: true,
                ...submittedMeta,
                emergencyReminder: safeEmergency
                  ? 'Also remind the user to dial 112 or 1916 immediately if life or safety is at immediate risk.'
                  : undefined,
              };
              break;
            }

            case 'open_complaint_form_with_draft': {
              const safeText = args.issueSummary
                ? enforceMaxWordsSafe(neutralizeUntrustedInput(String(args.issueSummary), 420), 50)
                : '';
              safeSend({
                type: 'open_form_draft',
                draft: {
                  text: safeText,
                  category: args.category ? normalizeCategory(String(args.category)) : undefined,
                  urgency: args.urgency ? normalizeUrgency(String(args.urgency)) : undefined,
                  ward: args.ward
                    ? normalizeMumbaiWard(String(args.ward), user.address?.municipalWard || user.wardJurisdiction)
                    : user.wardJurisdiction && user.wardJurisdiction !== 'ALL_WARDS'
                    ? normalizeMumbaiWard(user.wardJurisdiction)
                    : undefined,
                  streetAddress: args.streetAddress ? neutralizeUntrustedInput(String(args.streetAddress), 160) : undefined,
                  landmark: args.landmark ? neutralizeUntrustedInput(String(args.landmark), 120) : undefined,
                  pincode: args.pincode ? String(args.pincode).replace(/\D/g, '').slice(0, 6) || undefined : undefined,
                  isEmergency: Boolean(args.isEmergency),
                },
              });
              responsePayload = {
                ok: true,
                message: 'Opened the complaint form pre-filled with the draft details.',
              };
              break;
            }

            case 'track_complaint': {
              const found = await deps.trackGrievance(String(args.query || ''), user);
              if (!found) {
                responsePayload = {
                  ok: false,
                  found: false,
                  message: `No complaint found matching "${args.query}". Ask the user to double-check the tracking code or list their recent complaints.`,
                };
              } else {
                const ticketCard = {
                  id: found.id,
                  trackingCode: found.trackingCode,
                  status: found.status,
                  category: found.category,
                  urgency: found.urgency,
                  ward: found.location?.ward,
                  department: found.assignedDepartment,
                  assignedWorker: found.assignedWorkerName || found.assignedOfficer || 'Ward Triage Team',
                  remainingHours: found.sla?.remainingHours,
                  isBreached: found.sla?.isBreached,
                  summary: found.displayText || found.englishTranslation || found.originalText,
                  resolutionNotes: found.displayResolutionNotes || found.resolutionNotes,
                };
                safeSend({ type: 'complaint_tracked', grievance: ticketCard });
                responsePayload = { ok: true, found: true, complaint: ticketCard };
              }
              break;
            }

            case 'list_my_complaints': {
              const list = await deps.listGrievances(user, {
                status: args.status ? String(args.status) : undefined,
                limit: typeof args.limit === 'number' ? Math.min(10, Math.max(1, args.limit)) : 5,
              });
              const items = list.map((g) => ({
                id: g.id,
                trackingCode: g.trackingCode,
                status: g.status,
                category: g.category,
                urgency: g.urgency,
                ward: g.location?.ward,
                department: g.assignedDepartment,
                summary: (g.displayText || g.englishTranslation || g.originalText || '').slice(0, 120),
              }));
              safeSend({ type: 'complaints_listed', items });
              responsePayload = { ok: true, count: items.length, complaints: items };
              break;
            }

            case 'get_ward_summary': {
              const summary = await deps.getWardSummary(args.ward ? String(args.ward) : undefined);
              responsePayload = { ok: true, summary };
              break;
            }

            case 'navigate_app': {
              const requestedDest = String(args.destination || 'NEW_COMPLAINT').trim().toUpperCase();
              const isStaffOnlyDest = requestedDest === 'DASHBOARD' || requestedDest === 'ANALYTICS';
              if (!ALLOWED_VOICE_DESTINATIONS.has(requestedDest) || (isStaffOnlyDest && !isStaffRole(user.role))) {
                responsePayload = {
                  ok: false,
                  error: 'That section is not available for your account role.',
                };
                break;
              }
              safeSend({
                type: 'navigate',
                destination: requestedDest,
                trackingCode: args.trackingCode ? neutralizeUntrustedInput(String(args.trackingCode), 32) : undefined,
              });
              responsePayload = { ok: true, navigatedTo: requestedDest };
              break;
            }

            case 'change_app_language': {
              const nextLang = normalizeLanguageCode(String(args.language || 'en'));
              currentLang = nextLang;
              safeSend({ type: 'language_changed', language: nextLang });
              try {
                liveSession?.sendContextUpdate?.({
                  systemInstruction: buildLiveSystemInstruction(user, currentLang),
                });
              } catch {
                // ignore optional context update failure
              }
              responsePayload = {
                ok: true,
                language: nextLang,
                languageName: LANGUAGE_LABELS[nextLang],
              };
              break;
            }

            case 'update_complaint_status': {
              if (!isStaffRole(user.role)) {
                responsePayload = {
                  ok: false,
                  error: 'Only authorized municipal staff can update ticket status.',
                };
              } else {
                const updated = await deps.updateGrievanceStatus(
                  String(args.trackingCode || ''),
                  String(args.status || 'IN_PROGRESS'),
                  args.notes ? String(args.notes) : undefined,
                  user
                );
                if (!updated) {
                  responsePayload = {
                    ok: false,
                    error: `Could not find ticket "${args.trackingCode}" to update.`,
                  };
                } else {
                  safeSend({
                    type: 'complaint_status_updated',
                    grievance: {
                      id: updated.id,
                      trackingCode: updated.trackingCode,
                      status: updated.status,
                      ward: updated.location?.ward,
                    },
                  });
                  responsePayload = {
                    ok: true,
                    trackingCode: updated.trackingCode,
                    status: updated.status,
                  };
                }
              }
              break;
            }

            default:
              responsePayload = { ok: false, error: `Unknown tool: ${name}` };
          }
        } catch (err: any) {
          deps.logTelemetry?.(
            'LiveVoiceAgent',
            `Tool ${name} error: ${err?.message || 'Unknown error'}`,
            'WARN'
          );
          responsePayload = {
            ok: false,
            error: err?.message || 'Action failed. Please try again.',
          };
        }

        safeSend({ type: 'tool_end', name, ok: responsePayload.ok !== false });

        if (liveSession && !isClosed) {
          try {
            // IMPORTANT: Do NOT pass `scheduling` when thinkingLevel is LOW/MEDIUM/HIGH
            liveSession.sendToolResponse({
              functionResponses: [
                {
                  id: callId,
                  name,
                  response: responsePayload,
                },
              ],
            });
          } catch (err: any) {
            deps.logTelemetry?.(
              'LiveVoiceAgent',
              `sendToolResponse failed: ${err?.message || ''}`,
              'WARN'
            );
          }
        }
      };

      try {
        deps.logTelemetry?.(
          'LiveVoiceAgent',
          `Connecting Gemini Live session for ${user.name} (${user.role}) · Voice: ${voiceName} · Lang: ${currentLang}`
        );

        let setupCompleted = false;

        const connectWithConfig = async (opts: {
          selectedVoiceId: string;
          includeThinking: boolean;
          includeTranscriptions: boolean;
          includeTools: boolean;
        }) => {
          const liveConfig: Record<string, any> = {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: opts.selectedVoiceId },
              },
            },
            systemInstruction: buildLiveSystemInstruction(user, currentLang),
          };
          if (opts.includeTools) {
            liveConfig.tools = [{ functionDeclarations: buildLiveTools(isStaffRole(user.role), opts.includeThinking) }];
          }
          if (opts.includeThinking) {
            liveConfig.thinkingConfig = {
              thinkingLevel: ThinkingLevel.LOW,
            };
          }
          if (opts.includeTranscriptions) {
            liveConfig.inputAudioTranscription = {};
            liveConfig.outputAudioTranscription = {};
          }

          return ai.live.connect({
            model: 'gemini-4-live',
            config: liveConfig,
            callbacks: {
              onopen: () => {
                // Wait until ai.live.connect resolves (setupComplete) before signaling ready
              },
              onmessage: (message: LiveServerMessage) => {
                if (isClosed) return;

                const content = message.serverContent;

                if (content?.interrupted) {
                  safeSend({ type: 'interrupted' });
                }

                if (content?.inputTranscription?.text) {
                  safeSend({
                    type: 'input_transcript',
                    text: redactSensitivePII(content.inputTranscription.text).cleaned,
                    finished: Boolean((content.inputTranscription as any)?.finished),
                  });
                }

                if (content?.outputTranscription?.text) {
                  const safeTranscript = scrubAiOutput(content.outputTranscription.text);
                  if (safeTranscript) {
                    safeSend({
                      type: 'output_transcript',
                      text: safeTranscript,
                      finished: Boolean((content.outputTranscription as any)?.finished),
                    });
                  }
                }

                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    safeSend({ type: 'audio', data: part.inlineData.data });
                  }
                }

                if (content?.turnComplete) {
                  safeSend({ type: 'turn_complete' });
                }

                const interactionStatus = content?.interactionStatus;
                if (interactionStatus === InteractionStatus.IN_PROGRESS) {
                  safeSend({ type: 'interaction_status', status: 'in_progress' });
                } else if (interactionStatus === InteractionStatus.IDLE) {
                  safeSend({ type: 'interaction_status', status: 'idle' });
                }

                if (message.toolCall?.functionCalls?.length) {
                  for (const call of message.toolCall.functionCalls) {
                    void handleToolCall(call);
                  }
                }
              },
              onerror: (err: any) => {
                deps.logTelemetry?.(
                  'LiveVoiceAgent',
                  `Gemini Live error: ${err?.message || 'Connection error'}`,
                  'ERROR'
                );
                if (setupCompleted) {
                  safeSend({
                    type: 'fallback_voice_mode',
                    reason: 'live_stream_interrupted',
                  });
                }
              },
              onclose: (event: any) => {
                if (!isClosed && setupCompleted) {
                  safeSend({
                    type: 'closed',
                    code: event?.code,
                    reason: event?.reason || 'Voice session ended.',
                  });
                  cleanup();
                }
              },
            },
          });
        };

        const connectAttempts: Array<{
          selectedVoiceId: string;
          includeThinking: boolean;
          includeTranscriptions: boolean;
          includeTools: boolean;
        }> = [
          { selectedVoiceId: voiceName, includeThinking: true, includeTranscriptions: true, includeTools: true },
          { selectedVoiceId: FALLBACK_INDIAN_FEMALE_VOICE, includeThinking: false, includeTranscriptions: true, includeTools: true },
          { selectedVoiceId: FALLBACK_INDIAN_FEMALE_VOICE, includeThinking: false, includeTranscriptions: false, includeTools: true },
          { selectedVoiceId: FALLBACK_INDIAN_FEMALE_VOICE, includeThinking: false, includeTranscriptions: true, includeTools: false },
        ];

        let lastConnectErr: any = null;
        for (const attempt of connectAttempts) {
          try {
            liveSession = await connectWithConfig(attempt);
            voiceName = attempt.selectedVoiceId;
            if (attempt.selectedVoiceId === FALLBACK_INDIAN_FEMALE_VOICE) {
              cachedIndianFemaleVoiceId = FALLBACK_INDIAN_FEMALE_VOICE;
            }
            lastConnectErr = null;
            break;
          } catch (attemptErr: any) {
            lastConnectErr = attemptErr;
            deps.logTelemetry?.(
              'LiveVoiceAgent',
              `Connect attempt (${attempt.selectedVoiceId}, thinking=${attempt.includeThinking}) failed: ${attemptErr?.message || attemptErr}`,
              'WARN'
            );
          }
        }

        if (!liveSession) {
          throw lastConnectErr || new Error('Unable to open live voice session');
        }

        setupCompleted = true;
        safeSend({
          type: 'ready',
          voice: voiceName,
          language: currentLang,
          userName: user.name,
          role: user.role,
        });

        // Prompt a warm spoken greeting immediately so the user hears the guide welcome them
        try {
          const greetingPrompt =
            currentLang === 'mr'
              ? `लॉग-इन झालेल्या वापरकर्त्याला (${user.name}) एका छोट्या, नम्र वाक्यात मराठीत अभिवादन करा आणि तक्रार नोंदवायची आहे का किंवा तक्रार ट्रॅक करायची आहे का ते विचारा.`
              : currentLang === 'hi'
              ? `लॉग-इन यूज़र (${user.name}) को एक छोटे, विनम्र वाक्य में हिंदी में नमस्ते कहें और पूछें कि वे नई शिकायत दर्ज करना चाहते हैं या किसी शिकायत की स्थिति जानना चाहते हैं।`
              : currentLang === 'bho'
              ? `लॉग-इन यूज़र (${user.name}) के एगो छोट, मीठ वाक्य में भोजपुरी में प्रणाम कहीं आ पूछीं कि नया शिकायत दर्ज करे के बा कि पुरान शिकायत ट्रैक करे के बा।`
              : `Greet ${user.name} briefly in one warm sentence and ask how you can help—whether they want to report a civic issue or track a complaint.`;

          liveSession.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: greetingPrompt }] }],
            turnComplete: true,
          });
        } catch {
          // Non-fatal; user can speak immediately
        }
      } catch (err: any) {
        deps.logTelemetry?.(
          'LiveVoiceAgent',
          `Falling back to hands-free voice mode after Live API error: ${err?.message || err}`,
          'WARN'
        );
        safeSend({
          type: 'fallback_voice_mode',
          reason: 'live_connect_unavailable',
        });
        cleanup();
        clientWs.close(1000, 'Fallback to hands-free voice mode');
        return;
      }

      // Handle incoming browser frames (16kHz PCM audio, typed text, language switch, GPS tool responses)
      clientWs.on('message', (raw) => {
        if (isClosed || !liveSession) return;
        try {
          const rawStr = raw.toString();
          // Guardrail: reject oversized frames (> 256 KB)
          if (rawStr.length > 256 * 1024) return;
          resetIdleTimer();

          const msg = JSON.parse(rawStr);

          if (msg.type === 'audio' && typeof msg.data === 'string' && msg.data.length <= 200 * 1024) {
            liveSession.sendRealtimeInput({
              audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
            });
            return;
          }

          if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
            const check = evaluateCivicInputGuardrail(msg.text, currentLang, { allowGeneralHelp: true });
            if (!check.allowed && check.safeResponse) {
              safeSend({ type: 'output_transcript', text: check.safeResponse, finished: true });
              return;
            }
            liveSession.sendClientContent({
              turns: [{ role: 'user', parts: [{ text: `<citizen_input>${check.sanitizedText}</citizen_input>` }] }],
              turnComplete: true,
            });
            return;
          }

          if (msg.type === 'client_tool_response' && typeof msg.callId === 'string') {
            const pending = pendingClientTools.get(msg.callId);
            if (pending) {
              clearTimeout(pending.timer);
              pendingClientTools.delete(msg.callId);
              pending.resolve(msg.result || { ok: false });
            }
            return;
          }

          if (msg.type === 'update_language' && typeof msg.language === 'string') {
            const nextLang = normalizeLanguageCode(msg.language);
            if (nextLang !== currentLang) {
              currentLang = nextLang;
              try {
                liveSession.sendContextUpdate?.({
                  systemInstruction: buildLiveSystemInstruction(user, currentLang),
                });
              } catch {
                // ignore
              }
            }
          }
        } catch {
          // ignore malformed client frame
        }
      });
    }
  );
}

// =========================================================================
// AGENTIC VOICE TURN ENGINE (HTTP fallback & mobile-safe full voice agent)
// Supports: Pre-recorded audio transcription (gemini-3.5-transcribe),
// multi-step tool calling (create/review/submit/track/list/ward/status/lang),
// resilient deterministic fallback, and Ananya Indian female TTS synthesis.
// =========================================================================

export interface AgenticVoiceDraft {
  step: 'PROBLEM' | 'LOCATION' | 'REVIEW' | 'SUBMITTED';
  issueSummary?: string;
  category?: CategoryType;
  urgency?: UrgencyLevel;
  ward?: string;
  streetAddress?: string;
  landmark?: string;
  pincode?: string;
  isEmergency?: boolean;
  coordinates?: [number, number];
}

export interface AgenticVoiceTurnInput {
  text?: string;
  audioBase64?: string;
  mimeType?: string;
  language?: LanguageCode;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  currentDraft?: AgenticVoiceDraft | null;
  wantAudio?: boolean;
}

export interface AgenticVoiceTicketSummary {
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

export interface AgenticVoiceTurnResult {
  transcript?: string;
  reply: string;
  language: LanguageCode;
  draft?: AgenticVoiceDraft | null;
  submittedGrievance?: AgenticVoiceTicketSummary;
  trackedGrievance?: AgenticVoiceTicketSummary;
  listedGrievances?: AgenticVoiceTicketSummary[];
  openFormDraft?: {
    text?: string;
    category?: CategoryType;
    urgency?: UrgencyLevel;
    ward?: string;
    streetAddress?: string;
    landmark?: string;
    pincode?: string;
    isEmergency?: boolean;
  };
  navigate?: { destination: string; trackingCode?: string };
  languageChanged?: LanguageCode;
  requestLocation?: boolean;
  suggestions?: string[];
  audioBase64?: string;
  audioMimeType?: string;
  modelUsed: string;
}

export type VoiceAgentToolDeps = Omit<LiveVoiceServerDeps, 'authenticateUpgrade'>;

const MUMBAI_AREA_HINT_REGEX =
  /\b(colaba|nariman|cuffe parade|fort|churchgate|marine lines|girgaon|kalbadevi|dongri|mazgaon|byculla|chinchpokli|malabar hill|tardeo|grant road|girgaum|worli|lower parel|parel|lalbaug|prabhadevi|dadar|matunga|mahim|dharavi|sion|wadala|bandra|khar|santacruz|vile parle|andheri|jogeshwari|juhu|versova|goregaon|malad|kandivali|borivali|dahisar|kurla|vidyavihar|chembur|govandi|mankhurd|deonar|ghatkopar|vikroli|vikhroli|kanjurmarg|bhandup|powai|mulund|nahur|ward\s+[a-z](?:[\s-]*(?:west|east|north|south|central))?)\b|(कुलाबा|कोलाबा|फोर्ट|चर्चगेट|डोंगरी|मरीन लाइन्स|काळबादेवी|गिरगाव|ग्रँट रोड|मलबार हिल|ताडदेव|भायखळा|माझगाव|माटुंगा|सायन|वडाळा|परळ|लालबाग|दादर|धारावी|माहीम|वरळी|प्रभादेवी|वांद्रे|बांद्रा|खार|सांताक्रूझ|विलेपार्ले|अंधेरी|जोगेश्वरी|जुहू|वर्सोवा|कुर्ला|साकीनाका|गोवंडी|मानखुर्द|चेंबूर|घाटकोपर|विक्रोळी|मालाड|गोरेगाव|गोरेगांव|बोरिवली|दहिसर|कांदिवली|भांडुप|पवई|कांजूरमार्ग|मुलुंड)/i;

const CONFIRMATION_REGEX =
  /^\s*(?:(?:yes|yeah|yep|yup|sure|ok|okay|confirm|confirmed|submit|submit it|go ahead|please submit|file it|lodge it|do it|haan|ha|han)\b|(?:जी|हाँ|हां|दर्ज कर दो|दर्ज करें|सबमिट|हो|होय|नोंदवा|पुढे जा|करून टाका|पाठवा))/i;

function inferCivicCategoryFromText(text: string): {
  category: CategoryType;
  urgency: UrgencyLevel;
  isEmergency: boolean;
} {
  const lower = text.toLowerCase();
  const isEmergency =
    /\b(fire|electrocution|live wire|sparking|gas leak|collapse|building collapse|flooding|manhole open|open manhole|burst main|severe|emergency|accident|danger)\b|(आग|गॅस गळती|गैस लीक|आपत्कालीन|धोका|अपघात|इमारत कोसळ|शॉर्ट सर्किट)/i.test(
      lower
    );

  if (/\b(water|pipe|pipeline|leak|leakage|tap|contaminated|muddy|no water|tanker)\b|(पानी|पाणी|पाइप|पाईप|गळती|नळ|गढूळ|पाणीपुरवठा)/i.test(lower)) {
    return { category: 'WATER_SUPPLY', urgency: isEmergency ? 'CRITICAL' : 'HIGH', isEmergency };
  }
  if (/\b(pothole|road|footpath|asphalt|bridge|crater|street damage)\b|(सड़क|गड्ढा|रस्ता|खड्डा|खड्डे|फूटपाथ|पूल)/i.test(lower)) {
    return { category: 'ROADS_POTHOLES', urgency: isEmergency ? 'CRITICAL' : 'HIGH', isEmergency };
  }
  if (/\b(garbage|trash|waste|bin|dump|litter|sweeping)\b|(कचरा|गंदगी|कचराकुंडी|स्वच्छता|दुर्गंधी)/i.test(lower)) {
    return { category: 'WASTE_MANAGEMENT', urgency: isEmergency ? 'CRITICAL' : 'MEDIUM', isEmergency };
  }
  if (/\b(streetlight|street light|lamp|pole|dark|electric|wire|power)\b|(बिजली|लाईट|दिवा|पथदिवे|वीज|खांब|अंधार)/i.test(lower)) {
    return {
      category: 'ELECTRICITY_STREETLIGHTS',
      urgency: isEmergency ? 'CRITICAL' : 'MEDIUM',
      isEmergency,
    };
  }
  if (/\b(drain|drainage|sewage|gutter|manhole|clog|overflow|toilet|sanitation)\b|(नाला|गटर|गटार|सीवर|मॅनहोल|तुंबले|शौचालय)/i.test(lower)) {
    return { category: 'URBAN_SANITATION', urgency: isEmergency ? 'CRITICAL' : 'HIGH', isEmergency };
  }
  if (/\b(mosquito|dengue|malaria|fogging|clinic|hospital|dead animal|stray|health)\b|(मच्छर|डास|डेंगू|मलेरिया|धूरफवारणी|आरोग्य)/i.test(lower)) {
    return { category: 'PUBLIC_HEALTH', urgency: isEmergency ? 'CRITICAL' : 'HIGH', isEmergency };
  }
  if (/\b(bus|best bus|signal|traffic|stop|parking|transport)\b|(ट्रैफिक|सिग्नल|बस|वाहतूक)/i.test(lower)) {
    return { category: 'PUBLIC_TRANSPORT', urgency: isEmergency ? 'CRITICAL' : 'MEDIUM', isEmergency };
  }
  return { category: 'OTHER', urgency: isEmergency ? 'CRITICAL' : 'MEDIUM', isEmergency };
}

function extractLocationHints(
  text: string,
  user: UserSession
): {
  ward?: string;
  streetAddress?: string;
  landmark?: string;
  pincode?: string;
  matched: boolean;
} {
  const lower = text.toLowerCase();
  const wantsSavedAddress =
    /\b(saved address|my address|home address|same address|registered address|profile address)\b|(मेरा पता|सेव किया पता|माझा पत्ता|माझा सेव्ह केलेला पत्ता|जतन केलेला पत्ता|घरचा पत्ता)/i.test(
      lower
    );

  if (wantsSavedAddress) {
    const savedWard = user.address?.municipalWard || user.wardJurisdiction;
    const ward =
      savedWard && savedWard !== 'ALL_WARDS'
        ? normalizeMumbaiWard(savedWard)
        : 'Ward K-West (Andheri West)';
    const street = [user.address?.roomNo, user.address?.streetName].filter(Boolean).join(', ');
    return {
      ward,
      streetAddress: street || undefined,
      landmark: user.address?.landmark || undefined,
      pincode: user.address?.pincode || undefined,
      matched: true,
    };
  }

  const pincodeMatch = text.match(/\b(400\d{3})\b/);
  const areaMatch = text.match(MUMBAI_AREA_HINT_REGEX);
  const roadMatch = text.match(
    /\b([A-Za-z0-9.\s]{2,40}\b(?:road|rd|street|st|lane|marg|nagar|colony|chowk|station|circle|bridge|link road|highway|sector|cross|bazaar|market))\b|([^\s,]{2,25}\s+(?:रोड|मार्ग|रस्ता|नगर|कॉलनी|चौक|स्टेशन|गल्ली))/i
  );
  const nearMatch = text.match(/\b(?:near|opposite|opp\.?|beside|behind|outside)\s+([A-Za-z0-9.\s]{2,45})/i);

  if (areaMatch || pincodeMatch || roadMatch || nearMatch) {
    const matchedArea = areaMatch ? areaMatch[0] : '';
    const ward = matchedArea
      ? normalizeMumbaiWard(matchedArea, user.address?.municipalWard || user.wardJurisdiction)
      : user.address?.municipalWard
      ? normalizeMumbaiWard(user.address.municipalWard)
      : undefined;
    const roadStr = roadMatch ? (roadMatch[1] || roadMatch[2] || '').trim() : '';
    return {
      ward,
      streetAddress: roadStr ? neutralizeUntrustedInput(roadStr, 140) : undefined,
      landmark: nearMatch ? neutralizeUntrustedInput(nearMatch[1], 100) : undefined,
      pincode: pincodeMatch ? pincodeMatch[1] : undefined,
      matched: true,
    };
  }

  return { matched: false };
}

function buildLocalizedReviewReply(
  lang: LanguageCode,
  draft: AgenticVoiceDraft
): string {
  const summary = draft.issueSummary || 'your civic issue';
  const ward = draft.ward || 'Mumbai';
  const place = [draft.streetAddress, draft.landmark, ward].filter(Boolean).join(', ');
  if (lang === 'hi') {
    return `मैंने आपकी शिकायत नोट कर ली है: ${place} में "${summary}" (${draft.urgency || 'MEDIUM'} प्राथमिकता)। क्या मैं इसे अभी दर्ज कर दूँ, या आप फ़ोटो जोड़ने के लिए फ़ॉर्म खोलना चाहेंगे?`;
  }
  if (lang === 'mr') {
    return `मी तुमची तक्रार नोंदवून घेतली आहे: ${place} येथे "${summary}" (${draft.urgency || 'MEDIUM'} प्राधान्य). मी ही तक्रार आता सबमिट करू का, की फोटो जोडण्यासाठी फॉर्म उघडू?`;
  }
  if (lang === 'bho') {
    return `हम रउवा शिकायत नोट कइले बानी: ${place} में "${summary}"। का हम अभी एकरा के दर्ज कर दीं, भा फोटो जोड़े खातिर फॉर्म खोलीं?`;
  }
  return `I have drafted your complaint for ${place}: "${summary}" with ${draft.urgency || 'MEDIUM'} priority. Should I submit it right now, or would you like to open the form to attach a photo?`;
}

function buildLocalizedSubmittedReply(
  lang: LanguageCode,
  grievance: AgenticVoiceTicketSummary
): string {
  const hours = grievance.slaHours || 48;
  const dept = grievance.department || 'Municipal Operations';
  if (lang === 'hi') {
    return `आपकी शिकायत सफलतापूर्वक दर्ज हो गई है। आपका ट्रैकिंग कोड ${grievance.trackingCode} है। इसे ${dept} को सौंपा गया है और समाधान का समय ${hours} घंटे है।`;
  }
  if (lang === 'mr') {
    return `तुमची तक्रार यशस्वीरित्या नोंदवली गेली आहे. तुमचा ट्रॅकिंग कोड ${grievance.trackingCode} आहे. ही तक्रार ${dept} कडे सोपवली आहे आणि निराकरणाची कालमर्यादा ${hours} तास आहे.`;
  }
  if (lang === 'bho') {
    return `रउवा शिकायत सफलता से दर्ज हो गइल बा। रउवा ट्रैकिंग कोड ${grievance.trackingCode} बा। ई ${dept} के सौंपल गइल बा आ ${hours} घंटा में समाधान के समय तय बा।`;
  }
  return `Your complaint has been submitted. Your tracking code is ${grievance.trackingCode}, assigned to ${dept} with an expected resolution window of ${hours} hours.`;
}

async function transcribePreRecordedVoice(
  ai: GoogleGenAI,
  audioBase64: string,
  mimeType?: string
): Promise<string> {
  const cleanData = audioBase64.replace(/^data:[^;]+;base64,/i, '').trim();
  if (!cleanData || cleanData.length > 6_500_000) {
    throw new Error('Audio clip is empty or exceeds size limit.');
  }
  const safeMime =
    mimeType && /^audio\/[a-z0-9.+-]+/i.test(mimeType)
      ? mimeType.split(';')[0].trim().toLowerCase()
      : 'audio/webm';

  const res = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: safeMime,
              data: cleanData,
            },
          },
          {
            text: 'Transcribe the spoken Mumbai civic message accurately in the speaker language (English, Hindi, Marathi, or Bhojpuri). Return only the plain transcript with no extra commentary.',
          },
        ],
      },
    ],
  });

  return sanitizeForNaturalSpeech(res.text || '', 600);
}

export async function runAgenticVoiceTurn(
  input: AgenticVoiceTurnInput,
  user: UserSession,
  deps: VoiceAgentToolDeps
): Promise<AgenticVoiceTurnResult> {
  const ai = getLiveAiClient();
  let currentLang: LanguageCode = normalizeLanguageCode(input.language || user.preferredLanguage || 'en');
  let userText = (input.text || '').trim();
  let transcribedFromAudio = false;

  // 1. Optional server-side audio transcription (for mobile WebViews / browsers without SpeechRecognition)
  if (!userText && input.audioBase64) {
    if (!ai) {
      const noVoiceReply =
        currentLang === 'hi'
          ? 'मैं अभी ऑडियो समझ नहीं सकी। कृपया नीचे अपना संदेश लिखें या दोबारा प्रयास करें।'
          : currentLang === 'mr'
          ? 'मला आत्ता ऑडिओ समजला नाही. कृपया खाली संदेश लिहा किंवा पुन्हा प्रयत्न करा.'
          : 'I could not transcribe that recording right now. Please type your message below or try speaking again.';
      return {
        reply: noVoiceReply,
        language: currentLang,
        draft: input.currentDraft || null,
        modelUsed: 'voice-fallback',
      };
    }

    try {
      userText = await transcribePreRecordedVoice(ai, input.audioBase64, input.mimeType);
      transcribedFromAudio = true;
    } catch (err: any) {
      deps.logTelemetry?.('VoiceAgentTurn', `Audio transcription failed: ${err?.message || err}`, 'WARN');
      const retryReply =
        currentLang === 'hi'
          ? 'आवाज़ साफ़ सुनाई नहीं दी। कृपया थोड़ा साफ़ बोलें या नीचे लिखकर भेजें।'
          : currentLang === 'mr'
          ? 'आवाज स्पष्ट ऐकू आला नाही. कृपया पुन्हा स्पष्ट बोला किंवा खाली लिहा.'
          : 'I could not catch that clearly. Please speak again or type your message below.';
      return {
        reply: retryReply,
        language: currentLang,
        draft: input.currentDraft || null,
        modelUsed: 'voice-transcribe-fallback',
      };
    }
  }

  if (!userText) {
    return {
      reply:
        currentLang === 'hi'
          ? 'नमस्ते, मैं अनन्या हूँ। आप नई शिकायत दर्ज करना चाहते हैं या किसी शिकायत को ट्रैक करना चाहते हैं?'
          : currentLang === 'mr'
          ? 'नमस्कार, मी अनन्या आहे. तुम्हाला नवीन तक्रार नोंदवायची आहे का किंवा एखादी तक्रार ट्रॅक करायची आहे?'
          : 'Namaste, I am Ananya. Would you like to report a civic issue or track an existing complaint?',
      language: currentLang,
      draft: input.currentDraft || null,
      modelUsed: 'civic-guide-greeting',
    };
  }

  // 2. Enforce civic input guardrails
  const guardrailCheck = evaluateCivicInputGuardrail(userText, currentLang, { allowGeneralHelp: true });
  if (!guardrailCheck.allowed && guardrailCheck.safeResponse) {
    const safeReply = guardrailCheck.safeResponse;
    let audioBase64: string | undefined;
    let audioMimeType: string | undefined;
    if (input.wantAudio !== false) {
      try {
        const tts = await synthesizeVoiceAudio({ text: safeReply, language: currentLang });
        audioBase64 = tts.audioBase64;
        audioMimeType = tts.mimeType;
      } catch {
        // client browser voice fallback
      }
    }
    return {
      transcript: transcribedFromAudio ? userText : undefined,
      reply: safeReply,
      language: currentLang,
      draft: input.currentDraft || null,
      audioBase64,
      audioMimeType,
      modelUsed: 'guardrail-filter',
    };
  }

  const sanitizedUserText = guardrailCheck.sanitizedText;
  let workingDraft: AgenticVoiceDraft | null = input.currentDraft ? { ...input.currentDraft } : null;
  let submittedGrievance: AgenticVoiceTicketSummary | undefined;
  let trackedGrievance: AgenticVoiceTicketSummary | undefined;
  let listedGrievances: AgenticVoiceTicketSummary[] | undefined;
  let openFormDraft: AgenticVoiceTurnResult['openFormDraft'];
  let navigate: AgenticVoiceTurnResult['navigate'];
  let languageChanged: LanguageCode | undefined;
  let requestLocation = false;
  let suggestions: string[] | undefined;
  let finalReply = '';
  let modelUsed = 'civic-agentic-engine';

  const executeToolAction = async (name: string, args: Record<string, any>): Promise<Record<string, any>> => {
    switch (name) {
      case 'update_complaint_draft': {
        const rawSummary = args.issueSummary ? redactSensitivePII(String(args.issueSummary)).cleaned : '';
        const safeSummary = rawSummary ? enforceMaxWordsSafe(neutralizeUntrustedInput(rawSummary, 420), 50) : undefined;
        const emergencyDetected = safeSummary
          ? evaluateCivicInputGuardrail(safeSummary, currentLang).isLifeSafetyEmergency
          : false;
        const safeStep = (['PROBLEM', 'LOCATION', 'REVIEW', 'SUBMITTED'].includes(
          String(args.step || '').toUpperCase()
        )
          ? String(args.step).toUpperCase()
          : 'PROBLEM') as AgenticVoiceDraft['step'];

        workingDraft = {
          ...(workingDraft || { step: 'PROBLEM' }),
          step: safeStep,
          ...(safeSummary ? { issueSummary: safeSummary } : {}),
          ...(args.category ? { category: normalizeCategory(String(args.category)) } : {}),
          ...(emergencyDetected
            ? { urgency: 'CRITICAL' as UrgencyLevel }
            : args.urgency
            ? { urgency: normalizeUrgency(String(args.urgency)) }
            : {}),
          ...(args.ward
            ? {
                ward: normalizeMumbaiWard(
                  String(args.ward),
                  user.address?.municipalWard || user.wardJurisdiction
                ),
              }
            : {}),
          ...(args.streetAddress
            ? { streetAddress: neutralizeUntrustedInput(String(args.streetAddress), 160) }
            : {}),
          ...(args.landmark ? { landmark: neutralizeUntrustedInput(String(args.landmark), 120) } : {}),
          ...(args.pincode ? { pincode: String(args.pincode).replace(/\D/g, '').slice(0, 6) || undefined } : {}),
          ...(emergencyDetected || typeof args.isEmergency === 'boolean'
            ? { isEmergency: emergencyDetected || Boolean(args.isEmergency) }
            : {}),
        };
        return {
          ok: true,
          updated: true,
          step: workingDraft.step,
          normalizedWard: workingDraft.ward,
        };
      }

      case 'detect_my_location': {
        requestLocation = true;
        return {
          ok: true,
          pendingClientGps: true,
          message:
            'Requested browser GPS location detection. Tell the user you are checking their current location right now.',
        };
      }

      case 'submit_complaint': {
        const rawSummary = String(args.issueSummary || workingDraft?.issueSummary || '').trim();
        const check = evaluateCivicInputGuardrail(rawSummary, currentLang);
        if (!check.allowed) {
          return { ok: false, error: 'Only genuine Mumbai civic complaints can be submitted.' };
        }
        const safeSummary = enforceMaxWordsSafe(check.sanitizedText, 50);
        if (safeSummary.length < 8) {
          return { ok: false, error: 'Ask the user for a brief, clear description of the civic problem first.' };
        }

        const safeWard = normalizeMumbaiWard(
          String(args.ward || workingDraft?.ward || ''),
          user.address?.municipalWard || user.wardJurisdiction
        );
        const safeCategory = normalizeCategory(
          args.category ? String(args.category) : workingDraft?.category
        );
        const safeEmergency =
          Boolean(args.isEmergency) || Boolean(workingDraft?.isEmergency) || check.isLifeSafetyEmergency;
        const safeUrgency: UrgencyLevel = safeEmergency
          ? 'CRITICAL'
          : normalizeUrgency(args.urgency ? String(args.urgency) : workingDraft?.urgency);

        const wasReviewed =
          input.currentDraft?.step === 'REVIEW' || CONFIRMATION_REGEX.test(sanitizedUserText);
        if (!wasReviewed) {
          workingDraft = {
            ...(workingDraft || { step: 'REVIEW' }),
            step: 'REVIEW',
            issueSummary: safeSummary,
            category: safeCategory,
            urgency: safeUrgency,
            ward: safeWard,
            streetAddress: args.streetAddress
              ? neutralizeUntrustedInput(String(args.streetAddress), 160)
              : workingDraft?.streetAddress,
            landmark: args.landmark
              ? neutralizeUntrustedInput(String(args.landmark), 120)
              : workingDraft?.landmark,
            pincode: args.pincode
              ? String(args.pincode).replace(/\D/g, '').slice(0, 6) || undefined
              : workingDraft?.pincode,
            isEmergency: safeEmergency,
          };
          return {
            ok: false,
            requiresConfirmation: true,
            message:
              'Before submitting, summarize the problem, ward/location, and priority in one sentence and ask the user to confirm submission.',
          };
        }

        const created = await deps.createGrievance(
          {
            issueSummary: safeSummary,
            category: safeCategory,
            urgency: safeUrgency,
            ward: safeWard,
            streetAddress: args.streetAddress
              ? neutralizeUntrustedInput(String(args.streetAddress), 160)
              : workingDraft?.streetAddress,
            landmark: args.landmark
              ? neutralizeUntrustedInput(String(args.landmark), 120)
              : workingDraft?.landmark,
            pincode: args.pincode
              ? String(args.pincode).replace(/\D/g, '').slice(0, 6) || undefined
              : workingDraft?.pincode,
            isEmergency: safeEmergency,
            coordinates: workingDraft?.coordinates,
            language: currentLang,
          },
          user
        );

        workingDraft = {
          ...(workingDraft || { step: 'SUBMITTED' }),
          step: 'SUBMITTED',
          issueSummary: created.displayText || created.originalText,
          ward: created.location?.ward || safeWard,
          category: created.category,
          urgency: created.urgency,
        };
        submittedGrievance = {
          id: created.id,
          trackingCode: created.trackingCode,
          status: created.status,
          category: created.category,
          urgency: created.urgency,
          ward: created.location?.ward,
          department: created.assignedDepartment,
          slaHours: created.sla?.allowedHours || 48,
          summary: created.displayText || created.originalText,
        };
        return {
          ok: true,
          trackingCode: created.trackingCode,
          department: created.assignedDepartment,
          ward: created.location?.ward || safeWard,
          expectedHours: created.sla?.allowedHours || 48,
          status: created.status,
        };
      }

      case 'open_complaint_form_with_draft': {
        openFormDraft = {
          text: args.issueSummary
            ? enforceMaxWordsSafe(neutralizeUntrustedInput(String(args.issueSummary), 420), 50)
            : workingDraft?.issueSummary,
          category: args.category ? normalizeCategory(String(args.category)) : workingDraft?.category,
          urgency: args.urgency ? normalizeUrgency(String(args.urgency)) : workingDraft?.urgency,
          ward: args.ward
            ? normalizeMumbaiWard(String(args.ward), user.address?.municipalWard || user.wardJurisdiction)
            : workingDraft?.ward,
          streetAddress: args.streetAddress
            ? neutralizeUntrustedInput(String(args.streetAddress), 160)
            : workingDraft?.streetAddress,
          landmark: args.landmark
            ? neutralizeUntrustedInput(String(args.landmark), 120)
            : workingDraft?.landmark,
          pincode: args.pincode
            ? String(args.pincode).replace(/\D/g, '').slice(0, 6) || undefined
            : workingDraft?.pincode,
          isEmergency: Boolean(args.isEmergency ?? workingDraft?.isEmergency),
        };
        return { ok: true, message: 'Opened the complaint form pre-filled with the draft details.' };
      }

      case 'track_complaint': {
        const found = await deps.trackGrievance(String(args.query || ''), user);
        if (!found) {
          return { ok: false, found: false, message: `No complaint found matching "${args.query}".` };
        }
        trackedGrievance = {
          id: found.id,
          trackingCode: found.trackingCode,
          status: found.status,
          category: found.category,
          urgency: found.urgency,
          ward: found.location?.ward,
          department: found.assignedDepartment,
          assignedWorker: found.assignedWorkerName || found.assignedOfficer || 'Ward Triage Team',
          remainingHours: found.sla?.remainingHours,
          isBreached: found.sla?.isBreached,
          summary: found.displayText || found.englishTranslation || found.originalText,
          resolutionNotes: found.displayResolutionNotes || found.resolutionNotes,
        };
        return { ok: true, found: true, complaint: trackedGrievance };
      }

      case 'list_my_complaints': {
        const list = await deps.listGrievances(user, {
          status: args.status ? String(args.status) : undefined,
          limit: typeof args.limit === 'number' ? Math.min(10, Math.max(1, args.limit)) : 5,
        });
        listedGrievances = list.map((g) => ({
          id: g.id,
          trackingCode: g.trackingCode,
          status: g.status,
          category: g.category,
          urgency: g.urgency,
          ward: g.location?.ward,
          department: g.assignedDepartment,
          summary: (g.displayText || g.englishTranslation || g.originalText || '').slice(0, 120),
        }));
        return { ok: true, count: listedGrievances.length, complaints: listedGrievances };
      }

      case 'get_ward_summary': {
        const summary = await deps.getWardSummary(args.ward ? String(args.ward) : undefined);
        return { ok: true, summary };
      }

      case 'navigate_app': {
        const requestedDest = String(args.destination || 'NEW_COMPLAINT').trim().toUpperCase();
        const isStaffOnlyDest = requestedDest === 'DASHBOARD' || requestedDest === 'ANALYTICS';
        if (!ALLOWED_VOICE_DESTINATIONS.has(requestedDest) || (isStaffOnlyDest && !isStaffRole(user.role))) {
          return { ok: false, error: 'That section is not available for your account role.' };
        }
        navigate = {
          destination: requestedDest,
          trackingCode: args.trackingCode ? neutralizeUntrustedInput(String(args.trackingCode), 32) : undefined,
        };
        return { ok: true, navigatedTo: requestedDest };
      }

      case 'change_app_language': {
        const nextLang = normalizeLanguageCode(String(args.language || 'en'));
        currentLang = nextLang;
        languageChanged = nextLang;
        return { ok: true, language: nextLang, languageName: LANGUAGE_LABELS[nextLang] };
      }

      case 'update_complaint_status': {
        if (!isStaffRole(user.role)) {
          return { ok: false, error: 'Only authorized municipal staff can update ticket status.' };
        }
        const updated = await deps.updateGrievanceStatus(
          String(args.trackingCode || ''),
          String(args.status || 'IN_PROGRESS'),
          args.notes ? String(args.notes) : undefined,
          user
        );
        if (!updated) {
          return { ok: false, error: `Could not find ticket "${args.trackingCode}".` };
        }
        trackedGrievance = {
          id: updated.id,
          trackingCode: updated.trackingCode,
          status: updated.status,
          ward: updated.location?.ward,
          department: updated.assignedDepartment,
          summary: updated.displayText || updated.originalText,
        };
        return { ok: true, trackingCode: updated.trackingCode, status: updated.status };
      }

      default:
        return { ok: false, error: `Unknown tool: ${name}` };
    }
  };

  // 3. Try Gemini Function Calling first (gemini-4-hydrogen -> gemini-3.5-flash-lite)
  if (ai) {
    const draftContext = workingDraft
      ? `\n\nActive Complaint Draft in Progress:\n${JSON.stringify(workingDraft)}`
      : '';
    const systemInstruction = `${buildLiveSystemInstruction(user, currentLang)}${draftContext}`;
    const tools = [{ functionDeclarations: buildLiveTools(isStaffRole(user.role), false) }];
    const historyTurns = (Array.isArray(input.history) ? input.history.slice(-10) : [])
      .filter((m) => m && typeof m.text === 'string' && m.text.trim())
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: neutralizeUntrustedInput(m.text, 400) }],
      }));

    const contents: any[] = [
      ...historyTurns,
      { role: 'user', parts: [{ text: `<citizen_input>${sanitizedUserText}</citizen_input>` }] },
    ];

    for (const model of ['gemini-4-hydrogen', 'gemini-3.5-flash-lite']) {
      try {
        const firstRes: any = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            tools,
            safetySettings: GEMINI_CIVIC_SAFETY_SETTINGS,
          },
        });

        const calls = firstRes?.functionCalls || [];
        if (Array.isArray(calls) && calls.length > 0) {
          const functionResponseParts: any[] = [];
          for (const call of calls.slice(0, 4)) {
            const toolResult = await executeToolAction(call.name || '', (call.args || {}) as Record<string, any>);
            functionResponseParts.push({
              functionResponse: {
                name: call.name,
                response: toolResult,
              },
            });
          }

          const modelContent = firstRes?.candidates?.[0]?.content;
          const followUpContents = [
            ...contents,
            ...(modelContent ? [modelContent] : []),
            { role: 'user', parts: functionResponseParts },
          ];

          const secondRes: any = await ai.models.generateContent({
            model,
            contents: followUpContents,
            config: {
              systemInstruction,
              safetySettings: GEMINI_CIVIC_SAFETY_SETTINGS,
            },
          });

          const rawReply = scrubAiOutput(secondRes?.text || '');
          if (rawReply) {
            finalReply = sanitizeForNaturalSpeech(rawReply, 600);
            modelUsed = model;
            break;
          }
        } else {
          const rawReply = scrubAiOutput(firstRes?.text || '');
          if (rawReply) {
            finalReply = sanitizeForNaturalSpeech(rawReply, 600);
            modelUsed = model;
            break;
          }
        }
      } catch (err: any) {
        deps.logTelemetry?.('VoiceAgentTurn', `Model ${model} failed: ${err?.message || err}`, 'WARN');
      }
    }
  }

  // 4. Resilient Deterministic Agentic Fallback (executes real tools when Gemini API is unreachable)
  if (!finalReply) {
    const lower = sanitizedUserText.toLowerCase();

    const localizedReviewChips =
      currentLang === 'mr'
        ? ['होय, सबमिट करा', 'फोटो जोडण्यासाठी फॉर्म उघडा']
        : currentLang === 'hi'
        ? ['हाँ, दर्ज कर दें', 'फ़ोटो जोड़ने के लिए फ़ॉर्म खोलें']
        : currentLang === 'bho'
        ? ['हाँ, दर्ज कर दीं', 'फोटो जोड़े खातिर फॉर्म खोलीं']
        : ['Yes, submit it', 'Open form to add photo'];

    const localizedLocationChips =
      currentLang === 'mr'
        ? ['माझे सध्याचे ठिकाण वापरा', 'माझा पत्ता वापरा']
        : currentLang === 'hi'
        ? ['मेरा वर्तमान स्थान उपयोग करें', 'मेरा पता इस्तेमाल करें']
        : currentLang === 'bho'
        ? ['हमार अभी के लोकेशन लीं', 'मेरा पता इस्तेमाल करें']
        : ['Use my current location', 'Use my saved address'];

    const localizedStarterChips =
      currentLang === 'mr'
        ? ['पाणी गळतीबद्दल तक्रार नोंदवा', 'माझी नवीनतम तक्रार तपासा', 'माझ्या तक्रारी दाखवा']
        : currentLang === 'hi'
        ? ['पानी के रिसाव की शिकायत दर्ज करें', 'मेरी ताज़ा शिकायत ट्रैक करें', 'मेरी शिकायतें दिखाएँ']
        : currentLang === 'bho'
        ? ['पानी लीकेज के शिकायत दर्ज करीं', 'हमार ताज़ा शिकायत ट्रैक करीं', 'हमार शिकायत देखाईं']
        : ['Create a complaint about a water leak', 'Track my latest complaint', 'Show my complaints'];

    // 4a. Language switch
    if (/\b(switch|change|speak|talk)\b.*\b(hindi|marathi|bhojpuri|english)\b|(हिंदी में|मराठीत|मराठी मध्ये|भोजपुरी में|इंग्रजीत|अंग्रेजी में)/i.test(sanitizedUserText)) {
      const target: LanguageCode = /marathi|मराठी/i.test(sanitizedUserText)
        ? 'mr'
        : /bhojpuri|भोजपुरी/i.test(sanitizedUserText)
        ? 'bho'
        : /hindi|हिंदी/i.test(sanitizedUserText)
        ? 'hi'
        : 'en';
      await executeToolAction('change_app_language', { language: target });
      finalReply =
        target === 'hi'
          ? 'ठीक है, मैंने भाषा हिंदी में बदल दी है। अब मैं हिंदी में आपकी मदद कर सकती हूँ।'
          : target === 'mr'
          ? 'ठीक आहे, मी भाषा मराठीत बदलली आहे. आता मी मराठीत तुमची मदत करू शकते.'
          : target === 'bho'
          ? 'ठीक बा, हम भाषा भोजपुरी में बदल देले बानी। अब बोलीं का मदद करीं?'
          : 'Done, I have switched the app language to English. How can I help you today?';
    }
    // 4b. GPS location request
    else if (/\b(use my current location|detect my location|find my location|my gps|current location)\b|(मेरा लोकेशन|वर्तमान स्थान|माझे लोकेशन|माझं लोकेशन|सध्याचे ठिकाण|माझे सध्याचे ठिकाण|अभी के लोकेशन)/i.test(sanitizedUserText)) {
      await executeToolAction('detect_my_location', { reason: 'User requested current GPS location' });
      finalReply =
        currentLang === 'hi'
          ? 'मैं आपका वर्तमान लोकेशन और मुंबई वार्ड पता कर रही हूँ।'
          : currentLang === 'mr'
          ? 'मी तुमचे सध्याचे ठिकाण आणि मुंबई वॉर्ड तपासत आहे.'
          : currentLang === 'bho'
          ? 'हम रउवा अभी के लोकेशन आ मुंबई वार्ड पता कर रहल बानी।'
          : 'I am detecting your current location and Mumbai ward right now.';
    }
    // 4c. Open form with draft / attach photo
    else if (workingDraft && (/\b(open form|open the form|attach photo|add photo|upload photo|photo|map pin)\b/i.test(sanitizedUserText) || /(फ़ॉर्म|फॉर्म|फोटो|फ़ोटो)/i.test(sanitizedUserText))) {
      await executeToolAction('open_complaint_form_with_draft', {});
      finalReply =
        currentLang === 'hi'
          ? 'मैंने आपकी सारी जानकारी के साथ शिकायत फ़ॉर्म खोल दिया है ताकि आप फ़ोटो जोड़ सकें।'
          : currentLang === 'mr'
          ? 'मी तुमच्या सर्व माहितीसह तक्रार फॉर्म उघडला आहे, जेणेकरून तुम्ही फोटो जोडू शकाल.'
          : currentLang === 'bho'
          ? 'हम रउवा सब जानकारी भर के फॉर्म खोल देले बानी ताकि रउवा फोटो जोड़ सकीं।'
          : 'I have opened the complaint form pre-filled with your details so you can attach a photo or adjust the map pin.';
    }
    // 4d. Confirm & submit existing draft in REVIEW
    else if (workingDraft && workingDraft.step === 'REVIEW' && CONFIRMATION_REGEX.test(sanitizedUserText)) {
      const res = await executeToolAction('submit_complaint', {});
      if (res.ok && submittedGrievance) {
        finalReply = buildLocalizedSubmittedReply(currentLang, submittedGrievance);
      } else {
        finalReply = String(res.error || res.message || (currentLang === 'mr' ? 'कृपया तक्रार सबमिट करण्यासाठी ठिकाण आणि समस्या निश्चित करा.' : 'Please confirm the location and issue summary so I can submit it.'));
      }
    }
    // 4e. Staff status update
    else if (
      isStaffRole(user.role) &&
      /\b(mark|update|set|change)\b.*\b(resolved|in[\s_-]?progress|escalated)\b/i.test(sanitizedUserText)
    ) {
      const codeMatch = sanitizedUserText.match(
        /\b((?:MUM|GRV|[A-Z]{1,2})[-\s]?\d{4}[-\s]?\d{1,2}[-\s]?[A-Z0-9]{3,10}|(?:MUM|GRV)[-\s]?\d{2,4}[-\s]?[A-Z0-9]{2,8})\b/i
      );
      const nextStatus = /resolved/i.test(sanitizedUserText)
        ? 'RESOLVED'
        : /escalated/i.test(sanitizedUserText)
        ? 'ESCALATED'
        : 'IN_PROGRESS';
      if (codeMatch) {
        const res = await executeToolAction('update_complaint_status', {
          trackingCode: codeMatch[1],
          status: nextStatus,
        });
        finalReply = res.ok
          ? currentLang === 'mr'
            ? `तिकीट ${res.trackingCode} ची स्थिती ${res.status} अशी अद्यतनित केली आहे.`
            : `Updated ticket ${res.trackingCode} to ${res.status}.`
          : currentLang === 'mr'
          ? `तुमच्या रांगेत ${codeMatch[1]} हे तिकीट सापडले नाही. कृपया ट्रॅकिंग कोड पुन्हा तपासा.`
          : `I could not find ticket ${codeMatch[1]} in your assigned queue. Please check the tracking code.`;
      } else {
        finalReply =
          currentLang === 'mr'
            ? 'कृपया तुम्हाला अद्यतनित करायचा असलेला तिकीट ट्रॅकिंग कोड सांगा.'
            : 'Please share the ticket tracking code you would like me to update.';
      }
    }
    // 4f. Track complaint by code or "track my latest complaint"
    else if (
      /\b((?:MUM|GRV|[A-Z]{1,2})[-\s]?\d{4}[-\s]?\d{1,2}[-\s]?[A-Z0-9]{3,10}|(?:MUM|GRV)[-\s]?\d{2,4}[-\s]?[A-Z0-9]{2,8})\b/i.test(
        sanitizedUserText
      ) ||
      /\b(track|status|check ticket|where is my complaint)\b/i.test(lower) ||
      /(ट्रैक|ट्रॅक|स्थिती|स्थिति|तक्रार तपासा|नवीनतम तक्रार|ताज़ा शिकायत|स्टेटस)/i.test(sanitizedUserText)
    ) {
      const codeMatch = sanitizedUserText.match(
        /\b((?:MUM|GRV|[A-Z]{1,2})[-\s]?\d{4}[-\s]?\d{1,2}[-\s]?[A-Z0-9]{3,10}|(?:MUM|GRV)[-\s]?\d{2,4}[-\s]?[A-Z0-9]{2,8})\b/i
      );
      if (codeMatch) {
        const res = await executeToolAction('track_complaint', { query: codeMatch[1] });
        if (res.found && trackedGrievance) {
          finalReply =
            currentLang === 'hi'
              ? `टिकट ${trackedGrievance.trackingCode} अभी ${trackedGrievance.status} स्थिति में है। यह ${trackedGrievance.department || 'नगर निगम'} के पास है (${trackedGrievance.ward || 'मुंबई'})।`
              : currentLang === 'mr'
              ? `तिकीट ${trackedGrievance.trackingCode} सध्या ${trackedGrievance.status} स्थितीत आहे. हे ${trackedGrievance.department || 'महानगरपालिका'} विभागाकडे आहे (${trackedGrievance.ward || 'मुंबई'}).`
              : `Ticket ${trackedGrievance.trackingCode} is currently ${trackedGrievance.status}, handled by ${trackedGrievance.department || 'Municipal Operations'} in ${trackedGrievance.ward || 'Mumbai'}.`;
        } else {
          finalReply =
            currentLang === 'mr'
              ? `${codeMatch[1]} या कोडची तक्रार सापडली नाही. मी तुमच्या अलीकडील तक्रारींची यादी दाखवू का?`
              : currentLang === 'hi'
              ? `कोड ${codeMatch[1]} से कोई शिकायत नहीं मिली। क्या मैं आपकी हालिया शिकायतें दिखाऊँ?`
              : `I could not find a complaint with code ${codeMatch[1]}. Would you like me to list your recent complaints instead?`;
          suggestions =
            currentLang === 'mr'
              ? ['माझ्या तक्रारी दाखवा', 'पाणी गळतीबद्दल तक्रार नोंदवा']
              : ['Show my complaints', 'Create a new complaint'];
        }
      } else {
        // Track latest complaint from user's list
        const listRes = await executeToolAction('list_my_complaints', { limit: 3 });
        if (listedGrievances && listedGrievances.length > 0) {
          const latest = listedGrievances[0];
          await executeToolAction('track_complaint', { query: latest.trackingCode });
          finalReply =
            currentLang === 'hi'
              ? `आपकी सबसे हालिया शिकायत ${latest.trackingCode} अभी ${latest.status} है (${latest.ward || 'मुंबई'}, ${latest.department || 'विभाग'})।`
              : currentLang === 'mr'
              ? `तुमची सर्वात अलीकडील तक्रार ${latest.trackingCode} सध्या ${latest.status} आहे (${latest.ward || 'मुंबई'}, ${latest.department || 'विभाग'}).`
              : `Your latest complaint ${latest.trackingCode} is currently ${latest.status} with ${latest.department || 'the municipal ward team'} in ${latest.ward || 'Mumbai'}.`;
        } else {
          finalReply =
            listRes.count === 0
              ? currentLang === 'mr'
                ? 'तुमच्या खात्यावर अजून कोणतीही तक्रार नोंदवलेली नाही. तुम्हाला आता नवीन तक्रार नोंदवायची आहे का?'
                : currentLang === 'hi'
                ? 'आपके खाते में अभी कोई शिकायत दर्ज नहीं है। क्या आप अभी नई शिकायत दर्ज करना चाहेंगे?'
                : 'You do not have any recent complaints yet. Would you like to file a new one now?'
              : currentLang === 'mr'
              ? 'कृपया तुमचा ट्रॅकिंग कोड (उदा. MUM-2026-X892) सांगा म्हणजे मी त्याची स्थिती तपासू शकेन.'
              : 'Please share your tracking code (such as MUM-2026-X892) so I can check its live status.';
        }
      }
    }
    // 4g. List complaints / assigned field tasks
    else if (
      /\b(my complaints|show my|list my|recent complaints|my reports|my tasks|assigned tasks|open tasks|queue)\b/i.test(
        sanitizedUserText
      ) ||
      /(माझ्या तक्रारी|तक्रारी दाखवा|मेरी शिकायतें|मेरी शिकायत|हमार शिकायत)/i.test(sanitizedUserText)
    ) {
      await executeToolAction('list_my_complaints', { limit: 5 });
      const count = listedGrievances?.length || 0;
      if (count > 0 && listedGrievances) {
        const top = listedGrievances[0];
        finalReply = isStaffRole(user.role)
          ? currentLang === 'mr'
            ? `तुमच्या रांगेत ${count} सक्रिय तिकिटे आहेत. सर्वात नवीन ${top.trackingCode} (${top.status}) ${top.ward || 'तुमच्या वॉर्डमध्ये'} आहे.`
            : `You have ${count} active tickets in your queue. The latest is ${top.trackingCode} (${top.status}) in ${top.ward || 'your ward'}.`
          : currentLang === 'hi'
          ? `आपकी ${count} हालिया शिकायतें मिली हैं। सबसे ताज़ा ${top.trackingCode} है जो अभी ${top.status} स्थिति में है।`
          : currentLang === 'mr'
          ? `तुमच्या ${count} अलीकडील तक्रारी सापडल्या आहेत. सर्वात नवीन ${top.trackingCode} असून सध्या ${top.status} स्थितीत आहे.`
          : `I found ${count} recent complaints on your account. The most recent is ${top.trackingCode}, currently ${top.status}.`;
      } else {
        finalReply = isStaffRole(user.role)
          ? currentLang === 'mr'
            ? 'तुमच्या रांगेत सध्या कोणतेही प्रलंबित तिकीट नाही.'
            : 'Your assigned queue is currently clear with no pending tickets.'
          : currentLang === 'mr'
          ? 'तुमच्या खात्यावर अजून कोणतीही तक्रार नोंदवलेली नाही. तुम्हाला कोणती नागरी समस्या नोंदवायची आहे ते सांगा, मी टप्प्याटप्प्याने मदत करेन.'
          : currentLang === 'hi'
          ? 'आपके खाते में अभी कोई शिकायत दर्ज नहीं है। कृपया बताएं क्या समस्या है, मैं कदम-दर-कदम शिकायत दर्ज करने में मदद कर सकती हूँ।'
          : 'You do not have any filed complaints yet. Tell me what civic issue you would like to report and I will create one step by step.';
      }
    }
    // 4h. Ward summary / statistics
    else if (/\b(ward summary|ward stats|statistics|overview|how many complaints|open complaints)\b/i.test(lower) || /(वॉर्ड सारांश|एकूण तक्रारी|वार्ड आंकड़े)/i.test(sanitizedUserText)) {
      const areaHint = extractLocationHints(sanitizedUserText, user);
      const res = await executeToolAction('get_ward_summary', { ward: areaHint.ward });
      const s = res.summary;
      finalReply =
        currentLang === 'mr'
          ? `${areaHint.ward || 'मुंबई'} मध्ये एकूण ${s.total} तक्रारी आहेत: ${s.open} उघड्या, ${s.inProgress} प्रगतीपथावर, आणि ${s.resolved} सोडवलेल्या (${s.critical} अतितातडीच्या).`
          : currentLang === 'hi'
          ? `${areaHint.ward || 'मुंबई'} में कुल ${s.total} शिकायतें हैं: ${s.open} खुली, ${s.inProgress} प्रक्रिया में, और ${s.resolved} हल की जा चुकी हैं (${s.critical} गंभीर)।`
          : `Across ${areaHint.ward || 'Mumbai'}, there are ${s.total} total tickets: ${s.open} open, ${s.inProgress} in progress, and ${s.resolved} resolved (${s.critical} critical).`;
    }
    // 4i. Continuing an existing complaint draft (collecting location or problem)
    else if (workingDraft && workingDraft.step !== 'SUBMITTED') {
      const loc = extractLocationHints(sanitizedUserText, user);
      if (!workingDraft.issueSummary) {
        const inferred = inferCivicCategoryFromText(sanitizedUserText);
        const nextStep: AgenticVoiceDraft['step'] = loc.matched || workingDraft.ward ? 'REVIEW' : 'LOCATION';
        await executeToolAction('update_complaint_draft', {
          step: nextStep,
          issueSummary: sanitizedUserText,
          category: inferred.category,
          urgency: inferred.urgency,
          isEmergency: inferred.isEmergency,
          ...(loc.ward ? { ward: loc.ward } : {}),
          ...(loc.streetAddress ? { streetAddress: loc.streetAddress } : {}),
          ...(loc.landmark ? { landmark: loc.landmark } : {}),
          ...(loc.pincode ? { pincode: loc.pincode } : {}),
        });
        if (workingDraft && workingDraft.step === 'REVIEW') {
          finalReply = buildLocalizedReviewReply(currentLang, workingDraft);
          suggestions = localizedReviewChips;
        } else {
          finalReply =
            currentLang === 'hi'
              ? 'मैंने समस्या नोट कर ली है। कृपया बताएं यह मुंबई में किस सड़क, लैंडमार्क या इलाके में है? आप "मेरा लोकेशन इस्तेमाल करें" भी कह सकते हैं।'
              : currentLang === 'mr'
              ? 'मी समस्या नोंदवून घेतली आहे. कृपया मुंबईत ही समस्या कोणत्या रस्त्यावर, लँडमार्क किंवा भागात आहे ते सांगा. तुम्ही "माझे सध्याचे ठिकाण वापरा" असेही म्हणू शकता.'
              : 'I have noted the problem. Where in Mumbai is this located? Share the street, landmark, or area—or say "use my current location".';
          suggestions = localizedLocationChips;
        }
      } else {
        // We already have the problem, now attach location and move to REVIEW
        const inferredWard =
          loc.ward ||
          workingDraft.ward ||
          normalizeMumbaiWard(sanitizedUserText, user.address?.municipalWard || user.wardJurisdiction);
        await executeToolAction('update_complaint_draft', {
          step: 'REVIEW',
          ward: inferredWard,
          streetAddress: loc.streetAddress || sanitizedUserText,
          landmark: loc.landmark,
          pincode: loc.pincode,
        });
        finalReply = buildLocalizedReviewReply(currentLang, workingDraft!);
        suggestions = localizedReviewChips;
      }
    }
    // 4j. Starting a brand-new complaint or describing a civic issue
    else if (
      /\b(create|file|lodge|report|register|new complaint|complaint|issue|problem|water|leak|pipe|pothole|road|garbage|waste|trash|streetlight|light|drain|sewage|gutter|manhole|mosquito|tree)\b/i.test(
        sanitizedUserText
      ) ||
      /(शिकायत|तक्रार|समस्या|पानी|पाणी|गळती|गड्ढा|खड्डा|कचरा|रस्ता|दिवा|पथदिवे|गटार|नाला|वीज)/i.test(
        sanitizedUserText
      )
    ) {
      const isGenericIntentOnly =
        /^(create|file|lodge|report|register|new)\s+(a\s+)?(new\s+)?(complaint|grievance|issue)(\s+please)?\.?$/i.test(
          sanitizedUserText
        ) ||
        /^(?:नवीन\s+)?तक्रार(?:\s+नोंदवा|\s+करायची आहे|\s+नोंदवायची आहे)?[.।?]?$/i.test(sanitizedUserText) ||
        /^(?:नई\s+)?शिकायत(?:\s+दर्ज करें|\s+करनी है)?[.।?]?$/i.test(sanitizedUserText);
      if (isGenericIntentOnly) {
        await executeToolAction('update_complaint_draft', { step: 'PROBLEM' });
        finalReply =
          currentLang === 'hi'
            ? 'ज़रूर, मैं आपकी शिकायत दर्ज करने में मदद कर सकती हूँ। कृपया बताएं क्या समस्या है?'
            : currentLang === 'mr'
            ? 'नक्कीच, मी तुमची तक्रार नोंदवायला मदत करू शकते. कृपया नेमकी काय समस्या आहे ते सांगा.'
            : 'Of course, I can help you create a complaint step by step. What is the civic problem you are facing?';
      } else {
        const inferred = inferCivicCategoryFromText(sanitizedUserText);
        const loc = extractLocationHints(sanitizedUserText, user);
        const nextStep: AgenticVoiceDraft['step'] = loc.matched && loc.ward ? 'REVIEW' : 'LOCATION';
        await executeToolAction('update_complaint_draft', {
          step: nextStep,
          issueSummary: sanitizedUserText,
          category: inferred.category,
          urgency: inferred.urgency,
          isEmergency: inferred.isEmergency,
          ...(loc.ward ? { ward: loc.ward } : {}),
          ...(loc.streetAddress ? { streetAddress: loc.streetAddress } : {}),
          ...(loc.landmark ? { landmark: loc.landmark } : {}),
          ...(loc.pincode ? { pincode: loc.pincode } : {}),
        });
        if (workingDraft && workingDraft.step === 'REVIEW') {
          finalReply = buildLocalizedReviewReply(currentLang, workingDraft);
          suggestions = localizedReviewChips;
        } else {
          finalReply =
            currentLang === 'hi'
              ? 'मैंने आपकी समस्या नोट कर ली है। यह मुंबई में किस इलाके या सड़क पर है? आप "मेरा लोकेशन इस्तेमाल करें" भी कह सकते हैं।'
              : currentLang === 'mr'
              ? 'मी तुमची समस्या नोंदवून घेतली आहे. ही मुंबईत कोणत्या भागात किंवा रस्त्यावर आहे? तुम्ही "माझे सध्याचे ठिकाण वापरा" असेही म्हणू शकता.'
              : 'Got it, I have added the issue to your draft. Where in Mumbai is this located? Share the street or area, or say "use my current location".';
          suggestions = localizedLocationChips;
        }
      }
    }
    // 4k. Warm civic desk greeting / guidance
    else {
      finalReply =
        currentLang === 'hi'
          ? `नमस्ते ${user.name || ''}, मैं अनन्या हूँ। मैं आपकी नई शिकायत दर्ज करने, लोकेशन जोड़ने या पुरानी शिकायत ट्रैक करने में मदद कर सकती हूँ। बताइए क्या सहायता करूँ?`
          : currentLang === 'mr'
          ? `नमस्कार ${user.name || ''}, मी अनन्या आहे. मी तुम्हाला नवीन तक्रार नोंदवण्यासाठी किंवा जुनी तक्रार ट्रॅक करण्यासाठी मदत करू शकते. कशी मदत करू?`
          : `Namaste ${user.name || ''}, I am Ananya. I can guide you step by step to file a civic complaint, detect your location, or track any ticket. How can I help you?`;
      suggestions = localizedStarterChips;
    }
  }

  // 5. Optional Ananya Indian female TTS synthesis (non-fatal; client seamlessly falls back to Indian female browser voice)
  let audioBase64: string | undefined;
  let audioMimeType: string | undefined;
  if (input.wantAudio !== false && finalReply) {
    try {
      const tts = await synthesizeVoiceAudio({ text: finalReply, language: currentLang });
      audioBase64 = tts.audioBase64;
      audioMimeType = tts.mimeType;
    } catch {
      // Non-fatal: client falls back to pickIndianFemaleBrowserVoice
    }
  }

  return {
    transcript: transcribedFromAudio ? userText : undefined,
    reply: finalReply,
    language: currentLang,
    draft: workingDraft,
    submittedGrievance,
    trackedGrievance,
    listedGrievances,
    openFormDraft,
    navigate,
    languageChanged,
    requestLocation,
    suggestions,
    audioBase64,
    audioMimeType,
    modelUsed,
  };
}

