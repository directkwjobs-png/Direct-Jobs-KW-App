import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, FlatList, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";

import { useI18n } from "@/app/i18n/I18nProvider";
import { useServiceAdsQuery, useServiceSubcategoriesQuery } from "@/src/lib/servicesMarketplace";
import CommercialContactPills from "@/app/components/CommercialContactPills";
import PinBadge from "@/app/components/PinBadge";

const ORANGE = "#f57c00";

export default function ServiceSubcategoryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const subcategoryId = String(id || "");
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const [q, setQ] = useState("");

  const { data: allSub = [] } = useServiceSubcategoriesQuery();
  const { data = [], isLoading } = useServiceAdsQuery({ subcategoryId, q, status: "active" });
  const subcategory = useMemo(() => allSub.find((s) => s.id === subcategoryId), [allSub, subcategoryId]);

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: ORANGE }}>
        <View style={[styles.header, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.back}>
            <Feather name="arrow-left" size={20} color="#fff" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { textAlign: isRTL ? "right" : "left" }]}>
              {subcategory ? (isRTL ? subcategory.name_ar : subcategory.name_en || subcategory.name_ar) : "Services"}
            </Text>
          </View>
        </View>
      </SafeAreaView>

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

      {isLoading ? (
        <Text style={styles.loading}>{isRTL ? "جار التحميل..." : "Loading..."}</Text>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 0 }}
          renderItem={({ item }) => {
            const cover = (item.images || []).find((x) => x.is_cover) || item.images?.[0];
            return (
              <TouchableOpacity
                style={[styles.card, { flexDirection: isRTL ? "row-reverse" : "row" }]}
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
                <View style={styles.thumbWrap}>
                  {cover?.public_url ? (
                    <ExpoImage source={{ uri: cover.public_url }} style={styles.thumbImage} contentFit="cover" />
                  ) : (
                    <View style={styles.thumbFallback}>
                      <Text style={styles.thumbFallbackText}>{isRTL ? "بدون صورة" : "No image"}</Text>
                    </View>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cardTitle, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={[styles.cardDesc, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={2}>
                    {item.description || (isRTL ? "بدون وصف" : "No description")}
                  </Text>
                  <Text style={[styles.price, { textAlign: isRTL ? "right" : "left" }]}>
                    {typeof item.price === "number" ? `${item.price} ${item.currency || "KWD"}` : "-"}
                  </Text>

                  <CommercialContactPills
                    whatsappCountryCode={item.whatsapp_country_code}
                    whatsappNumber={item.whatsapp_number}
                    callCountryCode={item.call_country_code}
                    callNumber={item.call_number}
                    wide
                    isRTL={isRTL}
                  />
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={<Text style={styles.loading}>{isRTL ? "لا توجد خدمات حالياً" : "No services available"}</Text>}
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
  title: { fontSize: 18, fontWeight: "900", color: "#fff" },
  searchRow: {
    margin: 14,
    marginBottom: 0,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    alignItems: "center",
    paddingHorizontal: 10,
  },
  searchInput: { flex: 1, paddingVertical: 10, color: "#111827", fontWeight: "700" },
  card: {
    backgroundColor: "#fff",
    position: "relative",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#fed7aa",
    padding: 12,
    marginBottom: 10,
    gap: 10,
  },
  thumbWrap: {
    width: 76,
    height: 76,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#fed7aa",
    backgroundColor: "#fff7ed",
    flexShrink: 0,
  },
  thumbImage: {
    width: "100%",
    height: "100%",
  },
  thumbFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  thumbFallbackText: {
    color: "#9CA3AF",
    fontWeight: "700",
    fontSize: 10,
    textAlign: "center",
  },
  cardTitle: { fontSize: 14, fontWeight: "900", color: "#111827" },
  cardDesc: { marginTop: 4, fontSize: 12, color: "#6B7280", fontWeight: "700" },
  price: { marginTop: 6, fontSize: 12, color: ORANGE, fontWeight: "900" },
  loading: { textAlign: "center", marginTop: 22, color: "#6B7280", fontWeight: "800" },
});
