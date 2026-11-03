// app/companies/sectors/select.tsx

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  FlatList,
  StatusBar,
  InteractionManager,
  ActivityIndicator,
  ScrollView,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  useT,
  useI18n,
  getLocalizedSectorBannerUrl,
  getLocalizedSectorImageUrls,
  APP_SECTORS_SELECT_FIELDS,
} from "@/i18n/I18nProvider";
import { useMarket } from "@/contexts/MarketContext";
import { useGlobalCatalogFilter } from "@/contexts/GlobalCatalogFilterContext";
import { useSmartFilterOverlay } from "@/contexts/SmartFilterOverlayContext";
import SmartFilterHeaderButton from "@/src/components/SmartFilterHeaderButton";
import UnifiedCard, { STANDARD_CARD_W, STANDARD_GAP, STANDARD_H_PADDING } from "@/src/components/UnifiedCard";
import { readCompanySectorsCache, getLocalizedSectorName } from "@/src/lib/catalogPrefetch";
import { supabase } from "@/src/lib/supabase";
import { Feather } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";

/* ========================= CONFIG ========================= */

const { width } = Dimensions.get("window");

const GAP = STANDARD_GAP;
const H_PADDING = STANDARD_H_PADDING;
const FULL_CARD_W = width - H_PADDING * 2;
const FULL_CARD_H = Math.round((FULL_CARD_W * 123) / 320);
const ORANGE = "#f57c00";

/** ✅ Blurhash placeholder (بدل الأبيض) */
const BLURHASH = "LGF5]+Yk^6#M@-5c,1J5@[or[Q6.";

/** ✅ حجم thumbnail (أصغر = أسرع) */
const THUMB_W = Math.min(900, Math.max(320, FULL_CARD_W * 2)); // retina
const THUMB_H = Math.min(600, Math.max(180, FULL_CARD_H * 2));
const IMG_TRANSFORM = {
  width: THUMB_W,
  height: THUMB_H,
  resize: "cover" as const,
  quality: 75,
};

type CaseType = "inside" | "outside" | "extra" | "saudi";

type Sector = {
  id: string;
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
  imageUri: string; // ✅ from DB
  raw?: SectorRow;
};

