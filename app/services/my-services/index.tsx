import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, FlatList } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/i18n/I18nProvider";
import { useMarket } from "@/contexts/MarketContext";
import { useServiceAdsQuery } from "@/src/lib/servicesMarketplace";
import DaysLeftBadge from "@/src/components/DaysLeftBadge";
import { deriveAdStatus } from "@/src/lib/adLifecycle";
import PinBadge from "@/src/components/PinBadge";

const ORANGE = "#f57c00";
type Tab = "all" | "active" | "pending" | "expired";

export default function MyServicesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const { activeCountry } = useMarket();
  const [tab, setTab] = useState<Tab>("all");

  const { data = [], isLoading } = useServiceAdsQuery({
    myOnly: true,
    userId: user?.id,
    status: tab,
    countryCode: activeCountry?.market_code || undefined,
  });

  const title = useMemo(() => (isRTL ? "خدماتي" : "My Services"), [isRTL]);

  if (!user?.id) {
    router.replace("/auth/login?next=%2Fservices%2Fmy-services" as any);
    return null;
  }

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
          <Text style={styles.headerTitle}>{title}</Text>
          <TouchableOpacity 
            style={[styles.addBtn, isRTL ? { left: 16 } : { right: 16 }]} 
            onPress={() => router.push("/services/create" as any)}
            activeOpacity={0.8}
          >
            <Feather name="plus" size={20} color="#333333" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <View style={[styles.tabs, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
        {(["all", "active", "pending", "expired"] as Tab[]).map((t) => (
          <TouchableOpacity key={t} onPress={() => setTab(t)} style={[styles.tab, tab === t && styles.tabActive]}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {isRTL
                ? t === "all"
                  ? "الكل"
                  : t === "active"
                  ? "نشط"
                  : t === "pending"
                  ? "معلق"
                  : "منتهي"
                : t}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <Text style={styles.loading}>{isRTL ? "جار التحميل..." : "Loading..."}</Text>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 0 }}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.card} onPress={() => router.push(`/services/my-services/${item.id}` as any)}>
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
              <Text style={[styles.cardTitle, { textAlign: isRTL ? "right" : "left" }]}>{item.title}</Text>
              <Text style={[styles.cardSub, { textAlign: isRTL ? "right" : "left" }]}>
                {deriveAdStatus({
                  expiresAt: item.expires_at,
                  paymentStatus: item.payment_status,
                  rawStatus: item.status,
                }).status}{" "}
                - {typeof item.price === "number" ? `${item.price} ${item.currency || "KWD"}` : "-"}
              </Text>
              <DaysLeftBadge expiresAt={item.expires_at} paymentStatus={item.payment_status} isRTL={isRTL} compact />
            </TouchableOpacity>
          )}
          ListEmptyComponent={<Text style={styles.loading}>{isRTL ? "لا توجد إعلانات خدمات بعد" : "No services yet"}</Text>}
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
  addBtn: {
    position: "absolute",
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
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
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  cardTitle: { color: "#111827", fontWeight: "900" },
  cardSub: { marginTop: 4, color: "#6B7280", fontWeight: "700", fontSize: 12 },
  loading: { textAlign: "center", marginTop: 26, color: "#6B7280", fontWeight: "800" },
});

