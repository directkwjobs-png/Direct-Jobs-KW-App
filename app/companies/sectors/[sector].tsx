// app/companies/sectors/[sector].tsx

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TextInput,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  ActivityIndicator,
  I18nManager,
  Pressable,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  useT,
  useI18n,
  getLocalizedProfessionLabel,
  getLocalizedGroupName,
  getLocalizedSectorLabel,
  getLocalizedSectorBannerUrl,
  APP_SECTORS_SELECT_FIELDS,
} from "@/i18n/I18nProvider";
import { readCompanyProfessionsCache } from "@/src/lib/catalogPrefetch";
import { supabase } from "@/src/lib/supabase";
import { useGlobalCatalogFilter } from "@/contexts/GlobalCatalogFilterContext";
import { useSmartFilterOverlay } from "@/contexts/SmartFilterOverlayContext";
import SmartFilterHeaderButton from "@/src/components/SmartFilterHeaderButton";
import { useAuth } from "@/contexts/AuthContext";
import { isOtherProfession } from "@/constants/types";

/* ========================= CONFIG & DIMENSIONS ========================= */

const { width } = Dimensions.get("window");
const H_PADDING = 16;
const CARD_GAP = 10;
const CARD_WIDTH = width - H_PADDING * 2;

const ORANGE = "#FF5B00";
const ORANGE_LIGHT = "#FFF5EE";

/* ========================= TYPES ========================= */

type Profession = {
  id: string;
  dbId?: number;
  parent_profession_id?: number | null;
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
  name_key?: string | null;
  imageUri?: string | null;
  childrenCount?: number;
};

type SectionBlock = {
  group_id?: number | null;
  title_ar?: string | null;
  title_en?: string | null;
  title_hi?: string | null;
  title_ur?: string | null;
  title_bn?: string | null;
  title_tl?: string | null;
  title_in?: string | null;
  title_ml?: string | null;
  title_te?: string | null;
  title_ta?: string | null;
  data: Profession[];
};

type RowItem = { left: Profession; right?: Profession };
type RowSection = {
  navKey: string;
  group_id?: number | null;
  title_ar?: string | null;
  title_en?: string | null;
  title_hi?: string | null;
  title_ur?: string | null;
  title_bn?: string | null;
  title_tl?: string | null;
  title_in?: string | null;
  title_ml?: string | null;
  title_te?: string | null;
  title_ta?: string | null;
  data: RowItem[];
};

type DbSectorRow = {
  code: string;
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
  is_active: boolean;
  image_url?: string | null;
  image_bucket?: string | null;
  image_path?: string | null;
  image_url_ar?: string | null;
  image_bucket_ar?: string | null;
  image_path_ar?: string | null;
  image_url_en?: string | null;
  image_bucket_en?: string | null;
  image_path_en?: string | null;
  image_url_hi?: string | null;
  image_bucket_hi?: string | null;
  image_path_hi?: string | null;
  image_url_ur?: string | null;
  image_bucket_ur?: string | null;
  image_path_ur?: string | null;
  image_url_bn?: string | null;
  image_bucket_bn?: string | null;
  image_path_bn?: string | null;
  image_url_tl?: string | null;
  image_bucket_tl?: string | null;
  image_path_tl?: string | null;
  image_url_in?: string | null;
  image_bucket_in?: string | null;
  image_path_in?: string | null;
  image_url_ml?: string | null;
  image_bucket_ml?: string | null;
  image_path_ml?: string | null;
  image_url_te?: string | null;
  image_bucket_te?: string | null;
  image_path_te?: string | null;
  image_url_ta?: string | null;
  image_bucket_ta?: string | null;
  image_path_ta?: string | null;
};

type DbProfession = {
  id: number;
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
  sort_order: number;
  is_active: boolean;
  sector_code: string;
  parent_profession_id?: number | null;
  image_url?: string | null;
  image_bucket?: string | null;
  image_path?: string | null;
};

type DbGroupRow = {
  id: number;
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
  sort_order: number;
  app_group_professions?: {
    sort_order: number;
    profession: DbProfession | DbProfession[] | null;
  }[];
};

/* ========================= HELPERS ========================= */

