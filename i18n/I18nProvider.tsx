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

type Language = 'ar' | 'en';
type Direction = 'rtl' | 'ltr';

const STORAGE_KEY = '@app_lang';

const dictionaries = { ar, en } as const;

interface I18nContextValue {
  lang: Language;
  dir: Direction;
  t: (key: string, vars?: Record<string, string | number>) => string;
  setLanguage: (lang: Language) => Promise<void>;
  isReady: boolean;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

export const I18nProvider = ({ children }: { children: ReactNode }) => {
  const [lang, setLang] = useState<Language>('ar');
  const [dir, setDir] = useState<Direction>('rtl');
  const [ready, setReady] = useState(false);

  // تحميل اللغة المخزّنة عند بدء التطبيق
  useEffect(() => {
    const load = async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        const initialLang: Language = stored === 'en' || stored === 'ar' ? (stored as Language) : 'ar';
        setLang(initialLang);
        setDir(initialLang === 'ar' ? 'rtl' : 'ltr');
      } catch {
        // تجاهل
      } finally {
        setReady(true);
      }
    };

    load();
  }, []);

  const setLanguage = async (newLang: Language) => {
    // ملاحظة مهمة:
    // تغيير RTL/LTR عبر I18nManager.forceRTL يحتاج Restart للتطبيق (غير مضمون داخل Expo Go).
    // لذلك هنا نعتمد اتجاه ديناميكي داخل الواجهات باستخدام dir/isRTL في كل صفحة.
    if (newLang === lang) return;

    setLang(newLang);
    setDir(newLang === 'ar' ? 'rtl' : 'ltr');

    try {
      await AsyncStorage.setItem(STORAGE_KEY, newLang);
    } catch {
      // تجاهل
    }
  };

  const t = (key: string, vars?: Record<string, string | number>): string => {
    const dict = dictionaries[lang] ?? dictionaries.ar;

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

    let text = typeof value === 'string' ? value : key;

    if (vars) {
      Object.entries(vars).forEach(([k, v]) => {
        text = text.split(`{{${k}}}`).join(String(v));
      });
    }

    if (text.includes("{{country}}")) {
      text = text.split("{{country}}").join(lang === "ar" ? "الكويت" : "Kuwait");
    }

    return text;
  };

  const contextValue = useMemo(
    () => ({
      lang,
      dir,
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

export default I18nProvider;

