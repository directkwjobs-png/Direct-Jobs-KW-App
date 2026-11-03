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
  Modal,
  FlatList,
  ImageBackground,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { ALL_COUNTRIES, getCountryDisplayName, CountryItem } from "@/src/constants/countries";
import { supabase } from "@/src/lib/supabase";
import { AppEventsLogger } from "react-native-fbsdk-next";

import { useI18n } from "@/i18n/I18nProvider";
import { useAuth } from "@/contexts/AuthContext";
import { Brand, Colors, Shadows } from "@/src/theme/designTokens";
import PremiumButton from "@/src/components/PremiumButton";

const ORANGE = Brand.primary;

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
  const { t, dir, lang } = useI18n();
  const isRTL = dir === "rtl";
  const isArabic = lang === "ar";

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

  const params = useLocalSearchParams<{ type?: string | string[]; next?: string | string[] }>();
  const nextParam = useMemo(() => sanitizeNext(firstParam(params.next)), [params.next]);

  const selectedRole: UserRole = "job_seeker";

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneCode, setPhoneCode] = useState("+965");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [nationality, setNationality] = useState("");
  const [countryOfResidency, setCountryOfResidency] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);

  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [dropdownType, setDropdownType] = useState<"nationality" | "countryOfResidency" | "phoneCode" | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [dbCountries, setDbCountries] = useState<CountryItem[]>(ALL_COUNTRIES);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("app_countries")
          .select("code, name_ar, name_en, dial_code, sort_order")
          .eq("is_active", true)
          .order("sort_order", { ascending: true });

        if (!error && data?.length && !cancelled) {
          const allMap = new Map(ALL_COUNTRIES.map((c) => [c.code.toUpperCase(), c]));
          const dbCodes = new Set<string>();

          // 1. Database countries in their exact sort_order from Supabase
          const fromDb: CountryItem[] = data.map((r: any) => {
            const code = (r.code || "").toUpperCase();
            dbCodes.add(code);
            const fallback = allMap.get(code);
            return {
              code,
              name_en: r.name_en || fallback?.name_en || code,
              name_ar: r.name_ar || fallback?.name_ar || code,
              phoneCode: r.dial_code || fallback?.phoneCode || "",
            };
          });

          // 2. Append any remaining international countries from ALL_COUNTRIES
          const remaining = ALL_COUNTRIES.filter((c) => !dbCodes.has(c.code.toUpperCase()));

          setDbCountries([...fromDb, ...remaining]);
        }
      } catch (e) {
        console.log("[register] fetch countries error:", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredCountries = useMemo(() => {
    if (!searchQuery.trim()) return dbCountries;
    const q = searchQuery.trim().toLowerCase();
    return dbCountries.filter(
      (c) =>
        c.name_ar.toLowerCase().includes(q) ||
        c.name_en.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [searchQuery, dbCountries]);

  const openDropdown = (type: "nationality" | "countryOfResidency" | "phoneCode") => {
    setDropdownType(type);
    setSearchQuery("");
    setDropdownVisible(true);
  };

  const selectCountry = (country: CountryItem) => {
    if (dropdownType === "nationality") setNationality(country.name_en);
    else if (dropdownType === "countryOfResidency") setCountryOfResidency(country.name_en);
    else if (dropdownType === "phoneCode") setPhoneCode(country.phoneCode || "");
    setDropdownVisible(false);
  };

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
    const fName = fullName.trim();

    if (!fName) { Alert.alert(t("register.alertErrorTitle") || "خطأ", t("register.validation.nameRequired") || (isArabic ? "الرجاء إدخال الاسم الكامل" : "Please enter your full name")); return; }
    if (!e) { Alert.alert(t("register.alertErrorTitle") || "خطأ", t("register.validation.emailRequired") || (isArabic ? "الرجاء إدخال البريد الإلكتروني" : "Please enter your email address")); return; }
    if (!isEmailValid(e)) { Alert.alert(t("register.alertErrorTitle") || "خطأ", t("register.validation.emailInvalid") || (isArabic ? "البريد الإلكتروني غير صحيح. تأكد من احتوائه على @ و ." : "Please enter a valid email address.")); return; }
    if (!nationality.trim()) { Alert.alert(t("register.alertErrorTitle") || "خطأ", t("register.validation.nationalityRequired") || (isArabic ? "الرجاء اختيار الجنسية" : "Please select your nationality.")); return; }
    if (!countryOfResidency.trim()) { Alert.alert(t("register.alertErrorTitle") || "خطأ", t("register.validation.residencyRequired") || (isArabic ? "الرجاء اختيار بلد الإقامة" : "Please select your country of residency.")); return; }
    if (!p) { Alert.alert(t("register.alertErrorTitle") || "خطأ", t("register.validation.passwordRequired") || (isArabic ? "الرجاء إدخال كلمة المرور" : "Please enter your password.")); return; }
    if (!confirmPassword) { Alert.alert(t("register.alertErrorTitle") || "خطأ", t("register.validation.confirmPasswordRequired") || (isArabic ? "الرجاء تأكيد كلمة المرور" : "Please confirm your password.")); return; }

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

    try {
      setLoading(true);

      // ✅ استخدام authRegister من AuthContext — يحطّ الـ state فوراً
      const result = await authRegister(
        e,
        p,
        fName,
        nationality.trim(),
        countryOfResidency.trim(),
        `${phoneCode}${phone.trim()}`
      );

      if (!result.success) {
        Alert.alert(
          t("register.alertErrorTitle") || "خطأ",
          t(result.errorKey || "") || safeErrorMsg
        );
        return;
      }

      // Log App Event for successful registration
      try {
        AppEventsLogger.logEvent('fb_mobile_complete_registration', {
          registration_method: "Email",
          role: "job_seeker"
        });
      } catch (e) {
        console.warn("FB SDK Event Log Error:", e);
      }

      if (result.requiresVerification) {
        hasNavigatedRef.current = true;
        Alert.alert(
          t("register.alertSuccessTitle") || "تم",
          t("register.verifyEmailMsg") || "تم إنشاء الحساب. يرجى التحقق من البريد الإلكتروني لتفعيل الحساب.",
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
    } catch (err: any) {
      console.log("[register] unexpected error:", err);
      Alert.alert(t("register.alertErrorTitle") || "خطأ", `${safeErrorMsg}\n\n[EXCEPTION]: ${err?.message || JSON.stringify(err)}`);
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
                  {isArabic ? "إنشاء حسابك" : "Create Your Account"}
                </Text>
                <Text style={[styles.subtitle, F.medium]}>
                  {isArabic ? "أدخل جميع البيانات المطلوبة" : "Enter all required information"}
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
                    placeholder={isArabic ? "الاسم الكامل" : "Full Name"}
                    placeholderTextColor="#9CA3AF"
                    value={fullName}
                    onChangeText={setFullName}
                    autoCorrect={false}
                    maxLength={100}
                  />
                </View>

                {/* ── Phone Number ───────────────────────────────────── */}
                <Text style={[styles.inputLabel, dirText, F.bold]}>
                  {isArabic ? "رقم الجوال" : "Phone Number"}
                </Text>
                <View style={[styles.inputContainer, dirRow]}>
                  <Feather name="phone" size={20} color="#9CA3AF" style={styles.fieldIcon} />
                  <TouchableOpacity
                    style={[styles.phoneCodeContainer, dirRow]}
                    onPress={() => openDropdown("phoneCode")}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.phoneCodeText, F.regular]}>{phoneCode}</Text>
                    <Feather name="chevron-down" size={14} color="#9CA3AF" />
                  </TouchableOpacity>
                  <TextInput
                    style={[styles.input, dirText, F.regular]}
                    placeholder={isArabic ? "أدخل الرقم" : "Enter phone number"}
                    placeholderTextColor="#9CA3AF"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    maxLength={20}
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

                {/* ── Nationality ────────────────────────────────────── */}
                <Text style={[styles.inputLabel, dirText, F.bold]}>
                  {isArabic ? "الجنسية" : "Nationality"}
                </Text>
                <TouchableOpacity style={[styles.inputContainer, dirRow]} onPress={() => openDropdown("nationality")} activeOpacity={0.8}>
                  <Feather name="flag" size={20} color="#9CA3AF" style={styles.fieldIcon} />
                  <Text style={[styles.dropdownText, dirText, F.regular, !nationality && { color: "#9CA3AF" }]}>
                    {nationality ? getCountryDisplayName(nationality, isArabic) : (isArabic ? "اختر الجنسية" : "Select Nationality")}
                  </Text>
                  <Feather name="chevron-down" size={18} color="#9CA3AF" />
                </TouchableOpacity>

                {/* ── Country of Residency ───────────────────────────── */}
                <Text style={[styles.inputLabel, dirText, F.bold]}>
                  {isArabic ? "بلد الإقامة" : "Country of Residence"}
                </Text>
                <TouchableOpacity style={[styles.inputContainer, dirRow]} onPress={() => openDropdown("countryOfResidency")} activeOpacity={0.8}>
                  <Feather name="map-pin" size={20} color="#9CA3AF" style={styles.fieldIcon} />
                  <Text style={[styles.dropdownText, dirText, F.regular, !countryOfResidency && { color: "#9CA3AF" }]}>
                    {countryOfResidency ? getCountryDisplayName(countryOfResidency, isArabic) : (isArabic ? "اختر بلد الإقامة" : "Select Country")}
                  </Text>
                  <Feather name="chevron-down" size={18} color="#9CA3AF" />
                </TouchableOpacity>

                {/* ── Password ───────────────────────────────────────── */}
                <Text style={[styles.inputLabel, dirText, F.bold]}>
                  {isArabic ? "كلمة المرور" : "Password"}
                </Text>
                <View style={[styles.inputContainer, dirRow]}>
                  <Feather name="lock" size={20} color="#9CA3AF" style={styles.fieldIcon} />
                  <TextInput
                    style={[styles.input, dirText, F.regular]}
                    placeholder={isArabic ? "ادخل كلمة المرور" : "enter password"}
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
                    <Text style={[styles.termsLink, F.bold]} onPress={() => router.push("/terms-and-rules" as any)}>
                      {isArabic ? "شروط الاستخدام" : "Terms of Use"}
                    </Text>
                    {isArabic ? " و " : " and "}
                    <Text style={[styles.termsLink, F.bold]} onPress={() => router.push("/privacy-policy" as any)}>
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

      {/* Dropdown Modal */}
      <Modal visible={dropdownVisible} transparent animationType="slide" onRequestClose={() => setDropdownVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={[styles.modalHeader, dirRow]}>
              <Text style={[styles.modalTitle, F.bold]}>
                {dropdownType === "nationality" 
                  ? t("register.selectNationalityTitle") 
                  : dropdownType === "phoneCode"
                  ? (isArabic ? "اختر مفتاح الدولة" : "Select Country Code")
                  : t("register.selectCountryTitle")}
              </Text>
              <TouchableOpacity onPress={() => setDropdownVisible(false)}>
                <Feather name="x" size={24} color="#333" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={[styles.searchInput, dirText, F.regular]}
              placeholder={t("register.dropdownSearch")}
              placeholderTextColor="#999"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            <FlatList
              data={filteredCountries}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <TouchableOpacity style={[styles.countryItem, dirRow]} onPress={() => selectCountry(item)}>
                  <Text style={[styles.countryText, dirText, F.regular, { flex: 1 }]}>
                    {isArabic ? item.name_ar : item.name_en}
                  </Text>
                  {dropdownType === "phoneCode" && item.phoneCode ? (
                    <Text style={[styles.countryText, F.bold, { color: "#6B7280" }]}>
                      {item.phoneCode}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              )}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={{ padding: 24, alignItems: "center" }}>
                  <Feather name="search" size={24} color="#9CA3AF" style={{ marginBottom: 8 }} />
                  <Text style={[styles.countryText, dirText, F.bold, { color: "#6B7280" }]}>
                    {isArabic ? "لا توجد نتائج" : "No data found"}
                  </Text>
                </View>
              }
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  phoneCodeContainer: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginHorizontal: 4,
    alignItems: "center",
    gap: 4,
  },
  phoneCodeText: {
    fontSize: 15,
    color: "#1D1D1D",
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
  dropdownText: {
    flex: 1,
    fontSize: 15,
    color: "#1D1D1D",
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

  // ── Modal styles ────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: "80%",
    padding: 20,
  },
  modalHeader: {
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    color: "#333",
  },
  searchInput: {
    backgroundColor: "#f0f0f0",
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
    color: "#333",
    textAlign: "left",
  },
  countryItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  countryText: {
    fontSize: 16,
    color: "#333",
  },
});
