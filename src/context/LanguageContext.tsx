import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import { LanguageCode, SUPPORTED_LANGUAGES, Grievance } from '../types';
import { t as translateFn, rawLocales, getCategoryLabel as getCatLabel, getStatusLabel as getStatLabel } from '../i18n';
import { apiContentTranslator } from '../lib/apiContentTranslator';

export interface LanguageContextType {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: (key: string, customLang?: LanguageCode) => string;
  getCategoryLabel: (category: string, customLang?: LanguageCode) => string;
  getStatusLabel: (status: string, customLang?: LanguageCode) => string;
  supportedLanguages: typeof SUPPORTED_LANGUAGES;
  // High-performance memoized grievance translation utilities
  translateGrievance: (grievance: Grievance, targetLang?: LanguageCode) => Grievance;
  translateGrievanceList: (grievances: Grievance[], targetLang?: LanguageCode) => Grievance[];
  // Real-time API Content Translator Hooks & Utilities
  translateApiData: <T = any>(data: T, targetLang?: LanguageCode) => T;
  translateApiTextAsync: (text: string, targetLang?: LanguageCode, sourceLang?: LanguageCode) => Promise<string>;
  translateApiMessage: (msg: string, lang?: LanguageCode) => string;
  translateApiDepartment: (dept: string, lang?: LanguageCode) => string;
  translateApiWard: (ward: string, lang?: LanguageCode) => string;
}

const defaultLanguageContext: LanguageContextType = {
  language: 'en',
  setLanguage: () => {},
  t: (key: string) => key,
  getCategoryLabel: (category: string) => category,
  getStatusLabel: (status: string) => status,
  supportedLanguages: SUPPORTED_LANGUAGES,
  translateGrievance: (g) => g,
  translateGrievanceList: (list) => list,
  translateApiData: (data) => data,
  translateApiTextAsync: async (text) => text,
  translateApiMessage: (msg) => msg,
  translateApiDepartment: (dept) => dept,
  translateApiWard: (ward) => ward,
};

const LanguageContext = createContext<LanguageContextType>(defaultLanguageContext);

const STORAGE_KEY = 'NAGRIK_MITRA_LANG';
const BACKUP_STORAGE_KEY = 'SAMADHAN_LANG';

// High-speed LRU/Map cache for string lookups
const tStringCache = new Map<string, string>();

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = (localStorage.getItem(STORAGE_KEY) || localStorage.getItem(BACKUP_STORAGE_KEY)) as LanguageCode;
        if (saved && ['en', 'hi', 'mr', 'bho'].includes(saved)) {
          return saved;
        }
      } catch {
        // Fallback to default
      }
    }
    return 'en';
  });

  const [translationVersion, setTranslationVersion] = useState<number>(0);

  // Invalidate memoized layers when new background translations arrive
  useEffect(() => {
    const handleContentTranslated = () => {
      setTranslationVersion((prev) => prev + 1);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('samadhan-content-translated', handleContentTranslated);
      return () => {
        window.removeEventListener('samadhan-content-translated', handleContentTranslated);
      };
    }
  }, []);

  const setLanguage = useCallback((lang: LanguageCode) => {
    if (!['en', 'hi', 'mr', 'bho'].includes(lang)) return;
    setLanguageState(lang);
    apiContentTranslator.setLocale(lang);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, lang);
        localStorage.setItem(BACKUP_STORAGE_KEY, lang);
        document.documentElement.setAttribute('lang', lang);
      } catch {
        // storage fallback
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      document.documentElement.setAttribute('lang', language);
    }
    apiContentTranslator.setLocale(language);
  }, [language]);

  // Memoized fast string internationalization
  const t = useCallback((key: string, customLang?: LanguageCode): string => {
    if (!key) return '';
    const langToUse = customLang || language;
    const cacheKey = `${langToUse}:${key}`;
    if (tStringCache.has(cacheKey)) {
      return tStringCache.get(cacheKey)!;
    }
    const translated = translateFn(key, langToUse);
    if (tStringCache.size > 2500) {
      tStringCache.clear();
    }
    tStringCache.set(cacheKey, translated);
    return translated;
  }, [language]);

  const getCategoryLabel = useCallback((category: string, customLang?: LanguageCode): string => {
    const langToUse = customLang || language;
    return apiContentTranslator.translateCategory(category, langToUse) || getCatLabel(category, langToUse);
  }, [language]);

  const getStatusLabel = useCallback((status: string, customLang?: LanguageCode): string => {
    const langToUse = customLang || language;
    return apiContentTranslator.translateStatus(status, langToUse) || getStatLabel(status, langToUse);
  }, [language]);

  // Memoized individual Grievance translator with WeakMap backing
  const translateGrievance = useCallback((grievance: Grievance, targetLang?: LanguageCode): Grievance => {
    return apiContentTranslator.translateGrievance(grievance, targetLang || language);
  }, [language, translationVersion]);

  // Memoized Grievance List translator for high-frequency list views
  const translateGrievanceList = useCallback((grievances: Grievance[], targetLang?: LanguageCode): Grievance[] => {
    return apiContentTranslator.translateGrievanceList(grievances, targetLang || language);
  }, [language, translationVersion]);

  // Memoized general API payload translator
  const translateApiData = useCallback(<T = any>(data: T, targetLang?: LanguageCode): T => {
    return apiContentTranslator.translatePayload<T>(data, targetLang || language);
  }, [language, translationVersion]);

  const translateApiTextAsync = useCallback(async (text: string, targetLang?: LanguageCode, sourceLang?: LanguageCode): Promise<string> => {
    return apiContentTranslator.translateTextAsync(text, targetLang || language, sourceLang);
  }, [language]);

  const translateApiMessage = useCallback((msg: string, lang?: LanguageCode): string => {
    return apiContentTranslator.translateMessage(msg, lang || language);
  }, [language]);

  const translateApiDepartment = useCallback((dept: string, lang?: LanguageCode): string => {
    return apiContentTranslator.translateDepartment(dept, lang || language);
  }, [language]);

  const translateApiWard = useCallback((ward: string, lang?: LanguageCode): string => {
    return apiContentTranslator.translateWard(ward, lang || language);
  }, [language]);

  // Memoize the context value to eliminate unnecessary downstream renders
  const value = useMemo<LanguageContextType>(
    () => ({
      language,
      setLanguage,
      t,
      getCategoryLabel,
      getStatusLabel,
      supportedLanguages: SUPPORTED_LANGUAGES,
      translateGrievance,
      translateGrievanceList,
      translateApiData,
      translateApiTextAsync,
      translateApiMessage,
      translateApiDepartment,
      translateApiWard,
    }),
    [
      language,
      setLanguage,
      t,
      getCategoryLabel,
      getStatusLabel,
      translateGrievance,
      translateGrievanceList,
      translateApiData,
      translateApiTextAsync,
      translateApiMessage,
      translateApiDepartment,
      translateApiWard,
    ]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  return context || defaultLanguageContext;
};

