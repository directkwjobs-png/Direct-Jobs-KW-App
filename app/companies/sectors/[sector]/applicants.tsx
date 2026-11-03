// app/companies/sectors/[sector]/applicants.tsx

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Platform,
  Dimensions,
  TouchableOpacity,
  FlatList,
  Image,
  StatusBar,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n, getLocalizedProfessionName } from "@/i18n/I18nProvider";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/src/lib/supabase";
import { useGlobalCatalogFilter } from "@/contexts/GlobalCatalogFilterContext";
import { useSmartFilterOverlay } from "@/contexts/SmartFilterOverlayContext";
import SmartFilterHeaderButton from "@/src/components/SmartFilterHeaderButton";
import PinBadge from "@/src/components/PinBadge";
import { useBannersQuery } from "@/src/lib/banners";
import ImageBannerCarousel from "@/src/components/ImageBannerCarousel";
import { useMarket } from "@/contexts/MarketContext";

/* ================== LAYOUT CONSTS ================== */
const { width } = Dimensions.get("window");
const GAP = 8;
const H_PADDING = 12;
const GRID_CARD_W = Math.floor((width - H_PADDING * 2 - GAP * 2) / 3);
// 1:1 Square aspect ratio matches candidate headshots, user cropping, and AI avatar generation (1024x1024)
const GRID_IMAGE_H = GRID_CARD_W;
const ORANGE = "#FF5B00";
const HEADER_ORANGE = ["#FF8C00", "#FF6B00", "#FF5B00"] as const;

/* ================== TYPES ================== */
type SectorId = string;

type CaseType = "inside" | "outside" | "extra" | "saudi" | "all";
type PartTimeType = "all" | "morning" | "evening";

type AdItem = {
  id: string;
  applicantUserId?: string | null;
  phone?: string | null;
  fullName: string;
  adTitle: string;
  role: string;

  nationalityCode: string;
  nationalityLabel: string;

  experienceYearsRaw: string;
  img?: string | null;
  applyCase: CaseType;
  createdAt: string;

  viewsCount: number;
  pinStatus: string | null;
  pinExpiresAt: string | null;
  pinnedAt: string | null;
};

type DbApplicationRow = {
  id: string;
  applicant_user_id?: string | null;
  phone?: string | null;
  full_name: string | null;
  ad_title: string | null;
  nationality_code: string | null;
  experience_years: string | null;
  apply_case: any;
  ad_duration: any;
  part_time_type?: string | null;
  profession_other_title?: string | null;
  created_at: string;
  expires_at: string | null;
  status: any;
  sector_code: string | null;
  group_id: number | null;
  profession_id: number | null;
  mode: any;
  views_count: number | null;
  pin_status: string | null;
  pin_expires_at: string | null;
  pinned_at: string | null;
  governorate_id: number | null;
};

type DbProfessionRow = {
  id: any;
  name_ar: string | null;
  name_en: string | null;
  sector_code: string | null;
};

/* ================== CONFIG ================== */
const PAGE_SIZE = 250;
const ALLOWED_STATUSES = ["active", "reviewed", "accepted"] as const;

/* ================== PARAM HELPERS ================== */
function firstParam(v: any): string | undefined {
  if (Array.isArray(v)) return typeof v[0] === "string" ? v[0] : undefined;
  return typeof v === "string" ? v : undefined;
}

function toNumberOrNull(v: any): number | null {
  const s = firstParam(v);
  if (s === undefined || s === null) return null;

  const txt = String(s).trim();
  if (!txt) return null;

  const n = Number(txt);
  if (!Number.isFinite(n)) return null;
  if (n <= 0) return null;
  return n;
}