function useSinglePress(delay = 420) {
  const lock = useRef(false);
  return useCallback(
    (fn: () => void) => {
      if (lock.current) return;
      lock.current = true;
      try {
        fn();
      } finally {
        setTimeout(() => (lock.current = false), delay);
      }
    },
    [delay]
  );
}

function buildPublicUrl(image_url?: string | null, image_bucket?: string | null, image_path?: string | null): string {
  const direct = (typeof image_url === "string" ? image_url : "")?.trim();
  if (direct && direct.startsWith("http")) return direct;

  const bucket = (typeof image_bucket === "string" ? image_bucket : "")?.trim();
  const path = (typeof image_path === "string" ? image_path : "")?.trim();

  if (bucket && path) {
    const pub = supabase.storage.from(bucket).getPublicUrl(path);
    return pub?.data?.publicUrl || "";
  }
  return "";
}

function toRows(arr: Profession[]): RowItem[] {
  const rows: RowItem[] = [];
  for (let i = 0; i < arr.length; i += 2) rows.push({ left: arr[i], right: arr[i + 1] });
  return rows;
}

function slugifyNavPiece(v?: string | null) {
  return String(v || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_\-\u0600-\u06FF]/g, "")
    .slice(0, 80);
}

/* ========================= PROFESSION NAV CARD COMPONENT ========================= */

interface ProfessionNavCardProps {
  item: Profession;
  onPress: (p: Profession) => void;
  isRTL: boolean;
  title: string;
}

