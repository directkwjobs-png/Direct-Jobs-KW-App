// app/companies/sectors/[sector].tsx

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
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useI18n, useT } from "@/i18n/I18nProvider";
import { useGlobalCatalogFilter } from "@/contexts/GlobalCatalogFilterContext";
import { useSmartFilterOverlay } from "@/contexts/SmartFilterOverlayContext";
import SmartFilterHeaderButton from "@/src/components/SmartFilterHeaderButton";
import SectionNavStrip from "@/src/components/SectionNavStrip";
import UnifiedCard, { STANDARD_CARD_W, STANDARD_GAP, STANDARD_H_PADDING } from "@/src/components/UnifiedCard";
import { readCompanyProfessionsCache } from "@/src/lib/catalogPrefetch";
import { supabase } from "@/src/lib/supabase";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

/* ========================= CONFIG ========================= */

const { width } = Dimensions.get("window");
const GAP = STANDARD_GAP;
const H_PADDING = STANDARD_H_PADDING;
const CARD_W = STANDARD_CARD_W;

// ✅ Blurhash placeholder (يمنع الأبيض)
const BLURHASH = "LEHV6nWB2yk8pyo0adR*.7kCMdnj";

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
  | "technicians"
  | "social_media"
  | "jijij"
  | "tailoring"
  | "other";

type Profession = {
  id: string;
  name_ar?: string | null;
  name_en?: string | null;
  parentId?: string | null;

  // ✅ thumb + original (fallback)
  imageThumbUri?: string | null;
  imageOriginalUri?: string | null;

  childrenCount?: number;
};

type SectionBlock = {
  group_id?: number | null;
  title_ar?: string | null;
  title_en?: string | null;
  data: Profession[];
};

type ProfessionRow = {
  rowKey: string;
  left: Profession;
  right?: Profession;
};

type SectionBlockRows = {
  navKey: string;
  title_ar?: string | null;
  title_en?: string | null;
  data: ProfessionRow[];
};

/* ========================= single-press hook ========================= */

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
  sort_order: number;
  app_group_professions?: {
    sort_order: number;
    profession: DbProfession | DbProfession[] | null;
  }[];
};

/* ========================= IMAGE HELPERS ========================= */

