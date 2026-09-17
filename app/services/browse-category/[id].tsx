import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, FlatList, TextInput, Dimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";

import { useI18n } from "@/i18n/I18nProvider";
import { useMarket } from "@/contexts/MarketContext";
import { useServiceAdsQuery, useServiceCategoriesQuery } from "@/src/lib/servicesMarketplace";
import CommercialContactPills from "@/src/components/CommercialContactPills";
import PinBadge from "@/src/components/PinBadge";

const ORANGE = "#f57c00";
const { width: SCREEN_W } = Dimensions.get("window");
const AD_COL_GAP = 10;
const AD_H_PAD = 14;
const AD_CARD_W = Math.floor((SCREEN_W - AD_H_PAD * 2 - AD_COL_GAP) / 2);
const AD_IMAGE_H = Math.floor(AD_CARD_W * 0.65);

export default function ServiceBrowseCategoryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const categoryId = String(id || "");
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const { activeCountry } = useMarket();
  const [q, setQ] = useState("");

  const { data: categories = [] } = useServiceCategoriesQuery();
  const category = useMemo(() => categories.find((c) => c.id === categoryId), [categories, categoryId]);
  const { data = [], isLoading } = useServiceAdsQuery({
    categoryId,
    q,
    status: "active",
    countryCode: activeCountry?.market_code || undefined,
  });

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
            {category ? (isRTL ? category.name_ar : category.name_en || category.name_ar) : (isRTL ? "الخدمات" : "Services")}
          </Text>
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
                <View style={styles.adImageWrap}>
                  {cover?.public_url ? (
                    <ExpoImage source={{ uri: cover.public_url }} style={styles.adImage} contentFit="cover" />
                  ) : (
                    <View style={styles.adImageFallback}>
                      <MaterialCommunityIcons name="image-outline" size={28} color="#fdba74" />
                    </View>
                  )}
                </View>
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
