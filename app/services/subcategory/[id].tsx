import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, FlatList, TextInput, Dimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";

import { useI18n } from "@/i18n/I18nProvider";
import {
  useServiceAdsQuery,
  useServiceChildCategoriesQuery,
  useServiceSubcategoriesQuery,
} from "@/src/lib/servicesMarketplace";
import { useMarket } from "@/contexts/MarketContext";
import CommercialContactPills from "@/src/components/CommercialContactPills";
import PinBadge from "@/src/components/PinBadge";

const ORANGE = "#f57c00";
const { width: SCREEN_W } = Dimensions.get("window");
const AD_COL_GAP = 10;
const AD_H_PAD = 14;
const AD_CARD_W = Math.floor((SCREEN_W - AD_H_PAD * 2 - AD_COL_GAP) / 2);
const AD_IMAGE_H = Math.floor(AD_CARD_W * 0.65);

const CHILD_ICON_MAP: Record<string, string> = {
  cleaning: "broom",
  plumbing: "pipe",
  electrical: "lightning-bolt-outline",
  carpentry: "hammer-wrench",
  painting: "format-paint",
  moving: "truck-outline",
  gardening: "flower-outline",
  ac: "air-conditioner",
  security: "shield-lock-outline",
  cooking: "chef-hat",
  delivery: "moped-outline",
  tutoring: "school-outline",
  design: "palette-outline",
  photography: "camera-outline",
  tailoring: "content-cut",
  beauty: "face-woman-shimmer-outline",
  health: "stethoscope",
  tech: "laptop",
  legal: "scale-balance",
  accounting: "calculator-variant-outline",
};

function getChildIcon(slug: string | null): string {
  if (!slug) return "tag-outline";
  const key = slug.replace(/[\s_-]/g, "").toLowerCase();
  return CHILD_ICON_MAP[key] || "tag-outline";
}

type ChildFilterItem = { id: string; name_ar: string; name_en: string | null; slug?: string | null; icon?: string | null };

