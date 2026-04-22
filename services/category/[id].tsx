import React, { useMemo } from "react";
import { View, Text, StyleSheet, TouchableOpacity, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useI18n } from "@/app/i18n/I18nProvider";
import { useServiceCategoriesQuery, useServiceSubcategoriesQuery } from "@/src/lib/servicesMarketplace";

const ORANGE = "#f57c00";

export default function ServiceCategoryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const categoryId = String(id || "");
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const { data: categories = [] } = useServiceCategoriesQuery();
  const { data: subs = [], isLoading } = useServiceSubcategoriesQuery(categoryId);
  const cat = useMemo(() => categories.find((c) => c.id === categoryId), [categories, categoryId]);

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: ORANGE }}>
        <View style={[styles.header, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.back}>
            <Feather name="arrow-left" size={20} color="#fff" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { textAlign: isRTL ? "right" : "left" }]}>
              {cat ? (isRTL ? cat.name_ar : cat.name_en || cat.name_ar) : isRTL ? "الفئة" : "Category"}
            </Text>
            <Text style={[styles.sub, { textAlign: isRTL ? "right" : "left" }]}>
              {!isLoading && subs.length === 0
                ? isRTL
                  ? "تصفح الخدمات في هذه الفئة"
                  : "Browse services in this category"
                : isRTL
                  ? "اختر قسم الخدمة"
                  : "Choose service subcategory"}
            </Text>
          </View>
        </View>
      </SafeAreaView>

      {isLoading ? (
        <Text style={styles.loading}>{isRTL ? "جار التحميل..." : "Loading..."}</Text>
      ) : subs.length === 0 ? (
        <View style={{ paddingHorizontal: 14, paddingTop: 14 }}>
          <TouchableOpacity
            style={[styles.row, { flexDirection: isRTL ? "row-reverse" : "row" }]}
            onPress={() => router.push(`/services/browse-category/${categoryId}` as any)}
            activeOpacity={0.85}
          >
            <Text style={[styles.rowText, { textAlign: isRTL ? "right" : "left" }]}>
              {isRTL ? "عرض جميع الخدمات" : "View all services"}
            </Text>
            <Feather name="chevron-right" size={18} color={ORANGE} style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={subs}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 0 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.row, { flexDirection: isRTL ? "row-reverse" : "row" }]}
              onPress={() => router.push(`/services/subcategory/${item.id}` as any)}
            >
              <Text style={[styles.rowText, { textAlign: isRTL ? "right" : "left" }]}>
                {isRTL ? item.name_ar : item.name_en || item.name_ar}
              </Text>
              <Feather name="chevron-right" size={18} color={ORANGE} style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
            </TouchableOpacity>
          )}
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
  title: { fontSize: 18, color: "#fff", fontWeight: "900" },
  sub: { marginTop: 2, color: "#fff", fontSize: 12, fontWeight: "700" },
  row: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#fed7aa",
    marginBottom: 10,
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    gap: 10,
  },
  rowText: { flex: 1, color: "#111827", fontWeight: "800", fontSize: 14 },
  loading: { textAlign: "center", marginTop: 22, color: "#6B7280", fontWeight: "800" },
});
