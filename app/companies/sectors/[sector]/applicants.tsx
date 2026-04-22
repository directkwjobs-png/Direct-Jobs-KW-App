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
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "../../../i18n/I18nProvider";
import { supabase } from "../../../src/lib/supabase";
import { useGlobalCatalogFilter } from "@/contexts/GlobalCatalogFilterContext";
import { useSmartFilterOverlay } from "@/contexts/SmartFilterOverlayContext";
import SmartFilterHeaderButton from "../../../components/SmartFilterHeaderButton";
import PinBadge from "../../../components/PinBadge";
import { useBannersQuery } from "../../../src/lib/banners";
import ImageBannerCarousel from "../../../components/ImageBannerCarousel";

/* ================== LAYOUT CONSTS ================== */
const { width } = Dimensions.get("window");
const GAP = 10;
const H_PADDING = 16;
const GRID_CARD_W = Math.floor((width - H_PADDING * 2 - GAP * 2) / 3);
const GRID_IMAGE_H = 90;
const ORANGE = "#f57c00";
const HEADER_ORANGE = ["#ff9800", "#fb8c00", "#f57c00"] as const;

/* ================== TYPES ================== */
type SectorId =
  | "construction"
  | "medical"
  | "delivery"
  | "food"
  | "education"
  | "beauty"
  | "accounting"
  | "legal"
  | "engineering"
  | "other";

type CaseType = "inside" | "outside" | "extra" | "all";
type PartTimeType = "all" | "morning" | "evening";

type AdItem = {
  id: string;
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
};

type DbProfessionRow = {
  id: any;
  name_ar: string | null;
  name_en: string | null;
  sector_code: string | null;
};

/* ================== CONFIG ================== */
const PAGE_SIZE = 250;
const ALLOWED_STATUSES = ["pending", "reviewed", "active", "accepted"] as const;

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