function buildOriginalUrl(image_url?: string | null, image_bucket?: string | null, image_path?: string | null) {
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

function buildThumbUrlFromOriginal(originalUrl: string, w = 320, h = 200) {
  const u = (originalUrl || "").trim();
  if (!u) return "";

  if (u.includes("/storage/v1/object/public/")) {
    const base = u.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/");
    return `${base}?width=${w}&height=${h}&resize=cover&quality=70`;
  }

  return u;
}

function buildImageUrls(image_url?: string | null, image_bucket?: string | null, image_path?: string | null) {
  const original = buildOriginalUrl(image_url, image_bucket, image_path);
  const thumb = original ? buildThumbUrlFromOriginal(original, 320, 200) : "";
  return {
    original: original || "",
    thumb: thumb || original || "",
  };
}

/* ========================= GRID ROWS (FIX ANDROID CRASH) ========================= */

function toRows(items: Profession[]): ProfessionRow[] {
  const rows: ProfessionRow[] = [];
  for (let i = 0; i < items.length; i += 2) {
    const left = items[i];
    const right = items[i + 1];
    const rowKey = right ? `${left.id}_${right.id}` : `${left.id}_solo`;
    rows.push({ rowKey, left, right });
  }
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

/* ========================= MAIN ========================= */

export default function CompanySectorProfessionsScreen() {
  const router = useRouter();
  const single = useSinglePress();
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const params = useLocalSearchParams<{
    sector?: string | string[];
    caseType?: string | string[];
    parentProfessionId?: string | string[];
    parentProfessionName?: string | string[];
  }>();

  const sectorParam = Array.isArray(params.sector) ? params.sector[0] : params.sector;
  const caseTypeParam = Array.isArray(params.caseType) ? params.caseType[0] : params.caseType;

  const parentProfessionIdParam = Array.isArray(params.parentProfessionId)
    ? params.parentProfessionId[0]
    : params.parentProfessionId;

  const parentProfessionNameParam = Array.isArray(params.parentProfessionName)
    ? params.parentProfessionName[0]
    : params.parentProfessionName;

  const sectorId = (sectorParam as SectorId) || "construction";
  const caseType = caseTypeParam;

  const parentProfessionId = parentProfessionIdParam ? String(parentProfessionIdParam) : "";
  const parentProfessionName = parentProfessionNameParam ? String(parentProfessionNameParam) : "";

  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [sectionsRaw, setSectionsRaw] = useState<SectionBlock[]>([]);
  const [sectorName, setSectorName] = useState<string>("");

  // ✅ sector image (thumb + original)
  const [sectorThumbUri, setSectorThumbUri] = useState<string>("");
  const [sectorOriginalUri, setSectorOriginalUri] = useState<string>("");

  // ✅ إذا thumb فشل: نخليه يستخدم original
  const [thumbFailed, setThumbFailed] = useState<Record<string, true>>({});

  // ——— section nav strip ———
  const scrollRef = useRef<ScrollView>(null);
  const [activeNavKey, setActiveNavKey] = useState<string | null>(null);
  // Real y positions captured by onLayout anchors in the ScrollView.
  const sectionYRef = useRef<Record<string, number>>({});
  const isManualScroll = useRef(false);

  const {
    selectedSectorCode,
    selectedGroupId,
    selectedProfessionDbId,
    selectedProfessionLabel,
  } = useGlobalCatalogFilter();
  const { setApplyHandler } = useSmartFilterOverlay();

  useEffect(() => {
    // ✅ مهم: لما نغيّر القطاع/الفلترة، صفّر أخطاء thumb
    setThumbFailed({});
  }, [sectorId, parentProfessionId]);

  const pickName = useCallback(
    (row?: { name_ar?: any; name_en?: any }) => {
      const raw = isRTL ? row?.name_ar : row?.name_en;
      const v = typeof raw === "string" ? raw.trim() : "";
      return v || (isRTL ? "غير محدد" : "Unspecified");
    },
    [isRTL]
  );

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(q.trim().toLowerCase()), 180);
    return () => clearTimeout(timer);
  }, [q]);

  const goBack = useCallback(() => {
    single(() => {
      if (parentProfessionId) {
        router.replace(
          {
            pathname: "/companies/sectors/[sector]",
            params: { sector: sectorId, ...(caseType ? { caseType } : {}) },
          } as any
        );
        return;
      }

      try {
        // @ts-ignore
        if (typeof router.canGoBack === "function" && router.canGoBack()) {
          router.back();
          return;
        }
      } catch {}

      router.replace(
        {
          pathname: "/companies/sectors/select",
          params: { ...(caseType ? { caseType } : {}) },
        } as any
      );
    });
  }, [router, single, caseType, parentProfessionId, sectorId]);

  const applySmartFilter = useCallback(() => {
    if (selectedSectorCode && selectedSectorCode !== sectorId) {
      router.push({
        pathname: "/companies/sectors/[sector]",
        params: { sector: selectedSectorCode, ...(caseType ? { caseType } : {}) },
      } as any);
      return;
    }
    if (selectedProfessionDbId) {
      router.push({
        pathname: "/companies/sectors/[sector]/applicants",
        params: {
          sector: sectorId,
          professionId: String(selectedProfessionDbId),
          professionName: selectedProfessionLabel || "",
          ...(caseType ? { caseType } : {}),
        },
      } as any);
    }
  }, [caseType, router, sectorId, selectedProfessionDbId, selectedProfessionLabel, selectedSectorCode]);

  const applySmartFilterRef = useRef(applySmartFilter);
  useEffect(() => { applySmartFilterRef.current = applySmartFilter; }, [applySmartFilter]);

  useFocusEffect(
    useCallback(() => {
      setApplyHandler(() => applySmartFilterRef.current());
      return () => setApplyHandler(null);
    }, [setApplyHandler])
  );

  /* ========================= CACHE LOAD ========================= */

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cached = await readCompanyProfessionsCache(sectorId);
      if (!cached || cancelled) return;

      if (cached?.sections?.length) setSectionsRaw(cached.sections as SectionBlock[]);

      const cachedName = isRTL ? cached.sector_ar : cached.sector_en;
      const cachedTrim = typeof cachedName === "string" ? cachedName.trim() : "";
      if (cachedTrim) setSectorName(cachedTrim);

      const orig =
        typeof cached?.sector_original_url === "string" ? cached.sector_original_url.trim() : "";
      if (orig) {
        setSectorOriginalUri(orig);
        setSectorThumbUri(buildThumbUrlFromOriginal(orig, 320, 200));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sectorId, isRTL]);

  /* ========================= DB FETCH ========================= */

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const [sectorRes, groupsRes] = await Promise.all([
          supabase
            .from("app_sectors")
            .select("code,name_ar,name_en,is_active,image_url,image_bucket,image_path")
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
              sort_order,
              app_group_professions(
                sort_order,
                profession:app_professions(
                  id,
                  name_ar,
                  name_en,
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
        ]);

        if (sectorRes.error) throw sectorRes.error;
        if (groupsRes.error) throw groupsRes.error;

        const sRow = sectorRes.data as DbSectorRow | null;

        const sectorNow = pickName(sRow || {});
        if (!cancelled) setSectorName(sectorNow);

        // ✅ sector image urls (thumb+original)
        const secUrls = buildImageUrls(sRow?.image_url ?? null, sRow?.image_bucket ?? null, sRow?.image_path ?? null);
        if (!cancelled) {
          setSectorOriginalUri(secUrls.original || "");
          setSectorThumbUri(secUrls.thumb || "");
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
              if (p.sector_code !== sectorId) continue;
              profs.push({ linkSort: link.sort_order ?? 0, p });
            }

            profs.sort((a, b) => {
              if (a.linkSort !== b.linkSort) return a.linkSort - b.linkSort;
              return (a.p.sort_order ?? 0) - (b.p.sort_order ?? 0);
            });

            const data: Profession[] = profs.map(({ p }) => {
              const urls = buildImageUrls(p.image_url ?? null, p.image_bucket ?? null, p.image_path ?? null);

              return {
                id: String(p.id),
                name_ar: p.name_ar ?? null,
                name_en: p.name_en ?? null,
                parentId: p.parent_profession_id != null ? String(p.parent_profession_id) : null,
                imageThumbUri: urls.thumb || null,
                imageOriginalUri: urls.original || null,
              };
            });

            return {
              group_id: g.id ?? null,
              title_ar: g.name_ar ?? null,
              title_en: g.name_en ?? null,
              data,
            };
          })
          .filter((s) => s.data.length > 0);

        if (cancelled) return;

        setSectionsRaw(built);

        // ✅ Prefetch أول صور فقط
        const firstUrls: string[] = [];
        for (const s of built) {
          for (const p of s.data) {
            const u = (p.imageThumbUri || p.imageOriginalUri || "").trim();
            if (u) firstUrls.push(u);
            if (firstUrls.length >= 12) break;
          }
          if (firstUrls.length >= 12) break;
        }
        if (firstUrls.length) {
          // expo-image prefetch
          ExpoImage.prefetch(firstUrls).catch(() => {});
        }

      } catch (e: any) {
        console.log("[companies/sectors/[sector]] fetch error:", e);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sectorId, pickName]);

  /* ========================= COMPUTED ========================= */

  const childrenCountById = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sectionsRaw) {
      for (const p of s.data) {
        if (!p.parentId) continue;
        map.set(p.parentId, (map.get(p.parentId) ?? 0) + 1);
      }
    }
    return map;
  }, [sectionsRaw]);

  const visibleSections = useMemo(() => {
    const filteredByParent = sectionsRaw
      .map((s) => {
        if (selectedGroupId && s.group_id && s.group_id !== selectedGroupId) {
          return { ...s, data: [] as Profession[] };
        }
        const dataParentFiltered = s.data
          .filter((p) => {
            if (parentProfessionId) return p.parentId === parentProfessionId;
            return !p.parentId;
          })
          .filter((p) => {
            if (selectedProfessionDbId) return Number(p.id) === Number(selectedProfessionDbId);
            return true;
          })
          .map((p) => ({
            ...p,
            childrenCount: childrenCountById.get(p.id) ?? 0,
          }));

        return { ...s, data: dataParentFiltered };
      })
      .filter((s) => s.data.length > 0);

    if (!debounced) return filteredByParent;

    return filteredByParent
      .map((s) => ({
        ...s,
        data: s.data.filter((p) => pickName(p).toLowerCase().includes(debounced)),
      }))
      .filter((s) => s.data.length > 0);
  }, [sectionsRaw, debounced, pickName, parentProfessionId, childrenCountById, selectedGroupId, selectedProfessionDbId]);

  // ✅ تحويل بيانات كل Section إلى Rows (حل الكراش على Android)
  const listSections: SectionBlockRows[] = useMemo(() => {
    return visibleSections.map((s, idx) => ({
      navKey:
        `${sectorId}:${s.group_id ?? slugifyNavPiece(s.title_en || s.title_ar || `group-${idx}`)}`,
      title_ar: s.title_ar,
      title_en: s.title_en,
      data: toRows(s.data),
    }));
  }, [visibleSections, sectorId]);

  // Stable fingerprint so the reset only fires when the actual section keys change,
  // not on every new array reference (e.g. cache-load followed by identical DB data).
  const navKeysFingerprint = useMemo(
    () => listSections.map((s) => s.navKey).join("|"),
    [listSections]
  );

  useEffect(() => {
    sectionYRef.current = {};
    setActiveNavKey(listSections[0]?.navKey ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navKeysFingerprint]);

  // Sticky header indices: structure per section is [anchor, header, rows] = 3 children.
  const stickyHeaderIndices = useMemo(
    () => (parentProfessionId ? [] : listSections.map((_, i) => i * 3 + 1)),
    [parentProfessionId, listSections]
  );

  // Scroll to a section using the y position captured by its anchor onLayout.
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
    if (parentProfessionId || isManualScroll.current) return;
    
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
  }, [parentProfessionId]);

  /* ========================= ACTIONS ========================= */

  const onOpen = useCallback(
    (p: Profession) =>
      single(() => {
        const hasChildren = (p.childrenCount ?? 0) > 0;

        if (hasChildren) {
          router.push({
            pathname: "/companies/sectors/[sector]",
            params: {
              sector: sectorId,
              parentProfessionId: p.id,
              parentProfessionName: pickName(p),
              ...(caseType ? { caseType } : {}),
              _ts: Date.now().toString(),
            },
          } as any);
          return;
        }

        router.push({
          pathname: "/companies/sectors/[sector]/applicants",
          params: {
            sector: sectorId,
            professionId: p.id,
            professionName: pickName(p),
            ...(caseType ? { caseType } : {}),
            _ts: Date.now().toString(),
          },
        } as any);
      }),
    [single, router, sectorId, caseType, pickName]
  );

  const renderProfessionCard = useCallback(
    (item: Profession) => {
      const hasChildren = (item.childrenCount ?? 0) > 0;

      const thumb = (item.imageThumbUri || "").trim();
      const original = (item.imageOriginalUri || "").trim();

      const sectorThumb = (sectorThumbUri || "").trim();
      const sectorOrig = (sectorOriginalUri || "").trim();

      const useFallback = !!thumbFailed[item.id];

      const imageToShow = useFallback
        ? original || sectorOrig || ""
        : thumb || original || sectorThumb || sectorOrig || "";

      return (
        <UnifiedCard
          imageUri={imageToShow}
          title={pickName(item)}
          onPress={() => onOpen(item)}
          subtitle={hasChildren ? (isRTL ? "مهن فرعية" : "Sub-professions") : undefined}
          showSubtitleIcon={hasChildren}
          isRTL={isRTL}
          cardWidth={CARD_W}
          blurhash={BLURHASH}
          cachePolicy="memory-disk"
        />
      );
    },
    [onOpen, pickName, isRTL, sectorThumbUri, sectorOriginalUri, thumbFailed]
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: SectionBlockRows }) => (
      <View style={[styles.h3Wrap, { alignItems: isRTL ? "flex-end" : "flex-start" }]}>
        <View style={styles.h3Box}>
          <Text style={[styles.h3, { textAlign: isRTL ? "right" : "left" }]}>
            {pickName({ name_ar: section.title_ar, name_en: section.title_en })}
          </Text>
        </View>
      </View>
    ),
    [isRTL, pickName]
  );

  const headerTitle = useMemo(() => {
    const base = sectorName?.trim() ? sectorName.trim() : pickName(undefined);
    const parentTrim = parentProfessionName?.trim();
    return parentTrim ? parentTrim : base;
  }, [sectorName, parentProfessionName, pickName]);

  const headerSubtitle = useMemo(() => {
    if (parentProfessionId) return isRTL ? "اختر مهنة فرعية" : "Choose a sub-profession";
    return t("common.chooseProfessionSubtitle");
  }, [parentProfessionId, isRTL, t]);

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        animated
        translucent={Platform.OS === "android"}
        backgroundColor="transparent"
      />

      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.headerTopRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>

          <View style={{ flex: 1 }} />
          <SmartFilterHeaderButton />
        </View>

        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>{headerTitle}</Text>
          <Text style={styles.headerSubtitle}>{headerSubtitle}</Text>
        </View>
      </SafeAreaView>

      <View style={{ padding: 16, paddingBottom: 8 }}>
        <View style={styles.searchRow}>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={
              parentProfessionId
                ? isRTL
                  ? "ابحث ضمن المهن الفرعية"
                  : "Search sub-professions"
                : t("common.searchProfessionPlaceholder")
            }
            placeholderTextColor="#9aa0b4"
            style={styles.input}
            textAlign={isRTL ? "right" : "left"}
          />
        </View>
      </View>

      {!parentProfessionId && (
        <SectionNavStrip
          sections={listSections}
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
        {listSections.flatMap((section): React.ReactNode[] => {
          const nodes: React.ReactNode[] = [];

          // [0] Zero-height anchor — onLayout in a plain ScrollView gives
          // the true y within the scroll content (not cell-relative).
          nodes.push(
            <View
              key={`anc:${section.navKey}`}
              onLayout={(e) => {
                sectionYRef.current[section.navKey] = e.nativeEvent.layout.y;
              }}
            />
          );

          // [1] Section header (sticky via stickyHeaderIndices when not in sub-profession mode)
          if (!parentProfessionId) {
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
              {section.data.map((row) => (
                <View
                  key={row.rowKey}
                  style={[styles.rowWrap, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                >
                  {renderProfessionCard(row.left)}
                  {row.right ? renderProfessionCard(row.right) : <View style={{ width: CARD_W }} />}
                </View>
              ))}
            </View>
          );

          return nodes;
        })}
      </ScrollView>
    </View>
  );
}

/* ========================= STYLES ========================= */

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
  headerTopRow: {
    paddingHorizontal: 16,
    paddingTop: 10,
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: "#F5F5F5",
    alignItems: "center", justifyContent: "center",
  },

  headerRow: {
    paddingHorizontal: 16,
    paddingTop: 6,
    alignItems: "center",
  },
  headerTitle: { fontSize: 24, fontFamily: "Cairo-Black", color: "#111111", textAlign: "center" },
  headerSubtitle: {
    fontSize: 14,
    color: "#6F747A",
    marginTop: 4,
    fontFamily: "Cairo-Regular",
    textAlign: "center",
  },

  searchRow: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1.6,
    borderColor: "#f57c00",
    height: 52,
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  input: { color: "#0f172a", fontSize: 15, height: 52 },

  h3Wrap: { backgroundColor: "#f5f5f5", paddingHorizontal: 18, paddingTop: 10, paddingBottom: 6 },
  h3Box: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 6, backgroundColor: "#f57c00" },
  h3: { fontSize: 15, fontWeight: "900", color: "#ffffff" },

  rowWrap: { justifyContent: "space-between", gap: GAP, marginBottom: GAP },

});

export {};