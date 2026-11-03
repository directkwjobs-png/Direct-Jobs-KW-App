// i18n/I18nProvider.tsx

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import ar from './ar';
import en from './en';
import hi from './hi';
import ur from './ur';
import bn from './bn';
import tl from './tl';
import id from './id';
import ml from './ml';
import te from './te';
import ta from './ta';

export type Language =
  | 'ar'
  | 'en'
  | 'hi'
  | 'ur'
  | 'bn'
  | 'tl'
  | 'id'
  | 'ml'
  | 'te'
  | 'ta';

export type Direction = 'rtl' | 'ltr';

export interface LanguageItem {
  code: Language;
  name: string;
  englishName: string;
  flag: string;
  dir: Direction;
}

export const SUPPORTED_LANGUAGES: LanguageItem[] = [
  { code: 'ar', name: 'العربية', englishName: 'Arabic', flag: '🇰🇼', dir: 'rtl' },
  { code: 'en', name: 'English', englishName: 'English', flag: '🇬🇧', dir: 'ltr' },
  { code: 'hi', name: 'हिन्दी', englishName: 'Hindi', flag: '🇮🇳', dir: 'ltr' },
  { code: 'ur', name: 'اردو', englishName: 'Urdu', flag: '🇵🇰', dir: 'rtl' },
  { code: 'bn', name: 'বাংলা', englishName: 'Bengali (Bangladesh)', flag: '🇧🇩', dir: 'ltr' },
  { code: 'tl', name: 'Tagalog', englishName: 'Tagalog (Filipino)', flag: '🇵🇭', dir: 'ltr' },
  { code: 'id', name: 'Bahasa Indonesia', englishName: 'Indonesian', flag: '🇮🇩', dir: 'ltr' },
  { code: 'ml', name: 'മലയാളം', englishName: 'Malayalam', flag: '🇮🇳', dir: 'ltr' },
  { code: 'te', name: 'తెలుగు', englishName: 'Telugu', flag: '🇮🇳', dir: 'ltr' },
  { code: 'ta', name: 'தமிழ்', englishName: 'Tamil', flag: '🇮🇳', dir: 'ltr' },
];

export const isRTLDirection = (l: Language): boolean => l === 'ar' || l === 'ur';

const STORAGE_KEY = '@app_lang';

const dictionaries: Record<Language, any> = {
  ar,
  en,
  hi,
  ur,
  bn,
  tl,
  id,
  ml,
  te,
  ta,
};

const COUNTRY_NAMES: Record<Language, string> = {
  ar: 'الكويت',
  ur: 'کویت',
  hi: 'कुवैत',
  bn: 'কুয়েত',
  ml: 'കുവൈറ്റ്',
  te: 'కువైట్',
  ta: 'குவைத்',
  tl: 'Kuwait',
  id: 'Kuwait',
  en: 'Kuwait',
};

interface I18nContextValue {
  lang: Language;
  dir: Direction;
  isRTL: boolean;
  t: (key: string, vars?: Record<string, string | number>) => string;
  setLanguage: (lang: Language) => Promise<void>;
  isReady: boolean;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [lang, setLang] = useState<Language>('ar');
  const [dir, setDir] = useState<Direction>('rtl');
  const [ready, setReady] = useState(false);

  // Load stored language on startup
  useEffect(() => {
    const load = async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        const validCodes: Language[] = [
          'ar',
          'en',
          'hi',
          'ur',
          'bn',
          'tl',
          'id',
          'ml',
          'te',
          'ta',
        ];
        const initialLang: Language =
          stored && validCodes.includes(stored as Language)
            ? (stored as Language)
            : 'ar';
        setLang(initialLang);
        setDir(isRTLDirection(initialLang) ? 'rtl' : 'ltr');
      } catch {
        // ignore
      } finally {
        setReady(true);
      }
    };

