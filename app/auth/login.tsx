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
  ImageBackground,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather, FontAwesome } from "@expo/vector-icons";

import { useI18n } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";
import { useAuth } from "../../contexts/AuthContext"; // ✅ عدّل المسار حسب مشروعك
import { Brand, Colors, Shadows } from "@/src/theme/designTokens";
import PremiumButton from "@/src/components/PremiumButton";

const ORANGE = Brand.primary;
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
  const { t, dir, lang } = useI18n();
  const isRTL = dir === "rtl";
  const isArabic = lang === "ar";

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

  const F = useMemo(
    () => ({
      black: { fontFamily: isArabic ? "Cairo-Black" : "Inter-Black" },
      bold: { fontFamily: isArabic ? "Cairo-Bold" : "Inter-Bold" },
      semibold: { fontFamily: isArabic ? "Cairo-SemiBold" : "Inter-SemiBold" },
      medium: { fontFamily: isArabic ? "Cairo-Medium" : "Inter-Medium" },
      regular: { fontFamily: isArabic ? "Cairo-Regular" : "Inter-Regular" },
    }),
    [isArabic]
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
  const [showPassword, setShowPassword] = useState(false);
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
      pathname: "/auth/account-selection",
      params: {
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
        if (result.requiresVerification) {
          Alert.alert(
            t("login.alertErrorTitle") || "تنبيه",
            t(result.errorKey) || "البريد الإلكتروني لم يتم تأكيده بعد. يرجى إدخال رمز التحقق المرسل إليك.",
            [
              {
                text: t("register.alertSuccessGoLogin") || "متابعة",
                onPress: () => {
                  router.replace({
                    pathname: "/auth/verify",
                    params: { email: e },
                  } as any);
                },
              },
            ]
          );
          return;
        }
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
        <ActivityIndicator size="large" color="#FF9E66" />
        <Text style={[styles.loadingText, dirText, { color: "#FF9E66" }]}>
          {t("login.checkingSession") || "جارٍ التحقق..."}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ImageBackground
        source={require("../../assets/images/login/bg.png")}
        style={styles.gradient}
        resizeMode="cover"
      >
        <SafeAreaView style={styles.safeArea} edges={["top"]}>
          <View style={styles.keyboardView}>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets={true}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.header}>
                <Text style={[styles.title, F.black]}>
                  {isArabic ? "مرحبا بعودتك ! 👋" : "Welcome Back! 👋"}
                </Text>
                <Text style={[styles.subtitle, F.medium]}>
                  {isArabic ? "سجل الدخول للوصول الي فرصتك الوظيفية" : "Log in to access your job opportunity"}
                </Text>
              </View>

              <View style={styles.form}>
                {/* Email Field */}
                <Text style={[styles.inputLabel, dirText, F.bold]}>
                  {isArabic ? "البريد الالكتروني" : "Email Address"}
                </Text>
                <View style={[styles.inputContainer, dirRow]}>
                  <Feather name="mail" size={20} color="#9CA3AF" style={styles.fieldIcon} />
                  <TextInput
                    style={[styles.input, dirText, F.regular]}
                    placeholder="Example@email.com"
                    placeholderTextColor="#9CA3AF"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={254}
                  />
                </View>

                {/* Password Field */}
                <Text style={[styles.inputLabel, dirText, F.bold]}>
                  {isArabic ? "كلمة المرور" : "Password"}
                </Text>
                <View style={[styles.inputContainer, dirRow]}>
                  <Feather name="lock" size={20} color="#9CA3AF" style={styles.fieldIcon} />
                  <TextInput
                    style={[styles.input, dirText, F.regular]}
                    placeholder={isArabic ? "ادخل كلمة السر" : "enter password"}
                    placeholderTextColor="#9CA3AF"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={200}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    activeOpacity={0.7}
                    style={styles.eyeIconContainer}
                  >
                    <Feather name={showPassword ? "eye" : "eye-off"} size={20} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>

                {/* Forgot Password */}
                <TouchableOpacity
                  onPress={() => router.push("/auth/forgot-password" as any)}
                  style={[styles.forgotContainer, { alignItems: isRTL ? "flex-start" : "flex-end" }]}
                >
                  <Text style={[styles.forgotText, F.bold]}>
                    {t("login.forgotPassword")}
                  </Text>
                </TouchableOpacity>

                {/* Login Button */}
                <PremiumButton
                  label={t("login.buttonJobseeker") || "تسجيل الدخول"}
                  onPress={() => single(handleLogin)}
                  variant="gradient"
                  size="lg"
                  loading={loading}
                  fullWidth
                  gradientColors={["#FFEDC7", "#FD8D08"]}
                  labelStyle={[F.bold, { color: "#242424", fontSize: 16 }]}
                  style={styles.loginBtnOverride}
                />

                {/* Create Account Inline Link */}
                <View style={[styles.registerContainer, dirRow]}>
                  <Text style={[styles.registerText, F.medium]}>
                    {t("login.noAccount") || (isArabic ? "ليس لديك حساب ؟ " : "Don't have an account? ")}
                  </Text>
                  <TouchableOpacity onPress={goToRegister}>
                    <Text style={[styles.registerLink, F.bold]}>
                      {t("login.createAccount") || t("login.registerText") || (isArabic ? "إنشاء حساب جديد" : "Create New Account")}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Divider */}
                {/* <View style={styles.divider}>
                  <View style={styles.dividerLine} />
                  <Text style={[styles.dividerText, F.bold]}>
                    {t("login.dividerText")}
                  </Text>
                  <View style={styles.dividerLine} />
                </View> */}

                {/* Social Login Buttons */}
                {/* <View style={styles.socialRow}>
                  <TouchableOpacity
                    style={styles.socialBtn}
                    activeOpacity={0.85}
                    onPress={() => Alert.alert(t("common.alert.warningTitle") || "تنبيه", isArabic ? "تسجيل الدخول بواسطة Google قيد التطوير حالياً." : "Google login is currently under development.")}
                  >
                    <FontAwesome name="google" size={24} color="#DB4437" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.socialBtn}
                    activeOpacity={0.85}
                    onPress={() => Alert.alert(t("common.alert.warningTitle") || "تنبيه", isArabic ? "تسجيل الدخول بواسطة Apple قيد التطوير حالياً." : "Apple login is currently under development.")}
                  >
                    <FontAwesome name="apple" size={26} color="#000000" />
                  </TouchableOpacity>
                </View> */}

                {/* Back to Home Link */}
                <TouchableOpacity
                  onPress={() => router.replace("/" as any)}
                  style={styles.backHomeLink}
                >
                  <Text style={[styles.backHomeText, F.semibold]}>
                    {t("login.backToHome")}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  gradient: { flex: 1 },
  safeArea: { flex: 1 },
  keyboardView: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 16 },

  loadingWrap: { flex: 1, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  loadingText: { marginTop: 10, fontSize: 14, fontFamily: "Cairo-Bold", color: "#111827" },

  header: { alignItems: "center", marginTop: 40, marginBottom: 28 },
  title: { fontSize: 28, color: "#1D1D1D", marginBottom: 8, textAlign: "center" },
  subtitle: { fontSize: 14, color: "#6B7280", textAlign: "center", paddingHorizontal: 10, lineHeight: 22 },

  form: { flex: 1 },

  inputLabel: {
    fontSize: 14,
    color: "#1D1D1D",
    marginBottom: 6,
    marginTop: 14,
  },
  inputContainer: {
    backgroundColor: "#fff",
    borderRadius: 16,
    marginBottom: 6,
    alignItems: "center",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    height: 56,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  fieldIcon: {
    marginHorizontal: 4,
  },
  eyeIconContainer: {
    padding: 4,
    marginHorizontal: 4,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: "#1D1D1D",
    height: "100%",
    paddingHorizontal: 8,
  },

  forgotContainer: {
    alignSelf: "stretch",
    paddingVertical: 8,
    marginBottom: 20,
  },
  forgotText: {
    fontSize: 14,
    color: ORANGE,
  },

  loginBtnOverride: {
    marginTop: 10,
    height: 56,
    borderRadius: 20,
  },

  registerContainer: {
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
    gap: 4,
  },
  registerText: {
    fontSize: 14,
    color: "#27292B",
  },
  registerLink: {
    fontSize: 14,
    color: ORANGE,
  },

  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E5E7EB",
  },
  dividerText: {
    color: ORANGE,
    paddingHorizontal: 14,
    fontSize: 14,
  },

  socialRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 20,
    marginBottom: 24,
  },
  socialBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FFF6ED",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#FFEBD6",
    shadowColor: "#FD8D08",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },

  backHomeLink: {
    alignItems: "center",
    marginVertical: 8,
  },
  backHomeText: {
    fontSize: 14,
    color: "#9CA3AF",
    textDecorationLine: "underline",
  },
});


