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
  Platform,
  InteractionManager,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useT, useI18n } from "@/i18n/I18nProvider";
import { useGlobalCatalogFilter } from "@/contexts/GlobalCatalogFilterContext";
import { useSmartFilterOverlay } from "@/contexts/SmartFilterOverlayContext";
import SmartFilterHeaderButton from "@/src/components/SmartFilterHeaderButton";
import UnifiedCard, { STANDARD_CARD_W, STANDARD_GAP, STANDARD_H_PADDING } from "@/src/components/UnifiedCard";
import { readCompanySectorsCache } from "@/src/lib/catalogPrefetch";
import { supabase } from "@/src/lib/supabase";
import { Feather } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";

/* ========================= CONFIG ========================= */

const { width } = Dimensions.get("window");

const GAP = STANDARD_GAP;
const H_PADDING = STANDARD_H_PADDING;
const CARD_W = STANDARD_CARD_W;
const ORANGE = "#f57c00";

/** ✅ Blurhash placeholder (بدل الأبيض) */
const BLURHASH = "LGF5]+Yk^6#M@-5c,1J5@[or[Q6.";

/** ✅ حجم thumbnail (أصغر = أسرع) */
const THUMB_W = Math.min(900, Math.max(320, CARD_W * 2)); // retina
const THUMB_H = Math.min(600, Math.max(180, 90 * 2)); // 90 was MEDIA_H
const IMG_TRANSFORM = {
  width: THUMB_W,
  height: THUMB_H,
  resize: "cover" as const,
  quality: 75,
};

type CaseType = "inside" | "outside" | "extra";

type Sector = {
  id: string;
  name_ar?: string | null;
  name_en?: string | null;
  sort_order: number;
  imageUri: string; // ✅ from DB
};

