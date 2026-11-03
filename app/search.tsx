// app/search.tsx

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  StatusBar,
  TextInput,
  FlatList,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { useI18n, getLocalizedProfessionName, getLocalizedSectorName } from "@/i18n/I18nProvider";
import { useAuth } from "@/contexts/AuthContext";
import { useGlobalCatalogFilter } from "@/contexts/GlobalCatalogFilterContext";
import { useSmartFilterOverlay } from "@/contexts/SmartFilterOverlayContext";
import SmartFilterHeaderButton from "@/src/components/SmartFilterHeaderButton";
import { supabase } from "@/src/lib/supabase";

const ORANGE = "#f57c00";

const SEARCH_CATALOG_MODE_KEY = "search_catalog_mode";
type CatalogMode = "company" | "job_seeker";

async function persistCatalogMode(mode: CatalogMode) {
  try {
    await AsyncStorage.setItem(SEARCH_CATALOG_MODE_KEY, mode);
  } catch {
    /* ignore */
  }
}

/** ===================== DB CONFIG ===================== */
const T = {
  sectors: "app_sectors",
  professions: "app_professions",
  jobs: "app_jobs",
  companies: "app_companies",
} as const;

/** ===================== SECURITY HELPERS ===================== */
function normalizeSpaces(s: string) {
  return s.replace(/\s+/g, " ").trim();
}

// ✅ إصلاح: لا تعمل trim عند الكتابة، فقط تحدد الطول
function clampLength(s: string, max = 60) {
  return s.length > max ? s.slice(0, max) : s;
}

