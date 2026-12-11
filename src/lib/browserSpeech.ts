import type { LanguageCode } from '../types';

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

const DEVANAGARI_INDEPENDENT_VOWELS: Record<string, string> = {
  'अ': 'a',
  'आ': 'aa',
  'इ': 'i',
  'ई': 'ee',
  'उ': 'u',
  'ऊ': 'oo',
  'ऋ': 'ru',
  'ए': 'e',
  'ऐ': 'ai',
  'ओ': 'o',
  'औ': 'au',
  'ॲ': 'ae',
  'ऑ': 'aw',
  'अं': 'am',
  'अः': 'aha',
};

const DEVANAGARI_CONSONANTS: Record<string, string> = {
  'क': 'k',
  'ख': 'kh',
  'ग': 'g',
  'घ': 'gh',
  'ङ': 'ng',
  'च': 'ch',
  'छ': 'chh',
  'ज': 'j',
  'झ': 'jh',
  'ञ': 'ny',
  'ट': 't',
  'ठ': 'th',
  'ड': 'd',
  'ढ': 'dh',
  'ण': 'n',
  'त': 't',
  'थ': 'th',
  'द': 'd',
  'ध': 'dh',
  'न': 'n',
  'प': 'p',
  'फ': 'ph',
  'ब': 'b',
  'भ': 'bh',
  'म': 'm',
  'य': 'y',
  'र': 'r',
  'ऱ': 'r',
  'ल': 'l',
  'ळ': 'l',
  'व': 'v',
  'श': 'sh',
  'ष': 'sh',
  'स': 's',
  'ह': 'h',
  'क़': 'q',
  'ख़': 'kh',
  'ग़': 'gh',
  'ज़': 'z',
  'ड़': 'r',
  'ढ़': 'rh',
  'फ़': 'f',
};

const DEVANAGARI_MATRAS: Record<string, string> = {
  'ा': 'aa',
  'ि': 'i',
  'ी': 'ee',
  'ु': 'u',
  'ू': 'oo',
  'ृ': 'ru',
  'े': 'e',
  'ै': 'ai',
  'ो': 'o',
  'ौ': 'au',
  'ॅ': 'ae',
  'ॉ': 'aw',
};

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

/**
 * Converts Marathi/Hindi Devanagari text into clean phonetic Latin pronunciation
 * ONLY as a fallback when the browser/OS has zero Marathi or Hindi TTS voices installed
 * (preventing English-only browser voices from going completely silent on Devanagari).
 */
