// app/sectors/[id].tsx

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Platform,
  Dimensions,
  TextInput,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { useT, useI18n, getLocalizedProfessionLabel, getLocalizedGroupName } from "@/i18n/I18nProvider";
import { readJobSeekerProfessionsCache } from "@/src/lib/catalogPrefetch";
import { supabase } from "@/src/lib/supabase";
import { useGlobalCatalogFilter } from "@/contexts/GlobalCatalogFilterContext";
import { useSmartFilterOverlay } from "@/contexts/SmartFilterOverlayContext";
import SmartFilterHeaderButton from "@/src/components/SmartFilterHeaderButton";
import SectionNavStrip from "@/src/components/SectionNavStrip";
import UnifiedCard, { STANDARD_CARD_W, STANDARD_GAP, STANDARD_H_PADDING } from "@/src/components/UnifiedCard";

/* ========================= CONFIG ========================= */

const { width } = Dimensions.get("window");
const GAP = STANDARD_GAP;
const H_PADDING = STANDARD_H_PADDING;
const CARD_W = STANDARD_CARD_W;

const ORANGE = "#f57c00";

// ✅ بدون blurhash — لون ثابت أسرع بكثير من فك تشفير blurhash
const PLACEHOLDER_COLOR = "#FFF7ED";

/* ========================= TYPES ========================= */