    load();
  }, []);

  const setLanguage = async (newLang: Language) => {
    if (newLang === lang) return;

    setLang(newLang);
    setDir(isRTLDirection(newLang) ? 'rtl' : 'ltr');

    try {
      await AsyncStorage.setItem(STORAGE_KEY, newLang);
    } catch {
      // ignore
    }
  };

  const t = (key: string, vars?: Record<string, string | number>): string => {
    const dict = dictionaries[lang] ?? dictionaries.en ?? dictionaries.ar;

    const parts = key.split('.');
    let value: any = dict;

    for (const part of parts) {
      if (value && Object.prototype.hasOwnProperty.call(value, part)) {
        value = value[part];
      } else {
        value = undefined;
        break;
      }
    }

    // Fallback to English if key missing in selected language
    if (typeof value !== 'string') {
      let fallbackValue: any = dictionaries.en;
      for (const part of parts) {
        if (fallbackValue && Object.prototype.hasOwnProperty.call(fallbackValue, part)) {
          fallbackValue = fallbackValue[part];
        } else {
          fallbackValue = undefined;
          break;
        }
      }
      if (typeof fallbackValue === 'string') {
        value = fallbackValue;
      } else {
        // Fallback to Arabic if still not found
        fallbackValue = dictionaries.ar;
        for (const part of parts) {
          if (fallbackValue && Object.prototype.hasOwnProperty.call(fallbackValue, part)) {
            fallbackValue = fallbackValue[part];
          } else {
            fallbackValue = undefined;
            break;
          }
        }
        if (typeof fallbackValue === 'string') {
          value = fallbackValue;
        }
      }
    }

    let text = typeof value === 'string' ? value : key;

    if (vars) {
      Object.entries(vars).forEach(([k, v]) => {
        text = text.split(`{{${k}}}`).join(String(v));
      });
    }

    if (text.includes("{{country}}")) {
      text = text.split("{{country}}").join(COUNTRY_NAMES[lang] || "Kuwait");
    }

    return text;
  };

  const contextValue = useMemo(
    () => ({
      lang,
      dir,
      isRTL: dir === 'rtl',
      t,
      setLanguage,
      isReady: ready,
    }),
    [lang, dir, ready],
  );

  return <I18nContext.Provider value={contextValue}>{children}</I18nContext.Provider>;
};

export const useI18n = (): I18nContextValue => {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
};

export const useT = () => {
  const { t } = useI18n();
  return t;
};

/**
 * Resolves localized profession name according to the active language.
 *
 * Supported languages:
 * - 'ar' -> name_ar
 * - 'en' -> name_en
 * - 'hi' -> name_hi
 * - 'ur' -> name_ur
 * - 'bn' -> name_bn
 * - 'tl' -> name_tl
 * - 'id' -> name_in (Note: app language code is 'id', DB column is 'name_in')
 * - 'ml' -> name_ml
 * - 'te' -> name_te
 * - 'ta' -> name_ta
 *
 * Fallback chain:
 * 1. Matching language column
 * 2. English (name_en)
 * 3. Arabic (name_ar)
 * 4. Fallback string
 */
export function getLocalizedProfessionName(
  row?: { [key: string]: any } | null,
  lang: string = "ar",
  fallback: string = ""
): string {
  if (!row) return fallback;
  const colKey = `name_${lang === "id" ? "in" : lang}`;
  const val = row[colKey];
  if (typeof val === "string" && val.trim()) return val.trim();
  const en = typeof row.name_en === "string" ? row.name_en.trim() : "";
  if (en) return en;
  const ar = typeof row.name_ar === "string" ? row.name_ar.trim() : "";
  if (ar) return ar;
  return fallback;
}

export function getLocalizedProfessionLabel(
  row?: { [key: string]: any } | null,
  lang: string = "ar"
): string {
  const isArabic = lang === "ar" || lang === "ur";
  const def = isArabic ? "غير محدد" : "Unspecified";
  return getLocalizedProfessionName(row, lang, def);
}