export function devanagariToPhonetic(text: string): string {
  if (!DEVANAGARI_REGEX.test(text)) return text;

  const chars = Array.from(text);
  let out = '';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = chars[i + 1];
    const next2 = chars[i + 2];

    // Special conjuncts: क्ष (ksha), ज्ञ (dnya in Marathi / gya)
    if (ch === 'क' && next === '्' && next2 === 'ष') {
      const after = chars[i + 3];
      if (after && DEVANAGARI_MATRAS[after]) {
        out += 'ksh' + DEVANAGARI_MATRAS[after];
        i += 3;
      } else if (after === '्') {
        out += 'ksh';
        i += 3;
      } else {
        out += 'ksha';
        i += 2;
      }
      continue;
    }
    if (ch === 'ज' && next === '्' && next2 === 'ञ') {
      const after = chars[i + 3];
      if (after && DEVANAGARI_MATRAS[after]) {
        out += 'dny' + DEVANAGARI_MATRAS[after];
        i += 3;
      } else if (after === '्') {
        out += 'dny';
        i += 3;
      } else {
        out += 'dnya';
        i += 2;
      }
      continue;
    }

    // Nukta consonant pair (e.g. ज़, फ़)
    if (next === '़' && DEVANAGARI_CONSONANTS[ch + next]) {
      const base = DEVANAGARI_CONSONANTS[ch + next];
      const after = chars[i + 2];
      if (after === '्') {
        out += base;
        i += 2;
      } else if (after && DEVANAGARI_MATRAS[after]) {
        out += base + DEVANAGARI_MATRAS[after];
        i += 2;
      } else {
        const isWordEnd = !after || !DEVANAGARI_REGEX.test(after);
        out += isWordEnd ? base : base + 'a';
        i += 1;
      }
      continue;
    }

    if (DEVANAGARI_CONSONANTS[ch]) {
      const base = DEVANAGARI_CONSONANTS[ch];
      if (next === '्') {
        out += base;
        i += 1;
      } else if (next && DEVANAGARI_MATRAS[next]) {
        out += base + DEVANAGARI_MATRAS[next];
        i += 1;
      } else {
        // Drop trailing inherent schwa at end of words for natural Marathi/Hindi pronunciation
        const isWordEnd = !next || !DEVANAGARI_REGEX.test(next) || next === '।' || next === '॥';
        out += isWordEnd ? base : base + 'a';
      }
      continue;
    }

    if (DEVANAGARI_INDEPENDENT_VOWELS[ch]) {
      out += DEVANAGARI_INDEPENDENT_VOWELS[ch];
      continue;
    }

    if (DEVANAGARI_MATRAS[ch]) {
      out += DEVANAGARI_MATRAS[ch];
      continue;
    }

    if (DEVANAGARI_DIGITS[ch]) {
      out += DEVANAGARI_DIGITS[ch];
      continue;
    }

    if (ch === 'ं' || ch === 'ँ') {
      out += 'n';
      continue;
    }
    if (ch === 'ः') {
      out += 'h';
      continue;
    }
    if (ch === '्' || ch === '़') {
      continue;
    }
    if (ch === '।' || ch === '॥') {
      out += '. ';
      continue;
    }

    out += ch;
  }

  return out.replace(/\s+/g, ' ').trim();
}

