import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, ScrollView } from "react-native";
import { supabase } from "@/src/lib/supabase";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useI18n, useT } from "@/i18n/I18nProvider";
import { useAuth } from "@/contexts/AuthContext";
import {
  useDeleteServiceAdMutation,
  useRenewServiceAdMutation,
  useServiceAdQuery,
} from "@/src/lib/servicesMarketplace";
import {
  normalizeThrownError,
  resolveUserErrorMessage,
} from "@/src/lib/errors/appError";
import DaysLeftBadge from "@/src/components/DaysLeftBadge";
import { deriveAdStatus } from "@/src/lib/adLifecycle";
import PinBadge from "@/src/components/PinBadge";

const ORANGE = "#f57c00";

export default function MyServiceDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { dir } = useI18n();
  const t = useT();
  const { user } = useAuth();
  const isRTL = dir === "rtl";

  const { data, isLoading } = useServiceAdQuery(id);
  const del = useDeleteServiceAdMutation();
  const renew = useRenewServiceAdMutation();

  const [pinPrice, setPinPrice] = useState(10);
  const [pinDays, setPinDays] = useState(7);

  useEffect(() => {
    async function loadPlan() {
      const { data } = await supabase
        .from("app_plans")
        .select("price, duration_days")
        .eq("name_en", "Pin")
        .single();
      if (data) {
        if (data.price) setPinPrice(Number(data.price));
        if (data.duration_days) setPinDays(Number(data.duration_days));
      }
    }
    loadPlan();
  }, []);

  const onDelete = () => {
    if (!id) return;
    Alert.alert(
      isRTL ? "حذف الإعلان" : "Delete Service",
      isRTL ? "هل أنت متأكد؟" : "Are you sure?",
      [
        { text: isRTL ? "إلغاء" : "Cancel", style: "cancel" },
        {
          text: isRTL ? "حذف" : "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await del.mutateAsync(String(id));
              router.replace("/services/my-services" as any);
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
      await renew.mutateAsync(String(id));
      router.push({ pathname: "/services/payment" as any, params: { serviceId: String(id) } } as any);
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
    router.push({ pathname: "/services/payment" as any, params: { serviceId: data.id, paymentKind: "pin_upgrade" } } as any);
  };

  if (!user?.id) {
    router.replace(`/auth/login?next=${encodeURIComponent(`/services/my-services/${String(id || "")}`)}` as any);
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
            {isRTL ? "تفاصيل خدمتي" : "My Service"}
          </Text>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {isLoading || !data ? (
          <Text style={styles.loading}>{isRTL ? "جار التحميل..." : "Loading..."}</Text>
        ) : (
          <View style={styles.card}>
            <PinBadge
              isPinned={
                data.pin_status === "active" &&
                !!data.pin_expires_at &&
                new Date(String(data.pin_expires_at)).getTime() > Date.now()
              }
              isRTL={isRTL}
              overlay
            />
            <Text style={[styles.title, { textAlign: isRTL ? "right" : "left" }]}>{data.title}</Text>
            <Text style={[styles.sub, { textAlign: isRTL ? "right" : "left" }]}>
              {deriveAdStatus({
                expiresAt: data.expires_at,
                paymentStatus: data.payment_status,
                rawStatus: data.status,
              }).status}{" "}
              - {data.payment_status || "pending"}
            </Text>
            <DaysLeftBadge expiresAt={data.expires_at} paymentStatus={data.payment_status} isRTL={isRTL} />
            <Text style={[styles.desc, { textAlign: isRTL ? "right" : "left" }]}>{data.description || "-"}</Text>

            <TouchableOpacity style={styles.btnSecondary} onPress={() => router.push(`/services/edit/${data.id}` as any)}>
              <Text style={styles.btnSecondaryText}>{isRTL ? "تعديل" : "Edit"}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.btnSecondary, !canPinUpgrade && { opacity: 0.6 }]} onPress={onPinUpgrade} disabled={!canPinUpgrade}>
              <View style={styles.pinRow}>
                <Feather name="bookmark" size={15} color={ORANGE} />
                <Text style={styles.btnSecondaryText}>{(isRTL ? `ترقية تثبيت الإعلان (${pinPrice} د.ك / ${pinDays} أيام)` : `Pin Upgrade (${pinPrice} KWD / ${pinDays} days)`)}</Text>
              </View>
            </TouchableOpacity>

            {String(data.payment_status || "").toLowerCase() !== "paid" && (
              <TouchableOpacity style={styles.btnPrimary} onPress={() => router.push({ pathname: "/services/payment" as any, params: { serviceId: data.id } } as any)}>
                <Text style={styles.btnPrimaryText}>{isRTL ? "متابعة الدفع" : "Continue Payment"}</Text>
              </TouchableOpacity>
            )}

            {deriveAdStatus({ expiresAt: data.expires_at, paymentStatus: data.payment_status, rawStatus: data.status }).status === "expired" && (
              <TouchableOpacity style={styles.btnPrimary} onPress={onRenew} disabled={renew.isPending}>
                {renew.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnPrimaryText}>{isRTL ? "تجديد" : "Renew"}</Text>}
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.btnDanger} onPress={onDelete} disabled={del.isPending}>
              {del.isPending ? <ActivityIndicator color="#b91c1c" /> : <Text style={styles.btnDangerText}>{isRTL ? "حذف" : "Delete"}</Text>}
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
  card: {
    margin: 14,
    backgroundColor: "#fff",
    position: "relative",
    borderWidth: 1,
    borderColor: "#fed7aa",
    borderRadius: 14,
    padding: 14,
  },
  title: { color: "#111827", fontWeight: "900", fontSize: 16 },
  sub: { color: "#6B7280", marginTop: 6, fontWeight: "700" },
  desc: { color: "#374151", marginTop: 10, lineHeight: 20, fontWeight: "700" },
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