/**
 * High-performance memoization hook specifically engineered for high-frequency grievance list views.
 * Ensures that dynamic grievance content translations do not re-run computations during component
 * re-renders (such as search keystrokes, filter toggles, sorting, or countdown timer ticks).
 */
export function useMemoizedGrievances(
  grievances: Grievance[],
  customLang?: LanguageCode
): Grievance[] {
  const { language, translateGrievanceList } = useLanguage();
  const activeLang = customLang || language;
  const [version, setVersion] = useState<number>(0);

  useEffect(() => {
    const handleTranslated = () => {
      setVersion((prev) => prev + 1);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('samadhan-content-translated', handleTranslated);
      return () => {
        window.removeEventListener('samadhan-content-translated', handleTranslated);
      };
    }
  }, []);

  return useMemo(() => {
    if (!Array.isArray(grievances) || grievances.length === 0) return grievances;
    return translateGrievanceList(grievances, activeLang);
  }, [grievances, activeLang, version, translateGrievanceList]);
}

/**
 * Custom React Hook that provides real-time API response translation tools
 * dynamically bound to the current user's active locale setting with memoization.
 */
export const useApiTranslation = () => {
  const { language, translateGrievance, translateGrievanceList, translateApiData } = useLanguage();
  const [, setTick] = useState(0);

  useEffect(() => {
    const handleContentTranslated = () => {
      setTick((prev) => prev + 1);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('samadhan-content-translated', handleContentTranslated);
      window.addEventListener('samadhan-locale-changed', handleContentTranslated);
      return () => {
        window.removeEventListener('samadhan-content-translated', handleContentTranslated);
        window.removeEventListener('samadhan-locale-changed', handleContentTranslated);
      };
    }
  }, []);

  const translateData = useCallback(<T = any>(data: T, targetLang?: LanguageCode): T => {
    return translateApiData<T>(data, targetLang || language);
  }, [language, translateApiData]);

  return {
    currentLocale: language,
    translateData,
    translateGrievance,
    translateGrievanceList,
    translateTextAsync: apiContentTranslator.translateTextAsync.bind(apiContentTranslator),
    translateCategory: (cat: string) => apiContentTranslator.translateCategory(cat, language),
    translateStatus: (status: string) => apiContentTranslator.translateStatus(status, language),
    translateDepartment: (dept: string) => apiContentTranslator.translateDepartment(dept, language),
    translateUrgency: (urgency: string) => apiContentTranslator.translateUrgency(urgency, language),
    translateWard: (ward: string) => apiContentTranslator.translateWard(ward, language),
    translateMessage: (msg: string) => apiContentTranslator.translateMessage(msg, language),
  };
};

/**
 * Custom React Hook that automatically keeps any backend data structure translated
 * into the user's active locale in real-time, instantly responding to locale switches,
 * memoized to eliminate redundant computations.
 */
export function useTranslatedData<T>(data: T, customLang?: LanguageCode): T {
  const { language, translateApiData } = useLanguage();
  const activeLang = customLang || language;
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const handleContentTranslated = () => {
      setVersion((prev) => prev + 1);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('samadhan-content-translated', handleContentTranslated);
      window.addEventListener('samadhan-locale-changed', handleContentTranslated);
      return () => {
        window.removeEventListener('samadhan-content-translated', handleContentTranslated);
        window.removeEventListener('samadhan-locale-changed', handleContentTranslated);
      };
    }
  }, []);

  return useMemo(() => {
    return translateApiData<T>(data, activeLang);
  }, [data, activeLang, version, translateApiData]);
}

export { LanguageContext };