export function cleanTextForSpeech(raw: string): string {
  return String(raw || '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/[*_`~#>]/g, ' ')
    .replace(/[·•|]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitSpeechChunks(text: string, maxChunkLen = 175): string[] {
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return [];
  if (cleaned.length <= maxChunkLen) return [cleaned];

  const sentences = cleaned
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = '';

  for (const sentence of sentences) {
    if ((buffer + ' ' + sentence).trim().length <= maxChunkLen) {
      buffer = (buffer ? `${buffer} ${sentence}` : sentence).trim();
    } else {
      if (buffer) {
        chunks.push(buffer);
        buffer = '';
      }
      if (sentence.length <= maxChunkLen) {
        buffer = sentence;
      } else {
        // Split long sentence on commas/words
        const words = sentence.split(/\s+/);
        let sub = '';
        for (const w of words) {
          if ((sub + ' ' + w).trim().length <= maxChunkLen) {
            sub = (sub ? `${sub} ${w}` : w).trim();
          } else {
            if (sub) chunks.push(sub);
            sub = w;
          }
        }
        if (sub) buffer = sub;
      }
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

const FEMALE_VOICE_HINTS =
  /(neerja|swara|heera|aditi|raveena|lekha|veena|aarohi|kavya|ananya|isha|priya|kalpana|shruti|nisha|pooja|samantha|karen|moira|zira|aria|jenny|sonia|libby|female|woman|google हिन्दी|google मराठी|google uk english female)/i;
const MALE_VOICE_HINTS =
  /(ravi|prabhat|madhur|hemant|rishi|manohar|male|\bman\b|david|mark|alex|daniel|george|ryan|guy|google uk english male)/i;

export interface ResolvedBrowserVoice {
  voice: SpeechSynthesisVoice | null;
  lang: string;
  canReadDevanagari: boolean;
}

export function selectBestIndianFemaleVoice(
  langCode: LanguageCode,
  allVoices?: SpeechSynthesisVoice[],
  preferredURI?: string
): ResolvedBrowserVoice {
  const voices =
    allVoices && allVoices.length > 0
      ? allVoices
      : typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis.getVoices()
      : [];

  const isDevanagariVoice = (v: SpeechSynthesisVoice) => {
    const l = v.lang.toLowerCase();
    const n = v.name.toLowerCase();
    return (
      l.startsWith('mr') ||
      l.startsWith('hi') ||
      l.startsWith('ne') ||
      l.startsWith('sa') ||
      /(marathi|hindi|मराठी|हिन्दी|aarohi|swara|kalpana|lekha|hemant|madhur|manohar)/.test(n)
    );
  };

  if (preferredURI) {
    const explicit = voices.find((v) => v.voiceURI === preferredURI);
    if (explicit) {
      return {
        voice: explicit,
        lang: explicit.lang,
        canReadDevanagari: isDevanagariVoice(explicit),
      };
    }
  }

  const pickFromPool = (pool: SpeechSynthesisVoice[]) =>
    pool.find((v) => FEMALE_VOICE_HINTS.test(v.name) && !MALE_VOICE_HINTS.test(v.name)) ||
    pool.find((v) => !MALE_VOICE_HINTS.test(v.name)) ||
    pool[0] ||
    null;

  const targetLocales: string[] =
    langCode === 'mr'
      ? ['mr-in', 'mr', 'hi-in', 'hi', 'en-in', 'en-gb', 'en-us', 'en']
      : langCode === 'hi' || langCode === 'bho'
      ? ['hi-in', 'hi', 'mr-in', 'en-in', 'en-gb', 'en-us', 'en']
      : ['en-in', 'en-gb', 'en-au', 'en-us', 'en'];

  // For Marathi, also match voices whose name explicitly says Marathi/Aarohi even if lang tag varies
  if (langCode === 'mr') {
    const marathiNamed = voices.filter((v) => /marathi|मराठी|aarohi/i.test(v.name));
    if (marathiNamed.length > 0) {
      const picked = pickFromPool(marathiNamed);
      if (picked) {
        return { voice: picked, lang: picked.lang || 'mr-IN', canReadDevanagari: true };
      }
    }
  }

  for (const locale of targetLocales) {
    const matches = voices.filter((v) => {
      const vl = v.lang.toLowerCase().replace('_', '-');
      return vl === locale || vl.startsWith(locale + '-') || (locale.length === 2 && vl.startsWith(locale));
    });
    if (matches.length > 0) {
      const picked = pickFromPool(matches);
      if (picked) {
        return {
          voice: picked,
          lang: picked.lang,
          canReadDevanagari: isDevanagariVoice(picked),
        };
      }
    }
  }

  const fallbackFemale = voices.find((v) => FEMALE_VOICE_HINTS.test(v.name) && !MALE_VOICE_HINTS.test(v.name)) || null;
  if (fallbackFemale) {
    return {
      voice: fallbackFemale,
      lang: fallbackFemale.lang,
      canReadDevanagari: isDevanagariVoice(fallbackFemale),
    };
  }

  const fallbackLang =
    langCode === 'mr'
      ? 'mr-IN'
      : langCode === 'hi' || langCode === 'bho'
      ? 'hi-IN'
      : 'en-IN';

  return {
    voice: null,
    lang: fallbackLang,
    // Without an explicit voice object, OS engines on Android/iOS can still speak mr-IN/hi-IN via utterance.lang,
    // whereas desktop Chrome with an empty voice list usually only loads English voices.
    canReadDevanagari: voices.length === 0,
  };
}

export interface BrowserSpeechHandle {
  cancel: () => void;
}

/**
 * Reliable cross-browser speechSynthesis player:
 * - Fixes Chromium's silent-drop bug when cancel() and speak() are invoked synchronously
 * - Chunks long text into short sentences so Chrome never cuts off after ~15 seconds
 * - Picks the best Indian female Marathi / English voice dynamically
 * - Transliterates Devanagari to clean phonetics ONLY if the browser has zero Marathi/Hindi voices,
 *   ensuring Marathi is ALWAYS heard aloud rather than silently dropped!
 */
export function speakWithReliableBrowserTTS(options: {
  text: string;
  language: LanguageCode;
  rate?: number;
  preferredVoiceURI?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): BrowserSpeechHandle {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    options.onError?.();
    return { cancel: () => {} };
  }

  let cancelled = false;
  let startTimer: ReturnType<typeof setTimeout> | null = null;
  let resumeInterval: ReturnType<typeof setInterval> | null = null;

  const cleanupTimers = () => {
    if (startTimer) {
      clearTimeout(startTimer);
      startTimer = null;
    }
    if (resumeInterval) {
      clearInterval(resumeInterval);
      resumeInterval = null;
    }
  };

  const cancel = () => {
    cancelled = true;
    cleanupTimers();
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  };

  const startSpeaking = () => {
    if (cancelled) return;
    const voices = window.speechSynthesis.getVoices();
    const resolved = selectBestIndianFemaleVoice(options.language, voices, options.preferredVoiceURI);

    const hasDevanagari = DEVANAGARI_REGEX.test(options.text);
    const speakableText =
      hasDevanagari && !resolved.canReadDevanagari
        ? devanagariToPhonetic(options.text)
        : options.text;

    const chunks = splitSpeechChunks(speakableText);
    if (chunks.length === 0) {
      options.onEnd?.();
      return;
    }

    const utteranceLang =
      hasDevanagari && !resolved.canReadDevanagari
        ? resolved.voice?.lang || 'en-IN'
        : resolved.lang;

    let idx = 0;

    // Chrome bug workaround: long speech pauses silently unless resumed periodically
    resumeInterval = setInterval(() => {
      if (cancelled) {
        cleanupTimers();
        return;
      }
      try {
        if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {
        // ignore
      }
    }, 6000);

    const speakNext = () => {
      if (cancelled) return;
      if (idx >= chunks.length) {
        cleanupTimers();
        options.onEnd?.();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(chunks[idx]);
      utterance.lang = utteranceLang;
      if (resolved.voice) {
        utterance.voice = resolved.voice;
      }
      utterance.rate = Math.max(0.7, Math.min(1.6, options.rate ?? 1.0));
      utterance.pitch = 1.02;

      if (idx === 0) {
        utterance.onstart = () => {
          if (!cancelled) options.onStart?.();
        };
      }

      utterance.onend = () => {
        if (cancelled) return;
        idx += 1;
        speakNext();
      };

      utterance.onerror = (ev) => {
        if (cancelled) return;
        if (ev.error === 'interrupted' || ev.error === 'canceled') return;
        // If native Marathi Devanagari errored out, retry once phonetically with Indian English voice!
        if (hasDevanagari && resolved.canReadDevanagari && idx === 0) {
          const fallbackVoice = selectBestIndianFemaleVoice('en', voices);
          const phoneticChunks = splitSpeechChunks(devanagariToPhonetic(options.text));
          if (phoneticChunks.length > 0) {
            const retryUtterance = new SpeechSynthesisUtterance(phoneticChunks.join(' '));
            retryUtterance.lang = fallbackVoice.lang || 'en-IN';
            if (fallbackVoice.voice) retryUtterance.voice = fallbackVoice.voice;
            retryUtterance.rate = Math.max(0.7, Math.min(1.6, options.rate ?? 1.0));
            retryUtterance.onend = () => {
              cleanupTimers();
              if (!cancelled) options.onEnd?.();
            };
            retryUtterance.onerror = () => {
              cleanupTimers();
              if (!cancelled) options.onError?.();
            };
            try {
              window.speechSynthesis.speak(retryUtterance);
              return;
            } catch {
              // fall through
            }
          }
        }
        cleanupTimers();
        options.onError?.();
      };

      try {
        window.speechSynthesis.speak(utterance);
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {
        cleanupTimers();
        options.onError?.();
      }
    };

    speakNext();
  };

  // Avoid Chromium's synchronous cancel() -> speak() silent-drop bug
  const synth = window.speechSynthesis;
  if (synth.speaking || synth.pending) {
    try {
      synth.cancel();
    } catch {
      // ignore
    }
    startTimer = setTimeout(startSpeaking, 65);
  } else {
    startSpeaking();
  }

  return { cancel };
}
