import { Grievance, LanguageCode } from '../types';
import { csrfFetch, safeResponseJson } from '../lib/csrf';
import { apiContentTranslator } from '../lib/apiContentTranslator';

// In-memory cache for dynamic translation requests
const translationCache = new Map<string, string>();

/**
 * Common civic vocabulary map for instant offline/zero-latency translation
 */
const CIVIC_LEXICON: Record<string, Record<LanguageCode, string>> = {
  WATER_SUPPLY: {
    en: 'Water Supply & Pipelines',
    hi: 'जल आपूर्ति एवं पाइपलाइन',
    mr: 'पाणीपुरवठा व जलवाहिन्या',
    bho: 'पानी सप्लाई आ पाइपलाइन',
  },
  ROADS_POTHOLES: {
    en: 'Roads & Potholes',
    hi: 'सड़कें एवं गड्ढे',
    mr: 'रस्ते व खड्डे',
    bho: 'सड़क आ गड्ढा',
  },
  WASTE_MANAGEMENT: {
    en: 'Solid Waste & Garbage',
    hi: 'ठोस कचरा एवं सफाई',
    mr: 'घनकचरा व स्वच्छता',
    bho: 'कचरा आ सफाई',
  },
  ELECTRICITY_STREETLIGHTS: {
    en: 'Streetlights & Electrical Grid',
    hi: 'स्ट्रीट लाइट एवं बिजली',
    mr: 'पथदिवे व विद्युत पुरवठा',
    bho: 'स्ट्रीट लाइट आ बिजली',
  },
  PUBLIC_HEALTH: {
    en: 'Public Health & Sanitation',
    hi: 'सार्वजनिक स्वास्थ्य एवं मलेरिया/डेंगू नियंत्रण',
    mr: 'सार्वजनिक आरोग्य व स्वच्छता',
    bho: 'सार्वजनिक स्वास्थ्य आ सफाई',
  },
  PUBLIC_TRANSPORT: {
    en: 'Public Transport & Roads',
    hi: 'सार्वजनिक परिवहन एवं बस सेवा',
    mr: 'सार्वजनिक वाहतूक व बस सेवा',
    bho: 'सार्वजनिक परिवहन आ बस',
  },
  URBAN_SANITATION: {
    en: 'Urban Sanitation & Drainage',
    hi: 'नाली एवं सीवरेज सफाई',
    mr: 'गटारे व सांडपाणी व्यवस्थापन',
    bho: 'नाला आ सीवर सफाई',
  },
  OTHER: {
    en: 'General Civic Administration',
    hi: 'सामान्य नागरिक सेवा',
    mr: 'सामान्य नागरी प्रशासन',
    bho: 'सामान्य नागरिक सेवा',
  },
};

export const STATUS_LABELS: Record<string, Record<LanguageCode, string>> = {
  SUBMITTED: {
    en: 'Submitted',
    hi: 'दर्ज की गई',
    mr: 'नोंदवली',
    bho: 'दर्ज भइल',
  },
  TRIAGED: {
    en: 'Assigned',
    hi: 'आवंटित',
    mr: 'नेमले',
    bho: 'सौंपल गइल',
  },
  IN_PROGRESS: {
    en: 'In Progress',
    hi: 'प्रगति पर',
    mr: 'काम सुरू',
    bho: 'काम चालू बा',
  },
  RESOLVED: {
    en: 'Resolved',
    hi: 'समाधान पूर्ण',
    mr: 'पूर्ण झाले',
    bho: 'समाधान भइल',
  },
  ESCALATED: {
    en: 'Escalated',
    hi: 'उच्चाधिकारी को प्रेषित',
    mr: 'वरिष्ठांकडे वर्ग',
    bho: 'वरिष्ठ अधिकारी लगे',
  },
  DUPLICATE_FLAGGED: {
    en: 'In Review',
    hi: 'समीक्षाधीन',
    mr: 'तपासणी सुरू',
    bho: 'जांच में बा',
  },
  REJECTED: {
    en: 'Closed',
    hi: 'बंद',
    mr: 'बंद',
    bho: 'बंद',
  },
  UNDER_APPEAL: {
    en: 'Under Review',
    hi: 'पुनर्विचार में',
    mr: 'पुनरावलोकन सुरू',
    bho: 'फिर से जांच में',
  },
};