// ✅ للبحث الفعلي فقط
function prepareSearchQuery(s: string, max = 60) {
  const trimmed = s.trim();
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

function isSafeQuery(q: string) {
  return /^[A-Za-z0-9\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\s\-_.#@+]+$/.test(q);
}

/** منع الضغط المزدوج */
function useSinglePress(delay = 650) {
  const locked = useRef(false);
  return useCallback(
    async (fn: () => Promise<void> | void) => {
      if (locked.current) return;
      locked.current = true;
      try {
        await fn();
      } finally {
        setTimeout(() => (locked.current = false), delay);
      }
    },
    [delay]
  );
}

/** ===================== TYPES ===================== */
type SectorRow = {
  code: string;
  jobseeker_name_key?: string | null;
  sort_order?: number | null;
  is_active?: boolean | null;
  image_url?: string | null;
  name_ar?: string | null;
  name_en?: string | null;
  name_hi?: string | null;
  name_ur?: string | null;
  name_bn?: string | null;
  name_tl?: string | null;
  name_in?: string | null;
  name_ml?: string | null;
  name_te?: string | null;
  name_ta?: string | null;
};

type ProfessionRow = {
  id: number;
  sector_code: string;
  profession_code: string;
  name_key: string;
  name_ar?: string | null;
  name_en?: string | null;
  name_hi?: string | null;
  name_ur?: string | null;
  name_bn?: string | null;
  name_tl?: string | null;
  name_in?: string | null;
  name_ml?: string | null;
  name_te?: string | null;
  name_ta?: string | null;
  sort_order?: number | null;
  is_active?: boolean | null;
};

type JobRow = {
  id: string;
  title: string | null;
  location_text: string | null;
  job_type: string | null;
  salary_text: string | null;
  posted_at: string | null;
  expires_at: string | null;
  status: string | null;
  sector_code: string | null;
  company_id: string | null;
};

type CompanyRow = { id: string; name?: string | null; company_name?: string | null };

export default function SearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ searchMode?: string | string[] }>();
  const searchModeParam = useMemo(() => {
    const raw = params.searchMode;
    if (typeof raw === "string") return raw;
    if (Array.isArray(raw) && raw[0]) return String(raw[0]);
    return undefined;
  }, [params.searchMode]);

  const { t, dir, lang } = useI18n();
  const { user } = useAuth();

  const isRTL = dir === "rtl";
  const singlePress = useSinglePress();

  const [catalogMode, setCatalogMode] = useState<CatalogMode>("company");
  const isCompanyView = catalogMode === "company";
  const isJobSeeker = catalogMode === "job_seeker";
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // 1. Strict role enforcement: job_seeker role is locked to job_seeker search
      if (user?.role === "job_seeker") {
        if (!cancelled) {
          setCatalogMode("job_seeker");
          await persistCatalogMode("job_seeker");
        }
        return;
      }

      // 2. Strict role enforcement: company role is locked to company search
      if (user?.role === "company") {
        if (!cancelled) {
          setCatalogMode("company");
          await persistCatalogMode("company");
        }
        return;
      }

      // 3. For guests / other roles, respect searchModeParam if provided
      const intentSeeker = searchModeParam === "job_seeker";
      const intentCompany = searchModeParam === "company";

      if (intentSeeker) {
        if (!cancelled) setCatalogMode("job_seeker");
        return;
      }
      if (intentCompany) {
        if (!cancelled) setCatalogMode("company");
        return;
      }

      try {
        const raw = await AsyncStorage.getItem(SEARCH_CATALOG_MODE_KEY);
        let next: CatalogMode = "company";
        if (raw === "job_seeker" || raw === "company") {
          next = raw;
        }
        if (!cancelled) setCatalogMode(next);
      } catch {
        if (!cancelled) setCatalogMode("company");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.role, searchModeParam]);

  const onSelectCompanyMode = useCallback(() => {
    if (user?.role !== "company") {
      const next = encodeURIComponent("/search?searchMode=company");
      router.push(`/auth/login?next=${next}` as any);
      return;
    }
    setCatalogMode("company");
    void persistCatalogMode("company");
  }, [user?.role, router]);

  const onSelectJobSeekerMode = useCallback(() => {
    if (user?.role !== "job_seeker") {
      const next = encodeURIComponent("/search?searchMode=job_seeker");
      router.push(`/auth/login?next=${next}` as any);
      return;
    }
    setCatalogMode("job_seeker");
    void persistCatalogMode("job_seeker");
  }, [user?.role, router]);

  // ✅ لإلغاء البحث السابق ومنع الرقص
  const searchIdRef = useRef(0);

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      }) as const,
    [isRTL]
  );

  const dirRow = useMemo(
    () => ({ flexDirection: isRTL ? "row-reverse" : "row" }) as const,
    [isRTL]
  );

  const backIcon = isRTL ? "chevron-right" : "chevron-left";

  const [sectors, setSectors] = useState<SectorRow[]>([]);
  const [selectedSector, setSelectedSector] = useState<string | null>(null);
  const {
    selectedSectorCode,
    selectedProfessionDbId,
    selectedProfessionCode,
    selectedProfessionLabel,
  } = useGlobalCatalogFilter();
  const { setApplyHandler } = useSmartFilterOverlay();

  useEffect(() => {
    if (selectedSectorCode !== selectedSector) setSelectedSector(selectedSectorCode);
  }, [selectedSectorCode, selectedSector]);

  // ✅ النتائج مقسمة حسب النوع
  const [sectorResults, setSectorResults] = useState<SectorRow[]>([]);
  const [professionResults, setProfessionResults] = useState<ProfessionRow[]>([]);
  const [jobResults, setJobResults] = useState<(JobRow & { companyName?: string })[]>([]);

  const [isSearching, setIsSearching] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  // ✅ حساب إجمالي النتائج
  const totalResults = sectorResults.length + professionResults.length + jobResults.length;

  const loadSectors = useCallback(async () => {
    try {
      const { data } = await supabase
        .from(T.sectors)
        .select("code, jobseeker_name_key, sort_order, is_active, image_url, name_ar, name_en")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .limit(12);

      setSectors((data as any) || []);
    } catch {
      setSectors([]);
    }
  }, []);

  useEffect(() => {
    loadSectors();
  }, [loadSectors]);

  /** ===================== Read-only Helpers ===================== */

  const fetchCompanyNames = useCallback(async (companyIds: string[]) => {
    const unique = Array.from(new Set(companyIds.filter(Boolean)));
    if (!unique.length) return new Map<string, string>();

    try {
      const { data } = await supabase
        .from(T.companies)
        .select("id, name, company_name")
        .in("id", unique);

      const map = new Map<string, string>();
      (data as any[] | null)?.forEach((c: CompanyRow) => {
        const nm = (c.name || c.company_name || "").trim();
        if (c.id && nm) map.set(c.id, nm);
      });
      return map;
    } catch {
      return new Map<string, string>();
    }
  }, []);

  /** ===================== البحث في القطاعات ===================== */
  const searchSectors = useCallback(async (q: string): Promise<SectorRow[]> => {
    try {
      const colKey = "name_" + (lang === "id" ? "in" : lang);
      const orFilter = colKey !== "name_ar" && colKey !== "name_en"
        ? `name_ar.ilike.%${q}%,name_en.ilike.%${q}%,${colKey}.ilike.%${q}%`
        : `name_ar.ilike.%${q}%,name_en.ilike.%${q}%`;

      const { data, error } = await supabase
        .from(T.sectors)
        .select("code, jobseeker_name_key, sort_order, is_active, image_url, name_ar, name_en, name_hi, name_ur, name_bn, name_tl, name_in, name_ml, name_te, name_ta")
        .eq("is_active", true)
        .or(orFilter)
        .order("sort_order", { ascending: true })
        .limit(5);

      if (error) throw error;

      // ✅ إزالة التكرار حسب code
      const seen = new Set<string>();
      const unique = (data || []).filter((s: SectorRow) => {
        if (seen.has(s.code)) return false;
        seen.add(s.code);
        return true;
      });

      return unique;
    } catch {
      return [];
    }
  }, [lang]);

  /** ===================== البحث في المهن ===================== */
  const searchProfessions = useCallback(async (q: string, sectorCode: string | null): Promise<ProfessionRow[]> => {
    try {
      const colKey = "name_" + (lang === "id" ? "in" : lang);
      const orFilter = colKey !== "name_ar" && colKey !== "name_en"
        ? `name_ar.ilike.%${q}%,name_en.ilike.%${q}%,${colKey}.ilike.%${q}%`
        : `name_ar.ilike.%${q}%,name_en.ilike.%${q}%`;

      let qb = supabase
        .from(T.professions)
        .select("id, sector_code, profession_code, name_key, name_ar, name_en, name_hi, name_ur, name_bn, name_tl, name_in, name_ml, name_te, name_ta, sort_order, is_active")
        .eq("is_active", true)
        .or(orFilter)
        .order("sort_order", { ascending: true })
        .limit(10);

      if (sectorCode) {
        qb = qb.eq("sector_code", sectorCode);
      }

      const { data, error } = await qb;

      if (error) throw error;

      // ✅ إزالة التكرار حسب id
      const seen = new Set<number>();
      const unique = (data || []).filter((p: ProfessionRow) => {
        if (seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
      });

      return unique;
    } catch {
      return [];
    }
  }, [lang]);

  /** ===================== البحث في الوظائف ===================== */
  const searchJobs = useCallback(
    async (q: string, sectorCode: string | null): Promise<(JobRow & { companyName?: string })[]> => {
      try {
        let qb = supabase
          .from(T.jobs)
          .select(
            "id, title, location_text, job_type, salary_text, posted_at, expires_at, status, sector_code, company_id"
          )
          .in("status", ["published", "active", "open"])
          .limit(20)
          .order("posted_at", { ascending: false });

        if (sectorCode) qb = qb.eq("sector_code", sectorCode);

        // ✅ textSearch أولاً
        let data: JobRow[] = [];
        try {
          const res: any = await (qb as any).textSearch("search_tsv", q, { type: "websearch" });
          if (res?.data) data = res.data as JobRow[];
          if (res?.error) throw res.error;
        } catch {
          // ✅ fallback to ilike
          let qb2 = supabase
            .from(T.jobs)
            .select(
              "id, title, location_text, job_type, salary_text, posted_at, expires_at, status, sector_code, company_id"
            )
            .in("status", ["published", "active", "open"])
            .limit(20)
            .order("posted_at", { ascending: false });

          if (sectorCode) qb2 = qb2.eq("sector_code", sectorCode);

          const { data: d2 } = await qb2.or(`title.ilike.%${q}%,location_text.ilike.%${q}%`);
          data = (d2 as any) || [];
        }

        // ✅ إزالة التكرار حسب id
        const seen = new Set<string>();
        const uniqueJobs = (data || []).filter((j: JobRow) => {
          if (seen.has(j.id)) return false;
          seen.add(j.id);
          return true;
        });

        // جلب أسماء الشركات
        const companyIds = uniqueJobs.map((r) => r.company_id || "").filter(Boolean);
        const map = await fetchCompanyNames(companyIds);

        return uniqueJobs.map((r) => ({
          ...r,
          companyName: r.company_id ? map.get(r.company_id) : undefined,
        }));
      } catch {
        return [];
      }
    },
    [fetchCompanyNames]
  );

  /** ===================== البحث الشامل ===================== */
  const runSearch = useCallback(
    async (qRaw: string, sectorCode: string | null) => {
      // ✅ استخدام prepareSearchQuery بدلاً من clampStr
      const q = prepareSearchQuery(normalizeSpaces(qRaw), 60);

      if (!q) {
        setSectorResults([]);
        setProfessionResults([]);
        setJobResults([]);
        setHint((t("search.hints.startTyping") as any) || "ابدأ بالبحث...");
        setIsSearching(false);
        return;
      }

      if (q.length < 2) {
        setSectorResults([]);
        setProfessionResults([]);
        setJobResults([]);
        setHint((t("search.hints.minChars") as any) || "اكتب حرفين على الأقل");
        setIsSearching(false);
        return;
      }

      if (!isSafeQuery(q)) {
        Alert.alert(
          (t("search.warningTitle") as any) || "تنبيه",
          (t("search.hints.invalidQuery") as any) || "استخدم أحرف/أرقام فقط"
        );
        return;
      }

      const currentSearchId = ++searchIdRef.current;

      setHint(null);
      setIsSearching(true);

      try {
        const [sectorsData, professionsData, jobsData] = await Promise.all([
          searchSectors(q),
          searchProfessions(q, sectorCode),
          searchJobs(q, sectorCode),
        ]);

        if (currentSearchId !== searchIdRef.current) return;

        setSectorResults(sectorsData);
        setProfessionResults(professionsData);
        setJobResults(jobsData);

        const total = sectorsData.length + professionsData.length + jobsData.length;

        if (total === 0) {
          setHint((t("search.hints.noResults") as any) || "لا توجد نتائج مطابقة");
        } else {
          setHint(null);
        }
      } finally {
        if (currentSearchId === searchIdRef.current) {
          setIsSearching(false);
        }
      }
    },
    [searchSectors, searchProfessions, searchJobs, t]
  );

  useEffect(() => {
    const q = query.trim();

    if (!q) {
      setSectorResults([]);
      setProfessionResults([]);
      setJobResults([]);
      setHint((t("search.hints.startTyping") as any) || "ابدأ بالبحث...");
      setIsSearching(false);
      return;
    }

    const timer = setTimeout(() => {
      runSearch(query, selectedSector);
    }, 400);

    return () => clearTimeout(timer);
  }, [query, selectedSector, runSearch, t]);

  const onSubmit = useCallback(() => {
    singlePress(() => runSearch(query, selectedSector));
  }, [query, selectedSector, runSearch, singlePress]);

  const applySmartFilter = useCallback(() => {
    if (selectedSectorCode !== selectedSector) setSelectedSector(selectedSectorCode);

    if (selectedProfessionDbId) {
      if (isCompanyView) {
        if (user?.role !== "company") {
          const next = encodeURIComponent("/search?searchMode=company");
          router.push(`/auth/login?next=${next}` as any);
          return;
        }
        router.push({
          pathname: "/companies/sectors/[sector]/applicants",
          params: {
            sector: selectedSectorCode || "",
            professionId: String(selectedProfessionDbId),
            professionName: selectedProfessionLabel || "",
          },
        } as any);
        return;
      }
      if (selectedProfessionCode) {
        if (user?.role !== "job_seeker") {
          const next = encodeURIComponent("/search?searchMode=job_seeker");
          router.push(`/auth/login?next=${next}` as any);
          return;
        }
        router.push({
          pathname: "/jobs/[id]",
          params: {
            id: selectedProfessionCode,
            sector: selectedSectorCode || "",
            jobName: selectedProfessionLabel || "",
          },
        } as any);
        return;
      }
    }

    runSearch(query, selectedSectorCode);
  }, [
    isCompanyView,
    query,
    router,
    runSearch,
    selectedProfessionCode,
    selectedProfessionDbId,
    selectedProfessionLabel,
    selectedSector,
    selectedSectorCode,
    user?.role,
  ]);

  const applySmartFilterRef = useRef(applySmartFilter);
  useEffect(() => { applySmartFilterRef.current = applySmartFilter; }, [applySmartFilter]);

  useFocusEffect(
    useCallback(() => {
      setApplyHandler(() => applySmartFilterRef.current());
      return () => setApplyHandler(null);
    }, [setApplyHandler])
  );

  /** ===================== Helper Functions ===================== */

  const sectorLabel = useCallback(
    (s: SectorRow) => {
      const loc = getLocalizedSectorName(s, lang);
      if (loc) return loc;
      const key = s.jobseeker_name_key;
      if (key) return t(key) as any;
      return s.code;
    },
    [t, lang]
  );

  const professionLabel = useCallback(
    (p: ProfessionRow) => {
      const loc = getLocalizedProfessionName(p, lang);
      if (loc) return loc;
      if (p.name_key) return t(p.name_key) as any;
      return p.profession_code;
    },
    [t, lang]
  );

  /** ===================== Navigation Handlers ===================== */

  /** ✅ عند الضغط على قطاع */
  const onPressSector = useCallback(
    (sector: SectorRow) => {
      singlePress(() => {
        setSelectedSector(sector.code);
      });
    },
    [singlePress]
  );

  /** ✅ عند الضغط على مهنة */
  const onPressProfession = useCallback(
    (profession: ProfessionRow) => {
      singlePress(() => {
        const profName = professionLabel(profession);

        if (isCompanyView) {
          if (user?.role !== "company") {
            const next = encodeURIComponent("/search?searchMode=company");
            router.push(`/auth/login?next=${next}` as any);
            return;
          }
          // ✅ مسجل شركة → صفحة المتقدمين
          router.push({
            pathname: "/companies/sectors/[sector]/applicants",
            params: {
              sector: profession.sector_code,
              professionId: String(profession.id),
              professionName: profName,
            },
          } as any);
        } else {
          if (user?.role !== "job_seeker") {
            const next = encodeURIComponent("/search?searchMode=job_seeker");
            router.push(`/auth/login?next=${next}` as any);
            return;
          }
          // ✅ مسجل دخول (باحث عن عمل) → صفحة التقديم على الوظيفة
          router.push({
            pathname: "/jobs/apply",
            params: {
              professionId: String(profession.id),
              sector: profession.sector_code,
              professionName: profName,
              professionKey: profession.name_key || "",
            },
          } as any);
        }
      });
    },
    [singlePress, isCompanyView, router, professionLabel, user?.role]
  );

  /** ✅ عند الضغط على وظيفة */
  const onPressJob = useCallback(
    (job: JobRow & { companyName?: string }) => {
      singlePress(() => {
        if (user?.role !== "job_seeker") {
          const next = encodeURIComponent("/search?searchMode=job_seeker");
          router.push(`/auth/login?next=${next}` as any);
          return;
        }
        router.push(`/jobs/${job.id}` as any);
      });
    },
    [singlePress, router, user?.role]
  );

  /** ===================== Render Functions ===================== */

  const renderSectorChip = ({ item }: { item: SectorRow }) => {
    const active = selectedSector === item.code;
    return (
      <TouchableOpacity
        onPress={() => singlePress(() => setSelectedSector(active ? null : item.code))}
        style={[
          styles.chip,
          active && styles.chipActive,
          { flexDirection: isRTL ? "row-reverse" : "row" },
        ]}
        activeOpacity={0.85}
      >
        <Feather name="hash" size={14} color={active ? "#fff" : "#111827"} />
        <Text style={[styles.chipText, { color: active ? "#fff" : "#111827" }]} numberOfLines={1}>
          {sectorLabel(item)}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderSectorResult = ({ item }: { item: SectorRow }) => (
    <TouchableOpacity
      style={[styles.resultCard, styles.sectorCard]}
      activeOpacity={0.85}
      onPress={() => onPressSector(item)}
    >
      <View style={[styles.resultTop, dirRow]}>
        <View style={[styles.resultIconBox, { backgroundColor: "rgba(34,197,94,0.12)" }]}>
          <Feather name="grid" size={18} color="#22c55e" />
        </View>
        <View style={styles.resultContent}>
          <Text style={[styles.resultType, dirText]}>
            {(t("search.types.sector") as any) || (lang === "ar" ? "قطاع" : "Sector")}
          </Text>
          <Text style={[styles.resultTitle, dirText]} numberOfLines={1}>
            {sectorLabel(item)}
          </Text>
        </View>
        <Feather name={isRTL ? "chevron-left" : "chevron-right"} size={18} color="#9ca3af" />
      </View>
    </TouchableOpacity>
  );

  const renderProfessionResult = ({ item }: { item: ProfessionRow }) => (
    <TouchableOpacity
      style={[
        styles.resultCard,
        styles.professionCard,
        { borderLeftColor: ORANGE },
      ]}
      activeOpacity={0.85}
      onPress={() => onPressProfession(item)}
    >
      <View style={[styles.resultTop, dirRow]}>
        <View style={[styles.resultIconBox, { backgroundColor: "rgba(245,124,0,0.12)" }]}>
          <Feather name={isCompanyView ? "users" : "briefcase"} size={18} color={ORANGE} />
        </View>
        <View style={styles.resultContent}>
          <Text style={[styles.resultType, dirText]}>
            {(t("search.types.profession") as any) || (lang === "ar" ? "مهنة" : "Profession")}
          </Text>
          <Text style={[styles.resultTitle, dirText]} numberOfLines={1}>
            {professionLabel(item)}
          </Text>
          {/* ✅ توضيح للمستخدم حسب حالة تسجيل الدخول */}
          <Text style={[styles.resultHint, dirText, { color: ORANGE }]}>
            {isCompanyView
              ? (lang === "ar" ? "👥 عرض المتقدمين" : "👥 View applicants")
              : (lang === "ar" ? "📝 تقديم طلب" : "📝 Apply now")}
          </Text>
        </View>
        <Feather name={isRTL ? "chevron-left" : "chevron-right"} size={18} color="#9ca3af" />
      </View>
    </TouchableOpacity>
  );

  const renderJobResult = ({ item }: { item: JobRow & { companyName?: string } }) => {
    const title =
      (item.title || "").trim() ||
      ((t("search.job.fallbackTitle") as any) || (lang === "ar" ? "وظيفة" : "Job"));

    const company = (item.companyName || "").trim();
    const location = (item.location_text || "").trim();
    const type = (item.job_type || "").trim();
    const salary = (item.salary_text || "").trim();

    return (
      <TouchableOpacity
        style={styles.jobCard}
        activeOpacity={0.85}
        onPress={() => onPressJob(item)}
      >
        <View style={[styles.jobTop, dirRow]}>
          <Text style={[styles.jobTitle, dirText]} numberOfLines={2}>
            {title}
          </Text>
          <View style={styles.openIcon}>
            <Feather name={isRTL ? "arrow-left" : "arrow-right"} size={16} color={ORANGE} />
          </View>
        </View>

        {!!company && (
          <View style={[styles.metaRow, dirRow]}>
            <Feather name="briefcase" size={14} color="#6b7280" />
            <Text style={[styles.metaText, dirText]} numberOfLines={1}>
              {company}
            </Text>
          </View>
        )}

        {!!location && (
          <View style={[styles.metaRow, dirRow]}>
            <Feather name="map-pin" size={14} color="#6b7280" />
            <Text style={[styles.metaText, dirText]} numberOfLines={1}>
              {location}
            </Text>
          </View>
        )}

        {(!!type || !!salary) && (
          <View style={[styles.badgesRow, dirRow]}>
            {!!type && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{type}</Text>
              </View>
            )}
            {!!salary && (
              <View style={[styles.badge, { backgroundColor: "#FFF7ED" }]}>
                <Text style={[styles.badgeText, { color: ORANGE }]}>{salary}</Text>
              </View>
            )}
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderSectionHeader = (title: string, count: number, icon: string, color: string) => (
    <View style={[styles.sectionHead, dirRow, { marginTop: 16 }]}>
      <View style={[dirRow, { alignItems: "center", gap: 8 }]}>
        <Feather name={icon as any} size={16} color={color} />
        <Text style={[styles.sectionTitle, dirText]}>{title}</Text>
      </View>
      <View style={[styles.countBadge, { backgroundColor: color + "20" }]}>
        <Text style={[styles.countBadgeText, { color }]}>{count}</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        animated
        translucent={Platform.OS === "android"}
        backgroundColor="transparent"
      />

      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.headerRow, dirRow]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.85}>
            <Feather name="arrow-left" size={16} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>

            <Text style={[styles.title, dirText]}>{t("search.title")}</Text>
            <SmartFilterHeaderButton />
          </View>

          <View style={[styles.modeChipsRow, dirRow]}>
            {user?.role !== "job_seeker" && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => singlePress(async () => onSelectCompanyMode())}
                style={[styles.modeChip, isCompanyView && styles.modeChipActive]}
              >
                <Text style={[styles.modeChipText, isCompanyView && styles.modeChipTextActive]}>
                  {t("search.mode.company")}
                </Text>
              </TouchableOpacity>
            )}
            {user?.role !== "company" && (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => singlePress(async () => onSelectJobSeekerMode())}
                style={[styles.modeChip, isJobSeeker && styles.modeChipActive]}
              >
                <Text style={[styles.modeChipText, isJobSeeker && styles.modeChipTextActive]}>
                  {t("search.mode.jobSeeker")}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={[styles.searchBar, dirRow]}>
            <Feather name="search" size={18} color="#111827" />
            <TextInput
              value={query}
              onChangeText={(v) => setQuery(clampLength(v, 60))}
              placeholder={
                (t("search.inputPlaceholder") as any) ||
                (lang === "ar" ? "ابحث عن وظيفة، مهنة، قطاع..." : "Search jobs, professions, sectors...")
              }
              placeholderTextColor="#6b7280"
              style={[styles.searchInput, dirText]}
              returnKeyType="search"
              onSubmitEditing={onSubmit}
              autoCorrect={false}
              autoCapitalize="none"
            />

            {isSearching ? (
              <ActivityIndicator size="small" color={ORANGE} />
            ) : query.trim() ? (
              <TouchableOpacity onPress={() => setQuery("")} activeOpacity={0.85} style={styles.clearBtn}>
                <Feather name="x" size={18} color="#111827" />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={onSubmit} activeOpacity={0.85} style={styles.goBtn}>
                <Feather
                  name="arrow-right"
                  size={18}
                  color="#fff"
                  style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
                />
              </TouchableOpacity>
            )}
          </View>
        </SafeAreaView>

      <FlatList
        data={[1]}
        keyExtractor={() => "main"}
        renderItem={() => null}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.body}>
            {/* ✅ نتائج القطاعات */}
            {sectorResults.length > 0 && (
              <>
                {renderSectionHeader(
                  (t("search.sections.sectorsResults") as any) || (lang === "ar" ? "القطاعات" : "Sectors"),
                  sectorResults.length,
                  "grid",
                  "#22c55e"
                )}
                <FlatList
                  data={sectorResults}
                  keyExtractor={(item) => `sector-${item.code}`}
                  renderItem={renderSectorResult}
                  scrollEnabled={false}
                  contentContainerStyle={{ paddingHorizontal: 20 }}
                />
              </>
            )}

            {/* ✅ نتائج المهن */}
            {professionResults.length > 0 && (
              <>
                {renderSectionHeader(
                  (t("search.sections.professionsResults") as any) || (lang === "ar" ? "المهن" : "Professions"),
                  professionResults.length,
                  isCompanyView ? "users" : "briefcase",
                  ORANGE
                )}
                <FlatList
                  data={professionResults}
                  keyExtractor={(item) => `profession-${item.id}`}
                  renderItem={renderProfessionResult}
                  scrollEnabled={false}
                  contentContainerStyle={{ paddingHorizontal: 20 }}
                />
              </>
            )}

            {/* ✅ نتائج الوظائف - فقط للباحثين عن عمل */}
            {jobResults.length > 0 && isJobSeeker && (
              <>
                {renderSectionHeader(
                  (t("search.sections.jobsResults") as any) || (lang === "ar" ? "الوظائف" : "Jobs"),
                  jobResults.length,
                  "file-text",
                  ORANGE
                )}
                <FlatList
                  data={jobResults}
                  keyExtractor={(item) => `job-${item.id}`}
                  renderItem={renderJobResult}
                  scrollEnabled={false}
                  contentContainerStyle={{ paddingHorizontal: 20 }}
                />
              </>
            )}

            {/* ✅ إجمالي النتائج / حالة عدم وجود نتائج */}
            {query.trim().length > 0 && totalResults === 0 && !isSearching ? (
              <View style={{ padding: 40, alignItems: "center", justifyContent: "center" }}>
                <Feather name="search" size={44} color="#D1D5DB" style={{ marginBottom: 12 }} />
                <Text style={{ color: "#374151", fontSize: 16, fontFamily: "Cairo-Bold", textAlign: "center" }}>
                  {lang === "ar" ? "لا توجد نتائج مطابقة لبحثك" : "No matching results found"}
                </Text>
                <Text style={{ color: "#9CA3AF", fontSize: 13, fontFamily: "Cairo-Regular", textAlign: "center", marginTop: 6 }}>
                  {lang === "ar" ? "جرب البحث بكلمات أخرى أو اختر مهنة مختلفة" : "Try searching with different keywords or select a different profession"}
                </Text>
              </View>
            ) : totalResults > 0 ? (
              <View style={styles.totalBox}>
                <Text style={[styles.totalText, dirText]}>
                  {(t("search.totalResults") as any) || (lang === "ar" ? "إجمالي النتائج" : "Total results")}: {totalResults}
                </Text>
              </View>
            ) : null}

            <View style={{ height: 40 }} />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F7F7" },

  headerContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    paddingBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  headerRow: {
    paddingHorizontal: 16,
    paddingTop: 10,
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  placeholder: { width: 28, height: 28 },
  title: { fontSize: 20, fontFamily: "Cairo-Bold", color: "#111111" },

  modeChipsRow: {
    marginTop: 10,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  modeChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: "rgba(17,24,39,0.12)",
    backgroundColor: "transparent",
  },
  modeChipActive: {
    backgroundColor: ORANGE,
    borderColor: ORANGE,
  },
  modeChipText: {
    fontSize: 13,
    fontFamily: "Cairo-Bold",
    color: "#4B5563",
  },
  modeChipTextActive: {
    color: "#FFFFFF",
  },

  searchBar: {
    marginTop: 12,
    marginHorizontal: 16,
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingHorizontal: 12,
    height: 52,
    alignItems: "center",
    gap: 10,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    height: 52,
    fontSize: 13,
    fontWeight: "700",
    color: "#111827",
  },
  clearBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: "rgba(15,23,42,0.06)",
    alignItems: "center",
    justifyContent: "center",
  },
  goBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },

  body: { flex: 1, paddingTop: 12 },

  sectionHead: {
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 14, fontWeight: "900", color: "#111827" },
  resetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(245,124,0,0.12)",
  },
  resetText: { color: ORANGE, fontWeight: "900", fontSize: 12 },

  chip: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "rgba(15,23,42,0.08)",
    alignItems: "center",
    gap: 6,
  },
  chipActive: {
    backgroundColor: ORANGE,
    borderColor: ORANGE,
  },
  chipText: { fontSize: 12, fontWeight: "900", maxWidth: 150 },

  hintBox: {
    marginTop: 12,
    marginHorizontal: 20,
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(15,23,42,0.06)",
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  hintText: { flex: 1, fontSize: 13, fontWeight: "800", color: "#374151" },

  resultCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "rgba(15,23,42,0.06)",
  },
  sectorCard: {
    borderLeftWidth: 3,
    borderLeftColor: "#22c55e",
  },
  professionCard: {
    borderLeftWidth: 3,
    borderLeftColor: ORANGE,
  },
  resultTop: {
    alignItems: "center",
    gap: 12,
  },
  resultIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  resultContent: {
    flex: 1,
  },
  resultType: {
    fontSize: 11,
    fontWeight: "700",
    color: "#9ca3af",
    marginBottom: 2,
  },
  resultTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: "#111827",
  },
  resultHint: {
    fontSize: 11,
    fontWeight: "700",
    marginTop: 4,
  },

  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: "900",
  },

  totalBox: {
    marginTop: 16,
    marginHorizontal: 20,
    padding: 12,
    backgroundColor: "rgba(245,124,0,0.08)",
    borderRadius: 12,
    alignItems: "center",
  },
  totalText: {
    fontSize: 13,
    fontWeight: "900",
    color: ORANGE,
  },

  jobCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(15,23,42,0.06)",
    borderLeftWidth: 3,
    borderLeftColor: ORANGE,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  jobTop: { alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  jobTitle: { flex: 1, fontSize: 15, fontWeight: "900", color: "#111827" },
  openIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: "rgba(245,124,0,0.10)",
    alignItems: "center",
    justifyContent: "center",
  },

  metaRow: { marginTop: 8, alignItems: "center", gap: 8 },
  metaText: { flex: 1, fontSize: 12, fontWeight: "800", color: "#374151" },

  badgesRow: { marginTop: 10, alignItems: "center", gap: 8, flexWrap: "wrap" },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(15,23,42,0.06)",
  },
  badgeText: { fontSize: 11, fontWeight: "900", color: "#111827" },
});

export {};

