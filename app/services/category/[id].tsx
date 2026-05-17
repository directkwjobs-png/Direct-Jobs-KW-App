import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";

import { useI18n } from "@/i18n/I18nProvider";
import { useServiceCategoriesQuery, useServiceSubcategoriesQuery } from "@/src/lib/servicesMarketplace";

const ORANGE = "#f57c00";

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
      <SafeAreaView edges={["top"]} style={{ backgroundColor: ORANGE }}>
        <View style={[styles.header, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.back}>
            <Feather name="arrow-left" size={20} color="#fff" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            {/* Small category icon badge in header */}
            <View style={styles.headerIconWrap}>
              {catIsIconUrl ? (
                <ExpoImage source={{ uri: catIcon! }} style={styles.headerIconImg} contentFit="contain" />
              ) : (
                <MaterialCommunityIcons name="briefcase-outline" size={18} color="#fff" />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { textAlign: isRTL ? "right" : "left" }]}>
                {cat ? (isRTL ? cat.name_ar : cat.name_en || cat.name_ar) : isRTL ? "الفئة" : "Category"}
              </Text>
              <Text style={[styles.sub, { textAlign: isRTL ? "right" : "left" }]}>
                {!isLoading && subs.length === 0
                  ? isRTL ? "تصفح الخدمات في هذه الفئة" : "Browse services in this category"
                  : isRTL ? "اختر التخصص" : "Choose a discipline"}
              </Text>
            </View>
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
          columnWrapperStyle={{ gap: 12 }}
          contentContainerStyle={{ padding: 14, gap: 12 }}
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
                    <MaterialCommunityIcons name={iconName as any} size={36} color={ORANGE} />
                  )}
                </View>
                <View style={styles.titleArea}>
                  <Text
                    style={[styles.cardTitle, { textAlign: "center", fontSize: isRTL ? 12 : 10, fontWeight: isRTL ? "800" : "700" }]}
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
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  header: { backgroundColor: ORANGE, padding: 16, alignItems: "center", gap: 10 },
  back: {
    width: 38,
    height: 38,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.24)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerCenter: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  headerIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerIconImg: { width: 20, height: 20 },
  title: { fontSize: 18, color: "#fff", fontWeight: "900" },
  sub: { marginTop: 2, color: "#fff", fontSize: 12, fontWeight: "700" },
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
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  iconBg: {
    width: "100%",
    aspectRatio: 1,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderBottomWidth: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  titleArea: {
    paddingHorizontal: 6,
    paddingVertical: 8,
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: "#e5e7eb",
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    minHeight: 36,
    justifyContent: "center",
  },
  cardTitle: { color: "#1F2937", fontWeight: "700", fontSize: 11 },
  iconImg: { width: 52, height: 52 },
});
