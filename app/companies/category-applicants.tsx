// app/companies/category-applicants.tsx
//
// Companies POV — GCC citizens / No-nationality / Saudi citizens / Part-time applications.
//
// Flow:
//   companies/view.tsx  →  companies/sectors/select (caseType = gcc | no_nationality | saudi | extra)
//                       →  THIS SCREEN (params: category + sector)
//
// The screen shows ALL applications submitted in the selected sector (all of its professions)
// directly in a 3-column grid. Companies narrow results with:
//   1) Group-profession horizontal pills ("All" first & selected by default)
//        → all applications for every profession in the selected group
//   2) A profession dropdown (scoped to the active pill) → applications for that profession only
// Switching pills resets the profession filter back to "All professions".
// For Part-Time, a Shift filter (All / Morning / Evening) is also available.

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
  ActivityIndicator,
  Modal,
  Linking,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image as ExpoImage } from "expo-image";

import { useI18n, getLocalizedProfessionLabel, getLocalizedProfessionName, getLocalizedSectorName } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";
import PinBadge from "@/src/components/PinBadge";
import { useBannersQuery } from "@/src/lib/banners";
import ImageBannerCarousel from "@/src/components/ImageBannerCarousel";
import { useAuth } from "@/contexts/AuthContext";
import { useMarket } from "@/contexts/MarketContext";

const { width } = Dimensions.get("window");
const GAP = 8;
const H_PADDING = 12;
const CARD_W = Math.floor((width - H_PADDING * 2 - GAP * 2) / 3);
// 1:1 Square aspect ratio matches candidate headshots, user cropping, and AI avatar generation (1024x1024)
const CARD_IMAGE_H = CARD_W;
const ORANGE = "#FF5B00";
const GRAD_HEADER_T = "#FF8C00";
const GRAD_HEADER_B = "#FFE0D3";
const FALLBACK_AVATAR =
  "https://lnwwrzydfpybsecrgiay.supabase.co/storage/v1/object/public/assets/mock%20image/icon.png";

const ALL_KEY = "__all__";

/** Valid statuses for applications displayed to companies — 'pending' is strictly excluded */
const ALLOWED_APPLICANT_STATUSES = ["active", "reviewed", "accepted"];

type CategoryKey = "gcc" | "no_nationality" | "saudi" | "part_time" | "inside" | "outside";
type PartTimeShift = "all" | "morning" | "evening";

type AdItem = {
  id: string;
  applicantUserId?: string | null;
  fullName: string;
  adTitle: string;
  role: string;
  phone?: string | null;
  nationalityCode: string;
  nationalityLabel: string;
  experienceYearsRaw: string;
  img?: string | null;
  applyCase: string;
  partTimeType?: "morning" | "evening" | null;
  createdAt: string;
  viewsCount: number;
  pinStatus: string | null;
  pinExpiresAt: string | null;
  pinnedAt: string | null;
  governorateId?: number | null;
  sectorCode?: string | null;
};

type ProfOption = {
  id: number;
  name_ar: string | null;
  name_en: string | null;
  name_hi?: string | null;
  name_ur?: string | null;
  name_bn?: string | null;
  name_tl?: string | null;
  name_in?: string | null;
  name_ml?: string | null;
  name_te?: string | null;
  name_ta?: string | null;
  sort_order: number;
  parent_profession_id: number | null;
};

type GroupOption = {
  id: number;
  name_ar: string | null;
  name_en: string | null;
  name_hi?: string | null;
  name_ur?: string | null;
  name_bn?: string | null;
  name_tl?: string | null;
  name_in?: string | null;
  name_ml?: string | null;
  name_te?: string | null;
  name_ta?: string | null;
  professions: ProfOption[];
};

type DbGovernorateRow = { id: number; name_en: string; name_ar: string };

/* ========================= COUNTRY NAMES ========================= */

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

/* ========================= HELPERS ========================= */

function firstParam(v: any): string | undefined {
  if (Array.isArray(v)) return typeof v[0] === "string" ? v[0] : undefined;
  return typeof v === "string" ? v : undefined;
}

function toPositiveInt(v: any): number | null {
  const s = firstParam(v);
  if (!s) return null;
  const n = Number(String(s).trim());
  return Number.isFinite(n) && n > 0 ? n : null;
}

function normalizeCategory(v?: string): CategoryKey {
  const s = (v || "").toLowerCase();
  if (s.includes("saudi")) return "saudi";
  if (s.includes("no_nationality") || s.includes("no-nationality")) return "no_nationality";
  if (s.includes("part") || s.includes("extra")) return "part_time";
  if (s.includes("outside")) return "outside";
  if (s.includes("inside") || s.includes("local")) return "inside";
  return "gcc";
}

