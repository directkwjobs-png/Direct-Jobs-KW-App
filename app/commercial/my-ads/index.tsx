import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, FlatList, Dimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image as ExpoImage } from "expo-image";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useI18n, useT } from "@/app/i18n/I18nProvider";
import { useCommercialAdsQuery, CommercialAd } from "@/src/lib/commercialAds";
import DaysLeftBadge from "@/app/components/DaysLeftBadge";
import { deriveAdStatus } from "@/src/lib/adLifecycle";
import PinBadge from "@/app/components/PinBadge";

const ORANGE = "#f57c00";
type Tab = "all" | "active" | "pending" | "expired";

const { width } = Dimensions.get("window");
const THUMB_W = 80;
const THUMB_H = 60;

export default function MyCommercialAdsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const [tab, setTab] = useState<Tab>("all");

  const { data = [], isLoading } = useCommercialAdsQuery({
    myOnly: true,
    userId: user?.id,
    status: tab,
  });

  if (!user?.id) {
    router.replace("/auth/login?next=%2Fcommercial%2Fmy-ads" as any);
    return null;
  }

  const statusLabel = (s: "active" | "expired" | "pending") => {
    const ct = (t as any);
    switch (s) {
      case "active": return ct("commercialAds.manage.active");
      case "expired": return ct("commercialAds.manage.expired");
      case "pending":
      default: return ct("commercialAds.manage.pending");
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: ORANGE }}>
        <View style={[styles.header, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color="#fff" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
          <Text style={[styles.title, { textAlign: isRTL ? "right" : "left" }]}>
            {(t as any)("commercialAds.manage.title")}
          </Text>
          <TouchableOpacity style={styles.addBtn} onPress={() => router.push("/commercial/create" as any)}>
            <Feather name="plus" size={16} color="#fff" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <View style={[styles.tabs, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
        {(["all", "active", "pending", "expired"] as Tab[]).map((t2) => (
          <TouchableOpacity
            key={t2}
            onPress={() => setTab(t2)}
            style={[styles.tab, tab === t2 && styles.tabActive]}
          >
            <Text style={[styles.tabText, tab === t2 && styles.tabTextActive]}>
              {(t as any)(`commercialAds.filters.${t2}`)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <Text style={styles.loading}>{(t as any)("commercialAds.loading")}</Text>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 0 }}
          renderItem={({ item }: { item: CommercialAd }) => (
            <TouchableOpacity
              style={[styles.card, { flexDirection: isRTL ? "row-reverse" : "row" }]}
              onPress={() => router.push(`/commercial/my-ads/${item.id}` as any)}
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
              {item.image_public_url ? (
                <ExpoImage
                  source={{ uri: item.image_public_url }}
                  style={styles.thumb}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.thumb, styles.thumbEmpty]}>
                  <Feather name="image" size={20} color="#d1d5db" />
                </View>
              )}
              <View style={{ flex: 1, marginHorizontal: 10 }}>
                <Text style={[styles.cardCategory, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
                  {isRTL ? item.category?.name_ar : item.category?.name_en || item.category?.name_ar || "-"}
                </Text>
                <Text style={[styles.cardStatus, { textAlign: isRTL ? "right" : "left" }]}>
                  {statusLabel(
                    deriveAdStatus({
                      expiresAt: item.expires_at,
                      paymentStatus: item.payment_status,
                      rawStatus: item.status,
                    }).status
                  )}{" "}
                  — {item.ad_duration_weeks || 1}w — {item.payment_amount ?? "-"} KD
                </Text>
                <DaysLeftBadge expiresAt={item.expires_at} paymentStatus={item.payment_status} isRTL={isRTL} compact />
              </View>
              <Feather
                name="chevron-right"
                size={18}
                color="#9CA3AF"
                style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
              />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <Text style={styles.loading}>{(t as any)("commercialAds.manage.noAds")}</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  header: {
    backgroundColor: ORANGE,
    paddingHorizontal: 16,
    paddingVertical: 22,
    alignItems: "center",
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  title: { flex: 1, color: "#fff", fontWeight: "900", fontSize: 18 },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1f2937",
  },
  tabs: { padding: 12, gap: 8 },
  tab: {
    flex: 1,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#fdba74",
    borderRadius: 999,
    paddingVertical: 8,
    alignItems: "center",
  },
  tabActive: { backgroundColor: ORANGE, borderColor: ORANGE },
  tabText: { color: ORANGE, fontWeight: "800", fontSize: 12 },
  tabTextActive: { color: "#fff" },
  card: {
    backgroundColor: "#fff",
    position: "relative",
    borderWidth: 1,
    borderColor: "#fed7aa",
    borderRadius: 14,
    padding: 10,
    marginBottom: 10,
    alignItems: "center",
  },
  thumb: { width: THUMB_W, height: THUMB_H, borderRadius: 10, backgroundColor: "#f3f4f6" },
  thumbEmpty: { alignItems: "center", justifyContent: "center" },
  cardCategory: { color: "#111827", fontWeight: "900", fontSize: 14 },
  cardStatus: { marginTop: 4, color: "#6B7280", fontWeight: "700", fontSize: 12 },
  loading: { textAlign: "center", marginTop: 26, color: "#6B7280", fontWeight: "800" },
});
