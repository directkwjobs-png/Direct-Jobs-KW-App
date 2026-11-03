// app/auth/company-register.tsx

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
  ImageBackground,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { supabase } from "@/src/lib/supabase";
import { AppEventsLogger } from "react-native-fbsdk-next";

import { useI18n } from "@/i18n/I18nProvider";
import { useAuth } from "@/contexts/AuthContext";
import { useMarket } from "@/contexts/MarketContext";
import { Brand } from "@/src/theme/designTokens";
import PremiumButton from "@/src/components/PremiumButton";

const ORANGE = Brand.primary;
const REGISTER_COOLDOWN_MS = 2500;

const MARKET_DIAL_MAP: Record<string, { dial: string; flag: string; minLen: number; maxLen: number }> = {
  KW: { dial: "+965", flag: "🇰🇼", minLen: 8, maxLen: 8 },
  SA: { dial: "+966", flag: "🇸🇦", minLen: 9, maxLen: 9 },
  AE: { dial: "+971", flag: "🇦🇪", minLen: 9, maxLen: 9 },
  QA: { dial: "+974", flag: "🇶🇦", minLen: 8, maxLen: 8 },
  BH: { dial: "+973", flag: "🇧🇭", minLen: 8, maxLen: 8 },
  OM: { dial: "+968", flag: "🇴🇲", minLen: 8, maxLen: 8 },
  EG: { dial: "+20",  flag: "🇪🇬", minLen: 10, maxLen: 11 },
};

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

