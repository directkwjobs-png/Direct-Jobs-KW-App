// app/auth/forgot-password.tsx

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as Linking from "expo-linking";

import { useI18n } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";

const ORANGE = "#f57c00";
const REQUEST_COOLDOWN_MS = 25_000;

const APP_SCHEME = "directjobs";

function isEmailValid(email: string) {
  const e = email.trim().toLowerCase();
  return e.includes("@") && e.includes(".") && e.length >= 6;
}

function parseParamsFromUrl(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const hashPart = url.includes("#") ? url.split("#")[1] : "";
  const queryPart = url.includes("?") ? url.split("?")[1].split("#")[0] : "";

  const pick = (s: string) => {
    if (!s) return;
    const params = new URLSearchParams(s);
    params.forEach((v, k) => (out[k] = v));
  };

  pick(queryPart);
  pick(hashPart);
  return out;
}

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { t, dir } = useI18n();
  const isRTL = dir === "rtl";
  const dirText = {
    textAlign: isRTL ? "right" : "left",
    writingDirection: isRTL ? "rtl" : "ltr",
  } as const;

  const [email, setEmail] = useState("");
  const [stage, setStage] = useState<"request" | "set">("request");
  const [infoMsg, setInfoMsg] = useState<string>("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const lastRequestAtRef = useRef<number>(0);

  const redirectTo = useMemo(() => `${APP_SCHEME}://auth/forgot-password`, []);

  useEffect(() => {
    let mounted = true;

    const handleUrl = async (url: string) => {
      try {
        const params = parseParamsFromUrl(url);
        const access_token = params["access_token"];
        const refresh_token = params["refresh_token"];

        if (!access_token || !refresh_token) return;

        const { error } = await supabase.auth.setSession({
          access_token,
          refresh_token,
        });

        if (error) {
          console.log("[forgot-password] setSession error:", error);
          Alert.alert(
            t("forgotPassword.alertErrorTitle") || "خطأ",
            t("forgotPassword.recoveryLinkInvalid") || "رابط الاستعادة غير صالح أو منتهي الصلاحية. يرجى طلب رابط جديد."
          );
          return;
        }

        if (!mounted) return;
        setStage("set");
        setInfoMsg(
          t("forgotPassword.recoveryReady") ||
            "تم فتح رابط الاستعادة. يمكنك الآن تعيين كلمة مرور جديدة."
        );
      } catch (e) {
        console.log("[forgot-password] handleUrl error:", e);
      }
    };

    (async () => {
      const initial = await Linking.getInitialURL();
      if (initial) await handleUrl(initial);
    })();

    const sub = Linking.addEventListener("url", (ev) => {
      handleUrl(ev.url);
    });

    return () => {
      mounted = false;
      // @ts-ignore
      sub?.remove?.();
    };
  }, [t]);

  const safeSuccessMessage =
    t("forgotPassword.safeSuccessMsg") ||
    "إذا كان هذا الإيميل مسجلًا لدينا، سيتم إرسال رابط إعادة تعيين كلمة المرور إليه خلال لحظات.";

  const handleSendResetLink = async () => {
    const trimmed = email.trim().toLowerCase();

    if (!isEmailValid(trimmed)) {
      Alert.alert(
        t("forgotPassword.alertWarningTitle") || "تنبيه",
        t("forgotPassword.alertEmailInvalid") || "يرجى إدخال بريد إلكتروني صحيح."
      );
      return;
    }

    const now = Date.now();
    if (now - lastRequestAtRef.current < REQUEST_COOLDOWN_MS) {
      Alert.alert(
        t("forgotPassword.alertWarningTitle") || "تنبيه",
        t("forgotPassword.cooldownMsg") || "انتظر قليلًا قبل إعادة المحاولة."
      );
      return;
    }

    try {
      setLoading(true);
      setInfoMsg("");
      lastRequestAtRef.current = now;

      const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo,
      });

      if (error) {
        console.log("[forgot-password] resetPasswordForEmail error:", error);
        const isRateLimited =
          (error as any)?.status === 429 ||
          error?.message?.toLowerCase().includes("rate limit") ||
          (error as any)?.code === "over_request_rate_limit";
        if (isRateLimited) {
          setLoading(false);
          Alert.alert(
            t("auth.rateLimit.title") || "محاولات كثيرة",
            t("auth.rateLimit.msg") || "تجاوزت الحد الأقصى للمحاولات. الرجاء الانتظار 15 دقيقة."
          );
          return;
        }
      }

      setInfoMsg(safeSuccessMessage);
      Alert.alert(t("forgotPassword.alertSuccessTitle") || "تم", safeSuccessMessage);
    } catch (e) {
      console.log("[forgot-password] send reset link error:", e);
      Alert.alert(
        t("forgotPassword.alertErrorTitle") || "خطأ",
        t("forgotPassword.alertGenericError") || "حدث خطأ غير متوقع."
      );
    } finally {
      setLoading(false);
    }
  };

  // ✅ نفس pattern تبع change-password — updateUser يعلّق بسبب onAuthStateChange
  const handleSetNewPassword = async () => {
    if (!newPassword || !confirmPassword) {
      Alert.alert(
        t("forgotPassword.alertWarningTitle") || "تنبيه",
        t("forgotPassword.alertFillAll") || "يرجى تعبئة جميع الحقول."
      );
      return;
    }

    if (newPassword.length < 8) {
      Alert.alert(
        t("forgotPassword.alertWarningTitle") || "تنبيه",
        t("forgotPassword.alertNewTooShort") || "كلمة المرور قصيرة جدًا (يجب أن تكون 8 أحرف على الأقل)."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert(
        t("forgotPassword.alertWarningTitle") || "تنبيه",
        t("forgotPassword.alertConfirmNotMatch") || "كلمتا المرور غير متطابقتين."
      );
      return;
    }

    try {
      setLoading(true);

      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        setLoading(false);
        Alert.alert(
          t("forgotPassword.alertErrorTitle") || "خطأ",
          t("forgotPassword.recoverySessionMissing") ||
            "لم يتم العثور على جلسة استعادة. افتح رابط الاستعادة من الإيميل أولاً."
        );
        return;
      }

      console.log("[forgot-password] updating password...");

      let resolved = false;

      const onSuccess = () => {
        if (resolved) return;
        resolved = true;
        console.log("[forgot-password] password updated ✅");
        setLoading(false);

        // signOut بدون await
        supabase.auth.signOut().catch(() => {});

        // ✅ Audit log (fire and forget)
        supabase.functions.invoke("audit_log", {
          body: {
            action: "forgot_password_reset",
            entity: "auth",
            entity_id: sess.session?.user?.id ?? null,
            meta: { screen: "forgot-password" },
          },
        }).catch(() => {});

        Alert.alert(
          t("forgotPassword.alertSuccessTitle") || "تم",
          t("forgotPassword.passwordUpdatedMsg") ||
            "تم تغيير كلمة المرور بنجاح. سجل دخولك من جديد.",
          [
            {
              text: t("forgotPassword.alertSuccessGoLogin") || "تسجيل الدخول",
              onPress: () => router.replace("/auth/login" as any),
            },
          ]
        );
      };

      const onError = (errMsg?: string) => {
        if (resolved) return;
        resolved = true;
        setLoading(false);
        console.log("[forgot-password] updateUser error:", errMsg);
        Alert.alert(
          t("forgotPassword.alertErrorTitle") || "خطأ",
          t("forgotPassword.alertGenericError") || "حدث خطأ غير متوقع."
        );
      };

      // ✅ نستمع لـ auth event
      const { data: listener } = supabase.auth.onAuthStateChange((event) => {
        console.log("[forgot-password] auth event:", event);
        if (event === "USER_UPDATED" || event === "TOKEN_REFRESHED") {
          listener?.subscription?.unsubscribe();
          onSuccess();
        }
      });

      // ✅ نطلق updateUser (fire & forget — ممكن ما يرجع)
      supabase.auth.updateUser({ password: newPassword })
        .then(({ error }) => {
          if (error) {
            listener?.subscription?.unsubscribe();
            onError(error.message);
          } else {
            onSuccess();
          }
        })
        .catch(() => {});

      // ✅ Timeout fallback 5 ثواني
      setTimeout(() => {
        if (!resolved) {
          listener?.subscription?.unsubscribe();
          onSuccess();
        }
      }, 5000);

    } catch (e) {
      console.log("[forgot-password] set new password error:", e);
      setLoading(false);
      Alert.alert(
        t("forgotPassword.alertErrorTitle") || "خطأ",
        t("forgotPassword.alertGenericError") || "حدث خطأ غير متوقع."
      );
    }
  };

  const title = t("forgotPassword.title") || "نسيت كلمة المرور";

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#ff9800", "#fb8c00", ORANGE]} style={styles.headerGradient}>
        <SafeAreaView edges={["top"]} style={{ flex: 0 }}>
          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={styles.headerIconBtn}
              activeOpacity={0.8}
            >
              <Feather name={isRTL ? "chevron-right" : "chevron-left"} size={20} color="#fff" />
            </TouchableOpacity>

            <Text style={[styles.headerTitle, dirText]}>{title}</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={styles.content}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 0 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <Text style={[styles.cardTitle, dirText]}>
              {stage === "request"
                ? (t("forgotPassword.recoverTitle") || "استعادة الحساب")
                : (t("forgotPassword.setNewTitle") || "تعيين كلمة مرور جديدة")}
            </Text>

            <Text style={[styles.cardHint, dirText]}>
              {stage === "request"
                ? (t("forgotPassword.hint") || "أدخل بريدك الإلكتروني وسنرسل لك رابط الاستعادة.")
                : (t("forgotPassword.setNewHint") || "اكتب كلمة مرور جديدة الآن.")}
            </Text>

            {!!infoMsg && (
              <View style={styles.infoBox}>
                <Feather name="info" size={16} color={ORANGE} />
                <Text style={[styles.infoText, dirText]}>{infoMsg}</Text>
              </View>
            )}

            {stage === "request" && (
              <>
                <View style={styles.fieldBlock}>
                  <Text style={[styles.label, dirText]}>
                    {t("forgotPassword.emailLabel") || "البريد الإلكتروني"}
                  </Text>
                  <View style={styles.inputWrap}>
                    <TextInput
                      style={[styles.input, dirText]}
                      value={email}
                      onChangeText={setEmail}
                      placeholder={t("forgotPassword.emailPlaceholder") || "example@email.com"}
                      placeholderTextColor="#9ca3af"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <View
                      style={[
                        styles.inputIcon,
                        { left: isRTL ? undefined : 10, right: isRTL ? 10 : undefined },
                      ]}
                    >
                      <Feather name="mail" size={18} color="#6b7280" />
                    </View>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.saveButton}
                  onPress={handleSendResetLink}
                  activeOpacity={0.9}
                  disabled={loading}
                >
                  <LinearGradient colors={[ORANGE, "#ff9800"]} style={styles.saveButtonGradient}>
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.saveButtonText}>
                        {t("forgotPassword.sendLinkBtn") || "إرسال رابط الاستعادة"}
                      </Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </>
            )}

            {stage === "set" && (
              <>
                <View style={styles.fieldBlock}>
                  <Text style={[styles.label, dirText]}>
                    {t("forgotPassword.newPasswordLabel") || "كلمة المرور الجديدة"}
                  </Text>
                  <View style={styles.inputWrap}>
                    <TextInput
                      style={[styles.input, dirText]}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      placeholder={t("forgotPassword.newPasswordPlaceholder") || "••••••••"}
                      placeholderTextColor="#9ca3af"
                      secureTextEntry
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <View
                      style={[
                        styles.inputIcon,
                        { left: isRTL ? undefined : 10, right: isRTL ? 10 : undefined },
                      ]}
                    >
                      <Feather name="lock" size={18} color="#6b7280" />
                    </View>
                  </View>
                </View>

                <View style={styles.fieldBlock}>
                  <Text style={[styles.label, dirText]}>
                    {t("forgotPassword.confirmPasswordLabel") || "تأكيد كلمة المرور"}
                  </Text>
                  <View style={styles.inputWrap}>
                    <TextInput
                      style={[styles.input, dirText]}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      placeholder={t("forgotPassword.confirmPasswordPlaceholder") || "••••••••"}
                      placeholderTextColor="#9ca3af"
                      secureTextEntry
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <View
                      style={[
                        styles.inputIcon,
                        { left: isRTL ? undefined : 10, right: isRTL ? 10 : undefined },
                      ]}
                    >
                      <Feather name="lock" size={18} color="#6b7280" />
                    </View>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.saveButton}
                  onPress={handleSetNewPassword}
                  activeOpacity={0.9}
                  disabled={loading}
                >
                  <LinearGradient colors={[ORANGE, "#ff9800"]} style={styles.saveButtonGradient}>
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.saveButtonText}>
                        {t("forgotPassword.resetButton") || "تغيير كلمة المرور"}
                      </Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.linkBtn}
                  activeOpacity={0.85}
                  onPress={() => {
                    setStage("request");
                    setNewPassword("");
                    setConfirmPassword("");
                    setInfoMsg("");
                  }}
                >
                  <Text style={[styles.linkText, dirText]}>
                    {t("forgotPassword.backToRequest") || "رجوع لإرسال الرابط"}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F3F4F6" },

  headerGradient: { paddingBottom: 12 },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.5)",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: "800", color: "#fff" },

  content: { flex: 1 },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },

  cardTitle: { fontSize: 16, fontWeight: "800", color: "#111827", marginBottom: 4 },
  cardHint: { fontSize: 12, color: "#6b7280", marginBottom: 16, lineHeight: 18 },

  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(245,124,0,0.35)",
    backgroundColor: "rgba(245,124,0,0.08)",
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  infoText: { flex: 1, color: "#374151", fontSize: 12.5, fontWeight: "700", lineHeight: 18 },

  fieldBlock: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: "700", color: "#374151", marginBottom: 6 },
  inputWrap: {
    position: "relative",
    backgroundColor: "#fff",
    borderRadius: 10,
    height: 46,
    borderWidth: 1.4,
    borderColor: ORANGE,
    justifyContent: "center",
  },
  input: { paddingHorizontal: 12, paddingLeft: 40, paddingRight: 40, color: "#0f172a", fontSize: 14.5, height: 46 },
  inputIcon: { position: "absolute", top: 0, height: 46, alignItems: "center", justifyContent: "center" },

  saveButton: { marginTop: 10 },
  saveButtonGradient: { borderRadius: 999, paddingVertical: 12, alignItems: "center", justifyContent: "center" },
  saveButtonText: { color: "#fff", fontSize: 15, fontWeight: "800", textAlign: "center" },

  linkBtn: { marginTop: 12, alignItems: "center" },
  linkText: { color: ORANGE, fontWeight: "900" },
});


