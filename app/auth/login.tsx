// app/auth/login.tsx

import React, { useMemo, useRef, useState, useEffect, useCallback } from "react";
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
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useI18n } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";
import { useAuth } from "../../contexts/AuthContext"; // ✅ عدّل المسار حسب مشروعك

const ORANGE = "#f57c00";
const LOGIN_COOLDOWN_MS = 2500;

function isEmailValid(email: string) {
  const e = email.trim().toLowerCase();
  return e.includes("@") && e.includes(".") && e.length >= 6;
}

function useSinglePress(delay = 450) {
  const locked = useRef(false);
  return useCallback(
    (fn: () => void) => {
      if (locked.current) return;
      locked.current = true;
      try {
        fn();
      } finally {
        setTimeout(() => (locked.current = false), delay);
      }
    },
    [delay]
  );
}

function firstParam(v?: string | string[]) {
  if (!v) return "";
  return Array.isArray(v) ? String(v[0] || "") : String(v);
}

function safeDecode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function sanitizeNext(nextRaw: string) {
  const n = safeDecode((nextRaw || "").trim());
  if (!n) return "";
  if (!n.startsWith("/")) return "";
  if (n.startsWith("//")) return "";
  return n;
}

export default function LoginScreen() {
  const router = useRouter();
  const { t, dir } = useI18n();
  const isRTL = dir === "rtl";

  const { login: authLogin, isAuthenticated } = useAuth();

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      } as const),
    [isRTL]
  );
  const dirRow = useMemo(
    () => ({ flexDirection: isRTL ? "row-reverse" : "row" } as const),
    [isRTL]
  );

  const params = useLocalSearchParams<{
    type?: string | string[];
    next?: string | string[];
    skip?: string | string[];
    ts?: string | string[];
  }>();

  const nextParam = useMemo(() => sanitizeNext(firstParam(params.next)), [params.next]);
  const skipSessionCheck = useMemo(() => firstParam(params.skip) === "1", [params.skip]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  const single = useSinglePress();
  const lastLoginAtRef = useRef<number>(0);
  const hasNavigatedRef = useRef(false);

  // ✅ فحص الجلسة
  useEffect(() => {
    let cancelled = false;

    if (skipSessionCheck) {
      setCheckingSession(false);
      return () => { cancelled = true; };
    }

    const safety = setTimeout(() => {
      if (!cancelled) setCheckingSession(false);
    }, 1500);

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (cancelled) return;

        if (data.session?.user) {
          hasNavigatedRef.current = true;
          if (nextParam) router.replace(nextParam as any);
          else router.replace("/" as any);
          return;
        }
      } catch {
        // ignore
      } finally {
        clearTimeout(safety);
        if (!cancelled) setCheckingSession(false);
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(safety);
    };
  }, [router, nextParam, skipSessionCheck]);

  // ✅ راقب isAuthenticated — لو صار true بأي طريقة، انقل المستخدم
  useEffect(() => {
    if (isAuthenticated && !checkingSession && !hasNavigatedRef.current) {
      hasNavigatedRef.current = true;
      if (nextParam) router.replace(nextParam as any);
      else router.replace("/" as any);
    }
  }, [isAuthenticated, checkingSession, nextParam, router]);

  const goToRegister = () => {
    router.push({
      pathname: "/auth/register",
      params: {
        type: "jobseeker",
        ...(nextParam ? { next: nextParam } : {}),
      },
    } as any);
  };

  const safeLoginErrorMessage =
    t("login.alertLoginFailed") || "تعذر تسجيل الدخول. تحقق من البيانات وحاول مرة أخرى.";

  const handleLogin = async () => {
    const e = email.trim().toLowerCase();
    const p = password;

    if (!isEmailValid(e) || !p.trim()) {
      Alert.alert(
        t("login.alertErrorTitle") || "خطأ",
        t("login.alertFillFields") || "املأ الحقول بشكل صحيح."
      );
      return;
    }

    const now = Date.now();
    if (now - lastLoginAtRef.current < LOGIN_COOLDOWN_MS) {
      Alert.alert(
        t("login.alertErrorTitle") || "تنبيه",
        t("login.cooldownMsg") || "انتظر قليلًا ثم حاول مجددًا."
      );
      return;
    }
    lastLoginAtRef.current = now;

    try {
      setLoading(true);

      const result = await authLogin(e, p);

      if (!result.success) {
        Alert.alert(
          t("login.alertErrorTitle") || "خطأ",
          t(result.errorKey) || safeLoginErrorMessage
        );
        return;
      }

      // ✅ authLogin يرجع فوراً — ننقل المستخدم مباشرة
      if (!hasNavigatedRef.current) {
        hasNavigatedRef.current = true;
        if (nextParam) router.replace(nextParam as any);
        else router.replace("/" as any);
      }
    } catch (err) {
      console.log("[login] unexpected error:", err);
      Alert.alert(t("login.alertErrorTitle") || "خطأ", safeLoginErrorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (checkingSession) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={ORANGE} />
        <Text style={[styles.loadingText, dirText]}>
          {t("login.checkingSession") || "جارٍ التحقق..."}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#ff9800", "#fb8c00", ORANGE]} style={styles.gradient}>
        <SafeAreaView style={styles.safeArea} edges={["top"]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.keyboardView}
          >
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.header}>
                <View style={styles.iconContainer}>
                  <Feather name="shield" size={64} color="#ffffff" />
                </View>
                <Text style={styles.title}>{t("login.title")}</Text>
                <Text style={styles.subtitleTop}>{t("login.subtitleTop")}</Text>
                <Text style={styles.subtitleSmall}>{t("login.subtitleSmall")}</Text>
                <Text style={[styles.subtitle, dirText]}>
                  {t("login.modeJobseeker") || "تسجيل دخول الباحثين عن عمل"}
                </Text>
              </View>

              <View style={styles.form}>
                <View style={[styles.inputContainer, dirRow]}>
                  <View style={[styles.inputIcon, { marginLeft: isRTL ? 8 : 0, marginRight: isRTL ? 0 : 8 }]}>
                    <Feather name="mail" size={20} color={ORANGE} />
                  </View>
                  <TextInput
                    style={[styles.input, dirText]}
                    placeholder={t("login.emailPlaceholder")}
                    placeholderTextColor="#999"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={254}
                  />
                </View>

                <View style={[styles.inputContainer, dirRow]}>
                  <View style={[styles.inputIcon, { marginLeft: isRTL ? 8 : 0, marginRight: isRTL ? 0 : 8 }]}>
                    <Feather name="lock" size={20} color={ORANGE} />
                  </View>
                  <TextInput
                    style={[styles.input, dirText]}
                    placeholder={t("login.passwordPlaceholder")}
                    placeholderTextColor="#999"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={200}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.button, loading && styles.buttonDisabled]}
                  onPress={() => single(handleLogin)}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  <LinearGradient colors={[ORANGE, "#ff9800"]} style={[styles.buttonGradient, dirRow]}>
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Text style={styles.buttonText}>
                          {t("login.buttonJobseeker") || "تسجيل الدخول"}
                        </Text>
                        <Feather name={isRTL ? "arrow-left" : "arrow-right"} size={20} color="#fff" />
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                <View style={styles.divider}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>{t("login.dividerText")}</Text>
                  <View style={styles.dividerLine} />
                </View>

                <TouchableOpacity style={styles.secondaryButton} activeOpacity={0.9} onPress={goToRegister}>
                  <Text style={styles.secondaryButtonText}>{t("login.registerText")}</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={() => router.push("/auth/forgot-password" as any)} style={{ marginTop: 12 }}>
                  <Text
                    style={{
                      fontSize: 12,
                      color: "#ffffff",
                      textAlign: isRTL ? "right" : "left",
                      fontWeight: "700",
                      textDecorationLine: "underline",
                    }}
                  >
                    {t("login.forgotPassword")}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.backButton} onPress={() => router.replace("/" as any)} activeOpacity={0.8}>
                  <Text style={styles.backButtonText}>{t("login.backToHome")}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  gradient: { flex: 1 },
  safeArea: { flex: 1 },
  keyboardView: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 0 },

  loadingWrap: { flex: 1, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  loadingText: { marginTop: 10, fontSize: 14, fontWeight: "800", color: "#111827" },

  header: { alignItems: "center", marginTop: 30, marginBottom: 24 },
  iconContainer: { marginBottom: 12 },

  title: { fontSize: 26, fontWeight: "800", color: "#fff", marginBottom: 4, textAlign: "center" },
  subtitleTop: { fontSize: 14, color: "#fff", textAlign: "center" },
  subtitleSmall: { fontSize: 13, color: "#fff", textAlign: "center", marginTop: 4, opacity: 0.95 },
  subtitle: { fontSize: 14, color: "#fff", textAlign: "center", marginTop: 16 },

  form: { flex: 1 },

  inputContainer: {
    backgroundColor: "#fff",
    borderRadius: 24,
    marginBottom: 14,
    alignItems: "center",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#ffe0b2",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  inputIcon: { marginLeft: 6, marginRight: 4 },
  input: { flex: 1, fontSize: 15, paddingVertical: 14, color: "#333" },

  button: {
    borderRadius: 24,
    overflow: "hidden",
    marginTop: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonGradient: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
  },
  buttonText: { color: "#fff", fontWeight: "900", fontSize: 15 },

  divider: { flexDirection: "row", alignItems: "center", marginTop: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.35)" },
  dividerText: { color: "#fff", paddingHorizontal: 10, fontSize: 12, fontWeight: "800" },

  secondaryButton: {
    marginTop: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#fff",
    paddingVertical: 10,
    alignItems: "center",
  },
  secondaryButtonText: { color: "#fff", fontWeight: "900" },

  backButton: { marginTop: 18, alignItems: "center" },
  backButtonText: { color: "#fff", fontWeight: "800", textDecorationLine: "underline" },
});


