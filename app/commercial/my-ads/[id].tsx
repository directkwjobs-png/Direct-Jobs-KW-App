import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, Dimensions, ScrollView } from "react-native";
import { Image as ExpoImage } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";

import { useI18n, useT } from "@/i18n/I18nProvider";
import { useAuth } from "@/contexts/AuthContext";
import {
  useCommercialAdQuery,
  useDeleteCommercialAdMutation,
  useRenewCommercialAdMutation,
} from "@/src/lib/commercialAds";
import {
  normalizeThrownError,
  resolveUserErrorMessage,
} from "@/src/lib/errors/appError";
import DaysLeftBadge from "@/src/components/DaysLeftBadge";
import { deriveAdStatus } from "@/src/lib/adLifecycle";
import CommercialContactPills from "@/src/components/CommercialContactPills";
import PinBadge from "@/src/components/PinBadge";

const ORANGE = "#f57c00";
const { width: SCREEN_W } = Dimensions.get("window");
const IMG_W = SCREEN_W - 28;
const IMG_H = Math.round(IMG_W * (4 / 3));

export default function MyCommercialAdDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const t = useT();
  const { dir } = useI18n();
  const { user } = useAuth();
  const isRTL = dir === "rtl";

  const { data, isLoading } = useCommercialAdQuery(id);
  const del = useDeleteCommercialAdMutation();
  const renew = useRenewCommercialAdMutation();

  const ct = (key: string) => (t as any)(key);
  const statusLabel = (s: "active" | "expired" | "pending") => {
    switch (s) {
      case "active":
        return ct("commercialAds.manage.active");
      case "expired":
        return ct("commercialAds.manage.expired");
      case "pending":
      default:
        return ct("commercialAds.manage.pending");
    }
  };

  const onDelete = () => {
    if (!id) return;
    Alert.alert(
      ct("commercialAds.manage.confirmDelete"),
      ct("commercialAds.manage.confirmDeleteMsg"),
      [
        { text: ct("commercialAds.manage.cancel"), style: "cancel" },
        {
          text: ct("commercialAds.manage.delete"),
          style: "destructive",
          onPress: async () => {
            try {
              await del.mutateAsync(String(id));
              router.replace("/commercial/my-ads" as any);
            } catch (e: any) {
              const errInfo = normalizeThrownError(e);
              Alert.alert(
                t("common.alert.errorTitle") || "Error",
                resolveUserErrorMessage(
                  t,
                  errInfo,
                  "common.errors.generic",
                  String(e?.message || e)
                )
              );
            }
          },
        },
      ]
    );
  };

  const onRenew = async () => {
    try {
      const weeks = data?.ad_duration_weeks || 1;
      await renew.mutateAsync({ id: String(id), weeks });
      router.push({ pathname: "/commercial/payment" as any, params: { adId: String(id) } } as any);
    } catch (e: any) {
      const errInfo = normalizeThrownError(e);
      Alert.alert(
        t("common.alert.errorTitle") || "Error",
        resolveUserErrorMessage(
          t,
          errInfo,
          "common.errors.generic",
          String(e?.message || e)
        )
      );
    }
  };
  const isPinActive =
    data?.pin_status === "active" &&
    !!data?.pin_expires_at &&
    new Date(String(data.pin_expires_at)).getTime() > Date.now();
  const canPinUpgrade =
    deriveAdStatus({
      expiresAt: data?.expires_at || null,
      paymentStatus: data?.payment_status || null,
      rawStatus: data?.status || null,
    }).status === "active" &&
    String(data?.payment_status || "").toLowerCase() === "paid" &&
    !isPinActive;

  const onPinUpgrade = () => {
    if (!data?.id || !canPinUpgrade) return;
    router.push({ pathname: "/commercial/payment" as any, params: { adId: data.id, paymentKind: "pin_upgrade" } } as any);
  };

  if (!user?.id) {
    router.replace(`/auth/login?next=${encodeURIComponent(`/commercial/my-ads/${String(id || "")}`)}` as any);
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
          <Text style={styles.headerTitle}>
            {ct("commercialAds.manage.detail")}
          </Text>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {isLoading || !data ? (
          <Text style={styles.loading}>{ct("commercialAds.loading")}</Text>
        ) : (
          <View style={styles.card}>
            <View style={styles.imageWrap}>
              {data.image_public_url ? (
                <ExpoImage source={{ uri: data.image_public_url }} style={styles.image} contentFit="cover" />
              ) : (
                <View style={[styles.image, styles.imagePlaceholder]}>
                  <Feather name="image" size={36} color="#d1d5db" />
                </View>
              )}
              <PinBadge
                isPinned={
                  data.pin_status === "active" &&
                  !!data.pin_expires_at &&
                  new Date(String(data.pin_expires_at)).getTime() > Date.now()
                }
                isRTL={isRTL}
                overlay
              />
            </View>

            <Text style={[styles.catLabel, { textAlign: isRTL ? "right" : "left" }]}>
              {isRTL ? data.category?.name_ar : data.category?.name_en || data.category?.name_ar || "-"}
            </Text>
            <Text style={[styles.status, { textAlign: isRTL ? "right" : "left" }]}>
              {ct("commercialAds.manage.status")}:{" "}
              {statusLabel(
                deriveAdStatus({
                  expiresAt: data.expires_at,
                  paymentStatus: data.payment_status,
                  rawStatus: data.status,
                }).status
              )}{" "}
              — {data.payment_status || "pending"}
            </Text>
            {data.external_url ? (
              <Text style={[styles.url, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
                {data.external_url}
              </Text>
            ) : null}
            <Text style={[styles.meta, { textAlign: isRTL ? "right" : "left" }]}>
              {data.ad_duration_weeks || 1} {isRTL ? "أسبوع" : "week(s)"} — {data.payment_amount ?? "-"} KD
            </Text>
            <DaysLeftBadge expiresAt={data.expires_at} paymentStatus={data.payment_status} isRTL={isRTL} />

            <CommercialContactPills
              whatsappCountryCode={data.whatsapp_country_code}
              whatsappNumber={data.whatsapp_number}
              callCountryCode={data.call_country_code}
              callNumber={data.call_number}
              isRTL={isRTL}
            />

            <TouchableOpacity style={styles.btnSecondary} onPress={() => router.push(`/commercial/edit/${data.id}` as any)}>
              <Text style={styles.btnSecondaryText}>{ct("commercialAds.manage.edit")}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.btnSecondary, !canPinUpgrade && { opacity: 0.6 }]} onPress={onPinUpgrade} disabled={!canPinUpgrade}>
              <View style={styles.pinRow}>
                <Feather name="bookmark" size={15} color={ORANGE} />
                <Text style={styles.btnSecondaryText}>{(t as any)("pin.upgradeCta")}</Text>
              </View>
            </TouchableOpacity>

            {String(data.payment_status || "").toLowerCase() !== "paid" && (
              <TouchableOpacity
                style={styles.btnPrimary}
                onPress={() => router.push({ pathname: "/commercial/payment" as any, params: { adId: data.id } } as any)}
              >
                <Text style={styles.btnPrimaryText}>{ct("commercialAds.manage.continuePayment")}</Text>
              </TouchableOpacity>
            )}

            {deriveAdStatus({ expiresAt: data.expires_at, paymentStatus: data.payment_status, rawStatus: data.status }).status === "expired" && (
              <TouchableOpacity style={styles.btnPrimary} onPress={onRenew} disabled={renew.isPending}>
                {renew.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnPrimaryText}>{ct("commercialAds.manage.renew")}</Text>}
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.btnDanger} onPress={onDelete} disabled={del.isPending}>
              {del.isPending ? <ActivityIndicator color="#b91c1c" /> : <Text style={styles.btnDangerText}>{ct("commercialAds.manage.delete")}</Text>}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  scrollContent: {},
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
  loading: { textAlign: "center", marginTop: 30, color: "#6B7280", fontWeight: "800" },
  card: { margin: 14, backgroundColor: "#fff", borderWidth: 1, borderColor: "#fed7aa", borderRadius: 16, padding: 14 },
  imageWrap: { position: "relative", alignSelf: "center" },
  image: { width: IMG_W, height: IMG_H, borderRadius: 12, backgroundColor: "#f3f4f6", alignSelf: "center" },
  imagePlaceholder: { alignItems: "center", justifyContent: "center" },
  catLabel: { color: "#111827", fontWeight: "900", fontSize: 16, marginTop: 12 },
  status: { color: "#6B7280", marginTop: 6, fontWeight: "700", fontSize: 13 },
  url: { color: "#2563EB", marginTop: 6, fontWeight: "700", fontSize: 12 },
  meta: { color: "#374151", marginTop: 6, fontWeight: "700", fontSize: 13 },
  btnPrimary: { marginTop: 10, backgroundColor: ORANGE, borderRadius: 12, alignItems: "center", paddingVertical: 12 },
  btnPrimaryText: { color: "#fff", fontWeight: "900" },
  btnSecondary: {
    marginTop: 14,
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fdba74",
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 12,
  },
  btnSecondaryText: { color: ORANGE, fontWeight: "900" },
  pinRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  btnDanger: {
    marginTop: 10,
    backgroundColor: "#fee2e2",
    borderWidth: 1,
    borderColor: "#fca5a5",
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 12,
  },
  btnDangerText: { color: "#b91c1c", fontWeight: "900" },
});
