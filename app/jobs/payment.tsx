// PATH: app/jobs/payment.tsx
import React, { useEffect, useState, useCallback } from "react";
import { View, ActivityIndicator, Alert, StyleSheet, Text } from "react-native";
import { WebView } from "react-native-webview";
import { useLocalSearchParams, useRouter } from "expo-router";
import { supabase } from "@/src/lib/supabase";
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
  amount: number;
  currency: string;
};

// App deep link scheme (must match app.json)
const APP_SCHEME = "directjobs://";

export default function PaymentScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const { applicationId, paymentKind } = useLocalSearchParams<{ applicationId: string; paymentKind?: string }>();
  const [init, setInit] = useState<InitRes | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        console.log("[payment] calling init_payment with applicationId:", applicationId);
        const { data, error } = await supabase.functions.invoke("init_payment", {
          body: { applicationId, payment_kind: paymentKind || "direct_ad" },
        });

        if (error) {
          const normalized = normalizeInvokeError(error, data);
          throw new Error(
            resolveUserErrorMessage(
              t,
              normalized,
              "common.errors.payment_init_failed",
              "فشل تجهيز الدفع"
            )
          );
        }
        if (!data?.ok) throw new Error(data?.error || "init_payment not ok");
        if (!data?.checkoutUrl) throw new Error("Missing checkout URL");

        console.log("[payment] got checkoutUrl:", data.checkoutUrl);
        if (!cancelled) setInit(data as InitRes);
      } catch (e: any) {
        console.log("[payment] error:", e);
        const errInfo = normalizeThrownError(e);
        Alert.alert(
          t("common.alert.errorTitle") || "خطأ",
          resolveUserErrorMessage(
            t,
            errInfo,
            "common.errors.payment_init_failed",
            e?.message || "فشل تجهيز الدفع"
          )
        );
        if (!cancelled) router.back();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [applicationId, router]);

  // ✅ Handle deep link interception from callback HTML page
  const handleDeepLink = useCallback((url: string) => {
    console.log("[payment] handling deep link:", url);
    try {
      const qIndex = url.indexOf("?");
      const search = qIndex >= 0 ? url.substring(qIndex) : "";
      const params = new URLSearchParams(search);
      const status = params.get("status") || "unknown";
      const paymentId = init?.paymentId || "";
      router.replace(`/payment-result?status=${status}&paymentId=${paymentId}&applicationId=${applicationId}` as any);
    } catch {
      router.replace(`/payment-result?status=unknown&applicationId=${applicationId}` as any);
    }
  }, [router, applicationId, init]);

  // ✅ Intercept navigation to catch deep links (iOS + Android)
  const onShouldStartLoad = useCallback((event: any) => {
    const url = event.url || "";
    if (url.startsWith(APP_SCHEME) || url.startsWith("myapp://")) {
      handleDeepLink(url);
      return false;
    }
    return true;
  }, [handleDeepLink]);

  // ✅ Fallback: monitor URL changes (some Android WebViews)
  const onNavStateChange = useCallback((navState: any) => {
    const url = navState.url || "";
    if (url.startsWith(APP_SCHEME) || url.startsWith("myapp://")) {
      handleDeepLink(url);
    }
  }, [handleDeepLink]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#f57c00" />
        <Text style={styles.loadingText}>جاري تجهيز الدفع...</Text>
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
      onNavigationStateChange={onNavStateChange}
      onError={(e) => {
        const desc = e.nativeEvent?.description || "";
        console.log("[payment] WebView error:", desc);
        if (desc.includes("ERR_UNKNOWN_URL_SCHEME")) {
          return;
        }
        Alert.alert(
          t("common.alert.errorTitle") || "خطأ",
          t("common.errors.payment_gateway_error") || "فشل فتح بوابة الدفع"
        );
      }}
      style={{ flex: 1 }}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0A121D" },
  loadingText: { color: "#9CA3AF", marginTop: 12, fontSize: 14 },
});

