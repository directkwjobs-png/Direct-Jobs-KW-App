// app/sectors/select.tsx

import React, { useMemo, useCallback, useRef, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  FlatList,
  StatusBar,
  Platform,
  ActivityIndicator,
  I18nManager,
  ScrollView,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { InteractionManager } from "react-native";

import { useAuth } from "@/contexts/AuthContext";
import { useMarket } from "@/contexts/MarketContext";
import { useGlobalCatalogFilter } from "@/contexts/GlobalCatalogFilterContext";
import { useSmartFilterOverlay } from "@/contexts/SmartFilterOverlayContext";
import {
  useT,
  useI18n,
  getLocalizedSectorBannerUrl,
  getLocalizedSectorImageUrls,
  APP_SECTORS_SELECT_FIELDS,
} from "@/i18n/I18nProvider";
import SmartFilterHeaderButton from "@/src/components/SmartFilterHeaderButton";
import UnifiedCard, { STANDARD_CARD_W, STANDARD_GAP, STANDARD_H_PADDING } from "@/src/components/UnifiedCard";
import { readJobSeekerSectorsCache, getLocalizedSectorName } from "@/src/lib/catalogPrefetch";
import { supabase } from "@/src/lib/supabase";
import { checkInsideMarketEligibility, showInsideMarketRestrictedAlert } from "@/src/utils/marketEligibility";

/* ========================= CONFIG ========================= */

const { width } = Dimensions.get("window");

const GAP = STANDARD_GAP;
const H_PADDING = STANDARD_H_PADDING;
const FULL_CARD_W = width - H_PADDING * 2;
const FULL_CARD_H = Math.round((FULL_CARD_W * 123) / 320);

const ORANGE = "#f57c00";

type DbSector = {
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
  image_url: string | null;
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

type UiSector = {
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

  imageThumbUri: string;
  imageOriginalUri: string;
  imageThumbUri_ar?: string;
  imageOriginalUri_ar?: string;
  imageThumbUri_en?: string;
  imageOriginalUri_en?: string;

  raw?: DbSector;
};

const isRTL_Static = I18nManager.isRTL;

/* ========================= IMAGE HELPERS ========================= */

// ✅ يبني Original URL مضمون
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

function buildThumbUrlFromOriginal(originalUrl: string, w = 640, h = 246) {
  return originalUrl;
}

function buildImageUrls(image_url?: string | null, image_bucket?: string | null, image_path?: string | null) {
  const original = buildOriginalUrl(image_url, image_bucket, image_path);
  const thumb = original ? buildThumbUrlFromOriginal(original, 640, 246) : "";
  return {
    original: original || "",
    thumb: thumb || "", // ✅ نخليه فارغ إذا ما في
  };
}

/* ========================= single-press ========================= */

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

/* ========================= MAIN ========================= */

export default function JobSeekerSelectSector() {
  const router = useRouter();
  const singlePress = useSinglePress();
  const { user } = useAuth();
  const t = useT();
  const { dir, lang } = useI18n();
  const isRTL = dir === "rtl";

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      }) as const,
    [isRTL]
  );

  const dirRow = useMemo(() => ({ flexDirection: isRTL ? "row-reverse" : "row" }) as const, [isRTL]);

  const { mode } = useLocalSearchParams<{ mode?: string }>();

  const [items, setItems] = useState<UiSector[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // ✅ أهم شي للسرعة: إذا thumbs فشلت مرة واحدة → نوقف thumbs لكل الصفحة
  // null = ما نعرف / true = شغال / false = معطل
  const [thumbsEnabled, setThumbsEnabled] = useState<boolean | null>(null);
  const { selectedSectorCode, selectedProfessionCode, selectedProfessionDbId, selectedProfessionLabel } = useGlobalCatalogFilter();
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

  const { activeCountry } = useMarket();
  const countryName = isRTL ? (activeCountry?.name_ar || "الكويت") : (activeCountry?.name_en || "Kuwait");

  const headerSubtitle = useMemo(() => {
    if (user?.role === "company") return t("jobSectorPick.v2.subtitle.companyFallback", { country: countryName });
    if (mode === "inside_kw") return t("jobSectorPick.v2.subtitle.inside_kw", { country: countryName });
    if (mode === "outside_kw") return t("jobSectorPick.v2.subtitle.outside_kw", { country: countryName });
    if (mode === "part_time_kw") return t("jobSectorPick.v2.subtitle.part_time_kw", { country: countryName });
    if (mode === "gcc" || mode === "gcc_citizen") return t("jobSectorPick.v2.subtitle.gcc") || (isRTL ? "اختر القطاع لرفع سيرتك الذاتية - مواطني دول مجلس التعاون" : "Select sector to upload CV - GCC Citizens");
    if (mode === "no_nationality") return t("jobSectorPick.v2.subtitle.no_nationality") || (isRTL ? "اختر القطاع لرفع سيرتك الذاتية - غير محددي الجنسية" : "Select sector to upload CV - No Nationality");
    if (mode === "saudi") return t("jobSectorPick.v2.subtitle.saudi") || (isRTL ? "اختر القطاع لرفع سيرتك الذاتية - الكوادر السعودية" : "Select sector to upload CV - Saudi Citizens");
    return t("jobSectorPick.v2.subtitle.default", { country: countryName });
  }, [mode, user?.role, t, countryName, isRTL]);


  const normalizeToUi = useCallback((rows: DbSector[]) => {
    const mapped = rows
      .filter((r) => r?.code && r?.is_active)
      .slice()
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map<UiSector>((r) => {
        const urls = buildImageUrls(r.image_url ?? null, r.image_bucket ?? null, r.image_path ?? null);
        const urlsAr = buildImageUrls(r.image_url_ar ?? null, r.image_bucket_ar ?? null, r.image_path_ar ?? null);
        const urlsEn = buildImageUrls(r.image_url_en ?? null, r.image_bucket_en ?? null, r.image_path_en ?? null);
        
        return {
          code: r.code,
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
          imageThumbUri: urls.thumb || "",
          imageOriginalUri: urls.original || "",
          imageThumbUri_ar: urlsAr.thumb || "",
          imageOriginalUri_ar: urlsAr.original || "",
          imageThumbUri_en: urlsEn.thumb || "",
          imageOriginalUri_en: urlsEn.original || "",
          raw: r,
        };
      });

    setItems(mapped);
  }, []);

  const fetchSectors = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = !!opts?.silent;
      if (!silent) setLoading(true);

      try {
        const { data, error } = await supabase
          .from("app_sectors")
          .select(APP_SECTORS_SELECT_FIELDS)
          .eq("is_active", true)
          .order("sort_order", { ascending: true });

        if (error) throw error;

        const rows = ((data ?? []) as unknown) as DbSector[];
        normalizeToUi(rows);
      } catch (e) {
        console.log("[sectors/select] fetch error:", e);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [normalizeToUi]
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      const cached = await readJobSeekerSectorsCache();
      if (mounted && cached?.length) {
        normalizeToUi(cached as DbSector[]);
        setLoading(false);
        await fetchSectors({ silent: true });
        return;
      }
      await fetchSectors();
    })();

    return () => {
      mounted = false;
    };
  }, [fetchSectors, normalizeToUi, lang]);

  // ✅ Prefetch بعد ما الصفحة ترسم (حتى ما يبطّئ أول فتح)
  useEffect(() => {
    if (!items.length) return;

    const task = InteractionManager.runAfterInteractions(() => {
      const firstUris: string[] = [];
      for (const s of items) {
        const row = s.raw || s;
        const uri = getLocalizedSectorBannerUrl(row, lang);
        if (uri) firstUris.push(uri);
        if (firstUris.length >= 8) break; // ✅ أقل = أسرع
      }
      if (firstUris.length) {
        ExpoImage.prefetch(firstUris).catch(() => {});
      }
    });

    return () => task.cancel?.();
  }, [items, thumbsEnabled, lang]);

  const onRefresh = useCallback(async () => {
    try {
      setRefreshing(true);
      await fetchSectors({ silent: true });
    } finally {
      setRefreshing(false);
    }
  }, [fetchSectors]);

  const goBack = useCallback(() => {
    singlePress(() => {
      try {
        // @ts-ignore
        if (typeof router.canGoBack === "function" && router.canGoBack()) {
          router.back();
          return;
        }
      } catch {}
      router.replace("/" as any);
    });
  }, [router, singlePress]);

  const goSector = useCallback(
    (sectorCode: string) =>
      singlePress(() => {
        if (user?.role === "company") {
          if (mode === "part_time_kw") {
            router.push({
              pathname: "/companies/category-applicants",
              params: { category: "part_time", sector: sectorCode },
            } as any);
            return;
          }
          if (mode === "saudi") {
            router.push({
              pathname: "/companies/category-applicants",
              params: { category: "saudi", sector: sectorCode },
            } as any);
            return;
          }
          if (mode === "gcc" || mode === "gcc_citizen") {
            router.push({
              pathname: "/companies/category-applicants",
              params: { category: "gcc", sector: sectorCode },
            } as any);
            return;
          }
          if (mode === "no_nationality") {
            router.push({
              pathname: "/companies/category-applicants",
              params: { category: "no_nationality", sector: sectorCode },
            } as any);
            return;
          }

          let caseType: string | undefined;
          if (mode === "inside_kw") caseType = "inside";
          else if (mode === "outside_kw") caseType = "outside";

          router.push({
            pathname: "/companies/sectors/[sector]",
            params: {
              sector: sectorCode,
              ...(caseType ? { caseType } : {}),
            },
          } as any);
          return;
        }

        if (mode === "inside_kw" || mode === "part_time_kw") {
          const eligibility = checkInsideMarketEligibility(user, activeCountry);
          if (!eligibility.eligible) {
            showInsideMarketRestrictedAlert(eligibility, isRTL, router);
            return;
          }
        }

        if (mode === "gcc" || mode === "gcc_citizen" || mode === "no_nationality" || mode === "saudi") {
          router.push({
            pathname: "/upload-category-cv",
            params: {
              category: mode === "gcc_citizen" ? "gcc" : mode,
              mode: mode === "gcc_citizen" ? "gcc" : mode,
              sector: sectorCode,
            },
          } as any);
          return;
        }

        router.push(`/sectors/${sectorCode}?mode=${mode || ""}` as any);
      }),
    [router, singlePress, mode, user, activeCountry, isRTL]
  );

  const applySmartFilter = useCallback(() => {
    if (selectedProfessionCode) {
      if (mode === "inside_kw" || mode === "part_time_kw") {
        const eligibility = checkInsideMarketEligibility(user, activeCountry);
        if (!eligibility.eligible) {
          showInsideMarketRestrictedAlert(eligibility, isRTL, router);
          return;
        }
      }

      if (mode === "gcc" || mode === "gcc_citizen" || mode === "no_nationality" || mode === "saudi") {
        router.push({
          pathname: "/upload-category-cv",
          params: {
            category: mode === "gcc_citizen" ? "gcc" : mode,
            mode: mode === "gcc_citizen" ? "gcc" : mode,
            sector: selectedSectorCode || "",
            professionId: String(selectedProfessionDbId || ""),
          },
        } as any);
        return;
      }

      router.push({
        pathname: "/jobs/[id]",
        params: {
          id: selectedProfessionCode,
          sector: selectedSectorCode || "",
          jobName: selectedProfessionLabel || "",
          mode: mode || "",
        },
      } as any);
      return;
    }
    if (selectedSectorCode) goSector(selectedSectorCode);
  }, [goSector, mode, router, selectedProfessionCode, selectedProfessionLabel, selectedSectorCode, selectedProfessionDbId, user, activeCountry, isRTL]);

  const applySmartFilterRef = useRef(applySmartFilter);
  useEffect(() => { applySmartFilterRef.current = applySmartFilter; }, [applySmartFilter]);

  useFocusEffect(
    useCallback(() => {
      setApplyHandler(() => applySmartFilterRef.current());
      return () => setApplyHandler(null);
    }, [setApplyHandler])
  );

  const shownItems = useMemo(() => {
    let list = items;
    if (selectedSectorCode) {
      list = list.filter((s) => s.code === selectedSectorCode);
    }
    if (activeSectorPill !== "ALL") {
      list = list.filter((s) => s.code === activeSectorPill);
    }
    return list;
  }, [items, selectedSectorCode, activeSectorPill]);

  const renderCard = useCallback(
    ({ item }: { item: UiSector }) => {
      const row = item.raw || item;
      const { original, thumb } = getLocalizedSectorImageUrls(row, lang);

      // ✅ إذا thumbsEnabled=false → استخدم original مباشرة (أسرع من طلبين)
      const uri =
        thumbsEnabled === false ? original : (thumb || original);

      return (
        <View style={{ marginBottom: GAP }}>
          <UnifiedCard
            imageUri={uri}
            title={pickDbName(item)}
            onPress={() => goSector(item.code)}
            isRTL={isRTL}
            cardWidth={FULL_CARD_W}
            cardHeight={FULL_CARD_H}
            imageOnly={true}
          />
        </View>
      );
    },
    [goSector, pickDbName, thumbsEnabled, isRTL, lang]
  );

  // ✅ ثابت: يساعد السحب + يقلل حسابات القياس
  const getItemLayout = useCallback((_: any, index: number) => {
    const rowHeight = FULL_CARD_H + GAP;
    return { length: rowHeight, offset: index * rowHeight, index };
  }, [FULL_CARD_H]);

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" animated translucent={Platform.OS === "android"} backgroundColor="transparent" />

        <SafeAreaView edges={["top"]} style={styles.headerContainer}>
          <View style={[styles.headerTopRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
              <Feather name="arrow-left" size={16} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <SmartFilterHeaderButton />
          </View>

          <View style={[styles.headerRow, { alignItems: "center" }]}>
            <Text style={[styles.headerTitle, { textAlign: "center" }]}>{t("jobSectorPick.v2.headerTitle")}</Text>
            <Text style={[styles.headerSubtitle, { textAlign: "center" }]}>{headerSubtitle}</Text>
          </View>
        </SafeAreaView>

        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color={ORANGE} />
          <Text style={{ marginTop: 10, fontSize: 13, color: "#6b7280" }}>{t("jobSectorPick.v2.loading")}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" animated translucent={Platform.OS === "android"} backgroundColor="transparent" />

      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.headerTopRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
            <Feather name="arrow-left" size={16} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
          <View style={{ flex: 1 }} />
          <SmartFilterHeaderButton />
        </View>

        <View style={[styles.headerRow, { alignItems: "center" }]}>
          <Text style={[styles.headerTitle, { textAlign: "center" }]}>{t("jobSectorPick.v2.headerTitle")}</Text>
          <Text style={[styles.headerSubtitle, { textAlign: "center" }]}>{headerSubtitle}</Text>
        </View>
      </SafeAreaView>

      <View style={[styles.h3Wrap, { alignItems: isRTL ? "flex-end" : "flex-start" }]}>
        <Text style={[styles.h3, { textAlign: isRTL ? "right" : "left" }]}>{t("jobSectorPick.v2.availableSectors")}</Text>
      </View>

      {/* Sub-Sector Pills Carousel */}
      {!loading && items.length > 0 && (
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
              const allItems = [{ code: "ALL", name_ar: "الكل", name_en: "All", sort_order: -1 }, ...items];
              return allItems.map((sec) => {
                const isActive = activeSectorPill === sec.code;
                const pillLabel = sec.code === "ALL" ? (t("common.all") || (isRTL ? sec.name_ar : sec.name_en)) : pickDbName(sec);
                return (
                  <TouchableOpacity
                    key={sec.code}
                    onLayout={(e) => {
                      pillLayouts.current[sec.code] = {
                        x: e.nativeEvent.layout.x,
                        width: e.nativeEvent.layout.width,
                      };
                    }}
                    onPress={() => onSelectPill(sec.code)}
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

      <FlatList
        data={shownItems}
        keyExtractor={(s) => s.code}
        renderItem={renderCard}
        refreshing={refreshing}
        onRefresh={onRefresh}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        getItemLayout={getItemLayout}
        removeClippedSubviews={Platform.OS === "android"}
        windowSize={5}
        maxToRenderPerBatch={8}
        updateCellsBatchingPeriod={60}
        initialNumToRender={6}
        ListEmptyComponent={
          <View style={{ padding: 24, alignItems: "center" }}>
            <Text style={[{ fontSize: 13, color: "#6b7280" }, dirText]}>{t("jobSectorPick.v2.empty")}</Text>
          </View>
        }
      />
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
    paddingBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },

  headerTopRow: {
    paddingHorizontal: 14,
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
  headerTitle: { 
    fontSize: 24, 
    color: "#111111",
    fontFamily: "Cairo-Black",
  },
  headerSubtitle: { 
    fontSize: 15, 
    color: "#6F747A", 
    marginTop: 4, 
    fontFamily: "Cairo-Regular",
  },

  h3Wrap: {
    backgroundColor: "#F7F7F7",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  h3: { 
    fontSize: 16, 
    color: ORANGE, 
    fontFamily: "Cairo-Bold",
  },

  pillsSectionWrap: {
    backgroundColor: "#F7F7F7",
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

}) as any;

export {};


