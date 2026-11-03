// app/my-ads/[id].tsx

import React, { useMemo, useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
  Modal,
  Animated,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";

import { useT, useI18n, getLocalizedProfessionName } from "@/i18n/I18nProvider";
import { useAuth } from "@/contexts/AuthContext";
import { useMarket } from "@/contexts/MarketContext";
import { supabase } from "@/src/lib/supabase";
import DaysLeftBadge from "@/src/components/DaysLeftBadge";
import { deriveAdStatus, isPendingPaymentStatus } from "@/src/lib/adLifecycle";
import PinBadge from "@/src/components/PinBadge";

const ORANGE = "#f57c00";

const RENEW_MY_AD_FN = "renew_my_ad";
const DELETE_MY_AD_FN = "delete_my_ad";

/* ========================= helpers ========================= */

function formatDate(iso?: string | null) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

type DbApplication = {
  id: string;

  status: string | null;
  mode: string | null;
  apply_case: string | null;

  ad_title: string | null;

  created_at: string | null;
  expires_at: string | null;

  full_name: string | null;
  phone: string | null;
  email: string | null;
  age: number | string | null;
  nationality_code: string | null;
  experience_years: number | string | null;
  bio: string | null;
  views_count: number | null;

  ad_duration: string | null;
  payment_amount: number | null;
  currency: string | null;
  payment_id: string | null;
  payment_status: string | null;
  pin_status: string | null;
  pin_payment_status: string | null;
  pinned_at: string | null;
  pin_expires_at: string | null;

  profession_id: number | null;
  profession?: {
    id: number;
    name_key: string;
    profession_code?: string | null;
    name_ar?: string | null;
    name_en?: string | null;
    name_hi?: string | null;
    name_ur?: string | null;
    name_bn?: string | null;
    name_tl?: string | null;
    name_in?: string | null;
    name_ml?: string | null;
    name_te?: string | null;
    name_ta?: string | null;
  } | null;
};

// ✅ NEW: نوع الخطة من DB
type DbPlan = {
  id: string;
  name_ar: string;
  name_en: string | null;
  duration_days: number;
  price: number;
  is_active: boolean;
  sort_order: number;
};

/* ========================= RENEW helpers ========================= */

type RenewDurationUI = "2w" | null;
type RenewDurationDb = "2w" | null;

function normalizeDbDuration(dur: any): RenewDurationDb {
  const s = String(dur || "").trim();
  if (s === "2w") return "2w";
  return null;
}

// ✅ UPDATED: الآن تستخدم الخطة من DB
function formatDurationLabel(days: number, isRTL: boolean): string {
  if (days === 7) return isRTL ? "أسبوع" : "1 Week";
  if (days === 14) return isRTL ? "أسبوعين" : "2 Weeks";
  if (days === 30) return isRTL ? "شهر" : "1 Month";
  if (days === 60) return isRTL ? "شهرين" : "2 Months";
  if (days === 90) return isRTL ? "3 أشهر" : "3 Months";
  return isRTL ? `${days} يوم` : `${days} Days`;
}

/* ========================= MAIN ========================= */

function AdDetailsSkeleton() {
  const anim = React.useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0.4, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, [anim]);

  return (
    <View style={{ flex: 1, backgroundColor: "#F9FAFB" }}>
      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.headerRow, { paddingVertical: 12 }]}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#E5E7EB" }} />
          <View style={{ flex: 1, marginHorizontal: 12, gap: 8 }}>
            <View style={{ height: 18, backgroundColor: "#E5E7EB", borderRadius: 4, width: "60%" }} />
            <View style={{ height: 14, backgroundColor: "#E5E7EB", borderRadius: 4, width: "40%" }} />
          </View>
        </View>
      </SafeAreaView>
      
      <Animated.View style={{ padding: 16, opacity: anim, gap: 16 }}>
        <View style={[styles.card, { gap: 16 }]}>
          <View style={{ height: 18, backgroundColor: "#E5E7EB", borderRadius: 4, width: "40%" }} />
          <View style={{ height: 26, backgroundColor: "#E5E7EB", borderRadius: 4, width: "70%" }} />
          <View style={{ height: 14, backgroundColor: "#E5E7EB", borderRadius: 4, width: "30%" }} />
          <View style={styles.sep} />
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1, height: 40, backgroundColor: "#E5E7EB", borderRadius: 8 }} />
            <View style={{ flex: 1, height: 40, backgroundColor: "#E5E7EB", borderRadius: 8 }} />
          </View>
        </View>
        <View style={[styles.card, { gap: 16 }]}>
          <View style={{ height: 18, backgroundColor: "#E5E7EB", borderRadius: 4, width: "35%" }} />
          <View style={{ height: 14, backgroundColor: "#E5E7EB", borderRadius: 4, width: "100%" }} />
          <View style={{ height: 14, backgroundColor: "#E5E7EB", borderRadius: 4, width: "80%" }} />
          <View style={{ height: 14, backgroundColor: "#E5E7EB", borderRadius: 4, width: "90%" }} />
          <View style={{ height: 14, backgroundColor: "#E5E7EB", borderRadius: 4, width: "60%" }} />
        </View>
      </Animated.View>
    </View>
  );
}