export default function ServiceSubcategoryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const subcategoryId = String(id || "");
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const { activeCountry } = useMarket();
  const [q, setQ] = useState("");
  const [selectedChildId, setSelectedChildId] = useState<string>("all");

  const { data: allSub = [] } = useServiceSubcategoriesQuery();
  const { data: childCategories = [] } = useServiceChildCategoriesQuery(subcategoryId || undefined);
  const { data = [], isLoading } = useServiceAdsQuery({
    subcategoryId,
    childCategoryId: selectedChildId === "all" ? undefined : selectedChildId,
    q,
    status: "active",
    countryCode: activeCountry?.market_code || undefined,
  });
  const subcategory = useMemo(() => allSub.find((s) => s.id === subcategoryId), [allSub, subcategoryId]);

  const filterItems: ChildFilterItem[] = useMemo(
    () => [{ id: "all", name_ar: "الكل", name_en: "All", slug: null }, ...childCategories],
    [childCategories]
  );

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[styles.backBtn, isRTL ? { right: 16 } : { left: 16 }]}
            activeOpacity={0.8}
          >
            <Feather
              name="arrow-left"
              size={20}
              color="#333333"
              style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
            />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {subcategory ? (isRTL ? subcategory.name_ar : subcategory.name_en || subcategory.name_ar) : (isRTL ? "الخدمات" : "Services")}
          </Text>
        </View>
      </SafeAreaView>

      {/* Search bar */}
      <View style={[styles.searchRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
        <Feather name="search" size={16} color="#6B7280" />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={isRTL ? "ابحث..." : "Search..."}
          placeholderTextColor="#9CA3AF"
          style={[styles.searchInput, { textAlign: isRTL ? "right" : "left" }]}
        />
      </View>

      {/* Child category icon-card filter grid */}
      {childCategories.length > 0 && (
        <View style={styles.filterWrap}>
          <FlatList
            data={filterItems}
            keyExtractor={(item) => item.id}
            numColumns={4}
            scrollEnabled={false}
            columnWrapperStyle={{ gap: 8 }}
            contentContainerStyle={{ gap: 8 }}
            renderItem={({ item }) => {
              const isActive = selectedChildId === item.id;
              const isIconUrl = !!item.icon && (item.icon.startsWith("http") || item.icon.startsWith("https"));
              const iconName = item.id === "all"
                ? "view-grid-outline"
                : (item.icon && !isIconUrl
                    ? (CHILD_ICON_MAP[item.icon.replace(/[\s_-]/g, "").toLowerCase()] || getChildIcon(item.slug ?? null))
                    : getChildIcon(item.slug ?? null));
              return (
                <TouchableOpacity
                  style={styles.filterCard}
                  onPress={() => setSelectedChildId(item.id)}
                  activeOpacity={0.85}
                >
                  <View style={[styles.filterIconBg, isActive && styles.filterIconBgActive]}>
                    {isIconUrl ? (
                      <ExpoImage source={{ uri: item.icon! }} style={styles.filterIconImg} contentFit="contain" />
                    ) : (
                      <MaterialCommunityIcons
                        name={iconName as any}
                        size={29}
                        color={isActive ? ORANGE : "#6B7280"}
                      />
                    )}
                  </View>
                  <Text
                    style={[styles.filterLabel, isActive && styles.filterLabelActive]}
                    numberOfLines={2}
                  >
                    {isRTL ? item.name_ar : item.name_en || item.name_ar}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      )}

      {/* Ad grid */}
      {isLoading ? (
        <Text style={styles.loading}>{isRTL ? "جار التحميل..." : "Loading..."}</Text>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(i) => i.id}
          numColumns={2}
          columnWrapperStyle={{ gap: AD_COL_GAP }}
          contentContainerStyle={{ paddingHorizontal: AD_H_PAD, paddingTop: 14, paddingBottom: 20, gap: AD_COL_GAP }}
          renderItem={({ item }) => {
            const cover = (item.images || []).find((x) => x.is_cover) || item.images?.[0];
            return (
              <TouchableOpacity
                style={styles.adCard}
                activeOpacity={0.9}
                onPress={() => router.push(`/services/ad/${item.id}` as any)}
              >
                <PinBadge
                  isPinned={
                    item.pin_status === "active" &&
                    !!item.pin_expires_at &&
                    new Date(String(item.pin_expires_at)).getTime() > Date.now()
                  }
                  isRTL={isRTL}
                  compact
                  overlay
                />
                {/* Cover image */}
                <View style={styles.adImageWrap}>
                  {cover?.public_url ? (
                    <ExpoImage source={{ uri: cover.public_url }} style={styles.adImage} contentFit="cover" />
                  ) : (
                    <View style={styles.adImageFallback}>
                      <MaterialCommunityIcons name="image-outline" size={28} color="#fdba74" />
                    </View>
                  )}
                </View>
                {/* Info area */}
                <View style={styles.adInfo}>
                  <Text style={[styles.adTitle, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={2}>
                    {item.title}
                  </Text>
                  {typeof item.price === "number" && (
                    <Text style={[styles.adPrice, { textAlign: isRTL ? "right" : "left" }]}>
                      {item.price} {item.currency || "KWD"}
                    </Text>
                  )}
                  <CommercialContactPills
                    whatsappCountryCode={item.whatsapp_country_code}
                    whatsappNumber={item.whatsapp_number}
                    callCountryCode={item.call_country_code}
                    callNumber={item.call_number}
                    compact
                    isRTL={isRTL}
                  />
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <Text style={styles.loading}>{isRTL ? "لا توجد خدمات حالياً" : "No services available"}</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  headerContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  header: {
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    backgroundColor: "#FFFFFF",
  },
  backBtn: {
    position: "absolute",
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Cairo-Bold",
    color: "#111111",
    zIndex: 1,
    textAlign: "center",
  },
  searchRow: {
    margin: 14,
    marginBottom: 0,
    backgroundColor: "#F5F5F5",
    borderRadius: 26,
    alignItems: "center",
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontFamily: "Cairo-Regular", fontSize: 15, color: "#222222" },

  /* ── Child category filter icon cards ── */
  filterWrap: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 2,
  },
  filterCard: {
    flex: 1,
    alignItems: "center",
  },
  filterIconBg: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    alignItems: "center",
    justifyContent: "center",
  },
  filterIconBgActive: {
    borderColor: ORANGE,
    borderWidth: 2,
    backgroundColor: "#fff7ed",
  },
  filterLabel: {
    marginTop: 4,
    fontSize: 10,
    fontWeight: "700",
    color: "#6B7280",
    textAlign: "center",
  },
  filterLabelActive: {
    color: ORANGE,
    fontWeight: "900",
  },
  filterIconImg: { width: 38, height: 38 },

  /* ── Ad grid cards ── */
  adCard: {
    width: AD_CARD_W,
    backgroundColor: "#fff",
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#fed7aa",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  adImageWrap: {
    width: "100%",
    height: AD_IMAGE_H,
    backgroundColor: "#fff7ed",
  },
  adImage: {
    width: "100%",
    height: "100%",
  },
  adImageFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  adInfo: {
    padding: 8,
    gap: 4,
  },
  adTitle: { fontSize: 12, fontWeight: "900", color: "#111827" },
  adPrice: { fontSize: 11, color: ORANGE, fontWeight: "900" },
  loading: { textAlign: "center", marginTop: 22, color: "#6B7280", fontWeight: "800" },
});