type Profession = {
  id: string;
  dbId?: number;
  parent_profession_id?: number | null;
  name_ar?: string | null;
  name_en?: string | null;
  name_key?: string | null;
  imageUri?: string | null;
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

/* ========================= single-press ========================= */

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

/* ========================= HELPERS ========================= */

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

// ✅ استخراج كل URLs الصور من sections
function extractAllImageUrls(sections: SectionBlock[]): string[] {
  const urls: string[] = [];
  for (const s of sections) {
    for (const p of s.data) {
      const u = (p.imageUri || "").trim();
      if (u) urls.push(u);
    }
  }
  return urls;
}

/* ========================= DB TYPES ========================= */

type DbSectorRow = {
  code: string;
  name_ar?: string | null;
  name_en?: string | null;
  is_active: boolean;
  image_url?: string | null;
  image_bucket?: string | null;
  image_path?: string | null;
};

type DbProfession = {
  id: number;
  profession_code: string;
  name_key: string;
  name_ar?: string | null;
  name_en?: string | null;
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

/* ========================= PREFETCH GLOBAL ========================= */

// ✅ تتبع الصور اللي تم تحميلها مسبقاً — ما نكرر prefetch
const prefetchedUrls = new Set<string>();

function prefetchImages(urls: string[]) {
  const newUrls = urls.filter((u) => !prefetchedUrls.has(u));
  if (!newUrls.length) return;
  newUrls.forEach((u) => prefetchedUrls.add(u));
  // ✅ prefetch فوري بدون انتظار — memory-disk cache
  ExpoImage.prefetch(newUrls, "memory-disk").catch(() => {});
}

/* ========================= MAIN ========================= */

export default function SectorProfessionsScreen() {
  const router = useRouter();
  const single = useSinglePress();
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const { id, mode, parentDbId, parentTitle } = useLocalSearchParams<{
    id?: string;
    mode?: string;
    parentDbId?: string;
    parentTitle?: string;
  }>();

  const sectorId = id || null;

  const parentIdNum = parentDbId ? Number(parentDbId) : null;
  const isChildMode = !!(parentIdNum && Number.isFinite(parentIdNum));

  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [sectionsRaw, setSectionsRaw] = useState<SectionBlock[]>([]);
  const [sectorName, setSectorName] = useState<string>("");
  const [sectorExists, setSectorExists] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);

  const [childSections, setChildSections] = useState<SectionBlock[] | null>(null);

  // ——— section nav strip ———
  // scrollRef: the ScrollView that holds section content.
  // In a plain ScrollView (unlike SectionList CellRenderer), onLayout gives true
  // y within the scroll content — the ONLY reliable anchor-based approach.
  const scrollRef = useRef<ScrollView>(null);
  const [activeNavKey, setActiveNavKey] = useState<string | null>(null);
  // Real y positions captured by onLayout anchors in the ScrollView.
  const sectionYRef = useRef<Record<string, number>>({});
  const isManualScroll = useRef(false);

  const {
    selectedSectorCode,
    selectedGroupId,
    selectedProfessionCode,
    selectedProfessionDbId,
  } = useGlobalCatalogFilter();
  const { setApplyHandler } = useSmartFilterOverlay();

  const { lang } = useI18n();

  const pickName = useCallback(
    (row?: any) => {
      return getLocalizedGroupName(row, lang) || (isRTL ? "غير محدد" : "Unspecified");
    },
    [lang, isRTL]
  );

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim().toLowerCase()), 180);
    return () => clearTimeout(timer);
  }, [q]);

  const goBack = useCallback(() => {
    single(() => {
      if (sectorId && isChildMode) {
        router.replace({ pathname: "/sectors/[id]", params: { id: sectorId, mode: mode || "" } } as any);
        return;
      }
      try {
        // @ts-ignore
        if (typeof router.canGoBack === "function" && router.canGoBack()) {
          router.back();
          return;
        }
      } catch {}
      router.replace("/sectors/select" as any);
    });
  }, [router, single, sectorId, isChildMode, mode]);

  const applySmartFilter = useCallback(() => {
    if (!selectedSectorCode || selectedSectorCode === sectorId) {
      if (selectedProfessionCode) {
        router.push({
          pathname: "/jobs/[id]",
          params: { id: selectedProfessionCode, sector: sectorId ?? "", mode: mode || "" },
        } as any);
      }
      return;
    }
    router.push(`/sectors/${selectedSectorCode}?mode=${mode || ""}` as any);
  }, [mode, router, sectorId, selectedProfessionCode, selectedSectorCode]);

  const applySmartFilterRef = useRef(applySmartFilter);
  useEffect(() => { applySmartFilterRef.current = applySmartFilter; }, [applySmartFilter]);

  useFocusEffect(
    useCallback(() => {
      setApplyHandler(() => applySmartFilterRef.current());
      return () => setApplyHandler(null);
    }, [setApplyHandler])
  );

  /* ========================= CHILD MODE ========================= */

  useEffect(() => {
    if (!sectorId) return;

    if (!isChildMode) {
      setChildSections(null);
      return;
    }

    let cancelled = false;
    setLoading(true);

    (async () => {
      try {
        if (!parentTitle?.trim()) {
          const { data: parentRow } = await supabase
            .from("app_professions")
            .select("name_ar,name_en")
            .eq("id", parentIdNum!)
            .maybeSingle();
          if (!cancelled && parentRow) setSectorName(pickName(parentRow));
        } else {
          setSectorName(String(parentTitle));
        }

        const { data, error } = await supabase
          .from("app_professions")
          .select("id,profession_code,name_key,name_ar,name_en,sort_order,parent_profession_id,image_url,image_bucket,image_path")
          .eq("sector_code", sectorId)
          .eq("is_active", true)
          .eq("parent_profession_id", parentIdNum!)
          .order("sort_order", { ascending: true });

        if (error) throw error;

        const mapped: Profession[] = (data || []).map((p: any) => ({
          id: p.profession_code,
          dbId: p.id,
          parent_profession_id: p.parent_profession_id ?? null,
          name_ar: p.name_ar ?? null,
          name_en: p.name_en ?? null,
          name_key: p.name_key ?? null,
          imageUri: buildPublicUrl(p.image_url ?? null, p.image_bucket ?? null, p.image_path ?? null) || null,
        }));

        if (cancelled) return;

        const sections = [{ group_id: null, title_ar: null, title_en: null, data: mapped }];
        setChildSections(sections);
        setLoading(false);

        // ✅ prefetch فوري لكل الصور
        prefetchImages(extractAllImageUrls(sections));
      } catch (e) {
        console.log("[child professions] error:", e);
        if (!cancelled) {
          setChildSections([{ title_ar: null, title_en: null, data: [] }]);
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sectorId, isChildMode, parentIdNum, parentTitle, pickName]);

  /* ========================= CACHE LOAD (NORMAL MODE) ========================= */

  useEffect(() => {
    if (!sectorId) return;
    if (isChildMode) return;

    let cancelled = false;
    (async () => {
      const cached = await readJobSeekerProfessionsCache(sectorId);
      if (cancelled || !cached) return;

      if (Array.isArray(cached.sections) && cached.sections.length) {
        setSectionsRaw(cached.sections as SectionBlock[]);
        setLoading(false);
        prefetchImages(extractAllImageUrls(cached.sections as SectionBlock[]));
      }

      const cachedName = isRTL ? cached.sector_ar : cached.sector_en;
      const cachedTrim = typeof cachedName === "string" ? cachedName.trim() : "";
      if (cachedTrim) setSectorName(cachedTrim);
    })();

    return () => {
      cancelled = true;
    };
  }, [sectorId, isRTL, isChildMode]);

  /* ========================= DB FETCH (NORMAL MODE) ========================= */

  useEffect(() => {
    if (!sectorId) return;
    if (isChildMode) return;

    let cancelled = false;

    (async () => {
      try {
        if (!sectionsRaw.length) setLoading(true);

        const [sectorRes, groupsRes] = await Promise.all([
          supabase
            .from("app_sectors")
            .select("code,name_ar,name_en,is_active")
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
                  sort_order,
                  is_active,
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
        ]);

        if (sectorRes.error) throw sectorRes.error;
        if (groupsRes.error) throw groupsRes.error;

        const sRow = sectorRes.data as DbSectorRow | null;

        if (!sRow) {
          if (!cancelled) {
            setSectorExists(false);
            setLoading(false);
          }
          return;
        }

        if (!cancelled) {
          setSectorName(pickName(sRow || {}));
          setSectorExists(true);
        }

        const rows = (groupsRes.data || []) as unknown as DbGroupRow[];

        const built: SectionBlock[] = rows
          .map((g) => {
            const links = g.app_group_professions || [];
            const profs: { linkSort: number; p: DbProfession }[] = [];

            for (const link of links) {
              const pRaw = link.profession;
              const p = Array.isArray(pRaw) ? pRaw[0] : pRaw;
              if (!p) continue;
              if (!p.is_active) continue;
              if (p.parent_profession_id != null) continue;
              profs.push({ linkSort: link.sort_order ?? 0, p });
            }

            profs.sort((a, b) => {
              if (a.linkSort !== b.linkSort) return a.linkSort - b.linkSort;
              return (a.p.sort_order ?? 0) - (b.p.sort_order ?? 0);
            });

            const data: Profession[] = profs.map(({ p }) => ({
              id: p.profession_code,
              dbId: p.id,
              parent_profession_id: p.parent_profession_id ?? null,
              name_ar: p.name_ar ?? null,
              name_en: p.name_en ?? null,
              name_key: p.name_key ?? null,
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

        // ✅ prefetch فوري لكل الصور بعد جلب البيانات
        prefetchImages(extractAllImageUrls(built));

      } catch (e) {
        console.log("[sectors/[id]] fetch error:", e);
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectorId, pickName, isChildMode]);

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
        navKey:
          `${sectorId || "sector"}:${s.group_id ?? slugifyNavPiece(s.title_en || s.title_ar || `group-${idx}`)}`,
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

  // Stable fingerprint so the reset only fires when the actual section keys change,
  // not on every new array reference (e.g. cache-load followed by identical DB data).
  const navKeysFingerprint = useMemo(
    () => rowSections.map((s) => s.navKey).join("|"),
    [rowSections]
  );

  useEffect(() => {
    sectionYRef.current = {};
    setActiveNavKey(rowSections[0]?.navKey ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navKeysFingerprint]);

  // Sticky header indices: structure per section is [anchor, header, rows] = 3 children.
  // Headers sit at positions 1, 4, 7, ... in the flat ScrollView children array.
  const stickyHeaderIndices = useMemo(
    () => (isChildMode ? [] : rowSections.map((_, i) => i * 3 + 1)),
    [isChildMode, rowSections]
  );

  // Scroll to a section using the y position captured by its anchor onLayout.
  // This is the ONLY reliable mechanism: onLayout in a plain ScrollView gives the
  // true y within the scroll content (not cell-relative like SectionList CellRenderer).
  const scrollToSectionByKey = useCallback((navKey: string) => {
    const y = sectionYRef.current[navKey];
    if (typeof y === "number" && scrollRef.current) {
      isManualScroll.current = true;
      scrollRef.current.scrollTo({ y: Math.max(0, y), animated: true });
      setTimeout(() => {
        isManualScroll.current = false;
      }, 500);
    }
  }, []);

  const handleScroll = useCallback((event: any) => {
    if (isChildMode || isManualScroll.current) return;
    
    const yOffsets = Object.entries(sectionYRef.current).map(([key, y]) => ({ key, y }));
    if (!yOffsets.length) return;
    
    yOffsets.sort((a, b) => a.y - b.y);
    
    const currentY = event.nativeEvent.contentOffset.y;
    const threshold = 60; // Offset for headers
    
    let foundKey = yOffsets[0]?.key || null;
    for (let i = 0; i < yOffsets.length; i++) {
        if (currentY >= yOffsets[i].y - threshold) {
            foundKey = yOffsets[i].key;
        } else {
            break;
        }
    }
    
    if (foundKey) {
      setActiveNavKey((prev) => (prev !== foundKey ? foundKey : prev));
    }
  }, [isChildMode]);

  const headerTitle = sectorName?.trim() ? sectorName.trim() : pickName(undefined);

  const onOpen = useCallback(
    (p: Profession) =>
      single(() => {
        const label = pickName(p);
        router.push({
          pathname: "/jobs/[id]",
          params: { id: p.id, sector: sectorId ?? "", jobName: label, jobKey: p.name_key ?? "", mode: mode || "" },
        } as any);
      }),
    [single, router, sectorId, mode, pickName]
  );

  // ✅ كارت محسّن — بدون recyclingKey, بدون blurhash, بدون transition
  const renderCard = useCallback(
    (item: Profession) => {
      const uri = (item.imageUri || "").trim();

      return (
        <UnifiedCard
          imageUri={uri}
          title={pickName(item)}
          onPress={() => onOpen(item)}
          isRTL={isRTL}
          cardWidth={CARD_W}
          cachePolicy="memory-disk"
        />
      );
    },
    [onOpen, pickName, isRTL]
  );

  const renderRow = useCallback(
    ({ item }: { item: RowItem }) => (
      <View style={[styles.rowWrap, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
        {renderCard(item.left)}
        {item.right ? renderCard(item.right) : <View style={{ width: CARD_W }} />}
      </View>
    ),
    [isRTL, renderCard]
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: RowSection }) => {
      if (isChildMode) return null;
      return (
        <View style={[styles.h3Wrap, { alignItems: isRTL ? "flex-end" : "flex-start" }]}>
          <View style={styles.h3Box}>
            <Text style={[styles.h3, { textAlign: isRTL ? "right" : "left" }]}>
              {pickName({ name_ar: section.title_ar, name_en: section.title_en })}
            </Text>
          </View>
        </View>
      );
    },
    [isRTL, pickName, isChildMode]
  );

  if (!sectorId || !sectorExists) {
    return (
      <View style={[styles.container, styles.center]}>
        <Feather name="alert-circle" size={48} color={ORANGE} />
        <Text style={styles.invalidText}>{t("sectorBrowse.common.invalidSector")}</Text>
        <TouchableOpacity onPress={goBack} style={styles.goBackBtn}>
          <Text style={styles.goBackText}>{isRTL ? "رجوع" : "Go Back"}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" animated translucent backgroundColor="transparent" />

      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.headerRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>

          <View
            style={{
              flex: 1,
              marginLeft: isRTL ? 0 : 10,
              marginRight: isRTL ? 10 : 0,
              alignItems: isRTL ? "flex-end" : "flex-start",
            }}
          >
            <Text style={[styles.headerTitle, { textAlign: isRTL ? "right" : "left" }]}>{headerTitle}</Text>
            <Text style={[styles.headerSubtitle, { textAlign: isRTL ? "right" : "left" }]}>
              {t("sectorBrowse.header.subtitle")}
            </Text>
          </View>
          <SmartFilterHeaderButton />
        </View>
      </SafeAreaView>

      <View style={styles.body}>
        <View style={styles.searchBarWrap}>
          <View style={[styles.searchBar, { flexDirection: isRTL ? "row-reverse" : "row", paddingHorizontal: 12 }]}>
            <Feather name="search" size={16} color="#9aa0b4" />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={t("sectorBrowse.search.placeholder")}
              placeholderTextColor="#9aa0b4"
              style={[styles.searchInput, { textAlign: isRTL ? "right" : "left" }]}
            />
          </View>
        </View>

        {!isChildMode && (
          <SectionNavStrip
            sections={rowSections}
            activeKey={activeNavKey}
            onPress={(navKey) => {
              setActiveNavKey(navKey);
              scrollToSectionByKey(navKey);
            }}
            isRTL={isRTL}
            pickName={pickName}
          />
        )}

        <ScrollView
          ref={scrollRef}
          stickyHeaderIndices={stickyHeaderIndices}
          contentContainerStyle={{ paddingBottom: 0, paddingHorizontal: H_PADDING }}
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
        >
          {rowSections.length === 0 ? (
            loading ? (
              <View style={{ padding: 40, alignItems: "center" }}>
                <ActivityIndicator size="large" color={ORANGE} />
              </View>
            ) : (
              <View style={{ padding: 24, alignItems: "center" }}>
                <Feather name="inbox" size={48} color="#ccc" />
                <Text style={{ fontSize: 13, color: "#6b7280", marginTop: 12 }}>{t("sectorBrowse.empty")}</Text>
              </View>
            )
          ) : (
            rowSections.flatMap((section): React.ReactNode[] => {
              const nodes: React.ReactNode[] = [];

              // [0] Zero-height anchor — its onLayout fires in the ScrollView's
              // coordinate space, giving the true y within the scroll content.
              nodes.push(
                <View
                  key={`anc:${section.navKey}`}
                  onLayout={(e) => {
                    sectionYRef.current[section.navKey] = e.nativeEvent.layout.y;
                  }}
                />
              );

              // [1] Section header (only in normal mode, sticky via stickyHeaderIndices)
              if (!isChildMode) {
                nodes.push(
                  <View
                    key={`hdr:${section.navKey}`}
                    style={[styles.h3Wrap, { alignItems: isRTL ? "flex-end" : "flex-start" }]}
                  >
                    <View style={styles.h3Box}>
                      <Text style={[styles.h3, { textAlign: isRTL ? "right" : "left" }]}>
                        {pickName({ name_ar: section.title_ar, name_en: section.title_en })}
                      </Text>
                    </View>
                  </View>
                );
              }

              // [2] Rows
              nodes.push(
                <View key={`rows:${section.navKey}`}>
                  {section.data.map((row, j) => (
                    <View
                      key={`${row.left.id}-${j}`}
                      style={[styles.rowWrap, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                    >
                      {renderCard(row.left)}
                      {row.right ? renderCard(row.right) : <View style={{ width: CARD_W }} />}
                    </View>
                  ))}
                </View>
              );

              return nodes;
            })
          )}
        </ScrollView>
      </View>
    </View>
  );
}

/* ========================= STYLES ========================= */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F7F7" },
  body: { flex: 1, backgroundColor: "#F7F7F7" },

  center: { alignItems: "center", justifyContent: "center", backgroundColor: "#F7F7F7" },
  invalidText: { color: ORANGE, fontSize: 16, fontFamily: "Cairo-Bold", marginTop: 12 },
  goBackBtn: { marginTop: 20, paddingHorizontal: 24, paddingVertical: 12, backgroundColor: ORANGE, borderRadius: 8 },
  goBackText: { color: "#fff", fontSize: 14, fontFamily: "Cairo-Bold" },

  headerContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    paddingBottom: 12,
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
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 20,
    color: "#111111",
    fontFamily: "Cairo-Bold",
  },
  headerSubtitle: {
    fontSize: 13,
    color: "#6F747A",
    marginTop: 2,
    fontFamily: "Cairo-Regular",
  },

  searchBarWrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  searchBar: {
    backgroundColor: "#F5F5F5",
    borderRadius: 26,
    alignItems: "center",
    paddingVertical: 2,
  },
  searchInput: {
    flex: 1,
    height: 38,
    fontSize: 14,
    color: "#111111",
    fontFamily: "Cairo-Regular",
  },

  h3Wrap: { backgroundColor: "#F7F7F7", paddingHorizontal: 18, paddingTop: 10, paddingBottom: 6 },
  h3Box: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 6, backgroundColor: ORANGE },
  h3: { 
    fontSize: 13, 
    color: "#ffffff",
    fontFamily: "Cairo-Bold",
  },

  rowWrap: { justifyContent: "space-between", gap: GAP, marginBottom: GAP },

});