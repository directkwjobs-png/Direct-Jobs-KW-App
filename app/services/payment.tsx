import React, { useEffect, useState, useCallback } from "react";
import { View, ActivityIndicator, Alert, StyleSheet, Text } from "react-native";
import { WebView } from "react-native-webview";
import { useLocalSearchParams, useRouter } from "expo-router";

import { supabase } from "@/src/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/i18n/I18nProvider";
import {
  normalizeInvokeError,
  normalizeThrownError,
  resolveUserErrorMessage,
} from "@/src/lib/errors/appError";

type InitRes = {
  ok: boolean;
  checkoutUrl: string;
  paymentId: string;
};

const APP_SCHEME = "directjobs://";

export default function ServicesPaymentScreen() {
  const router = useRouter();
  const { serviceId, paymentKind } = useLocalSearchParams<{ serviceId?: string; paymentKind?: string }>();
  const { user } = useAuth();
  const { t } = useI18n();
  const [init, setInit] = useState<InitRes | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        console.log("[services][payment] start", { serviceId, userId: user?.id });
        if (!user?.id) {
          router.replace(`/auth/login?next=${encodeURIComponent(`/services/payment?serviceId=${serviceId || ""}`)}` as any);
          return;
        }
        if (!serviceId) throw new Error("serviceId missing");
        const { data, error } = await supabase.functions.invoke("init_payment", {
          body: { ad_type: "service", ad_id: serviceId, payment_kind: paymentKind || "direct_ad" },
        });
        console.log("[services][payment] init_payment response", { data, error });
        if (error) {
          const normalized = normalizeInvokeError(error, data);
          throw new Error(
            resolveUserErrorMessage(
              t,
              normalized,
              "common.errors.payment_init_failed",
              "Failed to initialize payment"
            )
          );
        }
        if (!data?.ok || !data?.checkoutUrl) throw new Error(data?.error || "Failed to init payment");
        if (!cancelled) setInit(data as InitRes);
      } catch (e: any) {
        console.log("[services][payment] error", e);
        const errInfo = normalizeThrownError(e);
        Alert.alert(
          t("common.alert.errorTitle") || "Error",
          resolveUserErrorMessage(
            t,
            errInfo,
            "common.errors.payment_init_failed",
            String(e?.message || e)
          )
        );
        if (!cancelled) router.back();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [serviceId, router, user?.id]);

  const handleDeepLink = useCallback(
    (url: string) => {
      try {
        const qIndex = url.indexOf("?");
        const search = qIndex >= 0 ? url.substring(qIndex) : "";
        const params = new URLSearchParams(search);
        const status = params.get("status") || "unknown";
        const paymentId = init?.paymentId || "";
        router.replace(`/payment-result?status=${status}&paymentId=${paymentId}` as any);
      } catch {
        router.replace("/payment-result?status=unknown" as any);
      }
    },
    [router, init?.paymentId]
  );

  const onShouldStartLoad = useCallback(
    (event: any) => {
      const url = event.url || "";
      if (url.startsWith(APP_SCHEME) || url.startsWith("myapp://")) {
        handleDeepLink(url);
        return false;
      }
      return true;
    },
    [handleDeepLink]
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#f57c00" />
        <Text style={styles.loadingText}>Preparing payment...</Text>
      </View>
    );
  }

  if (!init) return null;

  return (
    <WebView
      originWhitelist={["*"]}
      javaScriptEnabled
      domStorageEnabled
      source={{ uri: init.checkoutUrl }}
      onShouldStartLoadWithRequest={onShouldStartLoad}
      style={{ flex: 1 }}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0A121D" },
  loadingText: { color: "#9CA3AF", marginTop: 12, fontSize: 14 },
});