function toProfOption(p: any): ProfOption {
  return {
    id: Number(p.id),
    name_ar: p.name_ar ?? null,
    name_en: p.name_en ?? null,
    name_hi: p.name_hi ?? null,
    name_ur: p.name_ur ?? null,
    name_bn: p.name_bn ?? null,
    name_tl: p.name_tl ?? null,
    name_in: p.name_in ?? null,
    name_ml: p.name_ml ?? null,
    name_te: p.name_te ?? null,
    name_ta: p.name_ta ?? null,
    sort_order: Number(p.sort_order ?? 0),
    parent_profession_id: p.parent_profession_id ?? null,
  };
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

function getPublicUrl(bucket: string, path: string): string | null {
  try {
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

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

const ApplicantCardAvatar = React.memo(
  ({
    imgUrl,
    fallbackUrl,
    id,
  }: {
    imgUrl?: string | null;
    fallbackUrl: string;
    id: string;
  }) => {
    const [imgFailed, setImgFailed] = useState(false);
    const sourceUri = !imgFailed && imgUrl ? imgUrl : fallbackUrl;

    return (
      <View style={styles.avatarWrap}>
        <ExpoImage
          source={{ uri: sourceUri }}
          style={styles.avatar}
          contentFit="cover"
          transition={150}
          cachePolicy="memory-disk"
          priority="high"
          recyclingKey={id}
          onError={() => {
            if (!imgFailed && imgUrl) {
              setImgFailed(true);
            }
          }}
        />
      </View>
    );
  }
);

function isPinnedActive(item: Pick<AdItem, "pinStatus" | "pinExpiresAt">, nowMs = Date.now()) {
  return item.pinStatus === "active" && !!item.pinExpiresAt && new Date(item.pinExpiresAt).getTime() > nowMs;
}

function sortPinnedFirst(list: AdItem[]) {
  const nowMs = Date.now();
  return [...list].sort((a, b) => {
    const aPinned = isPinnedActive(a, nowMs);
    const bPinned = isPinnedActive(b, nowMs);
    if (aPinned !== bPinned) return aPinned ? -1 : 1;
    if (aPinned && bPinned) {
      const aAt = a.pinnedAt ? new Date(a.pinnedAt).getTime() : 0;
      const bAt = b.pinnedAt ? new Date(b.pinnedAt).getTime() : 0;
      if (aAt !== bAt) return bAt - aAt;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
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
        console.log("[category-avatars] chunk fetch error:", error);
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

    // Mark missing IDs that had no attachment row as null in cache to prevent duplicate queries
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
    console.log("[category-avatars] fetch error:", err);
  }

  return map;
}

type DropdownOption = { key: string; label: string };

/* ========================= MAIN ========================= */

export default function CategoryApplicantsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string; caseType?: string; sector?: string; professionId?: string; groupId?: string }>();

  const rawCategory = firstParam(params.category) || firstParam(params.caseType);
  const category = normalizeCategory(rawCategory);
  const isGcc = category === "gcc";
  const isSaudi = category === "saudi";
  const isNoNationality = category === "no_nationality";
  const isPartTime = category === "part_time";
  const isInside = category === "inside";
  const isOutside = category === "outside";
  // Search by name or profession is enabled for part-time, inside, and outside browsing sections
  const showSearchBox = isPartTime || isInside || isOutside;
  const sectorId = (firstParam(params.sector) || "").trim() || null;
  const initialProfessionId = toPositiveInt(params.professionId);
  const initialGroupId = toPositiveInt(params.groupId);

  const { dir, lang } = useI18n();
  const isRTL = dir === "rtl";
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { activeCountry } = useMarket();
  const marketCode = activeCountry?.market_code;
  const { data: banners = [] } = useBannersQuery("applicants", marketCode);

  const rowDir = { flexDirection: isRTL ? "row-reverse" : "row" } as const;
  const txtAlign = { textAlign: isRTL ? "right" : "left" } as const;

  const pickName = useCallback(
    (row?: any) => {
      return getLocalizedProfessionLabel(row, lang);
    },
    [lang]
  );

  /* ---------- Applications state & Pagination ---------- */
  const PAGE_SIZE = 24;
  const pageRef = useRef(0);
  const inFlightRef = useRef(false);
  const [items, setItems] = useState<AdItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalCount, setTotalCount] = useState<number | null>(null);

  /* ---------- Catalog (sector → groups → professions) ---------- */
  const [sectorName, setSectorName] = useState<string>("");
  const [sectorRow, setSectorRow] = useState<{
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
  } | null>(null);
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [allProfessions, setAllProfessions] = useState<ProfOption[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  /* ---------- Applied filters ---------- */
  const [appliedGroupId, setAppliedGroupId] = useState<number | null>(initialGroupId);
  const [appliedProfessionId, setAppliedProfessionId] = useState<number | null>(initialProfessionId);

  /* ---------- Part-Time Shift filter ---------- */
  const [partTimeShiftFilter, setPartTimeShiftFilter] = useState<PartTimeShift>("all");

  /* ---------- Group-profession pills (horizontal carousel) ---------- */
  const pillsScrollRef = useRef<ScrollView>(null);
  const pillLayouts = useRef<Record<string, { x: number; width: number }>>({});
  const didInitialPillScroll = useRef(false);

  /* ---------- Profession dropdown picker (bottom sheet) ---------- */
  const [showProfessionPicker, setShowProfessionPicker] = useState(false);
  const [professionSearch, setProfessionSearch] = useState("");

  /* ---------- Keyword + governorate (kept from the previous screen) ---------- */
  const [keyword, setKeyword] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");
  const [governoratesList, setGovernoratesList] = useState<DbGovernorateRow[]>([]);
  const [governorateFilter, setGovernorateFilter] = useState<number | "all">("all");
  const [showGovernorateModal, setShowGovernorateModal] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedKeyword(keyword.trim().toLowerCase()), 200);
    return () => clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    if (sectorRow) setSectorName(pickName(sectorRow));
  }, [sectorRow, pickName]);

  // Fetch Governorates
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!marketCode) return;
      try {
        const { data, error } = await supabase
          .from("app_governorates")
          .select("id, name_en, name_ar")
          .eq("market_code", marketCode)
          .order("sort_order", { ascending: true });
        if (mounted && !error && data) setGovernoratesList(data as DbGovernorateRow[]);
      } catch (err) {
        console.log("Error fetching governorates:", err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [marketCode]);

  // Fetch sector info + its groups (sub-sectors) + professions
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setCatalogLoading(true);
      try {
        if (sectorId) {
          const [sectorRes, groupsRes, profsRes] = await Promise.all([
            supabase.from("app_sectors").select("code,name_ar,name_en,name_hi,name_ur,name_bn,name_tl,name_in,name_ml,name_te,name_ta").eq("code", sectorId).maybeSingle(),
            supabase
              .from("app_sector_groups")
              .select(
                `
                id,
                name_ar,
                name_en,
                name_hi,
                name_ur,
                name_bn,
                name_tl,
                name_in,
                name_ml,
                name_te,
                name_ta,
                sort_order,
                app_group_professions(
                  sort_order,
                  profession:app_professions(id, name_ar, name_en, name_hi, name_ur, name_bn, name_tl, name_in, name_ml, name_te, name_ta, sort_order, is_active, parent_profession_id)
                )
              `
              )
              .eq("sector_code", sectorId)
              .eq("is_active", true)
              .order("sort_order", { ascending: true }),
            supabase
              .from("app_professions")
              .select("id, name_ar, name_en, name_hi, name_ur, name_bn, name_tl, name_in, name_ml, name_te, name_ta, sort_order, is_active, parent_profession_id")
              .eq("sector_code", sectorId)
              .eq("is_active", true)
              .order("sort_order", { ascending: true }),
          ]);

          if (cancelled) return;

          if (sectorRes.data) {
            setSectorRow(sectorRes.data as any);
            setSectorName(getLocalizedSectorName(sectorRes.data, lang));
          }

          const builtGroups: GroupOption[] = ((groupsRes.data || []) as any[])
            .map((g) => {
              const links = (g.app_group_professions || []) as any[];
              const seen = new Set<number>();
              const profs = links
                .map((link) => {
                  const raw = Array.isArray(link.profession) ? link.profession[0] : link.profession;
                  return raw ? { linkSort: Number(link.sort_order ?? 0), p: raw } : null;
                })
                .filter((x): x is { linkSort: number; p: any } => !!x && !!x.p.is_active)
                .sort((a, b) =>
                  a.linkSort !== b.linkSort ? a.linkSort - b.linkSort : Number(a.p.sort_order ?? 0) - Number(b.p.sort_order ?? 0)
                )
                .map(({ p }) => toProfOption(p))
                .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));

              return {
                id: Number(g.id),
                name_ar: g.name_ar ?? null,
                name_en: g.name_en ?? null,
                name_hi: g.name_hi ?? null,
                name_ur: g.name_ur ?? null,
                name_bn: g.name_bn ?? null,
                name_tl: g.name_tl ?? null,
                name_in: g.name_in ?? null,
                name_ml: g.name_ml ?? null,
                name_te: g.name_te ?? null,
                name_ta: g.name_ta ?? null,
                professions: profs,
              };
            })
            .filter((g) => g.professions.length > 0);

          setGroups(builtGroups);
          setAllProfessions(((profsRes.data || []) as any[]).map(toProfOption));
        } else {
          // Fallback (no sector passed): every active profession, no groups
          const { data } = await supabase
            .from("app_professions")
            .select("id, name_ar, name_en, name_hi, name_ur, name_bn, name_tl, name_in, name_ml, name_te, name_ta, sort_order, is_active, parent_profession_id")
            .eq("is_active", true)
            .order("name_ar", { ascending: true });
          if (cancelled) return;
          setGroups([]);
          setAllProfessions(((data || []) as any[]).map(toProfOption));
        }
      } catch (e) {
        console.log("[CategoryApplicants] catalog error:", e);
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sectorId, lang]);

  /* ---------- Catalog derived maps ---------- */
  const professionById = useMemo(() => {
    const m = new Map<number, ProfOption>();
    allProfessions.forEach((p) => m.set(p.id, p));
    groups.forEach((g) => g.professions.forEach((p) => m.set(p.id, p)));
    return m;
  }, [allProfessions, groups]);

  const childrenMap = useMemo(() => {
    const m = new Map<number, number[]>();
    allProfessions.forEach((p) => {
      if (p.parent_profession_id) {
        const arr = m.get(p.parent_profession_id) || [];
        arr.push(p.id);
        m.set(p.parent_profession_id, arr);
      }
    });
    return m;
  }, [allProfessions]);

  /** Includes child professions (parent_profession_id) of every given id */
  const expandWithChildren = useCallback(
    (ids: number[]) => {
      const out = new Set<number>();
      const stack = [...ids];
      while (stack.length) {
        const id = stack.pop()!;
        if (out.has(id)) continue;
        out.add(id);
        (childrenMap.get(id) || []).forEach((c) => stack.push(c));
      }
      return Array.from(out);
    },
    [childrenMap]
  );

  /** Profession dropdown options: a group's professions, or all sector professions */
  const professionOptionsFor = useCallback(
    (groupId: number | null): ProfOption[] => {
      if (groupId != null) return groups.find((g) => g.id === groupId)?.professions ?? [];
      if (groups.length) {
        const seen = new Set<number>();
        const out: ProfOption[] = [];
        groups.forEach((g) =>
          g.professions.forEach((p) => {
            if (!seen.has(p.id)) {
              seen.add(p.id);
              out.push(p);
            }
          })
        );
        return out;
      }
      return allProfessions.filter((p) => p.parent_profession_id == null);
    },
    [groups, allProfessions]
  );

  /**
   * Server-side profession filter key:
   *  "all"  → no profession filter (whole sector)
   *  "none" → selected group has no professions → empty result
   *  "1,2,3"→ profession_id IN (...)
   */
  const filterKey = useMemo(() => {
    let ids: number[] | null = null;
    if (appliedProfessionId != null) ids = expandWithChildren([appliedProfessionId]);
    else if (appliedGroupId != null) {
      const g = groups.find((x) => x.id === appliedGroupId);
      ids = g ? expandWithChildren(g.professions.map((p) => p.id)) : catalogLoading ? null : [];
    }
    if (ids === null) return "all";
    if (ids.length === 0) return "none";
    return ids.sort((a, b) => a - b).join(",");
  }, [appliedProfessionId, appliedGroupId, groups, catalogLoading, expandWithChildren]);

  /* ---------- Fetch applications with Lightning-fast Pagination ---------- */
  const reqIdRef = useRef(0);

  const fetchApplications = useCallback(
    async (opts?: { silent?: boolean; reset?: boolean }) => {
      const isReset = opts?.reset !== false;
      if (inFlightRef.current && !isReset) return;

      const reqId = ++reqIdRef.current;

      if (isReset) {
        pageRef.current = 0;
        setHasMore(true);
        if (!opts?.silent) setLoading(true);
      } else {
        if (!hasMore || loadingMore) return;
        setLoadingMore(true);
      }

      inFlightRef.current = true;

      try {
        if (filterKey === "none") {
          setItems([]);
          setTotalCount(0);
          setHasMore(false);
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
          inFlightRef.current = false;
          return;
        }

        const page = pageRef.current;
        const from = page * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;

        let query = supabase
          .from("app_applications")
          .select(
            `
            id,
            applicant_user_id,
            full_name,
            ad_title,
            phone,
            nationality_code,
            experience_years,
            apply_case,
            part_time_type,
            applicant_category,
            profession_other_title,
            created_at,
            views_count,
            pin_status,
            pin_expires_at,
            pinned_at,
            profession_id,
            sector_code,
            governorate_id,
            profession:app_professions(id, name_ar, name_en, name_hi, name_ur, name_bn, name_tl, name_in, name_ml, name_te, name_ta)
          `,
            { count: isReset ? "exact" : undefined }
          );

        const nowIso = new Date().toISOString();

        if (isSaudi) {
          query = query
            .eq("mode", "direct_ad")
            .in("status", ALLOWED_APPLICANT_STATUSES as any)
            .eq("payment_status", "paid")
            .or("applicant_category.eq.saudi_citizen,apply_case.eq.saudi");
        } else if (isPartTime) {
          query = query
            .eq("mode", "direct_ad")
            .in("status", ALLOWED_APPLICANT_STATUSES as any)
            .eq("payment_status", "paid")
            .eq("apply_case", "extra");
          if (partTimeShiftFilter !== "all") {
            query = query.eq("part_time_type", partTimeShiftFilter);
          }
        } else if (isInside) {
          query = query
            .eq("mode", "direct_ad")
            .in("status", ALLOWED_APPLICANT_STATUSES as any)
            .eq("payment_status", "paid")
            .eq("apply_case", "inside");
        } else if (isOutside) {
          query = query
            .eq("mode", "direct_ad")
            .in("status", ALLOWED_APPLICANT_STATUSES as any)
            .eq("payment_status", "paid")
            .eq("apply_case", "outside");
        } else if (isGcc) {
          query = query
            .eq("mode", "direct_ad")
            .in("status", ALLOWED_APPLICANT_STATUSES as any)
            .eq("payment_status", "paid")
            .or("applicant_category.eq.gcc_citizen,apply_case.eq.gcc");
        } else {
          // No Nationality
          query = query
            .eq("mode", "direct_ad")
            .in("status", ALLOWED_APPLICANT_STATUSES as any)
            .eq("payment_status", "paid")
            .or("applicant_category.eq.no_nationality,apply_case.eq.no_nationality");
        }

        query = query.or(`expires_at.is.null,expires_at.gt.${nowIso}`);

        if (marketCode) query = query.eq("market_code", marketCode);
        if (sectorId) query = query.eq("sector_code", sectorId);
        if (governorateFilter !== "all") query = query.eq("governorate_id", governorateFilter);
        if (filterKey !== "all") query = query.in("profession_id", filterKey.split(",").map(Number));

        if (showSearchBox && debouncedKeyword) {
          const cleanK = debouncedKeyword.replace(/[%_,]/g, "").trim();
          if (cleanK) {
            query = query.or(
              `full_name.ilike.%${cleanK}%,ad_title.ilike.%${cleanK}%,profession_other_title.ilike.%${cleanK}%`
            );
          }
        }

        query = query.order("created_at", { ascending: false }).range(from, to);

        const { data, count, error } = await query;
        if (reqId !== reqIdRef.current) return;
        if (error) throw error;

        const rows = (data || []) as any[];
        const nextHasMore = rows.length === PAGE_SIZE;
        setHasMore(nextHasMore);
        pageRef.current = page + 1;

        if (isReset && count != null) {
          setTotalCount(count);
        }

        // 1. Map items
        const mapped: AdItem[] = rows.map((r) => {
          const prof = Array.isArray(r.profession) ? r.profession[0] : r.profession;
          const localizedProf = getLocalizedProfessionName(prof, lang);
          const profName =
            localizedProf ||
            r.profession_other_title ||
            r.ad_title ||
            (isRTL ? "غير محدد" : "Unspecified");

          const natCode = (r.nationality_code || "").trim().toUpperCase();
          const nationalityLabel = isInside || isPartTime
            ? formatCountry(natCode, isRTL) || (isRTL ? "مقيم" : "Resident")
            : isOutside
            ? formatCountry(natCode, isRTL) || (isRTL ? "من الخارج" : "Overseas")
            : isSaudi
            ? isRTL ? "مواطن سعودي" : "Saudi Citizen"
            : isGcc
            ? isRTL ? "مواطن خليجي" : "GCC Citizen"
            : isRTL ? "غير محددي الجنسية" : "No Nationality";

          return {
            id: r.id,
            applicantUserId: r.applicant_user_id,
            fullName: r.full_name || (isRTL ? "متقدم" : "Applicant"),
            adTitle: r.ad_title || profName,
            role: profName,
            phone: r.phone,
            nationalityCode: natCode,
            nationalityLabel,
            experienceYearsRaw: r.experience_years ? String(r.experience_years) : "",
            img: AVATAR_CACHE.get(r.id) || null,
            applyCase: r.apply_case,
            partTimeType: r.part_time_type,
            createdAt: r.created_at,
            viewsCount: Number(r.views_count || 0),
            pinStatus: r.pin_status,
            pinExpiresAt: r.pin_expires_at,
            pinnedAt: r.pinned_at,
            governorateId: r.governorate_id,
            sectorCode: r.sector_code,
          };
        });

        if (isReset) {
          setItems(sortPinnedFirst(mapped));
        } else {
          setItems((prev) => [...prev, ...mapped]);
        }

        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);

        // 2. Fetch missing avatars for this page's rows only (<= 24 items = 1 fast query!)
        const uncachedIds = rows.filter((r) => !AVATAR_CACHE.has(r.id)).map((r) => r.id);
        if (uncachedIds.length > 0) {
          fetchAvatarsForApplications(uncachedIds).then((newAvatars) => {
            if (newAvatars.size > 0 && reqId === reqIdRef.current) {
              setItems((prev) =>
                prev.map((item) => {
                  const updatedImg = newAvatars.get(item.id);
                  if (updatedImg && item.img !== updatedImg) {
                    return { ...item, img: updatedImg };
                  }
                  return item;
                })
              );
            }
          });
        }
      } catch (e) {
        console.log("[CategoryApplicants] fetch error:", e);
      } finally {
        inFlightRef.current = false;
        if (reqId === reqIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [filterKey, isSaudi, isPartTime, isInside, isOutside, partTimeShiftFilter, isGcc, isRTL, lang, marketCode, sectorId, governorateFilter, showSearchBox, debouncedKeyword]
  );

  useEffect(() => {
    fetchApplications({ reset: true });
  }, [fetchApplications]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchApplications({ silent: true, reset: true });
  };

  const handleStartChat = async (item: AdItem) => {
    if (!user) {
      router.push("/auth/login" as any);
      return;
    }
    if (!item.applicantUserId) {
      router.push("/chats" as any);
      return;
    }

    try {
      // Find or create chat room between authenticated company & job seeker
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
  };

  /* ---------- Client-side keyword + governorate ---------- */
  const filteredItems = useMemo(() => {
    let result = items;
    if (showSearchBox && debouncedKeyword) {
      result = result.filter(
        (i) =>
          i.role.toLowerCase().includes(debouncedKeyword) ||
          i.adTitle.toLowerCase().includes(debouncedKeyword) ||
          i.fullName.toLowerCase().includes(debouncedKeyword)
      );
    }
    if (governorateFilter !== "all") {
      result = result.filter((i) => i.governorateId === governorateFilter);
    }
    return result;
  }, [items, showSearchBox, debouncedKeyword, governorateFilter]);

  /* ---------- Group pills + profession picker handlers ---------- */

  /**
   * Active pill key. Mirrors the replica rule (companies/sectors/[sector].tsx → currentActiveKey):
   * if the applied group isn't among the loaded pills, the first pill ("ALL") is the active one.
   */
  const activePillKey = useMemo(
    () => (appliedGroupId != null && groups.some((g) => g.id === appliedGroupId) ? String(appliedGroupId) : ALL_KEY),
    [appliedGroupId, groups]
  );
  const activeGroupId = activePillKey === ALL_KEY ? null : Number(activePillKey);

  // Keep the applied group in sync with the visible pills (unknown/stale group → back to "ALL")
  useEffect(() => {
    if (catalogLoading) return;
    if (appliedGroupId != null && !groups.some((g) => g.id === appliedGroupId)) {
      setAppliedGroupId(null);
    }
  }, [catalogLoading, groups, appliedGroupId]);

  /** "ALL" pill first, then every group (only groups that own professions are kept by the catalog fetch) */
  const groupPills = useMemo(
    () => [
      { key: ALL_KEY, label: isRTL ? "الكل" : "All" },
      ...groups.map((g) => ({ key: String(g.id), label: pickName(g) })),
    ],
    [groups, isRTL, pickName]
  );

  const scrollToPill = useCallback((key: string, animated = true) => {
    const layout = pillLayouts.current[key];
    if (layout && pillsScrollRef.current) {
      const scrollX = layout.x - width / 2 + layout.width / 2;
      pillsScrollRef.current.scrollTo({ x: Math.max(0, scrollX), animated });
    }
  }, []);

  const onSelectGroupPill = useCallback(
    (key: string) => {
      setAppliedGroupId(key === ALL_KEY ? null : Number(key));
      // Switching group always resets the profession filter back to "All professions"
      setAppliedProfessionId(null);
      scrollToPill(key, true);
    },
    [scrollToPill]
  );

  const openProfessionPicker = () => {
    setProfessionSearch("");
    setShowProfessionPicker(true);
  };

  const closeProfessionPicker = () => setShowProfessionPicker(false);

  const onSelectProfession = (key: string) => {
    setAppliedProfessionId(key === ALL_KEY ? null : Number(key));
    setShowProfessionPicker(false);
  };

  const clearAllFilters = () => {
    setAppliedGroupId(null);
    setAppliedProfessionId(null);
    scrollToPill(ALL_KEY, true);
  };

  /* ---------- Labels ---------- */
  const groupLabel = useCallback(
    (id: number | null) => {
      if (id == null) return null;
      const g = groups.find((x) => x.id === id);
      return g ? pickName(g) : null;
    },
    [groups, pickName]
  );

  const professionLabel = useCallback(
    (id: number | null) => {
      if (id == null) return null;
      const p = professionById.get(id);
      return p ? pickName(p) : null;
    },
    [professionById, pickName]
  );

  /** Profession dropdown options — scoped to the active pill ("ALL" → every profession in the sector) */
  const professionPickerOptions: DropdownOption[] = useMemo(
    () => [
      {
        key: ALL_KEY,
        label: activeGroupId != null
          ? (isRTL ? "كل مهن هذه المجموعة" : "All professions in this group")
          : (isRTL ? "كل المهن" : "All professions"),
      },
      ...professionOptionsFor(activeGroupId).map((p) => ({ key: String(p.id), label: pickName(p) })),
    ],
    [activeGroupId, isRTL, pickName, professionOptionsFor]
  );

  const shownProfessionOptions = useMemo(() => {
    const s = professionSearch.trim().toLowerCase();
    if (!s) return professionPickerOptions;
    return professionPickerOptions.filter((o) => o.key === ALL_KEY || o.label.toLowerCase().includes(s));
  }, [professionSearch, professionPickerOptions]);

  const selectedProfessionKey = appliedProfessionId != null ? String(appliedProfessionId) : ALL_KEY;

  const professionButtonLabel =
    appliedProfessionId != null
      ? professionLabel(appliedProfessionId) || (isRTL ? "مهنة" : "Profession")
      : professionPickerOptions[0].label;

  const activeFilterCount = (appliedGroupId != null ? 1 : 0) + (appliedProfessionId != null ? 1 : 0);

  const countryName = isRTL ? (activeCountry?.name_ar || "الكويت") : (activeCountry?.name_en || "Kuwait");

  const headerTitle = isPartTime
    ? isRTL ? "طلبات الدوام الجزئي" : "Part-Time Applications"
    : isSaudi
    ? isRTL ? "طلبات الكوادر السعودية" : "Saudi Citizens Applications"
    : isGcc
    ? isRTL ? "طلبات مواطني دول مجلس التعاون" : "GCC Citizens Applications"
    : isNoNationality
    ? isRTL ? "طلبات غير محددي الجنسية" : "No Nationality Applications"
    : isOutside
    ? isRTL
      ? `عرض المتقدمين من خارج ${countryName}`
      : `Applicants from outside ${countryName}`
    : isRTL
    ? `عرض المتقدمين من داخل ${countryName}`
    : `Applicants inside ${countryName}`;

  const allGovernoratesLabel = isRTL
    ? (marketCode === "AE" ? "كل الإمارات" : marketCode === "SA" ? "كل المناطق" : "كل المحافظات")
    : (marketCode === "AE" ? "All Emirates" : marketCode === "SA" ? "All Regions" : "All Governorates");

  /* ========================= RENDER ========================= */

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      {/* Header */}
      <LinearGradient colors={[GRAD_HEADER_T, GRAD_HEADER_B]} style={[styles.header, { paddingTop: insets.top + 2 }]}>
        <View style={[styles.headerRow, rowDir]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
            <Feather name="arrow-left" size={16} color="#FFFFFF" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
        </View>

        <View style={styles.headerTextStackWrap}>
          <Text style={styles.headerTitleText} numberOfLines={1}>
            {headerTitle}
          </Text>
          {!!sectorName && (
            <Text style={styles.headerSubtitleText} numberOfLines={1}>
              {sectorName}
            </Text>
          )}
        </View>
      </LinearGradient>

      {banners.length > 0 && (
        <View style={styles.bannerWrap}>
          <ImageBannerCarousel banners={banners} aspectRatio={2.5} />
        </View>
      )}

      {/* ========== Group-Profession Horizontal Pills ("ALL" first & selected by default) ========== */}
      {!catalogLoading && groups.length > 0 && (
        <View style={styles.pillsSectionWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            ref={pillsScrollRef}
            // Force LTR regardless of app language - native RTL is disabled in _layout.tsx
            style={{ direction: "ltr" }}
            contentContainerStyle={[styles.pillsContainer, { flexDirection: "row" }]}
          >
            {groupPills.map((pill) => {
              const isActive = activePillKey === pill.key;
              return (
                <TouchableOpacity
                  key={pill.key}
                  onLayout={(e) => {
                    pillLayouts.current[pill.key] = {
                      x: e.nativeEvent.layout.x,
                      width: e.nativeEvent.layout.width,
                    };
                    // A pre-selected (deep-linked) pill is brought into view on first render
                    if (isActive && !didInitialPillScroll.current) {
                      didInitialPillScroll.current = true;
                      if (pill.key !== ALL_KEY) requestAnimationFrame(() => scrollToPill(pill.key, false));
                    }
                  }}
                  onPress={() => onSelectGroupPill(pill.key)}
                  activeOpacity={0.8}
                  style={[styles.pillItem, isActive ? styles.pillActive : styles.pillInactive]}
                  testID={`category-applicants-group-pill-${pill.key}`}
                >
                  <Text style={[styles.pillText, isActive ? styles.pillTextActive : styles.pillTextInactive]}>
                    {pill.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Filters bar (between the group pills and the ads grid) */}
      <View style={styles.filterContainer}>
        <View style={[styles.filterTopRow, rowDir]}>
          <TouchableOpacity
            style={[styles.profBtn, appliedProfessionId != null && styles.profBtnActive, rowDir]}
            onPress={openProfessionPicker}
            activeOpacity={0.85}
            disabled={catalogLoading}
            testID="category-applicants-profession-btn"
          >
            <Feather name="briefcase" size={14} color={ORANGE} />
            <Text style={[styles.profBtnTxt, txtAlign]} numberOfLines={1}>
              {professionButtonLabel}
            </Text>
            {appliedProfessionId != null ? (
              <TouchableOpacity onPress={() => setAppliedProfessionId(null)} hitSlop={8}>
                <Feather name="x-circle" size={14} color="#ef4444" />
              </TouchableOpacity>
            ) : catalogLoading ? (
              <ActivityIndicator size="small" color={ORANGE} />
            ) : (
              <Feather name="chevron-down" size={14} color="#6b7280" />
            )}
          </TouchableOpacity>

          {isPartTime && (
            <TouchableOpacity
              style={[styles.shiftBtn, rowDir]}
              activeOpacity={0.85}
              onPress={() => {
                setPartTimeShiftFilter((prev) =>
                  prev === "all" ? "morning" : prev === "morning" ? "evening" : "all"
                );
              }}
            >
              <Feather
                name={partTimeShiftFilter === "morning" ? "sun" : partTimeShiftFilter === "evening" ? "moon" : "clock"}
                size={13}
                color={ORANGE}
              />
              <Text style={styles.shiftBtnTxt}>
                {partTimeShiftFilter === "all"
                  ? (isRTL ? "الدوام: الكل" : "Shift: All")
                  : partTimeShiftFilter === "morning"
                  ? (isRTL ? "الدوام: صباحي" : "Shift: Morning")
                  : (isRTL ? "الدوام: مسائي" : "Shift: Evening")}
              </Text>
            </TouchableOpacity>
          )}

          {!isOutside && governoratesList.length > 0 && (
            <TouchableOpacity
              style={[styles.govBtn, rowDir]}
              onPress={() => setShowGovernorateModal(true)}
              activeOpacity={0.85}
            >
              <Feather name="map-pin" size={14} color={ORANGE} />
              <Text style={[styles.govBtnTxt, txtAlign]} numberOfLines={1}>
                {governorateFilter === "all"
                  ? allGovernoratesLabel
                  : (isRTL
                      ? governoratesList.find((g) => g.id === governorateFilter)?.name_ar
                      : governoratesList.find((g) => g.id === governorateFilter)?.name_en) || ""}
              </Text>
              {governorateFilter !== "all" ? (
                <TouchableOpacity onPress={() => setGovernorateFilter("all")} hitSlop={8}>
                  <Feather name="x-circle" size={14} color="#ef4444" />
                </TouchableOpacity>
              ) : (
                <Feather name="chevron-down" size={14} color="#6b7280" />
              )}
            </TouchableOpacity>
          )}
        </View>

        {showSearchBox && (
          <View style={[styles.searchBox, rowDir]}>
            <Feather name="search" size={15} color="#9ca3af" />
            <TextInput
              value={keyword}
              onChangeText={setKeyword}
              placeholder={isRTL ? "ابحث بالاسم أو المهنة..." : "Search by name or profession..."}
              placeholderTextColor="#9ca3af"
              style={[styles.searchInput, txtAlign]}
            />
            {!!keyword && (
              <TouchableOpacity onPress={() => setKeyword("")} hitSlop={8}>
                <Feather name="x" size={15} color="#9ca3af" />
              </TouchableOpacity>
            )}
          </View>
        )}

        {!loading && (
          <Text style={[styles.resultsCount, txtAlign]}>
            {isRTL
              ? `${totalCount != null && filteredItems.length === items.length ? totalCount : filteredItems.length} طلب`
              : `${totalCount != null && filteredItems.length === items.length ? totalCount : filteredItems.length} application${(totalCount ?? filteredItems.length) === 1 ? "" : "s"}`}
          </Text>
        )}
      </View>

      {/* Applicant Cards Grid */}
      {loading ? (
        <View style={styles.centerWrap}>
          <ActivityIndicator size="large" color={ORANGE} />
          <Text style={{ marginTop: 10, color: "#6b7280" }}>{isRTL ? "جاري تحميل الطلبات..." : "Loading applications..."}</Text>
        </View>
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id}
          numColumns={3}
          contentContainerStyle={styles.listContent}
          columnWrapperStyle={{ gap: GAP, marginBottom: GAP }}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onEndReached={() => {
            if (!loading && !loadingMore && hasMore) {
              fetchApplications({ reset: false });
            }
          }}
          onEndReachedThreshold={0.5}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={5}
          removeClippedSubviews={Platform.OS === "android"}
          ListFooterComponent={
            loadingMore ? (
              <View style={{ paddingVertical: 16, alignItems: "center", justifyContent: "center" }}>
                <ActivityIndicator size="small" color={ORANGE} />
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.centerWrap}>
              <Feather name="inbox" size={48} color="#d1d5db" />
              <Text style={{ marginTop: 12, fontSize: 15, color: "#6b7280", fontWeight: "600", textAlign: "center" }}>
                {activeFilterCount > 0 || debouncedKeyword || governorateFilter !== "all"
                  ? (isRTL ? "لا توجد طلبات مطابقة للتصفية" : "No applications match your filters")
                  : (isRTL ? "لا توجد طلبات متاحة حالياً" : "No applications found")}
              </Text>
              {activeFilterCount > 0 && (
                <TouchableOpacity onPress={clearAllFilters} style={styles.emptyClearBtn}>
                  <Text style={styles.emptyClearTxt}>{isRTL ? "عرض كل طلبات القطاع" : "Show all sector applications"}</Text>
                </TouchableOpacity>
              )}
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.9}
              onPress={() => {
                // زيادة فورية للمشاهدات في الواجهة بدون انتظار إعادة تحميل
                setItems((prev) =>
                  prev.map((x) => (x.id === item.id ? { ...x, viewsCount: (x.viewsCount || 0) + 1 } : x))
                );
                router.push({
                  pathname: "/companies/sectors/[sector]/ad-details",
                  params: {
                    sector: item.sectorCode || sectorId || "general",
                    applicationId: item.id,
                    fullName: item.fullName,
                    role: item.role,
                    nationality: item.nationalityLabel,
                    img: item.img || "",
                    caseType: item.applyCase || (isPartTime ? "extra" : "inside"),
                  },
                } as any);
              }}
            >
              <PinBadge isPinned={isPinnedActive(item)} isRTL={isRTL} compact overlay />

              <ApplicantCardAvatar
                imgUrl={item.img}
                fallbackUrl={FALLBACK_AVATAR}
                id={item.id}
              />

              <View style={styles.cardContent}>
                <Text style={[styles.roleTxt, txtAlign]} numberOfLines={1}>
                  {item.role}
                </Text>

                <Text style={[styles.nameTxt, txtAlign]} numberOfLines={1}>
                  {item.fullName}
                </Text>

                <Text style={[styles.metaTxt, txtAlign]} numberOfLines={1}>
                  {item.nationalityLabel}
                </Text>

                <View style={[styles.viewsRow, { justifyContent: isRTL ? "flex-end" : "flex-start" }]}>
                  <Feather name="eye" size={10} color="#6b7280" />
                  <Text style={styles.viewsTxt}>{item.viewsCount}</Text>
                </View>

                {isPartTime && !!item.partTimeType && (
                  <View
                    style={[
                      styles.shiftCardBadge,
                      rowDir,
                      item.partTimeType === "morning" ? styles.shiftMorning : styles.shiftEvening,
                    ]}
                  >
                    <Feather
                      name={item.partTimeType === "morning" ? "sun" : "moon"}
                      size={9}
                      color={item.partTimeType === "morning" ? "#92400E" : "#3730A3"}
                    />
                    <Text
                      style={[
                        styles.shiftCardBadgeTxt,
                        { color: item.partTimeType === "morning" ? "#92400E" : "#3730A3" },
                      ]}
                    >
                      {item.partTimeType === "morning" ? (isRTL ? "صباحي" : "Morning") : (isRTL ? "مسائي" : "Evening")}
                    </Text>
                  </View>
                )}

                {item.experienceYearsRaw ? (
                  <View style={styles.expBadge}>
                    <Text style={styles.expBadgeTxt}>
                      {isRTL ? `${item.experienceYearsRaw} سنوات خبرة` : `${item.experienceYearsRaw} yrs exp.`}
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
          )}
        />
      )}

      {/* ========== Profession Dropdown Picker (scoped to the active group pill) ========== */}
      <Modal
        visible={showProfessionPicker}
        animationType="slide"
        transparent
        onRequestClose={closeProfessionPicker}
      >
        <View style={styles.modalBg}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={closeProfessionPicker} />
          <View style={[styles.modalContent, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.sheetHandle} />

            <View style={[styles.modalHeader, rowDir]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, txtAlign]}>{isRTL ? "تصفية حسب المهنة" : "Filter by profession"}</Text>
                <Text style={[styles.modalSubtitle, txtAlign]} numberOfLines={1}>
                  {activeGroupId != null
                    ? groupLabel(activeGroupId)
                    : sectorName
                    ? (isRTL ? `قطاع: ${sectorName}` : `Sector: ${sectorName}`)
                    : (isRTL ? "كل المجموعات" : "All groups")}
                </Text>
              </View>
              <TouchableOpacity onPress={closeProfessionPicker} style={styles.modalCloseBtn}>
                <Feather name="x" size={18} color="#374151" />
              </TouchableOpacity>
            </View>

            {professionPickerOptions.length > 8 && (
              <View style={[styles.ddSearch, rowDir]}>
                <Feather name="search" size={14} color="#9ca3af" />
                <TextInput
                  value={professionSearch}
                  onChangeText={setProfessionSearch}
                  placeholder={isRTL ? "ابحث عن مهنة..." : "Search professions..."}
                  placeholderTextColor="#9ca3af"
                  style={[styles.ddSearchInput, txtAlign]}
                />
              </View>
            )}

            <FlatList
              data={shownProfessionOptions}
              keyExtractor={(o) => o.key}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <Text style={[styles.ddEmpty, txtAlign]}>{isRTL ? "لا توجد مهن مطابقة" : "No matching professions"}</Text>
              }
              renderItem={({ item: o }) => {
                const active = o.key === selectedProfessionKey;
                return (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    style={[styles.ddOption, active && styles.ddOptionActive, rowDir]}
                    onPress={() => onSelectProfession(o.key)}
                  >
                    <Text style={[styles.ddOptionTxt, active && styles.ddOptionTxtActive, txtAlign]} numberOfLines={2}>
                      {o.label}
                    </Text>
                    {active && <Feather name="check" size={16} color={ORANGE} />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>

      {/* Governorate Filter Modal */}
      <Modal
        visible={showGovernorateModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowGovernorateModal(false)}
      >
        <View style={styles.modalBg}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setShowGovernorateModal(false)} />
          <View style={[styles.modalContent, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.sheetHandle} />
            <View style={[styles.modalHeader, rowDir]}>
              <Text style={[styles.modalTitle, { flex: 1 }, txtAlign]}>
                {isRTL
                  ? (marketCode === "AE" ? "تصفية حسب الإمارة" : marketCode === "SA" ? "تصفية حسب المنطقة" : "تصفية حسب المحافظة")
                  : (marketCode === "AE" ? "Filter by Emirate" : marketCode === "SA" ? "Filter by Region" : "Filter by Governorate")}
              </Text>
              <TouchableOpacity onPress={() => setShowGovernorateModal(false)} style={styles.modalCloseBtn}>
                <Feather name="x" size={18} color="#374151" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={[{ id: "all" as any, name_ar: allGovernoratesLabel, name_en: allGovernoratesLabel }, ...governoratesList]}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.govItem, rowDir]}
                  onPress={() => {
                    setGovernorateFilter(item.id);
                    setShowGovernorateModal(false);
                  }}
                >
                  <Text style={[styles.govItemTxt, txtAlign, { color: governorateFilter === item.id ? ORANGE : "#374151" }]}>
                    {isRTL ? item.name_ar : item.name_en}
                  </Text>
                  {governorateFilter === item.id && <Feather name="check" size={18} color={ORANGE} />}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ========================= STYLES ========================= */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },

  // Header
  header: { paddingHorizontal: 14, paddingBottom: 4 },
  headerRow: { alignItems: "center", marginBottom: 1 },
  backBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.25)", alignItems: "center", justifyContent: "center" },
  headerTextStackWrap: { alignItems: "center", justifyContent: "center", marginTop: 1 },
  headerTitleText: { fontSize: 12.5, fontWeight: "800", color: "#FFFFFF", textAlign: "center" },
  headerSubtitleText: { fontSize: 10.5, fontWeight: "700", color: "#7C2D12", textAlign: "center", marginTop: 1 },
  bannerWrap: { marginHorizontal: 0, marginTop: 0, marginBottom: 8 },

  // Group-profession pills (replicated from companies/sectors/select.tsx & companies/sectors/[sector].tsx)
  pillsSectionWrap: { paddingTop: 2, paddingBottom: 4 },
  pillsContainer: { paddingHorizontal: H_PADDING, gap: 8 },
  pillItem: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 999, justifyContent: "center", alignItems: "center" },
  pillActive: { backgroundColor: ORANGE },
  pillInactive: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E5E7EB" },
  pillText: { fontSize: 13, fontFamily: "Cairo-SemiBold" },
  pillTextActive: { color: "#FFFFFF" },
  pillTextInactive: { color: "#4B5563" },

  // Filters bar
  filterContainer: { paddingHorizontal: 12, marginTop: 4, marginBottom: 8, gap: 8 },
  filterTopRow: { gap: 8, alignItems: "center" },
  profBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: ORANGE,
    paddingHorizontal: 10,
    alignItems: "center",
    gap: 6,
  },
  profBtnActive: { backgroundColor: "#FFF7ED" },
  profBtnTxt: { flex: 1, fontSize: 12.5, fontWeight: "700", color: "#374151" },
  shiftBtn: {
    height: 40,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: ORANGE,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  shiftBtnTxt: { fontSize: 12, fontWeight: "800", color: ORANGE },
  govBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: ORANGE,
    paddingHorizontal: 10,
    alignItems: "center",
    gap: 6,
  },
  govBtnTxt: { flex: 1, fontSize: 12.5, fontWeight: "700", color: "#374151" },
  searchBox: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
    alignItems: "center",
    gap: 6,
  },
  searchInput: { flex: 1, fontSize: 13, color: "#1F2937" },
  resultsCount: { fontSize: 11.5, fontWeight: "700", color: "#6B7280" },

  // Grid
  listContent: { paddingHorizontal: H_PADDING, paddingBottom: 30 },
  centerWrap: { flex: 1, justifyContent: "center", alignItems: "center", paddingVertical: 60, paddingHorizontal: 20 },
  emptyClearBtn: { marginTop: 14, backgroundColor: ORANGE, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 },
  emptyClearTxt: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
  card: { width: CARD_W, backgroundColor: "#FFFFFF", borderRadius: 10, borderWidth: 1, borderColor: "#F1F1F2", overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  avatarWrap: { height: CARD_IMAGE_H, width: "100%", backgroundColor: "#F3F4F6" },
  avatar: { width: "100%", height: "100%", resizeMode: "cover" },
  cardContent: { padding: 6 },
  roleTxt: { fontSize: 11, fontWeight: "800", color: "#1F2937", lineHeight: 14 },
  nameTxt: { fontSize: 10, fontWeight: "600", color: "#4B5563", marginTop: 2, lineHeight: 13 },
  metaTxt: { fontSize: 9, color: "#6B7280", marginTop: 1 },
  viewsRow: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 3 },
  viewsTxt: { fontSize: 9, color: "#6B7280" },
  shiftCardBadge: {
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
    marginTop: 4,
    alignSelf: "flex-start",
    alignItems: "center",
    gap: 3,
  },
  shiftMorning: { backgroundColor: "#FEF3C7" },
  shiftEvening: { backgroundColor: "#EEF2FF" },
  shiftCardBadgeTxt: { fontSize: 8.5, fontWeight: "800" },
  expBadge: { backgroundColor: "#FFF4E6", borderRadius: 4, paddingHorizontal: 4, paddingVertical: 2, marginTop: 4, alignSelf: "flex-start" },
  expBadgeTxt: { fontSize: 8.5, fontWeight: "700", color: ORANGE },
  actionsRow: { flexDirection: "row", justifyContent: "space-around", marginTop: 6, paddingTop: 4, borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  actionIconBtn: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#F3F4F6", alignItems: "center", justifyContent: "center" },
  chatBtn: { backgroundColor: "#FFF4E6" },

  // Modals (bottom sheets)
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: "85%", paddingHorizontal: 16, paddingTop: 8 },
  sheetHandle: { alignSelf: "center", width: 42, height: 4, borderRadius: 2, backgroundColor: "#E5E7EB", marginBottom: 10 },
  modalHeader: { justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 10 },
  modalTitle: { fontSize: 16, fontWeight: "800", color: "#1F2937" },
  modalSubtitle: { fontSize: 12, fontWeight: "600", color: "#6B7280", marginTop: 2 },
  modalCloseBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#F3F4F6", alignItems: "center", justifyContent: "center" },

  // Profession picker list
  ddSearch: { alignItems: "center", gap: 6, marginBottom: 8, paddingHorizontal: 10, height: 38, borderRadius: 10, backgroundColor: "#F3F4F6" },
  ddSearchInput: { flex: 1, fontSize: 13, color: "#1F2937", paddingVertical: 0 },
  ddOption: { alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 12, gap: 8, borderRadius: 10 },
  ddOptionActive: { backgroundColor: "#FFF7ED" },
  ddOptionTxt: { flex: 1, fontSize: 13.5, fontWeight: "600", color: "#374151" },
  ddOptionTxtActive: { color: ORANGE, fontWeight: "800" },
  ddEmpty: { padding: 14, fontSize: 13, color: "#6B7280" },

  // Governorate list
  govItem: { justifyContent: "space-between", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  govItemTxt: { fontSize: 15, fontWeight: "600", flex: 1 },
});