export default function CompanyRegisterScreen() {
  const router = useRouter();
  const { t, dir, lang } = useI18n();
  const isRTL = dir === "rtl";
  const isArabic = lang === "ar";

  const { loadUser, isAuthenticated } = useAuth();
  const { activeCountry } = useMarket();

  const currentMarketCode = (activeCountry?.market_code || "KW").toUpperCase();
  const marketInfo = useMemo(
    () => MARKET_DIAL_MAP[currentMarketCode] || { dial: "+965", flag: "🇰🇼", minLen: 8, maxLen: 15 },
    [currentMarketCode]
  );

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      } as const),
    [isRTL]
  );
  const dirRow = useMemo(() => ({ flexDirection: isRTL ? "row-reverse" : "row" } as const), [isRTL]);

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

  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);

  const single = useSinglePress();
  const lastRegisterAtRef = useRef<number>(0);
  const hasNavigatedRef = useRef(false);

  useEffect(() => {
    if (isAuthenticated && !hasNavigatedRef.current) {
      hasNavigatedRef.current = true;
      router.replace("/" as any);
    }
  }, [isAuthenticated, router]);

  const goToLogin = useCallback(() => {
    router.push({
      pathname: "/auth/login",
    } as any);
  }, [router]);

  const handleRegister = async () => {
    const e = email.trim().toLowerCase();
    const p = password;
    const fName = fullName.trim();
    const cName = companyName.trim();
    const cleanPhone = phone.trim().replace(/\D/g, "").replace(/^0+/, "");

    if (!fName) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        t("register.validation.nameRequired") || (isArabic ? "الرجاء إدخال الاسم الكامل" : "Please enter your full name")
      );
      return;
    }
    if (!cName) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        t("register.validation.companyNameRequired") || (isArabic ? "الرجاء إدخال اسم الشركة" : "Please enter company name")
      );
      return;
    }
    if (!cleanPhone) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        isArabic ? "الرجاء إدخال رقم هاتف الشركة أو المسؤول" : "Please enter company phone number"
      );
      return;
    }
    if (cleanPhone.length < marketInfo.minLen || cleanPhone.length > marketInfo.maxLen) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        isArabic
          ? `رقم الهاتف غير صحيح. يجب أن يتكون من ${marketInfo.minLen === marketInfo.maxLen ? marketInfo.minLen : `${marketInfo.minLen}-${marketInfo.maxLen}`} أرقام.`
          : `Invalid phone number. It must be ${marketInfo.minLen === marketInfo.maxLen ? marketInfo.minLen : `${marketInfo.minLen}-${marketInfo.maxLen}`} digits.`
      );
      return;
    }
    const fullPhone = `${marketInfo.dial}${cleanPhone}`;

    if (!e) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        t("register.validation.emailRequired") || (isArabic ? "الرجاء إدخال البريد الإلكتروني" : "Please enter email address")
      );
      return;
    }
    if (!isEmailValid(e)) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        t("register.validation.emailInvalid") || (isArabic
          ? "البريد الإلكتروني غير صحيح. تأكد من احتوائه على @ و ."
          : "Invalid email address")
      );
      return;
    }
    if (!p) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        t("register.validation.passwordRequired") || (isArabic ? "الرجاء إدخال كلمة المرور" : "Please enter password")
      );
      return;
    }
    if (!confirmPassword) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        t("register.validation.confirmPasswordRequired") || (isArabic ? "الرجاء تأكيد كلمة المرور" : "Please confirm password")
      );
      return;
    }

    if (!acceptedTerms) {
      Alert.alert(
        t("register.alertErrorTitle") || "تنبيه",
        t("register.mustAcceptTerms") || (isArabic
          ? "يجب الموافقة على الشروط والأحكام قبل إنشاء الحساب."
          : "You must accept the terms & conditions before creating an account.")
      );
      return;
    }

    if (p.length < 8) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        t("register.alertPasswordTooShort") || (isArabic
          ? "كلمة المرور قصيرة جدًا (8 أحرف على الأقل)."
          : "Password is too short (at least 8 characters).")
      );
      return;
    }

    if (p !== confirmPassword) {
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        t("register.alertPasswordMismatch") || (isArabic
          ? "تأكيد كلمة المرور غير مطابق."
          : "Passwords do not match.")
      );
      return;
    }

    const now = Date.now();
    if (now - lastRegisterAtRef.current < REGISTER_COOLDOWN_MS) {
      Alert.alert(
        t("register.alertErrorTitle") || "تنبيه",
        t("register.cooldownMsg") || (isArabic ? "انتظر قليلًا ثم حاول مجددًا." : "Please wait before trying again.")
      );
      return;
    }
    lastRegisterAtRef.current = now;

    try {
      setLoading(true);

      // 1. Sign up user via Supabase Auth
      const { data, error: authErr } = await supabase.auth.signUp({
        email: e,
        password: p,
        options: {
          data: {
            role: "employer",
            full_name: fName,
            company_name: cName,
            phone: fullPhone,
            market_code: currentMarketCode,
          },
        },
      });

      if (authErr) {
        Alert.alert(t("register.alertErrorTitle") || "خطأ", authErr.message);
        return;
      }

      // 2. Upsert into employer_profiles table
      if (data.user?.id) {
        const { error: upsertErr } = await supabase.from("employer_profiles").upsert({
          id: data.user.id,
          full_name: fName,
          company_name: cName,
          email: e,
          phone: fullPhone,
        });

        if (upsertErr) {
          console.warn("Failed to insert into employer_profiles:", upsertErr);
        }
      }

      // 3. Log App Event for successful registration
      try {
        AppEventsLogger.logEvent('fb_mobile_complete_registration', {
          registration_method: "Email",
          role: "employer"
        });
      } catch (e) {
        console.warn("FB SDK Event Log Error:", e);
      }

      // 3. Reload user session state and navigate
      if (typeof loadUser === "function") {
        await loadUser();
      }

      if (!hasNavigatedRef.current) {
        hasNavigatedRef.current = true;
        Alert.alert(
          t("register.alertSuccessTitle") || "تم",
          isArabic ? "تم إنشاء حساب الشركة بنجاح." : "Company account created successfully.",
          [
            {
              text: t("register.alertSuccessGoLogin") || "متابعة",
              onPress: () => {
                router.replace("/" as any);
              },
            },
          ]
        );
      }
    } catch (err: any) {
      console.log("[company-register] unexpected error:", err);
      Alert.alert(
        t("register.alertErrorTitle") || "خطأ",
        err?.message || "حدث خطأ غير متوقع"
      );
    } finally {
      setLoading(false);
    }
  };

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
              showsVerticalScrollIndicator={false}
            >
              {/* HEADER */}
              <View style={styles.header}>
                <Text style={[styles.title, F.black]}>
                  {isArabic ? "إنشاء حساب شركة" : "Create Company Account"}
                </Text>
                <Text style={[styles.subtitle, F.medium]}>
                  {isArabic
                    ? "ابحث عن أفضل الكفاءات والكوادر لشركتك"
                    : "Find the best candidates and talent for your company"}
                </Text>
              </View>

              {/* FORM */}
              <View style={styles.form}>
                {/* ── Full Name ──────────────────────────────────────── */}
                <Text style={[styles.inputLabel, dirText, F.bold]}>
                  {isArabic ? "الاسم الكامل" : "Full Name"}
                </Text>
                <View style={[styles.inputContainer, dirRow]}>
                  <Feather name="user" size={20} color="#9CA3AF" style={styles.fieldIcon} />
                  <TextInput
                    style={[styles.input, dirText, F.regular]}
                    placeholder={isArabic ? "الاسم الكامل للمسؤول" : "Full Name"}
                    placeholderTextColor="#9CA3AF"
                    value={fullName}
                    onChangeText={setFullName}
                    autoCorrect={false}
                    maxLength={100}
                  />
                </View>

                {/* ── Company Name ───────────────────────────────────── */}
                <Text style={[styles.inputLabel, dirText, F.bold]}>
                  {isArabic ? "اسم الشركة" : "Company Name"}
                </Text>
                <View style={[styles.inputContainer, dirRow]}>
                  <Feather name="briefcase" size={20} color="#9CA3AF" style={styles.fieldIcon} />
                  <TextInput
                    style={[styles.input, dirText, F.regular]}
                    placeholder={isArabic ? "اسم الشركة أو المؤسسة" : "Company Name"}
                    placeholderTextColor="#9CA3AF"
                    value={companyName}
                    onChangeText={setCompanyName}
                    autoCorrect={false}
                    maxLength={150}
                  />
                </View>

                {/* ── Phone Number (Mandatory & Locked to Market) ────────── */}
                <Text style={[styles.inputLabel, dirText, F.bold]}>
                  {isArabic ? "رقم هاتف الشركة / المسؤول *" : "Company Phone Number *"}
                </Text>
                <View style={[styles.inputContainer, dirRow]}>
                  <Feather name="phone" size={20} color="#9CA3AF" style={styles.fieldIcon} />

                  {/* Locked Market Dial Badge */}
                  <View
                    style={[
                      styles.phoneCodeLockedBadge,
                      dirRow,
                      { [isRTL ? "borderLeftWidth" : "borderRightWidth"]: 1 },
                    ]}
                  >
                    <Text style={{ fontSize: 16 }}>{marketInfo.flag}</Text>
                    <Text style={[styles.phoneCodeText, F.bold]}>{marketInfo.dial}</Text>
                    <Feather name="lock" size={12} color="#9CA3AF" style={{ opacity: 0.8 }} />
                  </View>

                  <TextInput
                    style={[styles.input, dirText, F.regular]}
                    placeholder={
                      isArabic
                        ? `أدخل ${marketInfo.minLen} أرقام`
                        : `Enter ${marketInfo.minLen} digits`
                    }
                    placeholderTextColor="#9CA3AF"
                    value={phone}
                    onChangeText={(val) => setPhone(val.replace(/\D/g, ""))}
                    keyboardType="phone-pad"
                    maxLength={marketInfo.maxLen + 2}
                  />
                </View>

                {/* ── Email ──────────────────────────────────────────── */}
                <Text style={[styles.inputLabel, dirText, F.bold]}>
                  {isArabic ? "البريد الإلكتروني" : "Email Address"}
                </Text>
                <View style={[styles.inputContainer, dirRow]}>
                  <Feather name="mail" size={20} color="#9CA3AF" style={styles.fieldIcon} />
                  <TextInput
                    style={[styles.input, dirText, F.regular]}
                    placeholder="Example@company.com"
                    placeholderTextColor="#9CA3AF"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={254}
                  />
                </View>

                {/* ── Password ───────────────────────────────────────── */}
                <Text style={[styles.inputLabel, dirText, F.bold]}>
                  {isArabic ? "كلمة المرور" : "Password"}
                </Text>
                <View style={[styles.inputContainer, dirRow]}>
                  <Feather name="lock" size={20} color="#9CA3AF" style={styles.fieldIcon} />
                  <TextInput
                    style={[styles.input, dirText, F.regular]}
                    placeholder={isArabic ? "+8 أحرف وأرقام" : "8+ characters and numbers"}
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

                {/* ── Confirm Password ───────────────────────────────── */}
                <Text style={[styles.inputLabel, dirText, F.bold]}>
                  {isArabic ? "تأكيد كلمة المرور" : "Confirm Password"}
                </Text>
                <View style={[styles.inputContainer, dirRow]}>
                  <Feather name="lock" size={20} color="#9CA3AF" style={styles.fieldIcon} />
                  <TextInput
                    style={[styles.input, dirText, F.regular]}
                    placeholder={isArabic ? "أعد كتابة كلمة المرور" : "Re-enter password"}
                    placeholderTextColor="#9CA3AF"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry={!showConfirmPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={200}
                  />
                  <TouchableOpacity
                    onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                    activeOpacity={0.7}
                    style={styles.eyeIconContainer}
                  >
                    <Feather name={showConfirmPassword ? "eye" : "eye-off"} size={20} color="#9CA3AF" />
                  </TouchableOpacity>
                </View>

                {/* ── Terms Checkbox ─────────────────────────────────── */}
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => setAcceptedTerms((v) => !v)}
                  style={[styles.termsRow, dirRow]}
                >
                  <View style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
                    {acceptedTerms ? <Feather name="check" size={16} color="#fff" /> : null}
                  </View>

                  <Text style={[styles.termsText, dirText, F.medium]}>
                    {isArabic ? "أوافق على " : "I agree to the "}
                    <Text
                      style={[styles.termsLink, F.bold]}
                      onPress={() => router.push("/terms-and-rules" as any)}
                    >
                      {isArabic ? "شروط الاستخدام" : "Terms of Use"}
                    </Text>
                    {isArabic ? " و " : " and "}
                    <Text
                      style={[styles.termsLink, F.bold]}
                      onPress={() => router.push("/privacy-policy" as any)}
                    >
                      {isArabic ? "سياسة الخصوصية" : "Privacy Policy"}
                    </Text>
                  </Text>
                </TouchableOpacity>

                {/* ── Create Account Button ──────────────────────────── */}
                <PremiumButton
                  label={isArabic ? "إنشاء الحساب" : "Create Account"}
                  onPress={() => single(handleRegister)}
                  variant="gradient"
                  size="lg"
                  loading={loading}
                  fullWidth
                  gradientColors={["#FFEDC7", "#FD8D08"]}
                  labelStyle={[F.bold, { color: "#242424", fontSize: 16 }]}
                  style={styles.createBtnOverride}
                />

                {/* ── Login Link ─────────────────────────────────────── */}
                <View style={[styles.loginLinkRow, dirRow]}>
                  <Text style={[styles.loginLinkText, F.medium]}>
                    {isArabic ? "لديك حساب بالفعل ؟ " : "Already have an account? "}
                  </Text>
                  <TouchableOpacity onPress={goToLogin}>
                    <Text style={[styles.loginLinkAction, F.bold]}>
                      {isArabic ? "تسجيل دخول" : "Log In"}
                    </Text>
                  </TouchableOpacity>
                </View>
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
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 24 },

  header: { alignItems: "center", marginTop: 32, marginBottom: 24 },
  title: { fontSize: 28, color: "#1D1D1D", marginBottom: 8, textAlign: "center" },
  subtitle: { fontSize: 14, color: "#6B7280", textAlign: "center", paddingHorizontal: 10, lineHeight: 22 },

  form: { flex: 1 },

  inputLabel: {
    fontSize: 14,
    color: "#1D1D1D",
    marginBottom: 6,
    marginTop: 10,
  },
  inputContainer: {
    backgroundColor: "#fff",
    borderRadius: 16,
    marginBottom: 4,
    alignItems: "center",
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    height: 52,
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
  phoneCodeLockedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderColor: "#E5E7EB",
    marginHorizontal: 4,
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    gap: 5,
  },
  phoneCodeText: {
    fontSize: 14,
    color: "#374151",
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: "#1D1D1D",
    height: "100%",
    paddingHorizontal: 8,
  },

  termsRow: {
    marginTop: 16,
    marginBottom: 8,
    gap: 10,
    alignItems: "flex-start",
  },
  termsText: {
    flex: 1,
    fontSize: 13,
    color: "#27292B",
    lineHeight: 20,
  },
  termsLink: {
    color: ORANGE,
    textDecorationLine: "underline",
  },

  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: "#D1D5DB",
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxChecked: {
    backgroundColor: ORANGE,
    borderColor: ORANGE,
  },

  createBtnOverride: {
    marginTop: 16,
    height: 56,
    borderRadius: 20,
  },

  loginLinkRow: {
    justifyContent: "center",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 12,
    gap: 4,
  },
  loginLinkText: {
    fontSize: 14,
    color: "#27292B",
  },
  loginLinkAction: {
    fontSize: 14,
    color: ORANGE,
  },
});