/**
 * Returns the translated category title for any language
 */
export function getTranslatedCategory(category: string, lang: LanguageCode): string {
  return apiContentTranslator.translateCategory(category, lang) || CIVIC_LEXICON[category]?.[lang] || category.replace(/_/g, ' ');
}

/**
 * Returns the localized status label for any language
 */
export function getTranslatedStatus(status: string, lang: LanguageCode): string {
  return apiContentTranslator.translateStatus(status, lang) || STATUS_LABELS[status]?.[lang] || status.replace(/_/g, ' ');
}

/**
 * Retrieves the grievance description in the requested language
 */
export function getGrievanceText(
  grievance: Partial<Grievance> | undefined | null,
  targetLang: LanguageCode = 'en'
): string {
  if (!grievance) return '';

  // 1. Check pre-computed / stored translations
  if (grievance.translations?.[targetLang]?.text) {
    return grievance.translations[targetLang]!.text;
  }

  // 2. Check civic dictionary in apiContentTranslator for instant zero-latency match
  const rawSource = grievance.originalText || grievance.englishTranslation || '';
  const dictMatch = apiContentTranslator.translateMessage(rawSource, targetLang);
  if (dictMatch && dictMatch !== rawSource) {
    return dictMatch;
  }

  // 3. If target language matches detectedLanguage, return originalText
  if (grievance.detectedLanguage && grievance.detectedLanguage === targetLang && grievance.originalText) {
    return grievance.originalText;
  }

  // 4. Check cache for dynamic translations
  const cacheKey = `${grievance.id || grievance.trackingCode || ''}_${targetLang}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey)!;
  }

  // 5. If target language is English and englishTranslation is available
  if (targetLang === 'en' && grievance.englishTranslation) {
    return grievance.englishTranslation;
  }

  // 6. Real-time displayText if current display language matches
  if ((grievance as any).displayLang === targetLang && grievance.displayText) {
    return grievance.displayText;
  }

  // 5. Fallback: return englishTranslation or originalText
  return grievance.englishTranslation || grievance.originalText || '';
}

/**
 * Retrieves the grievance resolution notes in the requested language
 */
export function getGrievanceResolutionNotes(
  grievance: Partial<Grievance> | undefined | null,
  targetLang: LanguageCode = 'en'
): string | undefined {
  if (!grievance || !grievance.resolutionNotes) return undefined;

  // 1. Check pre-computed translations
  if (grievance.translations?.[targetLang]?.resolutionNotes) {
    return grievance.translations[targetLang]!.resolutionNotes;
  }

  // 2. If target language is English or matches original
  const cacheKey = `res_${grievance.id || grievance.trackingCode || ''}_${targetLang}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey)!;
  }

  return grievance.resolutionNotes;
}

/**
 * Asynchronously fetch translation from backend AI translation endpoint
 */
export async function fetchLiveTranslation(
  text: string,
  targetLang: LanguageCode,
  sourceLang?: LanguageCode
): Promise<string> {
  if (!text || !text.trim()) return '';
  if (sourceLang && sourceLang === targetLang) return text;

  const cacheKey = `${text.slice(0, 100)}_${targetLang}`;
  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey)!;
  }

  try {
    const res = await csrfFetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        targetLang,
        sourceLang,
      }),
    });

    const json = await safeResponseJson(res);
    if (json?.success && json.translatedText) {
      translationCache.set(cacheKey, json.translatedText);
      return json.translatedText;
    }
  } catch (err) {
    console.warn('[Translation] Live translation request failed:', err);
  }

  return text;
}
