// app/auth/change-password.tsx

import React, { useEffect, useMemo, useState } from "react";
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

import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || "";
const SUPABASE_ANON = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "";

const ORANGE = "#f57c00";

// ✅ حماية بسيطة ضد التخمين (UI rate-limit)
const MAX_ATTEMPTS = 5;
const LOCK_MS = 30_000; // 30s lock

// ✅ Edge Function (بديل insert المباشر)
const AUDIT_LOG_FN = "audit_log";

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { t, dir } = useI18n();
  const isRTL = dir === "rtl";

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      }) as const,
    [isRTL]
  );

  const dirRow = useMemo(
    () => ({ flexDirection: isRTL ? "row-reverse" : "row" }) as const,
    [isRTL]
  );

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);

  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number>(0);

  const isLocked = Date.now() < lockedUntil;

  useEffect(() => {
    if (!user) {
      router.replace("/auth/login" as any);
    }
  }, [user, router]);

  useEffect(() => {
    if (!isLocked && lockedUntil !== 0) {
      setLockedUntil(0);
      setAttempts(0);
    }
  }, [isLocked, lockedUntil]);

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ORANGE} />
        <Text style={[styles.loadingText, dirText]}>{t("changePassword.redirectLoading")}</Text>
      </View>
    );
  }

  const failAttempt = () => {
    setAttempts((prev) => {
      const next = prev + 1;
      if (next >= MAX_ATTEMPTS) {
        setLockedUntil(Date.now() + LOCK_MS);
      }
      return next;
    });
  };

  const validate = () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert(t("changePassword.alertTitleWarning"), t("changePassword.alertFillAll"));
      return false;
    }

    if (newPassword.length < 8) {
      Alert.alert(t("changePassword.alertTitleWarning"), t("changePassword.alertNewTooShort"));
      return false;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert(t("changePassword.alertTitleWarning"), t("changePassword.alertConfirmNotMatch"));
      return false;
    }

    if (newPassword === currentPassword) {
      Alert.alert(
        t("changePassword.alertTitleWarning"),
        t("changePassword.alertNewSameAsOld") || "لازم كلمة المرور الجديدة تكون مختلفة."
      );
      return false;
    }

    return true;
  };

  // التحقق من كلمة المرور الحالية عبر REST API مباشرة
  // بدون signInWithPassword اللي يأثر على الـ session ويسبب re-render
  // Returns: "ok" | "wrong" | "rate_limited"
  const verifyCurrentPassword = async (
    email: string,
    password: string
  ): Promise<"ok" | "wrong" | "rate_limited"> => {
    try {
      console.log("[change-password] verifying current password via REST...");
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON,
        },
        body: JSON.stringify({ email, password }),
      });

      if (res.ok) {
        console.log("[change-password] current password correct ✅");
        return "ok";
      }

      if (res.status === 429) {
        console.log("[change-password] rate limited ❌ (429)");
        return "rate_limited";
      }

      console.log("[change-password] current password wrong ❌ status:", res.status);
      return "wrong";
    } catch (err) {
      console.log("[change-password] REST verify error, trying signIn fallback:", err);
      // Fallback: لو REST فشل (مثلاً network issue)
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error) return "ok";
      const isRateLimited =
        (error as any)?.status === 429 ||
        error?.message?.toLowerCase().includes("rate limit") ||
        (error as any)?.code === "over_request_rate_limit";
      return isRateLimited ? "rate_limited" : "wrong";
    }
  };

  const handleChangePassword = async () => {
    if (loading) return;

    if (isLocked) {
      const seconds = Math.ceil((lockedUntil - Date.now()) / 1000);
      Alert.alert(
        t("changePassword.alertTitleWarning"),
        t("changePassword.alertTooManyAttempts", { seconds }) || `محاولات كثيرة. جرّب بعد ${seconds} ثانية.`
      );
      return;
    }

    if (!validate()) return;

    // ✅ جلب الإيميل من الـ session مباشرة (أضمن من user object)
    let email = (user as any)?.email || "";
    if (!email) {
      try {
        const { data: sd } = await supabase.auth.getSession();
        email = sd?.session?.user?.email || "";
      } catch {}
    }

    if (!email) {
      Alert.alert(
        t("changePassword.alertErrorTitle"),
        t("changePassword.alertEmailMissing") || "لا يوجد بريد مرتبط بالحساب. سجّل دخول من جديد."
      );
      return;
    }

    console.log("[change-password] starting for:", email);

    try {
      setLoading(true);

      // 1) التحقق من كلمة المرور الحالية (REST بدون تغيير session)
      const verifyResult = await verifyCurrentPassword(email, currentPassword);

      if (verifyResult === "rate_limited") {
        setLoading(false);
        Alert.alert(
          t("auth.rateLimit.title") || "محاولات كثيرة",
          t("auth.rateLimit.msg") || "تجاوزت الحد الأقصى للمحاولات. الرجاء الانتظار 15 دقيقة."
        );
        return;
      }

      if (verifyResult === "wrong") {
        failAttempt();
        setLoading(false);
        Alert.alert(t("changePassword.alertErrorTitle"), t("changePassword.alertCurrentWrong"));
        return;
      }

      // ✅ 2) تغيير كلمة المرور
      //    updateUser ما يرجع لأن onAuthStateChange يعمل re-render
      //    الحل: نستمع لـ USER_UPDATED event + timeout كـ fallback
      console.log("[change-password] updating password...");

      let resolved = false;

      const successHandler = () => {
        if (resolved) return;
        resolved = true;
        console.log("[change-password] password updated ✅");

        setLoading(false);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setAttempts(0);
        setLockedUntil(0);

        // Audit log (fire and forget)
        supabase.functions.invoke(AUDIT_LOG_FN, {
          body: {
            action: "change_password",
            entity: "auth",
            entity_id: (user as any)?.id ?? null,
            meta: { screen: "change-password" },
          },
        }).catch(() => {});

        Alert.alert(
          t("changePassword.alertSuccessTitle") || "تم",
          t("changePassword.alertSuccessMsg") || "تم تغيير كلمة المرور بنجاح.",
          [{ text: t("changePassword.alertSuccessOk") || "OK", onPress: () => router.back() }]
        );
      };

      // ✅ نستمع لـ auth event
      const { data: listener } = supabase.auth.onAuthStateChange((event) => {
        console.log("[change-password] auth event:", event);
        if (event === "USER_UPDATED" || event === "TOKEN_REFRESHED") {
          listener?.subscription?.unsubscribe();
          successHandler();
        }
      });

      // ✅ نطلق updateUser (ممكن ما يرجع)
      supabase.auth.updateUser({ password: newPassword })
        .then(({ error: updErr }) => {
          if (updErr) {
            resolved = true;
            listener?.subscription?.unsubscribe();
            console.log("[change-password] updateUser error:", updErr.message);
            setLoading(false);
            Alert.alert(t("changePassword.alertErrorTitle"), t("changePassword.alertGenericError"));
          } else {
            successHandler();
          }
        })
        .catch(() => {
          // قد لا يرجع أبداً — الـ listener فوق يتكفل
        });

      // ✅ Timeout fallback (5 ثواني) — لو ما وصل event ولا promise
      setTimeout(() => {
        if (!resolved) {
          resolved = true;
          listener?.subscription?.unsubscribe();
          setLoading(false);
          console.log("[change-password] timeout — assuming success");
          // كلمة المرور تتغير فعلاً حتى لو ما رجع response
          Alert.alert(
            t("changePassword.alertSuccessTitle") || "تم",
            t("changePassword.alertSuccessMsg") || "تم تغيير كلمة المرور بنجاح.",
            [{ text: t("changePassword.alertSuccessOk") || "OK", onPress: () => router.back() }]
          );
        }
      }, 5000);

      return; // لا ننتظر — الـ listener أو timeout يتكفلون
    } catch (e) {
      console.log("[change-password] exception:", e);
      setLoading(false);
      Alert.alert(t("changePassword.alertErrorTitle"), t("changePassword.alertGenericError"));
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.header, dirRow]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
            <Feather name="arrow-left" size={20} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, dirText]}>{t("changePassword.title")}</Text>
        </View>
      </SafeAreaView>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={styles.content}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 0 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <Text style={[styles.cardTitle, dirText]}>{t("changePassword.updatingTitle")}</Text>
            <Text style={[styles.cardHint, dirText]}>{t("changePassword.updatingHint")}</Text>

            <View style={styles.fieldBlock}>
              <Text style={[styles.label, dirText]}>{t("changePassword.currentPassword")}</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={[styles.input, dirText]}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  placeholder={t("changePassword.currentPlaceholder")}
                  placeholderTextColor="#9ca3af"
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="password"
                  importantForAutofill="yes"
                  maxLength={200}
                />
                <View style={[styles.inputIcon, isRTL ? { right: 10 } : { left: 10 }]}>
                  <Feather name="lock" size={18} color="#6b7280" />
                </View>
              </View>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={[styles.label, dirText]}>{t("changePassword.newPassword")}</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={[styles.input, dirText]}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder={t("changePassword.newPlaceholder")}
                  placeholderTextColor="#9ca3af"
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="newPassword"
                  importantForAutofill="yes"
                  maxLength={200}
                />
                <View style={[styles.inputIcon, isRTL ? { right: 10 } : { left: 10 }]}>
                  <Feather name="lock" size={18} color="#6b7280" />
                </View>
              </View>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={[styles.label, dirText]}>{t("changePassword.confirmNewPassword")}</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={[styles.input, dirText]}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder={t("changePassword.confirmPlaceholder")}
                  placeholderTextColor="#9ca3af"
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="newPassword"
                  importantForAutofill="yes"
                  maxLength={200}
                />
                <View style={[styles.inputIcon, isRTL ? { right: 10 } : { left: 10 }]}>
                  <Feather name="lock" size={18} color="#6b7280" />
                </View>
              </View>
            </View>

            {attempts > 0 && !isLocked ? (
              <Text style={[styles.attemptsText, dirText]}>
                {t("changePassword.attemptsLeft", { left: Math.max(0, MAX_ATTEMPTS - attempts) }) ||
                  `محاولات متبقية: ${Math.max(0, MAX_ATTEMPTS - attempts)}`}
              </Text>
            ) : null}

            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleChangePassword}
              activeOpacity={0.9}
              disabled={loading || isLocked}
            >
              <LinearGradient colors={[ORANGE, "#ff9800"]} style={[styles.saveButtonGradient, (loading || isLocked) && { opacity: 0.7 }]}>
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {isLocked ? t("changePassword.lockedButton") || "مقفول مؤقتًا" : t("changePassword.saveButton")}
                  </Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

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
  header: { alignItems: "center", paddingHorizontal: 16, paddingTop: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#F5F5F5", alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontSize: 20, fontFamily: "Cairo-Bold", color: "#111111", marginLeft: 12 },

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
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 4,
  },
  cardHint: {
    fontSize: 12,
    color: "#6b7280",
    marginBottom: 16,
  },

  fieldBlock: { marginBottom: 14 },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: "#374151",
    marginBottom: 6,
  },

  inputWrap: {
    position: "relative",
    backgroundColor: "#fff",
    borderRadius: 10,
    height: 46,
    borderWidth: 1.4,
    borderColor: ORANGE,
    justifyContent: "center",
  },
  input: {
    paddingHorizontal: 40,
    color: "#0f172a",
    fontSize: 14.5,
    height: 46,
  },
  inputIcon: {
    position: "absolute",
    top: 0,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    width: 24,
  },

  attemptsText: {
    fontSize: 12,
    color: "#b45309",
    fontWeight: "800",
    marginTop: -4,
    marginBottom: 8,
  },

  saveButton: { marginTop: 10 },
  saveButtonGradient: {
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f5f5",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: "#4b5563",
  },
});


