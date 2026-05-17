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
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { InteractionManager } from "react-native";

import { useAuth } from "@/contexts/AuthContext";
import { useGlobalCatalogFilter } from "@/contexts/GlobalCatalogFilterContext";
import { useSmartFilterOverlay } from "@/contexts/SmartFilterOverlayContext";
import { useT, useI18n } from "@/i18n/I18nProvider";
import SmartFilterHeaderButton from "@/src/components/SmartFilterHeaderButton";
import UnifiedCard, { STANDARD_CARD_W, STANDARD_GAP, STANDARD_H_PADDING } from "@/src/components/UnifiedCard";
import { readJobSeekerSectorsCache } from "@/src/lib/catalogPrefetch";
import { supabase } from "@/src/lib/supabase";

/* ========================= CONFIG ========================= */

const { width } = Dimensions.get("window");

const GAP = STANDARD_GAP;
const H_PADDING = STANDARD_H_PADDING;
const CARD_W = STANDARD_CARD_W;

const ORANGE = "#f57c00";

/* ========================= TYPES ========================= */

type DbSector = {
  code: string;
  name_ar?: string | null;
  name_en?: string | null;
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
};

type UiSector = {
  code: string;
  name_ar?: string | null;
  name_en?: string | null;
  sort_order: number;

  imageThumbUri: string;
  imageOriginalUri: string;
  imageThumbUri_ar?: string;
  imageOriginalUri_ar?: string;
  imageThumbUri_en?: string;
  imageOriginalUri_en?: string;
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

// ✅ يحاول يبني Thumb سريع (إذا كان render endpoint شغال)
// لكن رح نوقفه نهائياً إذا فشل مرة واحدة (لمنع طلبين لكل صورة)
function buildThumbUrlFromOriginal(originalUrl: string, w = 360, h = 220) {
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
  const thumb = original ? buildThumbUrlFromOriginal(original, 360, 220) : "";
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
  const { dir } = useI18n();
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
  const { selectedSectorCode, selectedProfessionCode, selectedProfessionLabel } = useGlobalCatalogFilter();
  const { setApplyHandler } = useSmartFilterOverlay();

  const pickDbName = useCallback(
    (row?: { name_ar?: any; name_en?: any }) => {
      const raw = isRTL ? row?.name_ar : row?.name_en;
      const v = typeof raw === "string" ? raw.trim() : "";
      return v || (isRTL ? "غير محدد" : "Unspecified");
    },
    [isRTL]
  );

  const headerSubtitle = useMemo(() => {
    if (user?.role === "company") return t("jobSectorPick.v2.subtitle.companyFallback");
    if (mode === "inside_kw") return t("jobSectorPick.v2.subtitle.inside_kw");
    if (mode === "outside_kw") return t("jobSectorPick.v2.subtitle.outside_kw");
    if (mode === "part_time_kw") return t("jobSectorPick.v2.subtitle.part_time_kw");
    return t("jobSectorPick.v2.subtitle.default");
  }, [mode, user?.role, t]);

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
          sort_order: r.sort_order ?? 0,
          imageThumbUri: urls.thumb || "",
          imageOriginalUri: urls.original || "",
          imageThumbUri_ar: urlsAr.thumb || "",
          imageOriginalUri_ar: urlsAr.original || "",
          imageThumbUri_en: urlsEn.thumb || "",
          imageOriginalUri_en: urlsEn.original || "",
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
          .select("code,name_ar,name_en,sort_order,is_active,image_url,image_bucket,image_path,image_url_ar,image_bucket_ar,image_path_ar,image_url_en,image_bucket_en,image_path_en")
          .eq("is_active", true)
          .order("sort_order", { ascending: true });

        if (error) throw error;

        const rows = (data ?? []) as DbSector[];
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
  }, [fetchSectors, normalizeToUi]);

  // ✅ Prefetch بعد ما الصفحة ترسم (حتى ما يبطّئ أول فتح)
  useEffect(() => {
    if (!items.length) return;

    const task = InteractionManager.runAfterInteractions(() => {
      const firstUris: string[] = [];
      for (const s of items) {
        // Prefetch logic: Try to get localized first, then fallback
        const originalAr = s.imageOriginalUri_ar || s.imageOriginalUri || "";
        const thumbAr = s.imageThumbUri_ar || s.imageThumbUri || "";
        const originalEn = s.imageOriginalUri_en || s.imageOriginalUri || "";
        const thumbEn = s.imageThumbUri_en || s.imageThumbUri || "";
        
        const currentOriginal = isRTL ? originalAr : originalEn;
        const currentThumb = isRTL ? thumbAr : thumbEn;

        const pick =
          thumbsEnabled === false
            ? currentOriginal.trim()
            : ((currentThumb || currentOriginal).trim());

        if (pick) firstUris.push(pick);
        if (firstUris.length >= 8) break; // ✅ أقل = أسرع
      }
      if (firstUris.length) {
        ExpoImage.prefetch(firstUris).catch(() => {});
      }
    });

    return () => task.cancel?.();
  }, [items, thumbsEnabled]);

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
          let caseType: string | undefined;
          if (mode === "inside_kw") caseType = "inside";
          else if (mode === "outside_kw") caseType = "outside";
          else if (mode === "part_time_kw") caseType = "extra";

          router.push({
            pathname: "/companies/sectors/[sector]",
            params: {
              sector: sectorCode,
              ...(caseType ? { caseType } : {}),
            },
          } as any);
          return;
        }

        router.push(`/sectors/${sectorCode}?mode=${mode || ""}` as any);
      }),
    [router, singlePress, mode, user?.role]
  );

  const applySmartFilter = useCallback(() => {
    if (selectedProfessionCode) {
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
  }, [goSector, mode, router, selectedProfessionCode, selectedProfessionLabel, selectedSectorCode]);

  const applySmartFilterRef = useRef(applySmartFilter);
  useEffect(() => { applySmartFilterRef.current = applySmartFilter; }, [applySmartFilter]);

  useFocusEffect(
    useCallback(() => {
      setApplyHandler(() => applySmartFilterRef.current());
      return () => setApplyHandler(null);
    }, [setApplyHandler])
  );

  const shownItems = useMemo(() => {
    if (!selectedSectorCode) return items;
    return items.filter((s) => s.code === selectedSectorCode);
  }, [items, selectedSectorCode]);

  const renderCard = useCallback(
    ({ item }: { item: UiSector }) => {
      const originalAr = (item.imageOriginalUri_ar || item.imageOriginalUri || "").trim();
      const thumbAr = (item.imageThumbUri_ar || item.imageThumbUri || "").trim();
      const originalEn = (item.imageOriginalUri_en || item.imageOriginalUri || "").trim();
      const thumbEn = (item.imageThumbUri_en || item.imageThumbUri || "").trim();
      
      const original = isRTL ? originalAr : originalEn;
      const thumb = isRTL ? thumbAr : thumbEn;

      // ✅ إذا thumbsEnabled=false → استخدم original مباشرة (أسرع من طلبين)
      const uri =
        thumbsEnabled === false ? original : (thumb || original);

      const canTryThumb = thumbsEnabled !== false && !!thumb && thumb !== original;

      return (
        <UnifiedCard
          imageUri={uri}
          title={pickDbName(item)}
          onPress={() => goSector(item.code)}
          isRTL={isRTL}
          cardWidth={CARD_W}
          imageOnly={true}
        />
      );
    },
    [goSector, pickDbName, thumbsEnabled, isRTL]
  );

  // ✅ ثابت: يساعد السحب + يقلل حسابات القياس
  const getItemLayout = useCallback((_: any, index: number) => {
    const rowIndex = Math.floor(index / 2);
    const rowHeight = 150 + GAP; // 150 was CARD_H + gap between rows
    return { length: rowHeight, offset: rowIndex * rowHeight, index };
  }, []);

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" animated translucent={Platform.OS === "android"} backgroundColor="transparent" />

        <LinearGradient colors={["#ff9800", "#fb8c00", ORANGE]} style={styles.headerGradient}>
          <SafeAreaView edges={["top"]}>
            <View style={[styles.headerTopRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
                <Feather name="arrow-left" size={20} color="#fff" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
              </TouchableOpacity>
              <View style={{ flex: 1 }} />
              <SmartFilterHeaderButton />
            </View>

            <View style={[styles.headerRow, { alignItems: "center" }]}>
              <Text style={[styles.headerTitle, { textAlign: "center" }]}>{t("jobSectorPick.v2.headerTitle")}</Text>
              <Text style={[styles.headerSubtitle, { textAlign: "center" }]}>{headerSubtitle}</Text>
            </View>
          </SafeAreaView>
        </LinearGradient>

        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color={ORANGE} />
          <Text style={{ marginTop: 10, fontSize: 13, color: "#6b7280" }}>{t("jobSectorPick.v2.loading")}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" animated translucent={Platform.OS === "android"} backgroundColor="transparent" />

      <LinearGradient colors={["#ff9800", "#fb8c00", ORANGE]} style={styles.headerGradient}>
        <SafeAreaView edges={["top"]}>
          <View style={[styles.headerTopRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
              <Feather name="arrow-left" size={20} color="#fff" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <SmartFilterHeaderButton />
          </View>

          <View style={[styles.headerRow, { alignItems: "center" }]}>
            <Text style={[styles.headerTitle, { textAlign: "center" }]}>{t("jobSectorPick.v2.headerTitle")}</Text>
            <Text style={[styles.headerSubtitle, { textAlign: "center" }]}>{headerSubtitle}</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <View style={styles.h3Wrap}>
        <Text style={styles.h3}>{t("jobSectorPick.v2.availableSectors")}</Text>
      </View>

      <FlatList
        data={shownItems}
        keyExtractor={(s) => s.code}
        renderItem={renderCard}
        numColumns={2}
        refreshing={refreshing}
        onRefresh={onRefresh}
        columnWrapperStyle={[styles.rowWrap, dirRow]}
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
  container: { flex: 1, backgroundColor: "#f5f5f5" },

  headerGradient: { paddingTop: Platform.OS === "android" ? 28 : 0, paddingBottom: 14 },

  headerTopRow: {
    paddingHorizontal: 12,
    paddingTop: 10,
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

  headerRow: { paddingHorizontal: 16, paddingTop: 6 },
  headerTitle: { 
    fontSize: 26, 
    color: "#fff",
    fontFamily: isRTL_Static ? 'Almarai-ExtraBold' : 'Inter-Black',
    fontWeight: Platform.OS === 'ios' ? undefined : '900',
  },
  headerSubtitle: { 
    fontSize: 18, 
    color: "#fff", 
    marginTop: 6, 
    fontFamily: isRTL_Static ? 'Almarai-Bold' : 'Inter-Bold',
    fontWeight: Platform.OS === 'ios' ? undefined : '700',
  },

  h3Wrap: {
    backgroundColor: "#eeeeee",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.08)",
    alignItems: "flex-end",
  },
  h3: { 
    fontSize: 18, 
    color: ORANGE, 
    textAlign: "right",
    fontFamily: isRTL_Static ? 'Almarai-ExtraBold' : 'Inter-Black',
    fontWeight: Platform.OS === 'ios' ? undefined : '900',
  },

  listContent: { paddingHorizontal: H_PADDING, paddingTop: 14, paddingBottom: 0 },

  rowWrap: { justifyContent: "space-between", gap: GAP, marginBottom: GAP },

}) as any;

export {};


