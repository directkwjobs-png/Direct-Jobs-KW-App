import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator, Dimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";

import { useI18n } from "@/i18n/I18nProvider";
import { useServiceCategoriesQuery, useServiceSubcategoriesQuery } from "@/src/lib/servicesMarketplace";

const ORANGE = "#f57c00";
const { width: SCREEN_W } = Dimensions.get("window");
const CARD_W = Math.floor((SCREEN_W - 32 - 32) / 3);
const SUBCATEGORY_ICON_MAP: Record<string, string> = {
  // Extend with real slugs as the taxonomy grows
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

function getSubcategoryIcon(slug: string | null): string {
  if (!slug) return "briefcase-check-outline";
  const key = slug.replace(/[\s_-]/g, "").toLowerCase();
  return SUBCATEGORY_ICON_MAP[key] || "briefcase-check-outline";
}

export default function ServiceCategoryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const categoryId = String(id || "");
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const { data: categories = [] } = useServiceCategoriesQuery();
  const { data: subs = [], isLoading } = useServiceSubcategoriesQuery(categoryId);
  const cat = useMemo(() => categories.find((c) => c.id === categoryId), [categories, categoryId]);

  const catIcon = cat?.icon ?? null;
  const catIsIconUrl = !!catIcon && (catIcon.startsWith("http") || catIcon.startsWith("https"));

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
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>
              {cat ? (isRTL ? cat.name_ar : cat.name_en || cat.name_ar) : (isRTL ? "الفئة" : "Category")}
            </Text>
            <Text style={styles.headerSub}>
              {!isLoading && subs.length === 0
                ? (isRTL ? "تصفح الخدمات في هذه الفئة" : "Browse services in this category")
                : (isRTL ? "اختر التخصص" : "Choose a discipline")}
            </Text>
          </View>
        </View>
      </SafeAreaView>

      {isLoading ? (
        <ActivityIndicator color={ORANGE} style={{ marginTop: 40 }} />
      ) : subs.length === 0 ? (
        <View style={{ paddingHorizontal: 14, paddingTop: 14 }}>
          <TouchableOpacity
            style={styles.emptyRow}
            onPress={() => router.push(`/services/browse-category/${categoryId}` as any)}
            activeOpacity={0.85}
          >
            <Text style={[styles.emptyRowText, { textAlign: isRTL ? "right" : "left" }]}>
              {isRTL ? "عرض جميع الخدمات" : "View all services"}
            </Text>
            <Feather name="chevron-right" size={18} color={ORANGE} style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={subs}
          keyExtractor={(i) => i.id}
          numColumns={3}
          columnWrapperStyle={{ gap: 16 }}
          contentContainerStyle={{ padding: 16, gap: 16 }}
          renderItem={({ item }) => {
            const isIconUrl = !!item.icon && (item.icon.startsWith("http") || item.icon.startsWith("https"));
            const iconName = item.icon && !isIconUrl
              ? (item.icon.replace(/[\s_-]/g, "").toLowerCase() in SUBCATEGORY_ICON_MAP
                  ? SUBCATEGORY_ICON_MAP[item.icon.replace(/[\s_-]/g, "").toLowerCase()]
                  : getSubcategoryIcon(item.slug))
              : getSubcategoryIcon(item.slug);
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => router.push(`/services/subcategory/${item.id}` as any)}
                activeOpacity={0.9}
              >
                <View style={styles.iconBg}>
                  {isIconUrl ? (
                    <ExpoImage source={{ uri: item.icon! }} style={styles.iconImg} contentFit="contain" />
                  ) : (
                    <MaterialCommunityIcons name={iconName as any} size={72} color={ORANGE} />
                  )}
                </View>
                <View style={styles.titleArea}>
                  <Text
                    style={[styles.cardTitle, { textAlign: "center", fontSize: isRTL ? 11 : 11, fontWeight: isRTL ? "800" : "700" }]}
                    numberOfLines={2}
                  >
                    {isRTL ? item.name_ar : item.name_en || item.name_ar}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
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
    height: 60,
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
  headerCenter: { alignItems: "center", justifyContent: "center", zIndex: 1 },
  headerTitle: { fontSize: 18, fontFamily: "Cairo-Bold", color: "#111111", textAlign: "center" },
  headerSub: { marginTop: 2, color: "#6F747A", fontSize: 12, fontFamily: "Cairo-Regular", textAlign: "center" },
  emptyRow: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#fed7aa",
    alignItems: "center",
    justifyContent: "space-between",
    flexDirection: "row",
    padding: 14,
    gap: 10,
  },
  emptyRowText: { flex: 1, color: "#111827", fontWeight: "800", fontSize: 14 },
  card: {
    width: CARD_W,
    backgroundColor: "#FFF7ED",
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "flex-start",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    borderWidth: 1,
    borderColor: "#FFEDD5",
  },
  iconBg: {
    width: 70,
    height: 70,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
    backgroundColor: "transparent",
  },
  titleArea: {
    alignItems: "center",
    width: "100%",
    minHeight: 32,
    justifyContent: "flex-start",
    backgroundColor: "transparent",
  },
  cardTitle: { color: "#1F2937", fontWeight: "700", fontSize: 11, lineHeight: 16 },
  iconImg: { width: 72, height: 72 },
});