const ProfessionNavCard: React.FC<ProfessionNavCardProps> = React.memo(({ item, onPress, isRTL, title }) => {
  return (
    <Pressable
      onPress={() => onPress(item)}
      style={({ pressed }) => [
        styles.cardContainer,
        isRTL ? styles.cardContainerRTL : styles.cardContainerLTR,
        pressed && styles.cardPressed,
      ]}
    >
      {({ pressed }) => (
        <View style={styles.cardInner}>
          {pressed && (
            <LinearGradient
              colors={["#FF7A00", "#FF4500"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          )}

          <View style={[styles.cardContentRow, { flexDirection: isRTL ? "row" : "row-reverse" }]}>
            <Feather
              name={isRTL ? "chevron-left" : "chevron-right"}
              size={18}
              color={pressed ? "#FFFFFF" : "#9CA3AF"}
            />
            <Text
              style={[styles.cardTitleText, { textAlign: isRTL ? "right" : "left" }, pressed && styles.cardTitlePressed]}
              numberOfLines={1}
            >
              {title}
            </Text>
          </View>
        </View>
      )}
    </Pressable>
  );
});

/* ========================= MAIN SCREEN ========================= */

export default function CompanySectorProfessionsScreen() {
  const router = useRouter();
  const single = useSinglePress();
  const t = useT();
  const { dir, lang } = useI18n();
  const isRTL = dir === "rtl";
  const { user } = useAuth();

  const params = useLocalSearchParams<{
    sector?: string;
    parentProfessionId?: string;
    parentProfessionName?: string;
    caseType?: string;
    mode?: string;
  }>();

  const sectorId = params.sector || null;
  const parentIdNum = params.parentProfessionId ? Number(params.parentProfessionId) : null;
  const isChildMode = !!(parentIdNum && Number.isFinite(parentIdNum));

  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [sectionsRaw, setSectionsRaw] = useState<SectionBlock[]>([]);
  const [sectorName, setSectorName] = useState<string>("");
  const [sectorBannerUrl, setSectorBannerUrl] = useState<string | null>(null);
  const [sectorExists, setSectorExists] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);

  const [childSections, setChildSections] = useState<SectionBlock[] | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const [activeNavKey, setActiveNavKey] = useState<string | null>(null);

  const pillsScrollRef = useRef<ScrollView>(null);
  const pillLayouts = useRef<Record<string, { x: number; width: number }>>({});

  const scrollToPill = useCallback((navKey: string, animated = true) => {
    const layout = pillLayouts.current[navKey];
    if (layout && pillsScrollRef.current) {
      const screenWidth = Dimensions.get("window").width;
      const scrollX = layout.x - screenWidth / 2 + layout.width / 2;
      pillsScrollRef.current.scrollTo({ x: Math.max(0, scrollX), animated });
    }
  }, []);

  const {
    selectedSectorCode,
    selectedGroupId,
    selectedProfessionCode,
    selectedProfessionDbId,
    selectedProfessionLabel,
  } = useGlobalCatalogFilter();
  const { setApplyHandler } = useSmartFilterOverlay();

  const pickName = useCallback(
    (row?: any) => {
      return getLocalizedProfessionLabel(row, lang);
    },
    [lang]
  );

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim().toLowerCase()), 180);
    return () => clearTimeout(timer);
  }, [q]);

  const goBack = useCallback(() => {
    single(() => {
      if (sectorId && isChildMode) {
        router.replace({
          pathname: "/companies/sectors/[sector]",
          params: { sector: sectorId, ...(params.caseType ? { caseType: params.caseType } : {}) },
        } as any);
        return;
      }
      try {
        // @ts-ignore
        if (typeof router.canGoBack === "function" && router.canGoBack()) {
          router.back();
          return;
        }
      } catch {}
      router.replace("/companies/sectors/select" as any);
    });
  }, [router, single, sectorId, isChildMode, params.caseType]);

  const applySmartFilter = useCallback(() => {
    if (!selectedSectorCode || selectedSectorCode === sectorId) {
      if (selectedProfessionCode || selectedProfessionDbId) {
        router.push({
          pathname: "/companies/sectors/[sector]/applicants",
          params: {
            sector: sectorId ?? "",
            professionId: String(selectedProfessionDbId || selectedProfessionCode),
            professionName: selectedProfessionLabel || "",
            ...(params.caseType ? { caseType: params.caseType } : {}),
          },
        } as any);
      }
      return;
    }
    router.push({
      pathname: "/companies/sectors/[sector]",
      params: {
        sector: selectedSectorCode,
        ...(params.caseType ? { caseType: params.caseType } : {}),
      },
    } as any);
  }, [params.caseType, router, sectorId, selectedProfessionCode, selectedProfessionDbId, selectedProfessionLabel, selectedSectorCode]);

  const applySmartFilterRef = useRef(applySmartFilter);
  useEffect(() => { applySmartFilterRef.current = applySmartFilter; }, [applySmartFilter]);

  useFocusEffect(
    useCallback(() => {
      setApplyHandler(() => applySmartFilterRef.current());
      return () => setApplyHandler(null);
    }, [setApplyHandler])
  );

  /* ========================= FETCH DATA ========================= */

  // Child mode fetch
  useEffect(() => {
    if (!sectorId || !isChildMode) return;

    let cancelled = false;
    setLoading(true);

    (async () => {
      try {
        if (!params.parentProfessionName?.trim()) {
          const { data: parentRow } = await supabase
            .from("app_professions")
            .select("name_ar,name_en,name_hi,name_ur,name_bn,name_tl,name_in,name_ml,name_te,name_ta")
            .eq("id", parentIdNum!)
            .maybeSingle();
          if (!cancelled && parentRow) setSectorName(pickName(parentRow));
        } else {
          setSectorName(String(params.parentProfessionName));
        }

        const { data, error } = await supabase
          .from("app_professions")
          .select("id,profession_code,name_key,name_ar,name_en,name_hi,name_ur,name_bn,name_tl,name_in,name_ml,name_te,name_ta,sort_order,parent_profession_id,image_url,image_bucket,image_path")
          .eq("sector_code", sectorId)
          .eq("is_active", true)
          .eq("parent_profession_id", parentIdNum!)
          .order("sort_order", { ascending: true });

        if (error) throw error;

        const mapped: Profession[] = (data || []).map((p: any) => ({
          id: String(p.id),
          dbId: p.id,
          parent_profession_id: p.parent_profession_id ?? null,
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
          name_key: p.name_key ?? null,
          imageUri: buildPublicUrl(p.image_url ?? null, p.image_bucket ?? null, p.image_path ?? null) || null,
        }));

        if (cancelled) return;

        const sections = [{ group_id: null, title_ar: null, title_en: null, data: mapped }];
        setChildSections(sections);
        setLoading(false);
      } catch (e) {
        console.log("[company child professions] error:", e);
        if (!cancelled) {
          setChildSections([{ title_ar: null, title_en: null, data: [] }]);
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sectorId, isChildMode, parentIdNum, params.parentProfessionName, pickName, lang]);

  // Main Sector fetch
  useEffect(() => {
    if (!sectorId || isChildMode) return;

    let cancelled = false;

    (async () => {
      try {
        // Try prefetch cache first
        const cached = await readCompanyProfessionsCache(sectorId);
        if (!cancelled && cached) {
          const cachedName = isRTL ? cached.sector_ar : cached.sector_en;
          if (typeof cachedName === "string" && cachedName.trim()) setSectorName(cachedName.trim());
        }

        if (!sectionsRaw.length) setLoading(true);

        const [sectorRes, groupsRes, allProfsRes] = await Promise.all([
          supabase
            .from("app_sectors")
            .select(APP_SECTORS_SELECT_FIELDS)
            .eq("code", sectorId)
            .eq("is_active", true)
            .maybeSingle(),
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
                profession:app_professions(
                  id,
                  profession_code,
                  name_key,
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
                  is_active,
                  sector_code,
                  parent_profession_id,
                  image_url,
                  image_bucket,
                  image_path
                )
              )
            `
            )
            .eq("sector_code", sectorId)
            .eq("is_active", true)
            .order("sort_order", { ascending: true }),
          supabase
            .from("app_professions")
            .select("id,parent_profession_id")
            .eq("sector_code", sectorId)
            .eq("is_active", true),
        ]);

        if (sectorRes.error) throw sectorRes.error;
        if (groupsRes.error) throw groupsRes.error;

        const sRow = (sectorRes.data as unknown) as DbSectorRow | null;

        if (!sRow) {
          if (!cancelled) {
            setSectorExists(false);
            setLoading(false);
          }
          return;
        }

        // Map parent_profession_id child counts
        const childCountMap = new Map<number, number>();
        (allProfsRes.data || []).forEach((p: any) => {
          if (p.parent_profession_id) {
            childCountMap.set(p.parent_profession_id, (childCountMap.get(p.parent_profession_id) || 0) + 1);
          }
        });

        if (!cancelled) {
          setSectorName(getLocalizedSectorLabel(sRow, lang));
          setSectorExists(true);

          // Language-toggled Banner Image Resolution for active language
          const resolvedBanner = getLocalizedSectorBannerUrl(sRow, lang);
          setSectorBannerUrl(resolvedBanner || null);
        }

        const rows = (groupsRes.data || []) as unknown as DbGroupRow[];

        const built: SectionBlock[] = rows
          .map((g) => {
            const links = g.app_group_professions || [];
            const profs: { linkSort: number; p: DbProfession }[] = [];

            for (const link of links) {
              const pRaw = link.profession;
              const p = Array.isArray(pRaw) ? pRaw[0] : pRaw;
              if (!p || !p.is_active) continue;
              profs.push({ linkSort: link.sort_order ?? 0, p });
            }

            profs.sort((a, b) => {
              if (a.linkSort !== b.linkSort) return a.linkSort - b.linkSort;
              return (a.p.sort_order ?? 0) - (b.p.sort_order ?? 0);
            });

            const data: Profession[] = profs.map(({ p }) => ({
              id: String(p.id),
              dbId: p.id,
              parent_profession_id: p.parent_profession_id ?? null,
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
              name_key: p.name_key ?? null,
              childrenCount: childCountMap.get(p.id) || 0,
              imageUri: buildPublicUrl(p.image_url ?? null, p.image_bucket ?? null, p.image_path ?? null) || null,
            }));

            return {
              group_id: g.id ?? null,
              title_ar: g.name_ar ?? null,
              title_en: g.name_en ?? null,
              title_hi: g.name_hi ?? null,
              title_ur: g.name_ur ?? null,
              title_bn: g.name_bn ?? null,
              title_tl: g.name_tl ?? null,
              title_in: g.name_in ?? null,
              title_ml: g.name_ml ?? null,
              title_te: g.name_te ?? null,
              title_ta: g.name_ta ?? null,
              data,
            };
          })
          .filter((s) => s.data.length > 0);

        if (cancelled) return;

        setSectionsRaw(built);
        setLoading(false);
      } catch (e) {
        console.log("[companies/sectors/[sector]] fetch error:", e);
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sectorId, pickName, isChildMode, isRTL, lang]);

  const baseSections = childSections ?? sectionsRaw;

  const filteredSections = useMemo(() => {
    if (!sectorId) return [];
    const byGlobal = baseSections
      .map((s) => {
        if (selectedGroupId && s.group_id && s.group_id !== selectedGroupId) return { ...s, data: [] as Profession[] };
        const data = s.data.filter((p) => {
          const matchesCode = !selectedProfessionCode || p.id === selectedProfessionCode;
          const matchesDbId = !selectedProfessionDbId || p.dbId === selectedProfessionDbId;
          return matchesCode && matchesDbId;
        });
        return { ...s, data };
      })
      .filter((s) => s.data.length > 0);

    if (!debounced) return byGlobal;

    return byGlobal
      .map((s) => ({ ...s, data: s.data.filter((p) => pickName(p).toLowerCase().includes(debounced)) }))
      .filter((s) => s.data.length > 0);
  }, [baseSections, debounced, pickName, sectorId, selectedGroupId, selectedProfessionCode, selectedProfessionDbId]);

  const rowSections: RowSection[] = useMemo(
    () =>
      filteredSections.map((s, idx) => ({
        navKey: `${sectorId || "sector"}:${s.group_id ?? slugifyNavPiece(s.title_en || s.title_ar || `group-${idx}`)}`,
        group_id: s.group_id,
        title_ar: s.title_ar ?? null,
        title_en: s.title_en ?? null,
        title_hi: s.title_hi ?? null,
        title_ur: s.title_ur ?? null,
        title_bn: s.title_bn ?? null,
        title_tl: s.title_tl ?? null,
        title_in: s.title_in ?? null,
        title_ml: s.title_ml ?? null,
        title_te: s.title_te ?? null,
        title_ta: s.title_ta ?? null,
        data: toRows(s.data),
      })),
    [filteredSections, sectorId]
  );

  const currentActiveKey = useMemo(() => {
    if (!rowSections.length) return null;
    if (activeNavKey && rowSections.some((s) => s.navKey === activeNavKey)) {
      return activeNavKey;
    }
    return rowSections[0].navKey;
  }, [rowSections, activeNavKey]);

  useEffect(() => {
    if (rowSections.length && !activeNavKey) {
      setActiveNavKey(rowSections[0].navKey);
    }
  }, [rowSections, activeNavKey]);

  const displayedSections = useMemo(() => {
    if (!rowSections.length) return [];
    const targetKey = currentActiveKey || rowSections[0]?.navKey;
    const found = rowSections.find((s) => s.navKey === targetKey);
    return found ? [found] : [rowSections[0]];
  }, [rowSections, currentActiveKey]);

  const displayedProfessionsCount = useMemo(() => {
    return displayedSections.reduce((acc, s) => {
      return acc + s.data.reduce((rAcc, r) => rAcc + 1 + (r.right ? 1 : 0), 0);
    }, 0);
  }, [displayedSections]);

  const onSelectPill = useCallback((navKey: string) => {
    setActiveNavKey(navKey);
  }, []);

  /* ========================= ROUTING & ACTIONS ========================= */

  const onOpen = useCallback(
    (p: Profession) =>
      single(() => {
        const label = pickName(p);
        const hasChildren = (p.childrenCount ?? 0) > 0;

        if (hasChildren) {
          router.push({
            pathname: "/companies/sectors/[sector]",
            params: {
              sector: sectorId ?? "",
              parentProfessionId: String(p.dbId || p.id),
              parentProfessionName: label,
              ...(params.caseType ? { caseType: params.caseType } : {}),
            },
          } as any);
        } else {
          router.push({
            pathname: "/companies/sectors/[sector]/applicants",
            params: {
              sector: sectorId ?? "",
              professionId: String(p.dbId || p.id),
              professionName: label,
              ...(params.caseType ? { caseType: params.caseType } : {}),
            },
          } as any);
        }
      }),
    [single, router, sectorId, params, pickName]
  );

  const headerTitle = sectorName?.trim() ? sectorName.trim() : pickName(undefined);

  if (!sectorId || !sectorExists) {
    return (
      <View style={[styles.container, styles.center]}>
        <Feather name="alert-circle" size={48} color={ORANGE} />
        <Text style={styles.invalidText}>{t("common.invalidSector") || (isRTL ? "قطاع غير صالح" : "Invalid Sector")}</Text>
        <TouchableOpacity onPress={goBack} style={styles.goBackBtn}>
          <Text style={styles.goBackText}>{t("common.back") || (isRTL ? "رجوع" : "Go Back")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" animated translucent backgroundColor="transparent" />

      {/* Header Top Bar */}
      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.headerRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
            <Feather name="arrow-left" size={16} color="#1F2937" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>

          <View style={{ flex: 1 }} />
          <SmartFilterHeaderButton />
        </View>

        <View style={styles.headerTextStackWrap}>
          <Text style={styles.headerTitleCenter} numberOfLines={1}>{headerTitle}</Text>
          <Text style={styles.headerSubtitleCenter} numberOfLines={1}>
            {t("common.chooseProfessionSubtitle") || (isRTL ? "اختر تخصصك المهني" : "Select your professional specialty")}
          </Text>
        </View>
      </SafeAreaView>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Pure Image Banner */}
        <View style={styles.bannerWrap}>
          {sectorBannerUrl ? (
            <ExpoImage
              source={{ uri: sectorBannerUrl }}
              style={styles.bannerImage}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <LinearGradient
              colors={["#FF8C00", "#FF5B00"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.bannerFallbackGradient}
            />
          )}
        </View>

        {/* Overlapping Floating Search Bar */}
        <View style={styles.searchBarWrap}>
          <View style={[styles.searchBar, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <Feather name="search" size={18} color="#9CA3AF" />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={t("common.searchProfessionPlaceholder") || (isRTL ? "ابحث عن المهنة..." : "Search for profession...")}
              placeholderTextColor="#9CA3AF"
              style={[styles.searchInput, { textAlign: isRTL ? "right" : "left" }]}
            />
          </View>
        </View>

        {/* Sub-Sector Horizontal Filter Pills Carousel */}
        {!isChildMode && rowSections.length > 0 && (
          <View style={styles.pillsSectionWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              ref={pillsScrollRef}
              // Force LTR regardless of app language - native RTL is disabled in _layout.tsx
              style={{ direction: 'ltr' }}
              contentContainerStyle={[styles.pillsContainer, { flexDirection: "row" }]}
            >
              {(() => {
                const activeKey = currentActiveKey || rowSections[0]?.navKey;
                return rowSections.map((sec) => {
                  const isActive = activeKey === sec.navKey;
                  const pillLabel = getLocalizedGroupName(sec, lang);
                  return (
                    <TouchableOpacity
                      key={sec.navKey}
                      onLayout={(e) => {
                        pillLayouts.current[sec.navKey] = {
                          x: e.nativeEvent.layout.x,
                          width: e.nativeEvent.layout.width,
                        };
                      }}
                      onPress={() => {
                        onSelectPill(sec.navKey);
                        scrollToPill(sec.navKey, true);
                      }}
                      activeOpacity={0.8}
                      style={[styles.pillItem, isActive ? styles.pillActive : styles.pillInactive]}
                    >
                      <Text style={[styles.pillText, isActive ? styles.pillTextActive : styles.pillTextInactive]}>
                        {pillLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                });
              })()}
            </ScrollView>
          </View>
        )}

        {/* Available Professions Section Header */}
        <View style={[styles.sectionHeaderRow, { flexDirection: isRTL ? "row" : "row-reverse" }]}>
          <Text style={styles.countText}>{displayedProfessionsCount} {t("sectorBrowse.professionsLabel") || (isRTL ? "مهنة" : "professions")}</Text>
          <Text style={styles.sectionTitle}>{t("sectorBrowse.availableProfessions") || (isRTL ? "المهن المتاحة" : "Available Professions")}</Text>
        </View>

        {/* Professions - One per Row */}
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={ORANGE} />
          </View>
        ) : displayedSections.length === 0 ? (
          <View style={styles.emptyBox}>
            <Feather name="inbox" size={44} color="#D1D5DB" />
            <Text style={styles.emptyText}>{t("sectorBrowse.empty") || (isRTL ? "لا توجد مهن متاحة حالياً" : "No professions available")}</Text>
          </View>
        ) : (
          displayedSections.map((sec) => (
            <View key={sec.navKey} style={styles.groupSection}>
              {sec.data.map((row, idx) => (
                <React.Fragment key={`${sec.navKey}-item-${idx}`}>
                  <ProfessionNavCard
                    item={row.left}
                    onPress={onOpen}
                    isRTL={isRTL}
                    title={pickName(row.left)}
                  />
                  {row.right && (
                    <ProfessionNavCard
                      item={row.right}
                      onPress={onOpen}
                      isRTL={isRTL}
                      title={pickName(row.right)}
                    />
                  )}
                </React.Fragment>
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

/* ========================= STYLES ========================= */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  invalidText: {
    color: ORANGE,
    fontSize: 16,
    fontFamily: "Cairo-Bold",
    marginTop: 12,
  },
  goBackBtn: {
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: ORANGE,
    borderRadius: 8,
  },
  goBackText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontFamily: "Cairo-Bold",
  },

  /* Header */
  headerContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    paddingBottom: 4,
  },
  headerRow: {
    paddingHorizontal: H_PADDING,
    paddingTop: 4,
    paddingBottom: 0,
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTextStackWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: H_PADDING,
    marginTop: 0,
  },
  headerTitleCenter: {
    fontSize: 14.5,
    color: "#111827",
    fontFamily: "Cairo-Bold",
    textAlign: "center",
    lineHeight: 18,
  },
  headerSubtitleCenter: {
    fontSize: 9.5,
    color: "#6B7280",
    marginTop: 1,
    fontFamily: "Cairo-Regular",
    textAlign: "center",
    lineHeight: 13,
  },

  /* Scroll Body */
  scrollContent: {
    paddingBottom: 40,
  },

  /* Hero Banner */
  bannerWrap: {
    marginHorizontal: H_PADDING,
    marginTop: 30,
    height: 140,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#E5E7EB",
  },
  bannerImage: {
    width: "100%",
    height: "100%",
  },
  bannerFallbackGradient: {
    flex: 1,
  },

  /* Overlapping Search Bar */
  searchBarWrap: {
    marginHorizontal: H_PADDING + 8,
    marginTop: 16,
    marginBottom: 16,
    zIndex: 10,
  },
  searchBar: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#111827",
    fontFamily: "Cairo-Regular",
    padding: 0,
  },

  /* Sub-Sector Pills Carousel */
  pillsSectionWrap: {
    marginBottom: 16,
  },
  pillsContainer: {
    paddingHorizontal: H_PADDING,
    gap: 8,
  },
  pillItem: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
    justifyContent: "center",
    alignItems: "center",
  },
  pillActive: {
    backgroundColor: ORANGE,
  },
  pillInactive: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  pillText: {
    fontSize: 13,
    fontFamily: "Cairo-SemiBold",
  },
  pillTextActive: {
    color: "#FFFFFF",
  },
  pillTextInactive: {
    color: "#4B5563",
  },

  /* Section Header */
  sectionHeaderRow: {
    paddingHorizontal: H_PADDING,
    marginBottom: 12,
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "Cairo-Bold",
    color: "#111827",
  },
  countText: {
    fontSize: 13,
    fontFamily: "Cairo-Regular",
    color: "#6B7280",
  },

  /* Grid & Cards */
  groupSection: {
    paddingHorizontal: H_PADDING,
    marginBottom: CARD_GAP,
  },
  gridRow: {
    justifyContent: "space-between",
    marginBottom: CARD_GAP,
  },
  cardContainer: {
    width: CARD_WIDTH,
    height: 52,
    marginBottom: 4,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F0F0F4",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  cardContainerRTL: {
    borderRightWidth: 4,
    borderRightColor: ORANGE,
  },
  cardContainerLTR: {
    borderLeftWidth: 4,
    borderLeftColor: ORANGE,
  },
  cardPressed: {
    borderColor: ORANGE,
    transform: [{ scale: 0.98 }],
  },
  cardInner: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  cardContentRow: {
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitleText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "Cairo-SemiBold",
    color: "#1F2937",
    marginHorizontal: 4,
  },
  cardTitlePressed: {
    color: "#FFFFFF",
  },
  cardPlaceholder: {
    width: CARD_WIDTH,
    height: 0,
  },

  /* States */
  loadingBox: {
    paddingVertical: 50,
    alignItems: "center",
  },
  emptyBox: {
    paddingVertical: 50,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 13,
    color: "#9CA3AF",
    fontFamily: "Cairo-Regular",
    marginTop: 10,
  },
});