type SectorRow = {
  code: string;
  name_ar?: string | null;
  name_en?: string | null;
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
 * ✅ يبني رابط الصورة بأسرع شكل:
 * - لو عندك image_url جاهز -> يستخدمه
 * - لو bucket/path -> يستخدم supabase getPublicUrl مع transform (thumbnail)
 * - fallback لو transform ما اشتغل
 */
function buildSectorImageUrl(row: SectorRow, isRTL: boolean = false): string {
  const urlField = isRTL ? row.image_url_ar : row.image_url_en;
  const bucketField = isRTL ? row.image_bucket_ar : row.image_bucket_en;
  const pathField = isRTL ? row.image_path_ar : row.image_path_en;

  const direct = (typeof urlField === "string" ? urlField : typeof row.image_url === "string" ? row.image_url : "")?.trim();

  if (direct && direct.startsWith("http")) {
    if (direct.includes("/storage/v1/object/public/")) {
      const base = direct.replace(
        "/storage/v1/object/public/",
        "/storage/v1/render/image/public/"
      );
      const join = base.includes("?") ? "&" : "?";
      return `${base}${join}width=${IMG_TRANSFORM.width}&height=${IMG_TRANSFORM.height}&resize=${IMG_TRANSFORM.resize}&quality=${IMG_TRANSFORM.quality}`;
    }
    return direct;
  }

  const bucket = (typeof bucketField === "string" ? bucketField : typeof row.image_bucket === "string" ? row.image_bucket : "")?.trim();
  const path = (typeof pathField === "string" ? pathField : typeof row.image_path === "string" ? row.image_path : "")?.trim();

  if (bucket && path) {
    try {
      const pubT = supabase.storage.from(bucket).getPublicUrl(path, { transform: IMG_TRANSFORM });
      const urlT = pubT?.data?.publicUrl || "";
      if (urlT) return urlT;
    } catch {}

    try {
      const pub = supabase.storage.from(bucket).getPublicUrl(path);
      return pub?.data?.publicUrl || "";
    } catch {}

    return "";
  }

  return "";
}

/* ========================= MAIN ========================= */

export default function CompaniesSelectSector() {
  const router = useRouter();
  const single = useSinglePress();
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const dirText = {
    textAlign: isRTL ? "right" : "left",
    writingDirection: isRTL ? "rtl" : "ltr",
  } as const;

  const dirRow = { flexDirection: isRTL ? "row-reverse" : "row" } as const;

  const { caseType: caseTypeParam } = useLocalSearchParams<{ caseType?: string }>();
  const normalized = (caseTypeParam || "").toString().toLowerCase();
  const isAllMode = normalized === "all";

  let viewCase: CaseType = "inside";
  if (normalized.includes("outside")) viewCase = "outside";
  else if (normalized.includes("extra") || normalized.includes("part")) viewCase = "extra";
  else if (normalized.includes("inside")) viewCase = "inside";

  const headerSubtitleText = isAllMode
    ? t("companiesSectorPick.v2.subtitle.all")
    : viewCase === "extra"
    ? t("companiesSectorPick.v2.subtitle.extra")
    : viewCase === "outside"
    ? t("companiesSectorPick.v2.subtitle.outside")
    : t("companiesSectorPick.v2.subtitle.inside");

  const [sectors, setSectors] = useState<Sector[]>([]);
  const [loading, setLoading] = useState(true);
  const { selectedSectorCode, selectedProfessionDbId, selectedProfessionLabel } = useGlobalCatalogFilter();
  const { setApplyHandler } = useSmartFilterOverlay();

  const pickDbName = useCallback(
    (row?: { name_ar?: any; name_en?: any }) => {
      const raw = isRTL ? row?.name_ar : row?.name_en;
      const v = typeof raw === "string" ? raw.trim() : "";
      return v || (isRTL ? "غير محدد" : "Unspecified");
    },
    [isRTL]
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
        sort_order: r.sort_order ?? 0,
        imageUri: buildSectorImageUrl(r, isRTL),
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
  }, [isRTL]);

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
        .select("code,name_ar,name_en,sort_order,is_active,image_url,image_bucket,image_path,image_url_ar,image_bucket_ar,image_path_ar,image_url_en,image_bucket_en,image_path_en")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (cancelled) return;

      if (error) {
        console.log("[companies/sectors/select] fetch error:", error);
        if (!cancelled) setLoading(false);
        return;
      }

      const rows = (data || []) as SectorRow[];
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
        const forwardCaseType = isAllMode && caseTypeParam ? caseTypeParam : viewCase;

        router.push({
          pathname: "/companies/sectors/[sector]",
          params: {
            sector: sectorId,
            caseType: forwardCaseType,
          },
        } as any);
      }),
    [router, single, viewCase, isAllMode, caseTypeParam]
  );

  const applySmartFilter = useCallback(() => {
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
    if (!selectedSectorCode) return sectors;
    return sectors.filter((s) => s.id === selectedSectorCode);
  }, [sectors, selectedSectorCode]);

  const renderCard = useCallback(
    ({ item }: { item: Sector }) => (
      <UnifiedCard
        imageUri={item.imageUri}
        title={pickDbName(item)}
        onPress={() => goSector(item.id)}
        isRTL={isRTL}
        cardWidth={CARD_W}
        blurhash={BLURHASH}
        cachePolicy="memory-disk"
        imageOnly={true}
      />
    ),
    [goSector, pickDbName, isRTL]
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
              size={20}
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
          numColumns={2}
          columnWrapperStyle={[styles.rowWrap, dirRow]}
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
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },

  headerRow: { paddingHorizontal: 16, paddingTop: 6 },
  headerTitle: { fontSize: 26, fontFamily: "Cairo-Black", color: "#111111" },
  headerSubtitle: {
    fontSize: 16,
    color: "#6F747A",
    marginTop: 6,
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

  listContent: { paddingHorizontal: H_PADDING, paddingTop: 14, paddingBottom: 0 },

  rowWrap: { justifyContent: "space-between", gap: GAP, marginBottom: GAP },

}) as any;

export {};


