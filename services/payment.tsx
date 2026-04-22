import React, { useEffect, useState, useCallback } from "react";
import { View, ActivityIndicator, Alert, StyleSheet, Text } from "react-native";
import { WebView } from "react-native-webview";
import { useLocalSearchParams, useRouter } from "expo-router";

import { supabase } from "@/app/src/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

type InitRes = {
  ok: boolean;
  checkoutUrl: string;
  paymentId: string;
};

const APP_SCHEME = "directjobs://";

function getInvokeErrorMessage(error: any, data: any) {
  if (typeof data?.error === "string" && data.error.trim()) return data.error;

  const raw = error?.context;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.error === "string" && parsed.error.trim()) return parsed.error;
      if (typeof parsed?.message === "string" && parsed.message.trim()) return parsed.message;
    } catch {
      return raw;
    }
  }

  if (typeof error?.message === "string" && error.message.trim()) return error.message;
  return "Failed to initialize payment";
}

export default function ServicesPaymentScreen() {
  const router = useRouter();
  const { serviceId, paymentKind } = useLocalSearchParams<{ serviceId?: string; paymentKind?: string }>();
  const { user } = useAuth();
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
        const { data, error } = await supabase.functions.invoke("payzah_init", {
          body: { ad_type: "service", ad_id: serviceId, payment_kind: paymentKind || "direct_ad" },
        });
        console.log("[services][payment] payzah_init response", { data, error });
        if (error) throw new Error(getInvokeErrorMessage(error, data));
        if (!data?.ok || !data?.checkoutUrl) throw new Error(data?.error || "Failed to init payment");
        if (!cancelled) setInit(data as InitRes);
      } catch (e: any) {
        console.log("[services][payment] error", e);
        Alert.alert("Error", String(e?.message || e));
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
