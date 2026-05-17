// app/auth/register.tsx

import React, { useCallback, useMemo, useRef, useState, useEffect } from "react";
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
import { useAuth } from "@/contexts/AuthContext"; // ✅ عدّل المسار حسب مشروعك

const ORANGE = "#f57c00";

type UserRole = "job_seeker";
const REGISTER_COOLDOWN_MS = 2500;

function isEmailValid(email: string) {
  const e = email.trim().toLowerCase();
  return e.includes("@") && e.includes(".") && e.length >= 6;
}

function useSinglePress(delay = 450) {
  const locked = useRef(false);
  return useCallback(
    async (fn: () => Promise<void> | void) => {
      if (locked.current) return;
      locked.current = true;
      try {
        await fn();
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

export default function RegisterScreen() {
  const router = useRouter();
  const { t, dir } = useI18n();
  const isRTL = dir === "rtl";

  // ✅ استخدام useAuth
  const { register: authRegister, isAuthenticated } = useAuth();

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      } as const),
    [isRTL]
  );
  const dirRow = useMemo(() => ({ flexDirection: isRTL ? "row-reverse" : "row" } as const), [isRTL]);

  const params = useLocalSearchParams<{ type?: string | string[]; next?: string | string[] }>();
  const nextParam = useMemo(() => sanitizeNext(firstParam(params.next)), [params.next]);

  const selectedRole: UserRole = "job_seeker";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);

  const single = useSinglePress();
  const lastRegisterAtRef = useRef<number>(0);
  const hasNavigatedRef = useRef(false);

  const safeErrorMsg =
    t("register.alertGenericError") || "تعذر إنشاء الحساب. تحقق من البيانات وحاول مرة أخرى.";

  // ✅ راقب isAuthenticated — لو صار true انقل المستخدم فوراً
  useEffect(() => {
    if (isAuthenticated && !hasNavigatedRef.current) {
      hasNavigatedRef.current = true;
      if (nextParam) router.replace(nextParam as any);
      else router.replace("/" as any);
    }
  }, [isAuthenticated, nextParam, router]);

  const goToLogin = useCallback(() => {
    router.push({
      pathname: "/auth/login",
      params: {
        type: "jobseeker",
        ...(nextParam ? { next: nextParam } : {}),
      },
    } as any);
  }, [nextParam, router]);

  const handleRegister = async () => {
    const e = email.trim().toLowerCase();
    const p = password;

    if (!name.trim() || !isEmailValid(e) || !p || !confirmPassword) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        t("register.alertFillJobseeker") || "املأ كل الحقول المطلوبة."
      );
      return;
    }

    if (!acceptedTerms) {
      Alert.alert(
        t("register.alertErrorTitle") || "تنبيه",
        t("register.mustAcceptTerms") || "يجب الموافقة على الشروط والأحكام قبل إنشاء الحساب."
      );
      return;
    }

    if (p.length < 8) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        t("register.alertPasswordTooShort") || "كلمة المرور قصيرة جدًا (8 أحرف على الأقل)."
      );
      return;
    }

    if (p !== confirmPassword) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        t("register.alertPasswordMismatch") || "تأكيد كلمة المرور غير مطابق."
      );
      return;
    }

    const now = Date.now();
    if (now - lastRegisterAtRef.current < REGISTER_COOLDOWN_MS) {
      Alert.alert(
        t("register.alertErrorTitle") || "تنبيه",
        t("register.cooldownMsg") || "انتظر قليلًا ثم حاول مجددًا."
      );
      return;
    }
    lastRegisterAtRef.current = now;

    const displayName = name.trim();

    try {
      setLoading(true);

      // ✅ استخدام authRegister من AuthContext — يحطّ الـ state فوراً
      const result = await authRegister(e, p, displayName);

      if (!result.success) {
        Alert.alert(
          t("register.alertErrorTitle") || "خطأ",
          t(result.errorKey) || safeErrorMsg
        );
        return;
      }

      // ✅ إذا isAuthenticated صار true، الـ useEffect فوق سينقل المستخدم
      // كاحتياط ننقله مباشرة
      if (!hasNavigatedRef.current) {
        hasNavigatedRef.current = true;
        Alert.alert(
          t("register.alertSuccessTitle") || "تم",
          t("register.alertSuccessMsg") || "تم إنشاء الحساب بنجاح.",
          [
            {
              text: t("register.alertSuccessGoLogin") || "متابعة",
              onPress: () => {
                if (nextParam) router.replace(nextParam as any);
                else router.replace("/" as any);
              },
            },
          ]
        );
      }
    } catch (err) {
      console.log("[register] unexpected error:", err);
      Alert.alert(t("register.alertErrorTitle") || "خطأ", safeErrorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#ff9800", "#fb8c00", ORANGE]} style={styles.gradient}>
        <SafeAreaView style={styles.safeArea} edges={["top"]}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.keyboardView}>
            <ScrollView
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* HEADER */}
              <View style={styles.header}>
                <Text style={styles.title}>{t("register.title")}</Text>
                <Text style={[styles.subtitle, dirText]}>
                  {t("register.subtitleJobseeker") || "إنشاء حساب باحث عن عمل"}
                </Text>
              </View>

              {/* FORM */}
              <View style={styles.form}>
                {/* الاسم الكامل */}
                <View style={[styles.inputContainer, dirRow]}>
                  <View style={[styles.inputIcon, { marginLeft: isRTL ? 8 : 0, marginRight: isRTL ? 0 : 8 }]}>
                    <Feather name="user" size={20} color={ORANGE} />
                  </View>
                  <TextInput
                    style={[styles.input, dirText]}
                    placeholder={t("register.fullNamePlaceholder")}
                    placeholderTextColor="#999"
                    value={name}
                    onChangeText={setName}
                    autoCorrect={false}
                    maxLength={100}
                  />
                </View>

                {/* Email */}
                <View style={[styles.inputContainer, dirRow]}>
                  <View style={[styles.inputIcon, { marginLeft: isRTL ? 8 : 0, marginRight: isRTL ? 0 : 8 }]}>
                    <Feather name="mail" size={20} color={ORANGE} />
                  </View>
                  <TextInput
                    style={[styles.input, dirText]}
                    placeholder={t("register.emailPlaceholder")}
                    placeholderTextColor="#999"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={254}
                  />
                </View>

                {/* Password */}
                <View style={[styles.inputContainer, dirRow]}>
                  <View style={[styles.inputIcon, { marginLeft: isRTL ? 8 : 0, marginRight: isRTL ? 0 : 8 }]}>
                    <Feather name="lock" size={20} color={ORANGE} />
                  </View>
                  <TextInput
                    style={[styles.input, dirText]}
                    placeholder={t("register.passwordPlaceholder")}
                    placeholderTextColor="#999"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={200}
                  />
                </View>

                {/* Confirm Password */}
                <View style={[styles.inputContainer, dirRow]}>
                  <View style={[styles.inputIcon, { marginLeft: isRTL ? 8 : 0, marginRight: isRTL ? 0 : 8 }]}>
                    <Feather name="lock" size={20} color={ORANGE} />
                  </View>
                  <TextInput
                    style={[styles.input, dirText]}
                    placeholder={t("register.confirmPasswordPlaceholder")}
                    placeholderTextColor="#999"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={200}
                  />
                </View>

                {/* ✅ Terms checkbox (✅ الصح أبيض) */}
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => setAcceptedTerms((v) => !v)}
                  style={[styles.termsRow, dirRow]}
                >
                  <View style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
                    {acceptedTerms ? <Feather name="check" size={16} color="#fff" /> : null}
                  </View>

                  <Text style={[styles.termsText, dirText]}>
                    {t("register.acceptTerms") || "أوافق على الشروط والأحكام"}
                    {"  "}
                    <Text style={styles.termsLink} onPress={() => router.push("/terms-and-rules" as any)}>
                      {t("register.termsLink") || "عرض الشروط"}
                    </Text>
                  </Text>
                </TouchableOpacity>

                {/* Create Account */}
                <TouchableOpacity
                  style={[styles.button, loading && styles.buttonDisabled]}
                  onPress={() => single(handleRegister)}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  <LinearGradient colors={[ORANGE, "#ff9800"]} style={[styles.buttonGradient, dirRow]}>
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Text style={styles.buttonText}>
                          {t("register.buttonJobseeker") || "إنشاء حساب"}
                        </Text>
                        <Feather name={isRTL ? "arrow-left" : "arrow-right"} size={20} color="#fff" />
                      </>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                {/* Divider */}
                <View style={styles.divider}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>{t("register.dividerText")}</Text>
                  <View style={styles.dividerLine} />
                </View>

                {/* Go Login */}
                <TouchableOpacity style={styles.secondaryButton} onPress={goToLogin} activeOpacity={0.9}>
                  <Text style={styles.secondaryButtonText}>{t("register.loginCta")}</Text>
                </TouchableOpacity>

                {/* Back */}
                <TouchableOpacity style={styles.backButton} onPress={() => router.back()} activeOpacity={0.8}>
                  <Text style={styles.backButtonText}>{t("register.backToHome")}</Text>
                </TouchableOpacity>

                {/* Terms text */}
                <View style={{ marginTop: 12 }}>
                  <Text style={{ fontSize: 11, color: "#ffff", textAlign: isRTL ? "right" : "left" }}>
                    {t("register.termsTextPart1")}
                    <Text
                      style={{ color: "#ffff", fontWeight: "700" }}
                      onPress={() => router.push("/terms-and-rules" as any)}
                    >
                      {t("register.termsLink")}
                    </Text>
                    {t("register.termsTextPart2")}
                  </Text>
                </View>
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

  header: { alignItems: "center", marginTop: 30, marginBottom: 24 },
  title: { fontSize: 28, fontWeight: "800", color: "#fff", marginBottom: 6, textAlign: "center" },
  subtitle: { fontSize: 15, color: "#fff", textAlign: "center" },

  form: { flex: 1 },

  inputContainer: {
    backgroundColor: "#fff",
    borderRadius: 18,
    marginBottom: 10,
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#ffe0b2",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  inputIcon: { marginLeft: 4, marginRight: 6 },
  input: { flex: 1, fontSize: 15, paddingVertical: 12, color: "#333", textAlign: "left" },

  termsRow: { marginTop: 6, marginBottom: 6, gap: 10, alignItems: "flex-start" },
  termsText: { flex: 1, fontSize: 12, color: "#ffffff", fontWeight: "700", lineHeight: 18 },
  termsLink: { color: "#fff", textDecorationLine: "underline", fontWeight: "900" },

  // ✅ checkbox جديد: الخلفية برتقالي + الصح أبيض
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#fff",
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: ORANGE,
    borderColor: "#fff",
  },

  button: {
    borderRadius: 22,
    overflow: "hidden",
    marginTop: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  buttonDisabled: { opacity: 0.65 },
  buttonGradient: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    gap: 8,
  },
  buttonText: { fontSize: 17, fontWeight: "800", color: "#fff" },

  divider: { flexDirection: "row", alignItems: "center", marginVertical: 20 },
  dividerLine: { flex: 1, height: 1, backgroundColor: "rgba(255,255,255,0.5)" },
  dividerText: { marginHorizontal: 12, fontSize: 14, color: "#fff", textAlign: "center" },

  secondaryButton: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: ORANGE,
  },
  secondaryButtonText: { fontSize: 15, fontWeight: "700", color: ORANGE, textAlign: "center" },

  backButton: { marginTop: 12, paddingVertical: 8, alignItems: "center" },
  backButtonText: { fontSize: 14, color: "#ffffff", textDecorationLine: "underline", textAlign: "center" },
});