export default function MyAdDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const t = useT();
  const { dir, lang } = useI18n();
  const isRTL = dir === "rtl";

  const { user, isAuthenticated } = useAuth();
  const { activeCountry } = useMarket();

  const adId = useMemo(() => (params?.id ? String(params.id) : ""), [params?.id]);
  const userId = useMemo(() => (user?.id ? String(user.id) : ""), [user?.id]);

  const [app, setApp] = useState<DbApplication | null>(null);
  const [isLoadingApp, setIsLoadingApp] = useState(true);
  const [attachmentsCount, setAttachmentsCount] = useState<number>(0);
  const [natLabel, setNatLabel] = useState("");

  // ✅ Fetch nationality name from DB
  useEffect(() => {
    const code = app?.nationality_code?.trim();
    if (!code) { setNatLabel(""); return; }
    if (/^[A-Z]{2}$/i.test(code)) {
      (async () => {
        try {
          const { data } = await supabase
            .from("app_countries")
            .select("name_ar, name_en")
            .eq("code", code.toUpperCase())
            .maybeSingle();
          if (data) setNatLabel(isRTL ? data.name_ar : data.name_en);
          else setNatLabel(code);
        } catch { setNatLabel(code); }
      })();
    } else {
      setNatLabel(code);
    }
  }, [app?.nationality_code, isRTL]);

  const [isDeleting, setIsDeleting] = useState(false);
  const [isRenewing, setIsRenewing] = useState(false);

  // Renew modal
  const [renewModalVisible, setRenewModalVisible] = useState(false);
  const [renewPlan, setRenewPlan] = useState<RenewDurationUI>(null);

  // ✅ NEW: الخطة من DB
  const [activePlan, setActivePlan] = useState<DbPlan | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(true);

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      } as const),
    [isRTL]
  );

  const goBack = useCallback(() => router.back(), [router]);

  // لازم يكون في مستخدم
  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/auth/login" as any);
    }
  }, [isAuthenticated, router]);

  // ✅ NEW: جلب الخطة النشطة من app_plans dynamically based on ad data
  useEffect(() => {
    if (!app) return;
    let cancelled = false;
    (async () => {
      try {
        setLoadingPlan(true);
        let planData: DbPlan | null = null;
        
        const isOutside = app.apply_case === "outside" || app.mode?.startsWith("outside_");
        const isFree = Number(app.payment_amount ?? 0) === 0;

        if (isOutside) {
          const { data } = await supabase
            .from("app_plans")
            .select("id, name_ar, name_en, duration_days, price, is_active, sort_order")
            .eq("is_active", true)
            .eq("plan_key", "outside_application")
            .limit(1)
            .maybeSingle();
          planData = data as DbPlan;
        } else if (isFree) {
          const { data } = await supabase
            .from("app_plans")
            .select("id, name_ar, name_en, duration_days, price, is_active, sort_order, plan_key")
            .eq("is_active", true)
            .or("plan_key.eq.first_ad,name_en.ilike.First Ad,name_ar.ilike.%الأول%,price.eq.0")
            .order("sort_order", { ascending: true })
            .limit(1)
            .maybeSingle();
          planData = data as DbPlan;
        } else {
          const { data } = await supabase
            .from("app_plans")
            .select("id, name_ar, name_en, duration_days, price, is_active, sort_order, plan_key")
            .eq("is_active", true)
            .or("plan_key.eq.direct_ad_publish,name_en.ilike.Publish,name_ar.ilike.%نشر%")
            .order("sort_order", { ascending: true })
            .limit(1)
            .maybeSingle();
          planData = data as DbPlan;
        }

        if (!planData) {
           const { data } = await supabase
             .from("app_plans")
             .select("id, name_ar, name_en, duration_days, price, is_active, sort_order, plan_key")
             .eq("is_active", true)
             .order("sort_order", { ascending: true })
             .limit(1)
             .maybeSingle();
           planData = data as DbPlan;
        }

        if (!cancelled && planData) {
          setActivePlan(planData);
        }
      } catch (e) {
        console.log("[my-ads/[id]] fetch plan error:", e);
        if (!cancelled) {
          setActivePlan(null);
        }
      } finally {
        if (!cancelled) setLoadingPlan(false);
      }
    })();
    return () => { cancelled = true; };
  }, [app?.apply_case, app?.mode, app?.payment_amount]);

  const fetchFromDb = useCallback(
    async (id: string) => {
      if (!userId) return;

      const appRes = await supabase
        .from("app_applications")
        .select(
          `
          id,
          status,
          mode,
          apply_case,
          ad_title,
          created_at,
          expires_at,
          full_name,
          phone,
          email,
          age,
          nationality_code,
          experience_years,
          bio,
          ad_duration,
          payment_amount,
          currency,
          payment_id,
          payment_status,
          pin_status,
          pin_payment_status,
          pinned_at,
          pin_expires_at,
          views_count,
          profession_id,
          profession:app_professions(id,name_key,profession_code,name_ar,name_en,name_hi,name_ur,name_bn,name_tl,name_in,name_ml,name_te,name_ta)
        `
        )
        .eq("id", id)
        .eq("applicant_user_id", userId)
        .maybeSingle();

      if (appRes.error) throw appRes.error;

      const row = (appRes.data as unknown as DbApplication | null) || null;

      if (!row) {
        setApp(null);
        setAttachmentsCount(0);
        return;
      }

      const attRes = await supabase
        .from("app_application_attachments")
        .select("id, application:app_applications!inner(applicant_user_id)", { head: true, count: "exact" })
        .eq("application_id", id)
        .eq("application.applicant_user_id", userId);

      const cnt = typeof attRes.count === "number" ? attRes.count : 0;

      setApp(row);
      setAttachmentsCount(cnt);
    },
    [userId]
  );

  // جلب من DB
  useEffect(() => {
    let cancelled = false;
    if (!adId || !userId) return;

    (async () => {
      try {
        setIsLoadingApp(true);
        await fetchFromDb(adId);
      } catch (e) {
        if (cancelled) return;
      } finally {
        if (!cancelled) setIsLoadingApp(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [adId, userId, fetchFromDb]);

  const derived = useMemo(() => {
    if (!app) return null;

    const { status } = deriveAdStatus({
      expiresAt: app.expires_at,
      paymentStatus: app.payment_status,
      rawStatus: app.status,
    });

    const profName = getLocalizedProfessionName(app.profession, lang);
    const title = app.ad_title || profName || (app.profession?.name_key ? t(app.profession.name_key) : "-");
    const paymentPending = isPendingPaymentStatus(app.payment_status);
    const professionLabel = profName || (app.profession?.name_key ? t(app.profession.name_key) : "-");

    // ✅ المدة من app_plans مباشرة
    const planLabel = activePlan
      ? formatDurationLabel(activePlan.duration_days, isRTL)
      : "-";
    return { status, title, professionLabel, planLabel, paymentPending: Boolean(paymentPending) };
  }, [app, t, isRTL, activePlan, lang]);

  const onContinuePayment = useCallback(async () => {
    if (!app?.id) return;

    // Guard: free ads (payment_amount = 0) must never reach the payment gateway
    const amount = Number(app.payment_amount ?? 0);
    if (amount <= 0) {
      // Auto-heal: mark as paid directly since it is a free ad
      try {
        await supabase
          .from("app_applications")
          .update({ payment_status: "paid", status: "active" })
          .eq("id", app.id);
        setApp((prev) => prev ? { ...prev, payment_status: "paid", status: "active" } : prev);
      } catch {}
      Alert.alert(
        t("common.success") || (isRTL ? "تم بنجاح" : "Success"),
        isRTL ? "تم نشر الاعلان بنجاح" : "Ad published successfully"
      );
      return;
    }

    router.push({ pathname: "/jobs/payment" as any, params: { applicationId: app.id } } as any);
  }, [app?.id, app?.payment_amount, router, isRTL]);

  const isPinActive = useMemo(() => {
    if (!app?.pin_expires_at) return false;
    return app.pin_status === "active" && new Date(app.pin_expires_at).getTime() > Date.now();
  }, [app?.pin_expires_at, app?.pin_status]);

  const canPinUpgrade = useMemo(() => {
    if (!app || !derived) return false;
    return derived.status === "active" && String(app.payment_status || "").toLowerCase() === "paid" && !isPinActive;
  }, [app, derived, isPinActive]);

  const onPinUpgrade = useCallback(() => {
    if (!app?.id || !canPinUpgrade) return;
    router.push({ pathname: "/jobs/payment" as any, params: { applicationId: app.id, paymentKind: "pin_upgrade" } } as any);
  }, [app?.id, canPinUpgrade, router]);

  /* ========================= Edit ========================= */
  const onEdit = useCallback(() => {
    if (!app?.id) return;
    router.push(`/my-ads/edit/${app.id}` as any);
  }, [app?.id, router]);

  /* ========================= Delete (via Edge Function) ========================= */
  const onDelete = useCallback(() => {
    if (!app || isDeleting || !userId) return;

    Alert.alert(t("myAds.details.alerts.deleteTitle"), t("myAds.details.alerts.deleteMsg"), [
      { text: t("myAds.details.alerts.cancel"), style: "cancel" },
      {
        text: t("myAds.details.alerts.deleteBtn"),
        style: "destructive",
        onPress: async () => {
          try {
            setIsDeleting(true);

            console.log("[delete] calling edge function for id:", app.id);

            // كل الحذف بالسيرفر: (storage + attachments + application)
            const { data, error } = await supabase.functions.invoke(DELETE_MY_AD_FN, {
              body: { id: app.id },
            });

            console.log("[delete] response data:", JSON.stringify(data));
            console.log("[delete] response error:", error ? JSON.stringify(error) : "none");

            if (error) {
              // ✅ supabase.functions.invoke returns FunctionsHttpError for non-2xx
              const anyErr: any = error;
              const errMsg = anyErr?.context?.body
                ? (typeof anyErr.context.body === "string" ? anyErr.context.body : JSON.stringify(anyErr.context.body))
                : anyErr?.message || "Unknown error";
              console.log("[delete] fn error detail:", errMsg);

              Alert.alert(
                t("common.errorTitle", { defaultValue: "Error" } as any),
                errMsg
              );
              return;
            }

            if (!(data as any)?.ok) {
              const serverErr = (data as any)?.error || "";
              console.log("[delete] server returned not ok:", serverErr);
              Alert.alert(
                t("common.errorTitle", { defaultValue: "Error" } as any),
                serverErr || t("myAds.details.alerts.deleteNoPermission", {
                  defaultValue: "Delete failed. Not found or no permission.",
                } as any)
              );
              return;
            }

            Alert.alert(
              t("common.successTitle", { defaultValue: "Success" } as any),
              t("myAds.details.alerts.deletedMsg", { defaultValue: "Ad deleted successfully." } as any)
            );

            router.replace("/my-ads" as any);
          } catch (e) {
            console.log("[delete] exception:", e);
            Alert.alert(
              t("common.errorTitle", { defaultValue: "Error" } as any),
              String((e as any)?.message || e)
            );
          } finally {
            setIsDeleting(false);
          }
        },
      },
    ]);
  }, [app, isDeleting, router, t, userId]);

  /* ========================= Renew (via Edge Function) ========================= */

  const currencyLabel = useMemo(() => {
    return isRTL
      ? (activeCountry?.currency_symbol || "د.ك")
      : (activeCountry?.currency_code || "KWD");
  }, [activeCountry, isRTL]);

  // ✅ UPDATED: السعر المحول والمدة من الخطة حسب السوق
  const renewAmount = useMemo(() => {
    const base = activePlan?.price ?? 0;
    return Math.round(base * (activeCountry?.exchange_rate ?? 1) * 1000) / 1000;
  }, [activePlan, activeCountry?.exchange_rate]);
  const renewDays = useMemo(() => activePlan?.duration_days ?? 0, [activePlan]);

  const submitBtnText = useMemo(() => {
    if (isRenewing) return t("common.loading", { defaultValue: "Loading..." } as any);
    if (loadingPlan) return t("common.loading", { defaultValue: "Loading..." } as any);

    return renewAmount
      ? t("jobs.application.submit.confirmWithAmount", { amount: renewAmount, currency: currencyLabel } as any) ||
          `تأكيد ودفع ${renewAmount} ${currencyLabel}`
      : t("jobs.application.submit.selectDuration", { defaultValue: "Select duration" } as any) || "اختر مدة التجديد";
  }, [isRenewing, loadingPlan, renewAmount, currencyLabel, t]);

  const renewNow = useCallback(
    async (plan: RenewDurationUI) => {
      if (!app || isRenewing || !userId || !activePlan) return;

      const days = activePlan.duration_days;
      const amount = activePlan.price;

      if (!days || !amount) {
        Alert.alert(
          t("myAds.details.alerts.titleNotice", { defaultValue: "Notice" } as any),
          t("myAds.details.alerts.chooseRenewDuration", { defaultValue: "Choose renewal duration:" } as any)
        );
        return;
      }

      try {
        setIsRenewing(true);

        // كل تحديث التجديد بالسيرفر (حساب expires + patch)
        const { data, error } = await supabase.functions.invoke(RENEW_MY_AD_FN, {
          body: { id: app.id, plan: "2w" }, // نرسل "2w" للتوافق مع Edge Function
        });

        if (error) throw error;

        const updated = (data as any)?.application as DbApplication | null;

        if (!updated) {
          Alert.alert(
            t("common.errorTitle", { defaultValue: "Error" } as any),
            t("myAds.details.alerts.updateNoPermission", {
              defaultValue: "Update failed. Not found or no permission.",
            } as any)
          );
          return;
        }

        setApp(updated);

        setRenewModalVisible(false);

        Alert.alert(
          t("myAds.details.alerts.renewedTitle", { defaultValue: "Renewed" } as any),
          isRTL
            ? `تم التجديد لمدة ${formatDurationLabel(days, true)}`
            : `Renewed for ${formatDurationLabel(days, false)}`
        );
      } catch (e) {
        console.log("[renew] error:", e);
        Alert.alert(
          t("common.errorTitle", { defaultValue: "Error" } as any),
          t("common.unexpected", { defaultValue: "Something went wrong." } as any)
        );
      } finally {
        setIsRenewing(false);
      }
    },
    [app, attachmentsCount, isRenewing, t, userId, activePlan, isRTL]
  );

  const onRenew = useCallback(() => {
    if (!app || isRenewing || !userId) return;

    const cur = normalizeDbDuration(app.ad_duration);
    if (cur === "2w") setRenewPlan("2w");
    else setRenewPlan(null);

    setRenewModalVisible(true);
  }, [app, isRenewing, userId]);

  const confirmRenew = useCallback(() => {
    if (!activePlan) {
      Alert.alert(
        t("myAds.details.alerts.titleNotice", { defaultValue: "Notice" } as any),
        t("myAds.details.alerts.chooseRenewDuration", { defaultValue: "Choose renewal duration:" } as any)
      );
      return;
    }
    renewNow(renewPlan);
  }, [renewNow, renewPlan, t, activePlan]);

  const renderValue = (val: any, fallbackKey = "adDetails.defaultNationality", isBio = false) => {
    const isEmp = !val || String(val).trim() === "" || String(val).trim() === "-";
    const textStyle = isBio ? styles.value : styles.lineValue;
    if (isEmp) {
      return (
        <Text style={[textStyle, styles.emptyValue, dirText]}>
          {t(fallbackKey)}
        </Text>
      );
    }
    return <Text style={[textStyle, dirText]}>{String(val)}</Text>;
  };

  // إذا ما في id
  if (!adId) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center", padding: 16 }]}>
        <Text style={[styles.notFoundTitle, dirText]}>{t("myAds.details.notFoundTitle")}</Text>
        <Text style={[styles.notFoundMsg, dirText]}>{t("myAds.details.notFoundMsg")}</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace("/" as any)}>
          <Text style={styles.primaryBtnText}>{t("myAds.details.actions.backHome")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (isLoadingApp) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" animated translucent={Platform.OS === "android"} backgroundColor="transparent" />
        <AdDetailsSkeleton />
      </View>
    );
  }

  // إذا ما في app أو ما إله صلاحية
  if (!app || !derived) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" animated translucent={Platform.OS === "android"} backgroundColor="transparent" />

        <SafeAreaView edges={["top"]} style={styles.headerContainer}>
          <View style={[styles.headerRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <TouchableOpacity onPress={() => router.back()} activeOpacity={0.8} style={styles.backBtn}>
              <Feather name="arrow-left" size={16} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={[styles.headerTitle, dirText]}>{t("myAds.details.headerTitle")}</Text>
              <Text style={[styles.headerSub, dirText]} numberOfLines={2}>
                {t("myAds.details.headerSubtitle")}
              </Text>
            </View>
          </View>
        </SafeAreaView>

        <View style={{ padding: 16 }}>
          <View style={styles.card}>
            <Text style={[styles.value, dirText]}>{t("myAds.details.notFoundMsg")}</Text>

            <TouchableOpacity
              style={[styles.primaryBtn, { marginTop: 12 }]}
              onPress={() => fetchFromDb(adId)}
              activeOpacity={0.9}
              disabled={!userId}
            >
              <Text style={styles.primaryBtnText}>{t("common.actions.refresh", { defaultValue: "Refresh" } as any)}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  const currency = app.currency || "KWD";

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" animated translucent={Platform.OS === "android"} backgroundColor="transparent" />

      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.headerRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={goBack} activeOpacity={0.8} style={styles.backBtn}>
            <Feather name="arrow-left" size={16} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, dirText]}>{t("myAds.details.headerTitle")}</Text>
            <Text style={[styles.headerSub, dirText]} numberOfLines={2}>
              {t("myAds.details.headerSubtitle")}
            </Text>
          </View>

          <View
            style={[
              styles.badge,
              derived.status === "pending"
                ? styles.badgePending
                : derived.status === "expired"
                ? styles.badgeExpired
                : styles.badgeActive,
            ]}
          >
            <Text style={styles.badgeText}>
              {derived.status === "pending"
                ? t("myAds.details.status.pending")
                : derived.status === "expired"
                ? t("myAds.details.status.expired")
                : t("myAds.details.status.active")}
            </Text>
          </View>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 0 }}>
        {/* Basic */}
        <View style={styles.card}>
          <PinBadge isPinned={isPinActive} isRTL={isRTL} overlay />
          <Text style={[styles.cardTitle, dirText]}>{t("myAds.details.fields.adTitleLabel")}</Text>
          <Text style={[styles.value, dirText]}>{derived.title}</Text>

          <View style={styles.sep} />

          <Text style={[styles.cardTitle, dirText]}>{t("myAds.details.fields.jobTitleLabel")}</Text>
          <Text style={[styles.value, dirText]}>{derived.professionLabel}</Text>

          <View style={styles.sep} />

          <View style={[styles.twoCols, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.miniLabel, dirText]}>{t("myAds.details.fields.appliedAtLabel")}</Text>
              <Text style={[styles.miniValue, dirText]}>{formatDate(app.created_at)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.miniLabel, dirText]}>{t("myAds.details.fields.expiresAtLabel")}</Text>
              <Text style={[styles.miniValue, dirText]}>{formatDate(app.expires_at)}</Text>
            </View>
          </View>

          {derived.status === "active" && (
            <DaysLeftBadge expiresAt={app.expires_at} paymentStatus={app.payment_status} isRTL={isRTL} />
          )}

          <View style={styles.sep} />

          <View style={[styles.twoCols, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.miniLabel, dirText]}>{t("myAds.details.fields.planLabel")}</Text>
              <Text style={[styles.miniValue, dirText]}>{derived.planLabel}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.miniLabel, dirText]}>{t("myAds.details.fields.amountLabel")}</Text>
              <Text style={[styles.miniValue, dirText]}>
                {typeof app.payment_amount === "number" ? `${app.payment_amount} ${currency}` : "-"}
              </Text>
            </View>
          </View>

          <View style={[styles.twoCols, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.miniLabel, dirText]}>{t("myAds.details.fields.attachmentsLabel")}</Text>
              <Text style={[styles.miniValue, dirText]}>{attachmentsCount}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.miniLabel, dirText]}>{isRTL ? "المشاهدات" : "Views"}</Text>
              <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 6, marginTop: 4 }}>
                <Feather name="eye" size={16} color="#6b7280" />
                <Text style={[styles.miniValue, { marginTop: 0, color: "#6b7280" }]}>{app.views_count || 0}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Personal */}
        <View style={styles.card}>
          <Text style={[styles.sectionTitle, dirText]}>{t("jobs.application.sections.personal")}</Text>

          <View style={styles.rowLine}>
            <Text style={[styles.lineLabel, dirText]}>{t("jobs.application.fields.fullName")}</Text>
            {renderValue(app.full_name, "adDetails.defaultJobRole")}
          </View>

          <View style={styles.rowLine}>
            <Text style={[styles.lineLabel, dirText]}>{t("jobs.application.fields.phone")}</Text>
            {renderValue(app.phone, "adDetails.defaultJobRole")}
          </View>

          <View style={styles.rowLine}>
            <Text style={[styles.lineLabel, dirText]}>{t("jobs.application.fields.email")}</Text>
            {renderValue(app.email, "adDetails.defaultJobRole")}
          </View>

          <View style={styles.rowLine}>
            <Text style={[styles.lineLabel, dirText]}>{t("jobs.application.fields.age")}</Text>
            {renderValue(app.age, "adDetails.defaultAge")}
          </View>

          <View style={styles.rowLine}>
            <Text style={[styles.lineLabel, dirText]}>{t("jobs.application.fields.nationality")}</Text>
            {renderValue(natLabel || app.nationality_code, "adDetails.defaultNationality")}
          </View>

          <View style={styles.rowLine}>
            <Text style={[styles.lineLabel, dirText]}>{t("jobs.application.fields.yearsExp")}</Text>
            {renderValue(app.experience_years, "adDetails.defaultYearsExp")}
          </View>
        </View>

        {/* Bio */}
        <View style={styles.card}>
          <Text style={[styles.sectionTitle, dirText]}>{t("jobs.application.sections.experience")}</Text>
          {renderValue(app.bio, "adDetails.defaultShortCv", true)}
        </View>

        {/* Actions */}
        <View style={{ marginTop: 12, gap: 10 }}>
          {derived.paymentPending ? (
            <TouchableOpacity
              style={[styles.primaryBtn, (isRenewing || isDeleting) && { opacity: 0.75 }]}
              activeOpacity={0.9}
              onPress={onContinuePayment}
              disabled={isRenewing || isDeleting}
            >
              <Text style={styles.primaryBtnText}>{t("myAds.details.actions.continuePayment")}</Text>
            </TouchableOpacity>
          ) : null}

          {/* Edit */}
          <TouchableOpacity
            style={[styles.secondaryBtn, (isRenewing || isDeleting) && { opacity: 0.75 }]}
            activeOpacity={0.9}
            onPress={onEdit}
            disabled={isRenewing || isDeleting}
          >
            <Text style={styles.secondaryBtnText}>{t("myAds.details.actions.edit", { defaultValue: "Edit Ad" } as any)}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.secondaryBtn, (!canPinUpgrade || isRenewing || isDeleting) && { opacity: 0.75 }]}
            activeOpacity={0.9}
            onPress={onPinUpgrade}
            disabled={!canPinUpgrade || isRenewing || isDeleting}
          >
            <View style={styles.pinRow}>
              <Feather name="bookmark" size={15} color={ORANGE} />
              <Text style={styles.secondaryBtnText}>
                {t("pin.upgradeButton", { defaultValue: isRTL ? "ترقية تثبيت الإعلان" : "Pin Upgrade" } as any)}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Renew - Only show if expired */}
          {derived?.status === "expired" && (
            <TouchableOpacity
              style={[styles.primaryBtn, (isRenewing || isDeleting) && { opacity: 0.75 }]}
              activeOpacity={0.9}
              onPress={onRenew}
              disabled={isRenewing || isDeleting}
            >
              {isRenewing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryBtnText}>{t("myAds.details.actions.renew")}</Text>
              )}
            </TouchableOpacity>
          )}

          {/* Delete */}
          <TouchableOpacity
            style={[styles.dangerBtn, (isDeleting || isRenewing) && { opacity: 0.75 }]}
            activeOpacity={0.9}
            onPress={onDelete}
            disabled={isDeleting || isRenewing}
          >
            {isDeleting ? (
              <ActivityIndicator color="#DC2626" />
            ) : (
              <Text style={styles.dangerBtnText}>{t("myAds.details.actions.delete")}</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Renew Modal */}
      <Modal visible={renewModalVisible} transparent animationType="fade" onRequestClose={() => setRenewModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={[styles.modalTitle, dirText]}>{t("myAds.details.actions.renew", { defaultValue: "Renew" } as any)}</Text>

            <Text style={[styles.modalSub, dirText]}>
              {t("myAds.details.alerts.chooseRenewDuration", { defaultValue: "Choose renewal duration:" } as any)}
            </Text>

            {/* ✅ عرض الخطة من DB بدون زر اختيار */}
            {loadingPlan ? (
              <View style={{ alignItems: "center", paddingVertical: 16 }}>
                <ActivityIndicator size="small" color={ORANGE} />
                <Text style={{ marginTop: 8, color: "#6b7280", fontSize: 12 }}>
                  {isRTL ? "جار التحميل..." : "Loading..."}
                </Text>
              </View>
            ) : activePlan ? (
              <View style={styles.planDisplay}>
                <View style={styles.planInfo}>
                  <Text style={styles.planName}>
                    {isRTL ? activePlan.name_ar : (activePlan.name_en || activePlan.name_ar)}
                  </Text>
                  <Text style={styles.planDuration}>
                    {formatDurationLabel(activePlan.duration_days, isRTL)}
                  </Text>
                </View>
                <View style={styles.planPriceBox}>
                  <Text style={styles.planPriceText}>
                    {renewAmount === 0 ? (isRTL ? "مجاني" : "Free") : renewAmount}
                  </Text>
                  {renewAmount !== 0 && (
                    <Text style={styles.planCurrencyText}>{currencyLabel}</Text>
                  )}
                </View>
              </View>
            ) : (
              <View style={{ alignItems: "center", paddingVertical: 16 }}>
                <Feather name="alert-circle" size={24} color={ORANGE} />
                <Text style={{ marginTop: 8, color: "#6b7280", fontSize: 12 }}>
                  {isRTL ? "لا توجد خطط متاحة" : "No plans available"}
                </Text>
              </View>
            )}

            <View style={styles.modalSep} />

            <View style={[styles.paySummary, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <Text style={[styles.paySummaryLabel, dirText]}>{t("myAds.details.fields.amountLabel", { defaultValue: "Amount" } as any)}</Text>
              <Text style={[styles.paySummaryValue, dirText]}>{renewAmount ? `${renewAmount} ${currencyLabel}` : "-"}</Text>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, { marginTop: 12 }, (isRenewing || loadingPlan || !activePlan) && { opacity: 0.75 }]}
              onPress={confirmRenew}
              disabled={isRenewing || loadingPlan || !activePlan}
              activeOpacity={0.9}
            >
              {isRenewing ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>{submitBtnText}</Text>}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.secondaryBtn, { marginTop: 10 }]}
              onPress={() => setRenewModalVisible(false)}
              disabled={isRenewing}
              activeOpacity={0.9}
            >
              <Text style={styles.secondaryBtnText}>{t("myAds.edit.actions.cancel", { defaultValue: "Cancel" } as any)}</Text>
            </TouchableOpacity>

            <Text style={[styles.modalHint, dirText]}>
              {renewDays
                ? `${t("myAds.details.fields.expiresAtLabel", { defaultValue: "Expires At" } as any)} +${renewDays} ${t(
                    "myAds.common.days",
                    { defaultValue: "days" } as any
                  )}`
                : ""}
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ========================= STYLES ========================= */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F7F7" },

  headerContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    paddingBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  headerRow: { paddingHorizontal: 16, paddingTop: 10, alignItems: "center" },
  backBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 20, fontFamily: "Cairo-Bold", color: "#111111" },
  headerSub: { fontSize: 12, color: "#6F747A", marginTop: 2, fontFamily: "Cairo-Regular" },

  badge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  badgeActive: {
    backgroundColor: "rgba(16,185,129,0.14)",
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.35)",
  },
  badgeExpired: {
    backgroundColor: "rgba(239,68,68,0.14)",
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.35)",
  },
  badgePending: {
    backgroundColor: "rgba(245,124,0,0.16)",
    borderWidth: 1,
    borderColor: "rgba(245,124,0,0.45)",
  },
  badgeText: { fontSize: 12, fontFamily: "Cairo-Bold", color: "#111111" },

  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 14,
    paddingTop: 28,
    position: "relative",
    borderWidth: 1,
    borderColor: "rgba(245,124,0,0.18)",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    marginBottom: 12,
  },

  cardTitle: { fontSize: 12, fontFamily: "Cairo-Bold", color: "#6B7280" },
  value: { marginTop: 6, fontSize: 15, fontFamily: "Cairo-Bold", color: "#111827" },

  sectionTitle: { fontSize: 14, fontFamily: "Cairo-Bold", color: "#111827", marginBottom: 10 },

  sep: { height: 1, backgroundColor: "rgba(17,24,39,0.08)", marginVertical: 12 },

  twoCols: { gap: 12 },
  miniLabel: { fontSize: 12, fontFamily: "Cairo-Bold", color: "#6B7280" },
  miniValue: { marginTop: 4, fontSize: 12, fontFamily: "Cairo-Bold", color: "#111827" },

  rowLine: { marginTop: 10 },
  lineLabel: { fontSize: 12, fontFamily: "Cairo-Bold", color: "#6B7280" },
  lineValue: { marginTop: 4, fontSize: 13, fontFamily: "Cairo-Bold", color: "#111827" },

  primaryBtn: {
    backgroundColor: ORANGE,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  primaryBtnText: { color: "#fff", fontSize: 14, fontFamily: "Cairo-Bold" },

  secondaryBtn: {
    backgroundColor: "rgba(245,124,0,0.10)",
    borderWidth: 1,
    borderColor: "rgba(245,124,0,0.35)",
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  secondaryBtnText: { color: ORANGE, fontSize: 14, fontFamily: "Cairo-Bold" },
  pinRow: { flexDirection: "row", alignItems: "center", gap: 6 },

  dangerBtn: {
    backgroundColor: "rgba(239,68,68,0.12)",
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.35)",
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  dangerBtnText: { color: "#DC2626", fontSize: 14, fontFamily: "Cairo-Bold" },

  notFoundTitle: { fontSize: 18, fontFamily: "Cairo-Bold", color: "#111827", marginBottom: 6 },
  notFoundMsg: { fontSize: 13, fontFamily: "Cairo-Regular", color: "#6B7280", marginBottom: 16 },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", paddingHorizontal: 24 },
  modalCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.4,
    borderColor: "rgba(245,124,0,0.25)",
  },
  modalTitle: { fontSize: 17, fontFamily: "Cairo-Bold", color: "#111827", textAlign: "center" },
  modalSub: { marginTop: 6, fontSize: 12.5, fontFamily: "Cairo-Regular", color: "#6B7280", textAlign: "center" },

  // ✅ NEW: Plan display styles
  planDisplay: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff7ed",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: ORANGE,
    padding: 14,
    marginTop: 12,
  },
  planInfo: { flex: 1 },
  planName: { fontSize: 16, fontFamily: "Cairo-Bold", color: "#1f2937" },
  planDuration: { fontSize: 13, fontFamily: "Cairo-Regular", color: "#6b7280", marginTop: 4 },
  planPriceBox: { alignItems: "center", paddingLeft: 16 },
  planPriceText: { fontSize: 26, fontFamily: "Cairo-Bold", color: ORANGE },
  planCurrencyText: { fontSize: 12, fontFamily: "Cairo-Regular", color: "#6b7280" },

  modalSep: { height: 1, backgroundColor: "rgba(17,24,39,0.08)", marginTop: 12, marginBottom: 12 },

  paySummary: { justifyContent: "space-between", alignItems: "center" },
  paySummaryLabel: { fontSize: 12, fontFamily: "Cairo-Bold", color: "#6B7280" },
  paySummaryValue: { fontSize: 13, fontFamily: "Cairo-Bold", color: "#111827" },

  modalHint: { marginTop: 10, fontSize: 11, color: "#9CA3AF", fontFamily: "Cairo-Regular", textAlign: "center" },

  emptyValue: {
    color: "#9CA3AF",
    fontWeight: "400",
    fontStyle: "italic",
  },
});

export {};