/**
 * Resolves localized sector group name / title according to the active language.
 * Checks both `name_${lang}` and `title_${lang}` (with 'id' mapped to 'in').
 *
 * Supported languages:
 * - 'ar' -> name_ar / title_ar
 * - 'en' -> name_en / title_en
 * - 'hi' -> name_hi / title_hi
 * - 'ur' -> name_ur / title_ur
 * - 'bn' -> name_bn / title_bn
 * - 'tl' -> name_tl / title_tl
 * - 'id' -> name_in / title_in (app language code 'id' maps to DB column 'in')
 * - 'ml' -> name_ml / title_ml
 * - 'te' -> name_te / title_te
 * - 'ta' -> name_ta / title_ta
 *
 * Fallback chain:
 * 1. Matching language column (name_* or title_*)
 * 2. English (name_en or title_en)
 * 3. Arabic (name_ar or title_ar)
 * 4. Fallback string
 */
export function getLocalizedGroupName(
  row?: { [key: string]: any } | null,
  lang: string = "ar",
  fallback: string = ""
): string {
  if (!row) return fallback;
  const suffix = lang === "id" ? "in" : lang;
  const val = row[`name_${suffix}`] || row[`title_${suffix}`];
  if (typeof val === "string" && val.trim()) return val.trim();
  const en =
    typeof row.name_en === "string" && row.name_en.trim()
      ? row.name_en.trim()
      : typeof row.title_en === "string" && row.title_en.trim()
      ? row.title_en.trim()
      : "";
  if (en) return en;
  const ar =
    typeof row.name_ar === "string" && row.name_ar.trim()
      ? row.name_ar.trim()
      : typeof row.title_ar === "string" && row.title_ar.trim()
      ? row.title_ar.trim()
      : "";
  if (ar) return ar;
  return fallback;
}

export function getLocalizedGroupLabel(
  row?: { [key: string]: any } | null,
  lang: string = "ar"
): string {
  const isArabic = lang === "ar" || lang === "ur";
  const def = isArabic ? "غير محدد" : "Unspecified";
  return getLocalizedGroupName(row, lang, def);
}

/**
 * Resolves localized sector name according to the active language.
 *
 * Supported languages:
 * - 'ar' -> name_ar
 * - 'en' -> name_en
 * - 'hi' -> name_hi
 * - 'ur' -> name_ur
 * - 'bn' -> name_bn
 * - 'tl' -> name_tl
 * - 'id' -> name_in (Note: app language code is 'id', DB column is 'name_in')
 * - 'ml' -> name_ml
 * - 'te' -> name_te
 * - 'ta' -> name_ta
 *
 * Fallback chain:
 * 1. Matching language column
 * 2. English (name_en)
 * 3. Arabic (name_ar)
 * 4. Fallback string
 */
export function getLocalizedSectorName(
  row?: { [key: string]: any } | null,
  lang: string = "ar",
  fallback: string = ""
): string {
  if (!row) return fallback;
  const colKey = `name_${lang === "id" ? "in" : lang}`;
  const val = row[colKey];
  if (typeof val === "string" && val.trim()) return val.trim();
  const en = typeof row.name_en === "string" ? row.name_en.trim() : "";
  if (en) return en;
  const ar = typeof row.name_ar === "string" ? row.name_ar.trim() : "";
  if (ar) return ar;
  return fallback;
}

export function getLocalizedSectorLabel(
  row?: { [key: string]: any } | null,
  lang: string = "ar"
): string {
  const isArabic = lang === "ar" || lang === "ur";
  const def = isArabic ? "غير محدد" : "Unspecified";
  return getLocalizedSectorName(row, lang, def);
}

export {
  getLocalizedSectorBannerUrl,
  getLocalizedSectorImageUrls,
  buildPublicSectorImageUrl,
  getDbLanguageSuffix,
  APP_SECTORS_SELECT_FIELDS,
} from "@/src/utils/sectorImages";

export default I18nProvider;