type SectorRow = {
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
  sort_order: number;
  is_active: boolean;

  // ✅ image fields from DB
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

/* ========================= single-press hook ========================= */

function useSinglePress(delay = 420) {
  const locked = useRef(false);
  return useCallback(
    (fn: () => void) => {
      if (locked.current) return;
      locked.current = true;
      try {
        fn();
      } finally {
        setTimeout(() => {
          locked.current = false;
        }, delay);
      }
    },
    [delay]
  );
}

/**
 * ✅ يبني رابط الصورة بأسرع شكل مع دعم جميع اللغات والـ Fallback الذكي
 */
function buildSectorImageUrl(row: SectorRow, lang: string = "ar"): string {
  return getLocalizedSectorBannerUrl(row, lang, IMG_TRANSFORM);
}

/* ========================= MAIN ========================= */

export default function CompaniesSelectSector() {
  const router = useRouter();
  const single = useSinglePress();
  const t = useT();
  const { dir, lang } = useI18n();
  const isRTL = dir === "rtl";

  const dirText = {
    textAlign: isRTL ? "right" : "left",
    writingDirection: isRTL ? "rtl" : "ltr",
  } as const;

  const dirRow = { flexDirection: isRTL ? "row-reverse" : "row" } as const;

  const { caseType: caseTypeParam } = useLocalSearchParams<{ caseType?: string }>();
  const normalized = (caseTypeParam || "").toString().toLowerCase();
  const isAllMode = normalized === "all";

  /**
   * ✅ Category mode (GCC citizens / No-nationality / Saudi citizens / Part-time / Inside / Outside):
   * sector banners → sector applications grid directly (skips the professions screen).
   * The grid lives in /companies/category-applicants with a Group → Profession filter.
   */
  type CategoryMode = "gcc" | "no_nationality" | "saudi" | "part_time" | "inside" | "outside";
  const categoryMode: CategoryMode | null =
    normalized === "gcc" || normalized === "gcc_citizen"
      ? "gcc"
      : normalized.includes("no_nationality") || normalized.includes("no-nationality")
      ? "no_nationality"
      : normalized.includes("saudi")
      ? "saudi"
      : normalized.includes("extra") || normalized.includes("part")
      ? "part_time"
      : normalized.includes("outside")
      ? "outside"
      : normalized.includes("inside")
      ? "inside"
      : null;

  let viewCase: CaseType = "inside";
  if (normalized.includes("outside")) viewCase = "outside";
  else if (normalized.includes("extra") || normalized.includes("part")) viewCase = "extra";
  else if (normalized.includes("inside")) viewCase = "inside";

  const { activeCountry } = useMarket();
  const countryName = isRTL ? (activeCountry?.name_ar || "الكويت") : (activeCountry?.name_en || "Kuwait");

  const categorySubtitleText =
    categoryMode === "gcc"
      ? t("companiesSectorPick.v2.subtitle.gcc") || (isRTL ? "اختر القطاع لتصفح طلبات مواطني دول مجلس التعاون" : "Pick a sector to browse GCC citizens applications")
      : categoryMode === "no_nationality"
      ? t("companiesSectorPick.v2.subtitle.no_nationality") || (isRTL ? "اختر القطاع لتصفح طلبات غير محددي الجنسية" : "Pick a sector to browse no-nationality applications")
      : categoryMode === "saudi"
      ? t("companiesSectorPick.v2.subtitle.saudi") || (isRTL ? "اختر القطاع لتصفح طلبات الكوادر السعودية" : "Pick a sector to browse Saudi citizens applications")
      : categoryMode === "part_time"
      ? t("companiesSectorPick.v2.subtitle.extra", { country: countryName })
      : categoryMode === "outside"
      ? t("companiesSectorPick.v2.subtitle.outside", { country: countryName })
      : categoryMode === "inside"
      ? t("companiesSectorPick.v2.subtitle.inside", { country: countryName })
      : "";

  const headerSubtitleText = categoryMode
    ? categorySubtitleText
    : isAllMode
    ? t("companiesSectorPick.v2.subtitle.all", { country: countryName })
    : viewCase === "extra"
    ? t("companiesSectorPick.v2.subtitle.extra", { country: countryName })
    : viewCase === "outside"
    ? t("companiesSectorPick.v2.subtitle.outside", { country: countryName })
    : t("companiesSectorPick.v2.subtitle.inside", { country: countryName });

  const [sectors, setSectors] = useState<Sector[]>([]);
  const [loading, setLoading] = useState(true);
  const { selectedSectorCode, selectedProfessionDbId, selectedProfessionLabel } = useGlobalCatalogFilter();
  const { setApplyHandler } = useSmartFilterOverlay();

  const [activeSectorPill, setActiveSectorPill] = useState<string | "ALL">("ALL");
  const pillsScrollRef = useRef<ScrollView>(null);
  const pillLayouts = useRef<Record<string, { x: number; width: number }>>({});

  const scrollToPill = useCallback((id: string, animated = true) => {
    const layout = pillLayouts.current[id];
    if (layout && pillsScrollRef.current) {
      const scrollX = layout.x - width / 2 + layout.width / 2;
      pillsScrollRef.current.scrollTo({ x: Math.max(0, scrollX), animated });
    }
  }, []);

  const onSelectPill = useCallback((id: string) => {
    setActiveSectorPill(id);
    scrollToPill(id, true);
  }, [scrollToPill]);

  const pickDbName = useCallback(
    (row?: any) => {
      const loc = getLocalizedSectorName(row, lang);
      if (loc) return loc;
      const raw = isRTL ? row?.name_ar : row?.name_en;
      const v = typeof raw === "string" ? raw.trim() : "";
      return v || (isRTL ? "غير محدد" : "Unspecified");
    },
    [isRTL, lang]
  );

  const normalize = useCallback((rows: SectorRow[]) => {
    const mapped: Sector[] = rows
      .filter((r) => r?.code && r?.is_active)
      .slice()
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((r) => ({
        id: r.code,
        name_ar: r.name_ar ?? null,
        name_en: r.name_en ?? null,
        name_hi: r.name_hi ?? null,
        name_ur: r.name_ur ?? null,
        name_bn: r.name_bn ?? null,
        name_tl: r.name_tl ?? null,
        name_in: r.name_in ?? null,
        name_ml: r.name_ml ?? null,
        name_te: r.name_te ?? null,
        name_ta: r.name_ta ?? null,
        sort_order: r.sort_order ?? 0,
        imageUri: buildSectorImageUrl(r, lang),
        raw: r,
      }));

    setSectors(mapped);

    /**
     * ✅ بدل ما ننزل كل الصور فوراً (ممكن يبطّئ الشاشة):
     * - ننزل أول 12 صورة فقط
     * - بعد ما يخلص رندر الـ UI
     */
    InteractionManager.runAfterInteractions(() => {
      const firstUris = mapped
        .slice(0, 12)
        .map((s) => s.imageUri)
        .filter(Boolean);

      if (firstUris.length) ExpoImage.prefetch(firstUris).catch(() => {});
    });
  }, [lang]);

  const goBack = useCallback(() => {
    single(() => {
      try {
        // @ts-ignore
        if (typeof router.canGoBack === "function" && router.canGoBack()) {
          router.back();
          return;
        }
      } catch {}
      router.replace("/" as any);
    });
  }, [router, single]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cached = await readCompanySectorsCache();
      if (!cancelled && cached?.length) {
        normalize(cached as SectorRow[]);
        setLoading(false);
      }

      const { data, error } = await supabase
        .from("app_sectors")
        .select(APP_SECTORS_SELECT_FIELDS)
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (cancelled) return;

      if (error) {
        console.log("[companies/sectors/select] fetch error:", error);
        if (!cancelled) setLoading(false);
        return;
      }

      const rows = ((data || []) as unknown) as SectorRow[];
      normalize(rows);
      if (!cancelled) setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [normalize]);

  const goSector = useCallback(
    (sectorId: string) =>
      single(() => {
        // ✅ GCC / No-nationality / Saudi → sector applications grid directly
        if (categoryMode) {
          router.push({
            pathname: "/companies/category-applicants",
            params: { category: categoryMode, sector: sectorId },
          } as any);
          return;
        }

        const forwardCaseType = isAllMode && caseTypeParam ? caseTypeParam : viewCase;

        router.push({
          pathname: "/companies/sectors/[sector]",
          params: {
            sector: sectorId,
            caseType: forwardCaseType,
          },
        } as any);
      }),
    [router, single, viewCase, isAllMode, caseTypeParam, categoryMode]
  );

  const applySmartFilter = useCallback(() => {
    // ✅ Category mode: open the sector grid, pre-filtered by the picked profession (if any)
    if (categoryMode && selectedSectorCode) {
      router.push({
        pathname: "/companies/category-applicants",
        params: {
          category: categoryMode,
          sector: selectedSectorCode,
          ...(selectedProfessionDbId ? { professionId: String(selectedProfessionDbId) } : {}),
        },
      } as any);
      return;
    }

    if (selectedProfessionDbId && selectedSectorCode) {
      const forwardCaseType = isAllMode && caseTypeParam ? caseTypeParam : viewCase;
      router.push({
        pathname: "/companies/sectors/[sector]/applicants",
        params: {
          sector: selectedSectorCode,
          professionId: String(selectedProfessionDbId),
          professionName: selectedProfessionLabel || "",
          caseType: forwardCaseType,
        },
      } as any);
      return;
    }
    if (selectedSectorCode) goSector(selectedSectorCode);
  }, [
    caseTypeParam,
    categoryMode,
    goSector,
    isAllMode,
    router,
    selectedProfessionDbId,
    selectedProfessionLabel,
    selectedSectorCode,
    viewCase,
  ]);

  const applySmartFilterRef = useRef(applySmartFilter);
  useEffect(() => { applySmartFilterRef.current = applySmartFilter; }, [applySmartFilter]);

  useFocusEffect(
    useCallback(() => {
      setApplyHandler(() => applySmartFilterRef.current());
      return () => setApplyHandler(null);
    }, [setApplyHandler])
  );

  const shownSectors = useMemo(() => {
    let list = sectors;
    if (selectedSectorCode) {
      list = list.filter((s) => s.id === selectedSectorCode);
    }
    if (activeSectorPill !== "ALL") {
      list = list.filter((s) => s.id === activeSectorPill);
    }
    return list;
  }, [sectors, selectedSectorCode, activeSectorPill]);

  const renderCard = useCallback(
    ({ item }: { item: Sector }) => {
      const uri = item.raw ? buildSectorImageUrl(item.raw, lang) : item.imageUri;
      return (
        <View style={{ marginBottom: GAP }}>
          <UnifiedCard
            imageUri={uri}
            title={pickDbName(item)}
            onPress={() => goSector(item.id)}
            isRTL={isRTL}
            cardWidth={FULL_CARD_W}
            cardHeight={FULL_CARD_H}
            blurhash={BLURHASH}
            cachePolicy="memory-disk"
            imageOnly={true}
          />
        </View>
      );
    },
    [goSector, pickDbName, isRTL, lang]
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
        <View style={[styles.headerTopRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
            <Feather
              name="arrow-left"
              size={16}
              color="#333333"
              style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
            />
          </TouchableOpacity>

          <View style={{ flex: 1 }} />
          <SmartFilterHeaderButton />
        </View>

        <View style={[styles.headerRow, { alignItems: "center" }]}>
          <Text style={[styles.headerTitle, { textAlign: "center" }]}>
            {t("companiesSectorPick.v2.headerTitle")}
          </Text>
          <Text style={[styles.headerSubtitle, { textAlign: "center" }]}>
            {headerSubtitleText}
          </Text>
        </View>
      </SafeAreaView>

      <View style={styles.h3Wrap}>
        <Text style={styles.h3}>{t("companiesSectorPick.v2.availableSectors")}</Text>
      </View>

      {/* Sub-Sector Pills Carousel */}
      {!loading && sectors.length > 0 && (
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
              const allSectors = [{ id: "ALL", name_ar: "الكل", name_en: "All", sort_order: -1, imageUri: "" }, ...sectors];
              return allSectors.map((sec) => {
                const isActive = activeSectorPill === sec.id;
                const pillLabel = sec.id === "ALL" ? (t("common.all") || (isRTL ? sec.name_ar : sec.name_en)) : pickDbName(sec);
                return (
                  <TouchableOpacity
                    key={sec.id}
                    onLayout={(e) => {
                      pillLayouts.current[sec.id] = {
                        x: e.nativeEvent.layout.x,
                        width: e.nativeEvent.layout.width,
                      };
                    }}
                    onPress={() => onSelectPill(sec.id)}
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

      {loading && sectors.length === 0 ? (
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color="#f57c00" />
          <Text style={{ marginTop: 10, fontSize: 13, color: "#6b7280" }}>
            {t("jobSectorPick.v2.loading")}
          </Text>
        </View>
      ) : (
        <FlatList
          data={shownSectors}
          keyExtractor={(s) => String(s.id)}
          renderItem={renderCard}
          ListHeaderComponent={
            categoryMode === "part_time" ? (
              <TouchableOpacity
                style={styles.browseAllCard}
                activeOpacity={0.88}
                onPress={() =>
                  single(() => {
                    router.push({
                      pathname: "/companies/category-applicants",
                      params: { category: "part_time" },
                    } as any);
                  })
                }
              >
                <View style={[styles.browseAllInner, dirRow]}>
                  <View style={styles.browseAllIconWrap}>
                    <Feather name="users" size={20} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1, marginHorizontal: 12 }}>
                    <Text style={[styles.browseAllTitle, dirText]}>
                      {isRTL ? "عرض جميع المتقدمين للدوام الجزئي" : "View All Part-Time Applicants"}
                    </Text>
                    <Text style={[styles.browseAllSub, dirText]}>
                      {isRTL ? "تصفح كافة المتقدمين في كل القطاعات دفعة واحدة" : "Browse all applicants across all sectors at once"}
                    </Text>
                  </View>
                  <Feather
                    name={isRTL ? "chevron-left" : "chevron-right"}
                    size={20}
                    color="#FF5B00"
                  />
                </View>
              </TouchableOpacity>
            ) : null
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          updateCellsBatchingPeriod={16}
          windowSize={7}
        />
      )}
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
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },

  headerRow: { paddingHorizontal: 16, paddingTop: 6 },
  headerTitle: { fontSize: 21, fontFamily: "Cairo-Black", color: "#111111" },
  headerSubtitle: {
    fontSize: 13,
    color: "#6F747A",
    marginTop: 4,
    fontFamily: "Cairo-Regular",
  },

  h3Wrap: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    alignItems: "flex-end",
  },
  h3: { fontSize: 16, fontFamily: "Cairo-Bold", color: ORANGE, textAlign: "right" },

  pillsSectionWrap: {
    backgroundColor: "#FFFFFF",
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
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

  listContent: { paddingHorizontal: H_PADDING, paddingTop: 14, paddingBottom: 0 },

  rowWrap: { justifyContent: "space-between", gap: GAP, marginBottom: GAP },

  browseAllCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: "#FF8C00",
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: "#FF5B00",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  browseAllInner: {
    alignItems: "center",
  },
  browseAllIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FF5B00",
    alignItems: "center",
    justifyContent: "center",
  },
  browseAllTitle: {
    fontSize: 14.5,
    fontFamily: "Cairo-Bold",
    color: "#111827",
  },
  browseAllSub: {
    fontSize: 11.5,
    fontFamily: "Cairo-Regular",
    color: "#6B7280",
    marginTop: 2,
  },
}) as any;

export {};