/* ================== PUBLIC URL (NO AUTH REQUIRED) ================== */
function getPublicUrl(bucket: string, path: string): string | null {
  try {
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

async function fetchAvatarsForApplications(appIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!appIds.length) return map;

  const { data, error } = await supabase
    .from("app_application_attachments")
    .select("application_id,kind,storage_bucket,storage_path,created_at")
    .in("application_id", appIds)
    .order("created_at", { ascending: false });

  if (error) {
    console.log("[avatars] fetch error:", error);
    return map;
  }

  const rows = (data || []) as any[];
  const best = new Map<string, { bucket: string; path: string }>();

  for (const r of rows) {
    const appId = r.application_id as string;
    const bucket = (r.storage_bucket as string) || "applications";
    const path = r.storage_path as string | null;
    if (!appId || !path) continue;

    const kind = ((r.kind as string) || "").toLowerCase();
    const isPreferred =
      kind.includes("avatar") || kind.includes("profile") || kind.includes("image") || kind.includes("photo");

    if (!best.has(appId)) best.set(appId, { bucket, path });
    else if (isPreferred) best.set(appId, { bucket, path });
  }

  for (const [appId, { bucket, path }] of best.entries()) {
    const url = getPublicUrl(bucket, path);
    if (url) map.set(appId, url);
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
export default function ApplicantsScreen() {
  const router = useRouter();
  const single = useSinglePress();
  const { t, dir } = useI18n();
  const isRTL = dir === "rtl";

  const params = useLocalSearchParams();

  console.log("[applicants] PARAMS:", JSON.stringify(params));

  const sectorParam = firstParam((params as any)?.sector);
  const incomingProfessionName = firstParam((params as any)?.professionName); // قد يكون جاي جاهز
  const professionIdParam = (params as any)?.professionId;
  const groupIdParam = (params as any)?.groupId;
  const caseTypeParam = firstParam((params as any)?.caseType);

  const sectorId: SectorId =
    sectorParam &&
    [
      "construction",
      "medical",
      "delivery",
      "food",
      "education",
      "beauty",
      "accounting",
      "legal",
      "engineering",
      "other",
    ].includes(sectorParam)
      ? (sectorParam as SectorId)
      : "construction";

  const viewCase = normalizeCaseType(caseTypeParam);

  const professionIdNum = useMemo(() => toNumberOrNull(professionIdParam), [professionIdParam]);
  const groupIdNum = useMemo(() => toNumberOrNull(groupIdParam), [groupIdParam]);
  const { selectedSectorCode, selectedProfessionDbId } = useGlobalCatalogFilter();
  const { setApplyHandler } = useSmartFilterOverlay();

  const { data: banners = [] } = useBannersQuery("applicants");

  /* ✅ هنا نخزن اسم المهنة من DB (عربي + إنجليزي) */
  const [professionDb, setProfessionDb] = useState<{ ar?: string; en?: string } | null>(null);
  const [isLoadingProfessionTitle, setIsLoadingProfessionTitle] = useState(false);

  // ✅ كشف المهنة "أخرى" — الإعلانات تُحفظ بـ profession_id = null
  const isOtherProfession = useMemo(() => {
    const name = (incomingProfessionName || "").trim().toLowerCase();
    return (
      name === "مهنة أخرى" ||
      name === "other" ||
      name === "other profession" ||
      name.includes("أخرى") ||
      name.includes("other")
    );
  }, [incomingProfessionName]);

  // ✅ إذا المهنة "أخرى" نستخدم null بدل الرقم
  const effectiveProfessionId = isOtherProfession ? null : professionIdNum;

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
        .select("id,name_ar,name_en,sector_code")
        .eq("id", professionIdNum as any)
        .maybeSingle();

      if (!r1.error && r1.data) {
        row = r1.data as any;
      } else {
        // محاولة كنص (احتياطاً لو id مخزن كنص)
        const r2 = await supabase
          .from("app_professions")
          .select("id,name_ar,name_en,sector_code")
          .eq("id", String(professionIdNum) as any)
          .maybeSingle();

        if (!r2.error && r2.data) row = r2.data as any;
      }

      if (row) {
        setProfessionDb({
          ar: (row.name_ar || "").trim(),
          en: (row.name_en || "").trim(),
        });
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
    const dbName = isRTL ? professionDb?.ar : professionDb?.en;

    // إذا ما لقي بالـ DB استخدم اللي جاي بالبارامز
    if (dbName && dbName.trim()) return dbName.trim();
    if (incomingProfessionName && incomingProfessionName.trim()) return incomingProfessionName.trim();

    return isRTL ? "مهنة" : "Profession";
  }, [professionDb, incomingProfessionName, isRTL]);

  const headerCaseText = useMemo(() => {
    return viewCase === "outside"
      ? isRTL
        ? "عرض المتقدمين من خارج الكويت"
        : "Applicants from outside Kuwait"
      : viewCase === "extra"
      ? isRTL
        ? "عرض المتقدمين للدوام الجزئي"
        : "Part-time applicants"
      : viewCase === "all"
      ? isRTL
        ? "عرض جميع المتقدمين"
        : "All applicants"
      : isRTL
      ? "عرض المتقدمين من داخل الكويت"
      : "Applicants inside Kuwait";
  }, [viewCase, isRTL]);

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
  }, [viewCase, extraShiftFilter]);

  const buildBaseQuery = useCallback(() => {
    let q = supabase
      .from("app_applications")
      .select(
        "id,applicant_user_id,full_name,ad_title,nationality_code,experience_years,apply_case,part_time_type,profession_other_title,created_at,status,sector_code,group_id,profession_id,mode,views_count,pin_status,pin_expires_at,pinned_at"
      )
      .eq("mode", "direct_ad")
      .in("status", [...ALLOWED_STATUSES] as any)
      .eq("payment_status", "paid")
      .eq("sector_code", sectorId);

    if (effectiveProfessionId !== null) {
      q = q.eq("profession_id", effectiveProfessionId);
      if (groupIdNum !== null) q = q.eq("group_id", groupIdNum);
    } else {
      q = q.is("profession_id", null);
      // لا نفلتر بـ group_id للمهن الأخرى لأنها null دايماً
    }
    if (viewCase !== "all") q = q.eq("apply_case", viewCase);
    if (viewCase === "extra" && extraShiftFilter !== "all") q = q.eq("part_time_type", extraShiftFilter);
    if (yearsFilter !== "all") q = q.eq("experience_years", yearsFilter);
    if (nationalityFilter !== "all") q = q.eq("nationality_code", nationalityFilter);

    const s = sanitizeLikePrefix(debouncedSearch);
    if (s && !isFirstLoadRef.current) {
      q = q.or(
        `full_name.ilike.${s}%,ad_title.ilike.${s}%,nationality_code.ilike.${s}%,profession_other_title.ilike.${s}%`
      );
    }

    q = q.order("created_at", { ascending: false }).order("id", { ascending: false });
    return q;
  }, [sectorId, effectiveProfessionId, groupIdNum, viewCase, extraShiftFilter, yearsFilter, nationalityFilter, debouncedSearch]);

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

        // ✅ اسم المهنة: أولوية profession_other_title ثم DB
        const profOtherTitle = (r.profession_other_title || "").trim();
        const roleTitle = profOtherTitle || professionTitle;

        return {
          id: r.id,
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
          isOtherProfession,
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

        // ✅ Edge Function بالخلفية (بدون انتظار)
        bumpViewOnce(item.id).then((serverCount) => {
          if (typeof serverCount === "number") {
            setItems((prev) =>
              prev.map((x) => (x.id === item.id ? { ...x, viewsCount: serverCount } : x))
            );
          }
        }).catch(() => {});
      });
    },
    [router, single]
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
          <Image
            source={{
              uri: item.img || "https://images.unsplash.com/photo-1603415526960-f7e0325d5c3f?fit=crop&w=600&q=80",
            }}
            style={[styles.cardImage, { height: GRID_IMAGE_H }]}
            resizeMode="cover"
          />
        </View>

        <View style={styles.cardBody}>
          <Text style={[styles.roleText, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
            {item.role}
          </Text>

          <Text style={[styles.nameText, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={2}>
            {item.fullName}
          </Text>

          <Text style={[styles.adTitleText, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
            {item.adTitle}
          </Text>

          <Text style={[styles.metaText, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
            {isRTL ? "الجنسية: " : "Nationality: "}
            {item.nationalityLabel}
          </Text>

          <View style={[styles.viewsRow, { justifyContent: isRTL ? "flex-end" : "flex-start" }]}>
            <Feather name="eye" size={12} color="#6b7280" />
            <Text style={styles.viewsText}>
              {isRTL ? "مشاهدات: " : "Views: "}
              {item.viewsCount ?? 0}
            </Text>
          </View>

          {viewCase !== "outside" ? (
            <View style={styles.badgesRowWrap}>
              <View style={[styles.badgePill, { backgroundColor: ORANGE }]}>
                <Text style={[styles.badgeText, { color: "#fff" }]} numberOfLines={1}>
                  {item.experienceYearsRaw
                    ? isRTL
                      ? `داخل الكويت ${item.experienceYearsRaw} سنة`
                      : `Inside Kuwait ${item.experienceYearsRaw} years`
                    : isRTL
                    ? "سنوات غير محددة"
                    : "Years not set"}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    ),
    [onPressAd, isRTL, viewCase]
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
        <StatusBar
          barStyle="light-content"
          animated
          translucent={Platform.OS === "android"}
          backgroundColor="transparent"
        />

        <LinearGradient colors={HEADER_ORANGE} style={styles.headerGradient}>
          <SafeAreaView edges={["top"]}>
            <View style={[styles.headerTopRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
                <Feather name="arrow-left" size={20} color="#fff" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
              </TouchableOpacity>

              <View style={{ flex: 1 }} />
              <SmartFilterHeaderButton />
            </View>

            <View style={[styles.headerContent, { alignItems: isRTL ? "flex-end" : "flex-start" }]}>
              {/* ✅ بدل sectors.xxx -> اسم المهنة من DB */}
              <Text style={[styles.headerSector, { textAlign: isRTL ? "right" : "left" }]}>
                {professionTitle}
              </Text>
              <Text style={[styles.headerRole, { textAlign: isRTL ? "right" : "left" }]}>
  {isRTL ? "المتقدمين" : "Applicants"}
</Text>

              <Text style={[styles.headerCase, { textAlign: isRTL ? "right" : "left" }]}>{headerCaseText}</Text>
            </View>
          </SafeAreaView>
        </LinearGradient>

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
      <StatusBar
        barStyle="light-content"
        animated
        translucent={Platform.OS === "android"}
        backgroundColor="transparent"
      />

      <LinearGradient colors={HEADER_ORANGE} style={styles.headerGradient}>
        <SafeAreaView edges={["top"]}>
          <View style={[styles.headerTopRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
              <Feather name="arrow-left" size={20} color="#fff" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
            </TouchableOpacity>

            <View style={{ flex: 1 }} />
            <SmartFilterHeaderButton />
          </View>

          <View style={[styles.headerContent, { alignItems: isRTL ? "flex-end" : "flex-start" }]}>
            {/* ✅ بدل sectors.xxx -> اسم المهنة من DB */}
            <Text style={[styles.headerSector, { textAlign: isRTL ? "right" : "left" }]}>
              {professionTitle}
            </Text>

            <Text style={[styles.headerRole, { textAlign: isRTL ? "right" : "left" }]}>
              {isRTL ? "المتقدمين" : "Applicants"}
            </Text>

            <Text style={[styles.headerCase, { textAlign: isRTL ? "right" : "left" }]}>{headerCaseText}</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      {banners.length > 0 ? (
        <View style={styles.bannerPlacementTop}>
          <ImageBannerCarousel banners={banners} aspectRatio={3} />
        </View>
      ) : null}

      <View style={styles.filtersWrapOuter}>
        <View style={styles.filterRow}>
          <View style={styles.searchBox}>
            <Feather name="search" size={16} color="#9ca3af" />
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder={isRTL ? "ابحث بالاسم أو الجنسية..." : "Search by name or nationality..."}
              placeholderTextColor="#9ca3af"
              style={[styles.searchInput, { textAlign: isRTL ? "right" : "left" }]}
            />
          </View>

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

          <TouchableOpacity
            style={styles.chipBtn}
            activeOpacity={0.85}
            onPress={() => {
              setShowNationalityMenu((p) => !p);
              setShowYearsMenu(false);
            }}
          >
            <Text style={styles.chipBtnText}>
              {nationalityFilter === "all" ? (isRTL ? "كل الجنسيات" : "All nationalities") : formatCountry(nationalityFilter, isRTL)}
            </Text>
            <Feather name="chevron-down" size={15} color="#ffffff" />
          </TouchableOpacity>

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

        {showNationalityMenu && (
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
  screenWrap: { flex: 1, backgroundColor: "#f5f5f5" },

  headerGradient: { paddingBottom: 14 },

  headerTopRow: {
    paddingHorizontal: 12,
    paddingTop: 8,
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },

  headerContent: { paddingHorizontal: 16, paddingTop: 4 },
  headerSector: { fontSize: 20, fontWeight: "900", color: "#fff" },
  headerRole: { fontSize: 15, fontWeight: "700", color: "#fff", marginTop: 4 },
  headerCase: { fontSize: 18, fontWeight: "700", color: "#fff", marginTop: 4 },

  filtersWrapOuter: {
    backgroundColor: "#f5f5f5",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.06)",
  },
  bannerPlacementTop: { marginBottom: 8 },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 8,
    columnGap: 8,
    alignItems: "center",
    justifyContent: "space-between",
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1.4,
    borderColor: ORANGE,
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 44,
    flexGrow: 1,
    minWidth: "48%",
  },
  searchInput: { flex: 1, fontSize: 13, color: "#111827", paddingHorizontal: 6 },

  chipBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: ORANGE,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 6,
  },
  chipBtnText: { fontSize: 13, fontWeight: "700", color: "#fff" },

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

  gridRowWrap: { flexDirection: "row", justifyContent: "space-between", marginBottom: GAP },

  cardGrid: {
    width: GRID_CARD_W,
    position: "relative",
    borderRadius: 14,
    backgroundColor: "#fff",
    borderWidth: 1.5,
    borderColor: ORANGE,
    overflow: "hidden",
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  cardImageWrap: { backgroundColor: "#eee" },
  cardImage: { width: "100%", backgroundColor: "#eee" },

  cardBody: { backgroundColor: "#f57c00", paddingHorizontal: 6, paddingVertical: 6 },
  roleText: { color: "#ffffff", fontSize: 10, fontWeight: "600", marginBottom: 2 },
  nameText: { color: "#ffffff", fontSize: 12, fontWeight: "800", lineHeight: 16 },
  adTitleText: { color: "#ffffff", fontSize: 9.5, fontWeight: "800", marginTop: 2 },
  metaText: { fontSize: 9, color: "#ffffff", marginTop: 2 },

  viewsRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  viewsText: { fontSize: 9.5, color: "#ffffff", fontWeight: "800" },

  badgesRowWrap: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 4 },
  badgePill: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 3 },
  badgeText: { fontSize: 9, fontWeight: "800" },
}) as any;