/* ================== PUBLIC URL WITH THUMBNAIL TRANSFORMATION ================== */
function getPublicThumbnailUrl(bucket: string, path: string, width = 400, height = 400): string | null {
  try {
    const { data } = supabase.storage.from(bucket).getPublicUrl(path, {
      transform: {
        width,
        height,
        resize: "cover",
        quality: 90,
      },
    });
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

function openPhone(phone?: string | null) {
  if (!phone) return;
  const cleaned = phone.replace(/\s+/g, "");
  Linking.openURL(`tel:${cleaned}`).catch(() => {});
}

function openWhatsApp(phone?: string | null) {
  if (!phone) return;
  const normalized = phone.replace(/[^\d]/g, "");
  Linking.openURL(`https://wa.me/${normalized}`).catch(() => {});
}

const AVATAR_CACHE = new Map<string, string | null>();

async function fetchAvatarsForApplications(appIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!appIds.length) return map;

  // 1. Resolve already cached avatar URLs (0 ms latency)
  const missingIds: string[] = [];
  for (const id of appIds) {
    if (AVATAR_CACHE.has(id)) {
      const cached = AVATAR_CACHE.get(id);
      if (cached) map.set(id, cached);
    } else {
      missingIds.push(id);
    }
  }

  if (!missingIds.length) return map;

  // 2. Chunk missing IDs (max 35 per query) to avoid HTTP 400 Bad Request URI limits
  const CHUNK_SIZE = 35;
  const chunks: string[][] = [];
  for (let i = 0; i < missingIds.length; i += CHUNK_SIZE) {
    chunks.push(missingIds.slice(i, i + CHUNK_SIZE));
  }

  try {
    const chunkPromises = chunks.map(async (chunk) => {
      const { data, error } = await supabase
        .from("app_application_attachments")
        .select("application_id,kind,storage_bucket,storage_path,created_at")
        .in("application_id", chunk)
        .order("created_at", { ascending: false });

      if (error) {
        console.log("[avatars] chunk fetch error:", error);
        return [];
      }
      return (data || []) as any[];
    });

    const results = await Promise.all(chunkPromises);
    const rows = results.flat();

    const best = new Map<string, { bucket: string; path: string; isAi: boolean }>();

    for (const r of rows) {
      const appId = r.application_id as string;
      const bucket = (r.storage_bucket as string) || "applications";
      const path = r.storage_path as string | null;
      if (!appId || !path) continue;

      const kind = ((r.kind as string) || "").toLowerCase();
      const isAi = kind === "ai_avatar";
      const isPhoto = kind.includes("photo") || kind.includes("avatar") || kind.includes("image");

      if (!best.has(appId)) {
        best.set(appId, { bucket, path, isAi });
      } else if (isAi) {
        // AI transformed professional thumbnail has highest priority!
        best.set(appId, { bucket, path, isAi: true });
      } else if (isPhoto && !best.get(appId)?.isAi) {
        best.set(appId, { bucket, path, isAi: false });
      }
    }

    const urlsToPrefetch: string[] = [];
    for (const [appId, { bucket, path }] of best.entries()) {
      const url = getPublicThumbnailUrl(bucket, path);
      if (url) {
        map.set(appId, url);
        AVATAR_CACHE.set(appId, url);
        urlsToPrefetch.push(url);
      }
    }

    // Mark missing IDs that had no attachment row as null in cache to avoid duplicate queries
    for (const id of missingIds) {
      if (!AVATAR_CACHE.has(id)) {
        AVATAR_CACHE.set(id, null);
      }
    }

    // Pre-warm native disk and memory cache in background
    if (urlsToPrefetch.length > 0) {
      ExpoImage.prefetch(urlsToPrefetch).catch(() => {});
    }
  } catch (err) {
    console.log("[avatars] fetch error:", err);
  }

  return map;
}

/* ================== SINGLE PRESS ================== */
function useSinglePress(delay = 420) {
  const lock = useRef(false);
  return useCallback(
    (fn: () => void) => {
      if (lock.current) return;
      lock.current = true;
      try {
        fn();
      } finally {
        setTimeout(() => {
          lock.current = false;
        }, delay);
      }
    },
    [delay]
  );
}

/* ================== HELPERS ================== */
function normalizeCaseType(caseType?: string): CaseType {
  const normalized = (caseType || "").toString().toLowerCase();
  if (normalized.includes("saudi")) return "saudi";
  if (normalized.includes("outside")) return "outside";
  if (normalized.includes("extra") || normalized.includes("part")) return "extra";
  if (normalized.includes("all")) return "all";
  return "inside";
}

function safeTrim(q: string, max = 60) {
  const s = (q || "").trim();
  return s.length > max ? s.slice(0, max) : s;
}

function sanitizeLikePrefix(input: string) {
  return (input || "")
    .replace(/[%]/g, "")
    .replace(/[,()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* ================== COUNTRY NAMES ================== */
const COUNTRY_AR: Record<string, string> = {
  KW: "الكويت",
  SA: "السعودية",
  AE: "الإمارات",
  QA: "قطر",
  BH: "البحرين",
  OM: "عُمان",
  SY: "سوريا",
  IQ: "العراق",
  JO: "الأردن",
  LB: "لبنان",
  EG: "مصر",
  TR: "تركيا",
  IN: "الهند",
  PK: "باكستان",
  PH: "الفلبين",
  BD: "بنغلادش",
  LK: "سريلانكا",
  NP: "نيبال",
};

const COUNTRY_EN: Record<string, string> = {
  KW: "Kuwait",
  SA: "Saudi Arabia",
  AE: "United Arab Emirates",
  QA: "Qatar",
  BH: "Bahrain",
  OM: "Oman",
  SY: "Syria",
  IQ: "Iraq",
  JO: "Jordan",
  LB: "Lebanon",
  EG: "Egypt",
  TR: "Turkey",
  IN: "India",
  PK: "Pakistan",
  PH: "Philippines",
  BD: "Bangladesh",
  LK: "Sri Lanka",
  NP: "Nepal",
};

function formatCountry(codeOrName: string, isRTL: boolean) {
  const raw = (codeOrName || "").trim();
  if (!raw) return isRTL ? "غير محدد" : "Unknown";

  const up = raw.toUpperCase();
  if (!/^[A-Z]{2}$/.test(up)) return raw;

  const map = isRTL ? COUNTRY_AR : COUNTRY_EN;
  if (map[up]) return map[up];

  try {
    // @ts-ignore
    const dn = new Intl.DisplayNames([isRTL ? "ar" : "en"], { type: "region" });
    const out = dn.of(up);
    if (out) return out;
  } catch {}

  return raw;
}

/* ================== VIEWS TRACKING ================== */
const VIEW_TTL_MS = 1000 * 60 * 60 * 24;
const viewedKey = (uid: string, appId: string) => `@viewed_details:${uid}:${appId}`;

async function bumpViewOnce(applicationId: string): Promise<number | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user?.id;
    if (!uid) return null;

    const { data: res, error } = await supabase.functions.invoke("track_application_view", {
      body: { application_id: applicationId, viewer_role: "visitor" },
    });

    if (error) {
      console.log("[views] function error:", error);
      return null;
    }

    const n = Number((res as any)?.views_count);
    return Number.isFinite(n) ? n : null;
  } catch (e) {
    console.log("[views] bump error:", e);
    return null;
  }
}

/* ================== MAIN ================== */
export default function SectorApplicantsScreen() {
  const router = useRouter();
  const { dir, lang } = useI18n();
  const isRTL = dir === "rtl";
  const { user } = useAuth();
  const single = useSinglePress();
  const { t } = useI18n();

  const params = useLocalSearchParams();

  console.log("[applicants] PARAMS:", JSON.stringify(params));

  const sectorParam = firstParam((params as any)?.sector);
  const incomingProfessionName = firstParam((params as any)?.professionName); // قد يكون جاي جاهز
  const professionIdParam = (params as any)?.professionId;
  const groupIdParam = (params as any)?.groupId;
  const caseTypeParam = firstParam((params as any)?.caseType);

  const sectorId: string = sectorParam || "construction";

  const viewCase = normalizeCaseType(caseTypeParam);
  const isSaudiCase = viewCase === "saudi";

  const professionIdNum = useMemo(() => toNumberOrNull(professionIdParam), [professionIdParam]);
  const groupIdNum = useMemo(() => toNumberOrNull(groupIdParam), [groupIdParam]);
  const { selectedSectorCode, selectedProfessionDbId } = useGlobalCatalogFilter();
  const { setApplyHandler } = useSmartFilterOverlay();
  const { activeCountry } = useMarket();
  const { data: banners = [] } = useBannersQuery("applicants", activeCountry?.market_code);

  /* ✅ هنا نخزن بيانات المهنة من DB بجميع اللغات */
  const [professionDb, setProfessionDb] = useState<any | null>(null);
  const [isLoadingProfessionTitle, setIsLoadingProfessionTitle] = useState(false);

  // Rely directly on the profession ID from the database
  const effectiveProfessionId = professionIdNum;

  const applySmartFilter = useCallback(() => {
    if (selectedSectorCode && selectedSectorCode !== sectorId) {
      router.push({
        pathname: "/companies/sectors/[sector]",
        params: { sector: selectedSectorCode, ...(caseTypeParam ? { caseType: caseTypeParam } : {}) },
      } as any);
      return;
    }
    if (selectedProfessionDbId && selectedProfessionDbId !== effectiveProfessionId) {
      router.push({
        pathname: "/companies/sectors/[sector]/applicants",
        params: {
          sector: sectorId,
          professionId: String(selectedProfessionDbId),
          ...(caseTypeParam ? { caseType: caseTypeParam } : {}),
        },
      } as any);
    }
  }, [caseTypeParam, effectiveProfessionId, router, sectorId, selectedProfessionDbId, selectedSectorCode]);

  const applySmartFilterRef = useRef(applySmartFilter);
  useEffect(() => { applySmartFilterRef.current = applySmartFilter; }, [applySmartFilter]);

  useFocusEffect(
    useCallback(() => {
      setApplyHandler(() => applySmartFilterRef.current());
      return () => setApplyHandler(null);
    }, [setApplyHandler])
  );

  const fetchProfessionTitle = useCallback(async () => {
    if (professionIdNum === null) return;

    setIsLoadingProfessionTitle(true);
    try {
      // محاولة كرقم
      let row: DbProfessionRow | null = null;

      const r1 = await supabase
        .from("app_professions")
        .select("id,name_ar,name_en,name_hi,name_ur,name_bn,name_tl,name_in,name_ml,name_te,name_ta,sector_code")
        .eq("id", professionIdNum as any)
        .maybeSingle();

      if (!r1.error && r1.data) {
        row = r1.data as any;
      } else {
        // محاولة كنص (احتياطاً لو id مخزن كنص)
        const r2 = await supabase
          .from("app_professions")
          .select("id,name_ar,name_en,name_hi,name_ur,name_bn,name_tl,name_in,name_ml,name_te,name_ta,sector_code")
          .eq("id", String(professionIdNum) as any)
          .maybeSingle();

        if (!r2.error && r2.data) row = r2.data as any;
      }

      if (row) {
        setProfessionDb(row);
      }
    } catch (e) {
      console.log("[profession] fetch error:", e);
    } finally {
      setIsLoadingProfessionTitle(false);
    }
  }, [professionIdNum]);

  useEffect(() => {
    fetchProfessionTitle();
  }, [fetchProfessionTitle]);

  const professionTitle = useMemo(() => {
    const dbName = getLocalizedProfessionName(professionDb, lang);

    // إذا ما لقي بالـ DB استخدم اللي جاي بالبارامز
    if (dbName && dbName.trim()) return dbName.trim();
    if (incomingProfessionName && incomingProfessionName.trim()) return incomingProfessionName.trim();

    return isRTL ? "مهنة" : "Profession";
  }, [professionDb, incomingProfessionName, lang, isRTL]);

  const countryName = isRTL ? (activeCountry?.name_ar || "الكويت") : (activeCountry?.name_en || "Kuwait");

  const headerCaseText = useMemo(() => {
    return viewCase === "saudi"
      ? isRTL
        ? "عرض طلبات الكوادر السعودية"
        : "Saudi Citizen Applicants"
      : viewCase === "outside"
      ? isRTL
        ? `عرض المتقدمين من خارج ${countryName}`
        : `Applicants from outside ${countryName}`
      : viewCase === "extra"
      ? isRTL
        ? "عرض المتقدمين للدوام الجزئي"
        : "Part-time applicants"
      : viewCase === "all"
      ? isRTL
        ? "عرض جميع المتقدمين"
        : "All applicants"
      : isRTL
      ? `عرض المتقدمين من داخل ${countryName}`
      : `Applicants inside ${countryName}`;
  }, [viewCase, isRTL, countryName]);

  const goBack = useCallback(() => {
    single(() => {
      try {
        // @ts-ignore
        if (typeof router.canGoBack === "function" && router.canGoBack()) {
          router.back();
          return;
        }
      } catch {}
      router.replace({ pathname: "/companies/sectors/[sector]", params: { sector: sectorId } } as any);
    });
  }, [router, single, sectorId]);

  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [yearsFilter, setYearsFilter] = useState<string>("all");
  const [showYearsMenu, setShowYearsMenu] = useState(false);

  const [nationalityFilter, setNationalityFilter] = useState<string>("all");
  const [showNationalityMenu, setShowNationalityMenu] = useState(false);

  const [extraShiftFilter, setExtraShiftFilter] = useState<PartTimeType>("all");

  // Governorate Filter State
  type DbGovernorateRow = { id: number; name_en: string; name_ar: string };
  const [governoratesList, setGovernoratesList] = useState<DbGovernorateRow[]>([]);
  const [governorateFilter, setGovernorateFilter] = useState<number | "all">("all");
  const [showGovernorateMenu, setShowGovernorateMenu] = useState(false);

  // Fetch Governorates
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!activeCountry?.market_code) return;
      try {
        const { data, error } = await supabase
          .from("app_governorates")
          .select("id, name_en, name_ar")
          .eq("market_code", activeCountry.market_code)
          .order("sort_order", { ascending: true });
        if (mounted && !error && data) {
          setGovernoratesList(data);
        }
      } catch (err) {
        console.log("[applicants] Error fetching governorates:", err);
      }
    })();
    return () => { mounted = false; };
  }, [activeCountry?.market_code]);

  const [items, setItems] = useState<AdItem[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  const pageRef = useRef(0);
  const inFlightRef = useRef(false);
  const isFirstLoadRef = useRef(true);

  useEffect(() => {
    const v = safeTrim(searchText, 60);
    const timer = setTimeout(() => setDebouncedSearch(v), 220);
    return () => clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    if (viewCase !== "extra" && extraShiftFilter !== "all") setExtraShiftFilter("all");
    if (isSaudiCase && nationalityFilter !== "all") setNationalityFilter("all");
  }, [viewCase, isSaudiCase, extraShiftFilter, nationalityFilter]);

  const buildBaseQuery = useCallback(() => {
    let q = supabase
      .from("app_applications")
      .select(
        "id,applicant_user_id,full_name,ad_title,phone,nationality_code,experience_years,apply_case,part_time_type,profession_other_title,created_at,status,sector_code,group_id,profession_id,mode,views_count,pin_status,pin_expires_at,pinned_at,governorate_id"
      )
      .eq("mode", "direct_ad")
      .in("status", [...ALLOWED_STATUSES] as any)
      .eq("payment_status", "paid")
      .eq("sector_code", sectorId)
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);

    if (activeCountry?.market_code) {
      q = q.eq("market_code", activeCountry.market_code);
    }

    if (effectiveProfessionId !== null) {
      q = q.eq("profession_id", effectiveProfessionId);
      if (groupIdNum !== null) q = q.eq("group_id", groupIdNum);
    } else {
      q = q.is("profession_id", null);
    }
    if (viewCase === "saudi") {
      q = q.or("applicant_category.eq.saudi_citizen,apply_case.eq.saudi");
    } else if (viewCase !== "all") {
      q = q.eq("apply_case", viewCase);
    }
    if (viewCase === "extra" && extraShiftFilter !== "all") q = q.eq("part_time_type", extraShiftFilter);
    if (yearsFilter !== "all") q = q.eq("experience_years", yearsFilter);
    if (!isSaudiCase && nationalityFilter !== "all") q = q.eq("nationality_code", nationalityFilter);
    if (governorateFilter !== "all") q = q.eq("governorate_id", governorateFilter);

    const s = sanitizeLikePrefix(debouncedSearch);
    if (s && !isFirstLoadRef.current) {
      if (isSaudiCase) {
        q = q.or(
          `full_name.ilike.${s}%,ad_title.ilike.${s}%,profession_other_title.ilike.${s}%`
        );
      } else {
        q = q.or(
          `full_name.ilike.${s}%,ad_title.ilike.${s}%,nationality_code.ilike.${s}%,profession_other_title.ilike.${s}%`
        );
      }
    }

    q = q.order("created_at", { ascending: false }).order("id", { ascending: false });
    return q;
  }, [sectorId, effectiveProfessionId, groupIdNum, viewCase, isSaudiCase, extraShiftFilter, yearsFilter, nationalityFilter, governorateFilter, debouncedSearch, activeCountry?.market_code]);

  const mapRowsToItems = useCallback(
    async (rows: DbApplicationRow[]) => {
      const ids = rows.map((r) => r.id);
      const avatarMap = await fetchAvatarsForApplications(ids);

      return rows.map((r) => {
        const fullName = r.full_name?.trim() || (isRTL ? "بدون اسم" : "No name");
        const code = (r.nationality_code || "").trim().toUpperCase();
        const nationalityLabel = formatCountry(code || "", isRTL);
        const expRaw = (r.experience_years || "").trim();
        const adTitle = (r.ad_title || "").trim() || (isRTL ? "بدون عنوان" : "No title");
        const applyCaseReal = normalizeCaseType(String(r.apply_case || viewCase));

        const profOtherTitle = (r.profession_other_title || "").trim();
        const roleTitle = profOtherTitle || professionTitle;

        return {
          id: r.id,
          applicantUserId: r.applicant_user_id,
          phone: r.phone,
          fullName,
          adTitle,
          role: roleTitle,
          nationalityCode: code,
          nationalityLabel,
          experienceYearsRaw: expRaw || "",
          img: avatarMap.get(r.id) || null,
          applyCase: applyCaseReal,
          createdAt: r.created_at,
          viewsCount: Number(r.views_count || 0),
          pinStatus: r.pin_status || "none",
          pinExpiresAt: r.pin_expires_at || null,
          pinnedAt: r.pinned_at || null,
        } as AdItem;
      });
    },
    [isRTL, viewCase, professionTitle]
  );

  const fetchPage = useCallback(
    async (opts?: { reset?: boolean }) => {
      if (inFlightRef.current) return;

      const reset = !!opts?.reset;

      if (reset) {
        pageRef.current = 0;
        setHasMore(true);
      }

      if (!reset && (!hasMore || isFetchingMore)) return;

      inFlightRef.current = true;

      try {
        if (reset) {
          if (isFirstLoadRef.current) setIsInitialLoad(true);
          else setIsRefreshing(true);
        } else {
          setIsFetchingMore(true);
        }

        const page = pageRef.current;
        const from = page * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;

        const q = buildBaseQuery().range(from, to);

        console.log("[applicants] FETCH DEBUG:", {
          sectorId,
          professionIdNum,
          effectiveProfessionId,
          groupIdNum,
          viewCase,
          page,
          from,
          to,
        });

        const { data, error } = await q;

        if (error) {
          console.log("[applicants] fetch error:", error);
          setIsInitialLoad(false);
          return;
        }

        const rows = (data || []) as unknown as DbApplicationRow[];
        console.log("[applicants] RESULT count:", rows.length, "ids:", rows.map(r => r.id).slice(0, 5));
        const nextHasMore = rows.length === PAGE_SIZE;
        setHasMore(nextHasMore);

        const mapped = await mapRowsToItems(rows);
        const nowMs = Date.now();
        const sortPinnedFirst = (list: AdItem[]) =>
          [...list].sort((a, b) => {
            const aPinned = a.pinStatus === "active" && !!a.pinExpiresAt && new Date(a.pinExpiresAt).getTime() > nowMs;
            const bPinned = b.pinStatus === "active" && !!b.pinExpiresAt && new Date(b.pinExpiresAt).getTime() > nowMs;
            if (aPinned !== bPinned) return aPinned ? -1 : 1;
            if (aPinned && bPinned) {
              const aPinnedAt = a.pinnedAt ? new Date(a.pinnedAt).getTime() : 0;
              const bPinnedAt = b.pinnedAt ? new Date(b.pinnedAt).getTime() : 0;
              if (aPinnedAt !== bPinnedAt) return bPinnedAt - aPinnedAt;
            }
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          });

        if (reset) setItems(sortPinnedFirst(mapped));
        else {
          setItems((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            const out = [...prev];
            for (const it of mapped) if (!seen.has(it.id)) out.push(it);
            return sortPinnedFirst(out);
          });
        }

        pageRef.current = page + 1;

        if (isFirstLoadRef.current) isFirstLoadRef.current = false;
        setIsInitialLoad(false);
      } finally {
        if (reset) setIsRefreshing(false);
        setIsFetchingMore(false);
        inFlightRef.current = false;
      }
    },
    [effectiveProfessionId, buildBaseQuery, mapRowsToItems, hasMore, isFetchingMore]
  );

  useEffect(() => {
    if (isFirstLoadRef.current) {
      fetchPage({ reset: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isFirstLoadRef.current) {
      fetchPage({ reset: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectorId, groupIdNum, viewCase, extraShiftFilter, yearsFilter, nationalityFilter, debouncedSearch, professionTitle]);

  const yearsOptions = useMemo(() => {
    const set = new Set<string>();
    items.forEach((a) => {
      const v = (a.experienceYearsRaw || "").trim();
      if (v) set.add(v);
    });
    return ["all", ...Array.from(set)];
  }, [items]);

  const nationalityOptions = useMemo(() => {
    const set = new Set<string>();
    items.forEach((a) => a.nationalityCode && set.add(a.nationalityCode));
    return ["all", ...Array.from(set)];
  }, [items]);

  const onPressAd = useCallback(
    (item: AdItem) => {
      single(() => {
        // ✅ زيادة المشاهدات فوراً بالـ UI
        setItems((prev) =>
          prev.map((x) =>
            x.id === item.id ? { ...x, viewsCount: (x.viewsCount || 0) + 1 } : x
          )
        );

        router.push({
          pathname: "./ad-details",
          params: {
            applicationId: item.id,
            fullName: item.fullName,
            role: item.role,
            nationality: item.nationalityLabel,
            img: item.img || "",
            caseType: item.applyCase,
          },
        } as any);

        // الملاحظة: شاشة ad-details تقوم بتسجيل المشاهدة عند فتحها لمنع الاحتساب المزدوج
      });
    },
    [router, single]
  );

  const handleStartChat = useCallback(
    async (item: AdItem) => {
      if (!user) {
        router.push("/auth/login" as any);
        return;
      }
      if (!item.applicantUserId) {
        router.push("/chats" as any);
        return;
      }

      try {
        const { data: existingRoom } = await supabase
          .from("app_chat_rooms")
          .select("id")
          .or(`and(user1_id.eq.${user.id},user2_id.eq.${item.applicantUserId}),and(user1_id.eq.${item.applicantUserId},user2_id.eq.${user.id})`)
          .single();

        if (existingRoom?.id) {
          router.push(`/chats/${existingRoom.id}` as any);
          return;
        }

        const { data: newRoom, error: roomErr } = await supabase
          .from("app_chat_rooms")
          .insert({
            user1_id: user.id,
            user2_id: item.applicantUserId,
            application_id: item.id,
          })
          .select("id")
          .single();

        if (!roomErr && newRoom?.id) {
          router.push(`/chats/${newRoom.id}` as any);
        } else {
          router.push("/chats" as any);
        }
      } catch (err) {
        console.log("Error opening chat:", err);
        router.push("/chats" as any);
      }
    },
    [user, router]
  );

  const renderItem = useCallback(
    ({ item }: { item: AdItem }) => (
      <TouchableOpacity activeOpacity={0.9} style={styles.cardGrid} onPress={() => onPressAd(item)}>
        <PinBadge
          isPinned={
            item.pinStatus === "active" &&
            !!item.pinExpiresAt &&
            new Date(item.pinExpiresAt).getTime() > Date.now()
          }
          isRTL={isRTL}
          compact
          overlay
        />
        <View style={styles.cardImageWrap}>
          <ExpoImage
            source={{
              uri: item.img || "https://lnwwrzydfpybsecrgiay.supabase.co/storage/v1/object/public/assets/mock%20image/icon.png",
            }}
            style={styles.cardImage}
            contentFit="cover"
            transition={120}
            cachePolicy="memory-disk"
            priority="high"
            recyclingKey={item.id}
          />
        </View>

        <View style={styles.cardBody}>
          <Text style={[styles.roleText, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
            {item.role}
          </Text>

          <Text style={[styles.nameText, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
            {item.fullName}
          </Text>

          <Text style={[styles.metaText, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
            {item.nationalityLabel}
          </Text>

          <View style={[styles.viewsRow, { justifyContent: isRTL ? "flex-end" : "flex-start" }]}>
            <Feather name="eye" size={10} color="#6b7280" />
            <Text style={styles.viewsText}>{item.viewsCount ?? 0}</Text>
          </View>

          {item.experienceYearsRaw ? (
            <View style={styles.expBadge}>
              <Text style={styles.expBadgeTxt}>
                {isRTL
                  ? viewCase === "outside"
                    ? `${item.experienceYearsRaw} سنوات خبرة`
                    : `داخل ${countryName} ${item.experienceYearsRaw} سنة`
                  : viewCase === "outside"
                  ? `${item.experienceYearsRaw} yrs exp.`
                  : `Inside ${countryName} ${item.experienceYearsRaw} yrs`}
              </Text>
            </View>
          ) : null}

          {/* Actions: Phone, WhatsApp, and In-App Chat */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.actionIconBtn}
              onPress={(e) => {
                e.stopPropagation();
                openPhone(item.phone);
              }}
            >
              <Feather name="phone" size={11} color="#2563EB" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionIconBtn}
              onPress={(e) => {
                e.stopPropagation();
                openWhatsApp(item.phone);
              }}
            >
              <Feather name="message-circle" size={11} color="#16A34A" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionIconBtn, styles.chatBtn]}
              onPress={(e) => {
                e.stopPropagation();
                handleStartChat(item);
              }}
            >
              <Feather name="message-square" size={11} color={ORANGE} />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    ),
    [onPressAd, isRTL, viewCase, handleStartChat]
  );

  const onEndReached = useCallback(() => {
    if (!isInitialLoad && !isRefreshing) {
      fetchPage({ reset: false });
    }
  }, [fetchPage, isInitialLoad, isRefreshing]);

  const Footer = useCallback(() => {
    if (isRefreshing || isInitialLoad) return null;

    return (
      <View style={{ paddingVertical: 14, paddingBottom: 0 }}>
        {isFetchingMore ? (
          <View style={{ alignItems: "center", gap: 8 }}>
            <ActivityIndicator color={ORANGE} />
            <Text style={{ textAlign: "center", color: "#6b7280", fontWeight: "800" }}>
              {isRTL ? "جار التحميل..." : "Loading..."}
            </Text>
          </View>
        ) : hasMore ? (
          <TouchableOpacity
            onPress={() => fetchPage({ reset: false })}
            activeOpacity={0.9}
            style={{
              alignSelf: "center",
              backgroundColor: ORANGE,
              paddingHorizontal: 18,
              paddingVertical: 10,
              borderRadius: 10,
            }}
          >
            <Text style={{ color: "#fff", fontWeight: "900" }}>{isRTL ? "تحميل المزيد" : "Load more"}</Text>
          </TouchableOpacity>
        ) : (
          <Text style={{ textAlign: "center", color: "#6b7280", fontWeight: "800" }}>
            {isRTL ? "انتهت النتائج" : "No more results"}
          </Text>
        )}
      </View>
    );
  }, [fetchPage, hasMore, isFetchingMore, isRefreshing, isRTL, isInitialLoad]);

  // ✅ شاشة التحميل الأولي
  if (isInitialLoad) {
    return (
      <View style={styles.screenWrap}>
        <StatusBar barStyle="dark-content" animated translucent={Platform.OS === "android"} backgroundColor="transparent" />

        <SafeAreaView edges={["top"]} style={styles.headerContainer}>
          <View style={[styles.headerTopRow, { flexDirection: isRTL ? "row-reverse" : "row", justifyContent: "space-between" }]}>
            <TouchableOpacity
              onPress={goBack}
              activeOpacity={0.85}
              style={styles.backBtn}
            >
              <Feather name="arrow-left" size={16} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
            </TouchableOpacity>

            <SmartFilterHeaderButton />
          </View>

          <View style={styles.headerTextStackWrap}>
            <Text style={styles.headerSectorCenter} numberOfLines={1}>
              {professionTitle}
            </Text>
            <Text style={styles.headerSubtitleCentered} numberOfLines={1}>
              {headerCaseText}
            </Text>
          </View>
        </SafeAreaView>

        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 16 }}>
          <ActivityIndicator size="large" color={ORANGE} />
          <Text style={{ fontSize: 16, fontWeight: "700", color: "#6b7280" }}>
            {isRTL ? "جار تحميل المتقدمين..." : "Loading applicants..."}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screenWrap}>
      <StatusBar barStyle="dark-content" animated translucent={Platform.OS === "android"} backgroundColor="transparent" />

      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.headerTopRow, { flexDirection: isRTL ? "row-reverse" : "row", justifyContent: "space-between" }]}>
          <TouchableOpacity
            onPress={goBack}
            activeOpacity={0.85}
            style={styles.backBtn}
          >
            <Feather name="arrow-left" size={16} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>

          <SmartFilterHeaderButton />
        </View>

        <View style={styles.headerTextStackWrap}>
          <Text style={styles.headerSectorCenter} numberOfLines={1}>
            {professionTitle}
          </Text>
          <Text style={styles.headerSubtitleCentered} numberOfLines={1}>
            {headerCaseText}
          </Text>
        </View>
      </SafeAreaView>

      {banners.length > 0 ? (
        <View style={styles.bannerPlacementTop}>
          <ImageBannerCarousel banners={banners} aspectRatio={2.5} />
        </View>
      ) : null}

      <View style={styles.filtersWrapOuter}>
        <View style={styles.filterRow}>
          {!isSaudiCase && (
            <View style={styles.searchBox}>
              <Feather name="search" size={16} color="#9ca3af" />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder={isRTL ? "ابحث بالجنسية..." : "Search by nationality..."}
                placeholderTextColor="#9ca3af"
                style={[styles.searchInput, { textAlign: isRTL ? "right" : "left" }]}
              />
            </View>
          )}

          <TouchableOpacity
            style={styles.chipBtn}
            activeOpacity={0.85}
            onPress={() => {
              setShowYearsMenu((p) => !p);
              setShowNationalityMenu(false);
            }}
          >
            <Text style={styles.chipBtnText}>
              {yearsFilter === "all"
                ? (isRTL ? "كل السنوات" : "All years")
                : (isRTL ? `${yearsFilter} سنة` : `${yearsFilter} years`)}
            </Text>
            <Feather name="chevron-down" size={15} color="#ffffff" />
          </TouchableOpacity>

          {!isSaudiCase && (
            <TouchableOpacity
              style={styles.chipBtn}
              activeOpacity={0.85}
              onPress={() => {
                setShowNationalityMenu((p) => !p);
                setShowYearsMenu(false);
                setShowGovernorateMenu(false);
              }}
            >
              <Text style={styles.chipBtnText}>
                {nationalityFilter === "all" ? (isRTL ? "كل الجنسيات" : "All nationalities") : formatCountry(nationalityFilter, isRTL)}
              </Text>
              <Feather name="chevron-down" size={15} color="#ffffff" />
            </TouchableOpacity>
          )}

          {(viewCase === "inside" || viewCase === "all" || isSaudiCase) && governoratesList.length > 0 && (
            <TouchableOpacity
              style={styles.chipBtn}
              activeOpacity={0.85}
              onPress={() => {
                setShowGovernorateMenu((p) => !p);
                setShowYearsMenu(false);
                setShowNationalityMenu(false);
              }}
            >
              <Text style={styles.chipBtnText}>
                {governorateFilter === "all"
                  ? (isRTL ? (activeCountry?.market_code === 'AE' ? "كل الإمارات" : activeCountry?.market_code === 'SA' ? "كل المناطق" : "كل المحافظات") : (activeCountry?.market_code === 'AE' ? "All Emirates" : activeCountry?.market_code === 'SA' ? "All Regions" : "All Governorates"))
                  : (isRTL ? governoratesList.find(g => g.id === governorateFilter)?.name_ar : governoratesList.find(g => g.id === governorateFilter)?.name_en) || ""}
              </Text>
              <Feather name="chevron-down" size={15} color="#ffffff" />
            </TouchableOpacity>
          )}

          {viewCase === "extra" && (
            <TouchableOpacity
              style={styles.chipBtn}
              activeOpacity={0.85}
              onPress={() => {
                setExtraShiftFilter((prev) => (prev === "all" ? "morning" : prev === "morning" ? "evening" : "all"));
                setShowYearsMenu(false);
                setShowNationalityMenu(false);
              }}
            >
              <Text style={styles.chipBtnText}>
                {extraShiftFilter === "all"
                  ? isRTL
                    ? "الدوام: الكل"
                    : "Shift: All"
                  : extraShiftFilter === "morning"
                  ? isRTL
                    ? "الدوام: صباحي"
                    : "Shift: Morning"
                  : isRTL
                  ? "الدوام: مسائي"
                  : "Shift: Evening"}
              </Text>
              <Feather name="clock" size={15} color="#ffffff" />
            </TouchableOpacity>
          )}
        </View>

        {showYearsMenu && (
          <View style={styles.menuContainer}>
            <View style={styles.menuHeaderRow}>
              <Text style={styles.menuTitle}>{isRTL ? "سنوات الخبرة" : "Years of Experience"}</Text>
              <TouchableOpacity onPress={() => setShowYearsMenu(false)} style={styles.menuCloseBtn}>
                <Feather name="x" size={16} color={ORANGE} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 240 }} showsVerticalScrollIndicator={false}>
              {yearsOptions.map((y) => (
                <TouchableOpacity
                  key={y}
                  style={styles.menuOptionRow}
                  onPress={() => {
                    setYearsFilter(y === "all" ? "all" : y);
                    setShowYearsMenu(false);
                  }}
                >
                  <View style={styles.radioCircleOuter}>{yearsFilter === y && <View style={styles.radioCircleInner} />}</View>
                  <Text style={styles.menuOptionText}>
                    {y === "all" ? (isRTL ? "كل السنوات" : "All years") : isRTL ? `${y} سنة` : `${y} years`}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {!isSaudiCase && showNationalityMenu && (
          <View style={styles.menuContainer}>
            <View style={styles.menuHeaderRow}>
              <Text style={styles.menuTitle}>{isRTL ? "الجنسيات" : "Nationalities"}</Text>
              <TouchableOpacity onPress={() => setShowNationalityMenu(false)} style={styles.menuCloseBtn}>
                <Feather name="x" size={16} color={ORANGE} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 260 }} showsVerticalScrollIndicator={false}>
              {nationalityOptions.map((nat) => (
                <TouchableOpacity
                  key={nat}
                  style={styles.menuOptionRow}
                  onPress={() => {
                    setNationalityFilter(nat === "all" ? "all" : nat);
                    setShowNationalityMenu(false);
                  }}
                >
                  <View style={styles.radioCircleOuter}>
                    {nationalityFilter === nat && <View style={styles.radioCircleInner} />}
                  </View>
                  <Text style={styles.menuOptionText}>
                    {nat === "all" ? (isRTL ? "كل الجنسيات" : "All nationalities") : formatCountry(nat, isRTL)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {showGovernorateMenu && (
          <View style={styles.menuContainer}>
            <View style={styles.menuHeaderRow}>
              <Text style={styles.menuTitle}>
                {isRTL 
                  ? (activeCountry?.market_code === 'AE' ? "الإمارات" : "المحافظات") 
                  : (activeCountry?.market_code === 'AE' ? "Emirates" : "Governorates")}
              </Text>
              <TouchableOpacity onPress={() => setShowGovernorateMenu(false)} style={styles.menuCloseBtn}>
                <Feather name="x" size={16} color={ORANGE} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 260 }} showsVerticalScrollIndicator={false}>
              <TouchableOpacity
                style={styles.menuOptionRow}
                onPress={() => {
                  setGovernorateFilter("all");
                  setShowGovernorateMenu(false);
                }}
              >
                <View style={styles.radioCircleOuter}>
                  {governorateFilter === "all" && <View style={styles.radioCircleInner} />}
                </View>
                <Text style={styles.menuOptionText}>
                  {isRTL 
                    ? (activeCountry?.market_code === 'AE' ? "كل الإمارات" : "كل المحافظات") 
                    : (activeCountry?.market_code === 'AE' ? "All Emirates" : "All Governorates")}
                </Text>
              </TouchableOpacity>
              {governoratesList.map((gov) => (
                <TouchableOpacity
                  key={gov.id}
                  style={styles.menuOptionRow}
                  onPress={() => {
                    setGovernorateFilter(gov.id);
                    setShowGovernorateMenu(false);
                  }}
                >
                  <View style={styles.radioCircleOuter}>
                    {governorateFilter === gov.id && <View style={styles.radioCircleInner} />}
                  </View>
                  <Text style={styles.menuOptionText}>
                    {isRTL ? gov.name_ar : gov.name_en}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        numColumns={3}
        columnWrapperStyle={styles.gridRowWrap}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: H_PADDING, paddingBottom: 0, paddingTop: 8 }}
        onRefresh={() => fetchPage({ reset: true })}
        refreshing={isRefreshing}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
        onEndReachedThreshold={0.2}
        onEndReached={onEndReached}
        ListFooterComponent={Footer}
        ListEmptyComponent={
          <View style={{ padding: 16 }}>
            <Text style={{ color: "#6b7280", fontWeight: "800", textAlign: isRTL ? "right" : "left" }}>
              {isRTL ? "لا يوجد نتائج" : "No results"}
            </Text>
          </View>
        }
      />
    </View>
  );
}

/* ================== STYLES ================== */
const styles = StyleSheet.create({
  screenWrap: { flex: 1, backgroundColor: "#F7F7F7" },

  headerContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    paddingBottom: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  headerTopRow: {
    paddingHorizontal: 16,
    paddingTop: 1,
    paddingBottom: 0,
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
  headerTextStackWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    marginTop: -1,
  },
  headerSectorCenter: {
    fontSize: 12,
    fontFamily: "Cairo-Bold",
    color: "#111111",
    textAlign: "center",
    lineHeight: 15,
  },
  headerSubtitleCentered: {
    fontSize: 8.5,
    fontFamily: "Cairo-Regular",
    color: "#6F747A",
    textAlign: "center",
    marginTop: 0,
    lineHeight: 11,
  },

  filtersWrapOuter: {
    backgroundColor: "#f5f5f5",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.06)",
  },
  bannerPlacementTop: { marginHorizontal: 0, marginTop: 0, marginBottom: 8 },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 6,
    columnGap: 6,
    alignItems: "center",
    justifyContent: "space-between",
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1.2,
    borderColor: ORANGE,
    borderRadius: 10,
    paddingHorizontal: 8,
    height: 40,
    flexGrow: 1,
    minWidth: "38%",
  },
  searchInput: { flex: 1, fontSize: 12, color: "#111827", paddingHorizontal: 4 },

  chipBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: ORANGE,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 35,
    gap: 4,
  },
  chipBtnText: { fontSize: 12, fontWeight: "700", color: "#fff" },

  menuContainer: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: ORANGE,
    borderRadius: 12,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  menuHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  menuTitle: { fontSize: 14, fontWeight: "700", color: "#111827" },
  menuCloseBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },
  menuOptionRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  radioCircleOuter: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },
  radioCircleInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: ORANGE },
  menuOptionText: { fontSize: 13, fontWeight: "600", color: "#111827" },

  gridRowWrap: { flexDirection: "row", justifyContent: "flex-start", gap: GAP, marginBottom: GAP },

  cardGrid: {
    width: GRID_CARD_W,
    position: "relative",
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F1F1F2",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardImageWrap: { height: GRID_IMAGE_H, width: "100%", backgroundColor: "#F3F4F6" },
  cardImage: { width: "100%", height: "100%" },

  cardBody: { padding: 6 },
  roleText: { fontSize: 11, fontWeight: "800", color: "#1F2937", lineHeight: 14 },
  nameText: { fontSize: 10, fontWeight: "600", color: "#4B5563", marginTop: 2, lineHeight: 13 },
  adTitleText: { fontSize: 9, color: "#6B7280", marginTop: 1 },
  metaText: { fontSize: 9, color: "#6B7280", marginTop: 1 },

  viewsRow: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 3 },
  viewsText: { fontSize: 9, color: "#6B7280" },

  expBadge: { backgroundColor: "#FFF4E6", borderRadius: 4, paddingHorizontal: 4, paddingVertical: 2, marginTop: 4, alignSelf: "flex-start" },
  expBadgeTxt: { fontSize: 8.5, fontWeight: "700", color: ORANGE },

  actionsRow: { flexDirection: "row", justifyContent: "space-around", marginTop: 6, paddingTop: 4, borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  actionIconBtn: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#F3F4F6", alignItems: "center", justifyContent: "center" },
  chatBtn: { backgroundColor: "#FFF4E6" },
}) as any;