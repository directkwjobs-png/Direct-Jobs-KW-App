// app/auth/verify.tsx

import React, { useState, useEffect, useRef, useMemo } from "react";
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
import { useAuth } from "@/contexts/AuthContext";

const ORANGE = "#f57c00";
const COOLDOWN_SECONDS = 60;
// ⚠️  Match this to your Supabase OTP length.
// Supabase Dashboard → Authentication → Settings → "OTP length"
// Newer Supabase projects default to 8. Set to 6 if you change the setting.
const OTP_LENGTH = 8;

export default function VerifyScreen() {
  const router = useRouter();
  const { t, dir } = useI18n();
  const isRTL = dir === "rtl";
  
  const { verifyOtp, resendOtp, isAuthenticated } = useAuth();
  const params = useLocalSearchParams<{ email?: string }>();
  const emailParam = params.email ? String(params.email) : "";

  const [code, setCode] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [loading, setLoading] = useState(false);
  const [loadingResend, setLoadingResend] = useState(false);
  const [countdown, setCountdown] = useState(COOLDOWN_SECONDS);

  const inputsRef = useRef<(TextInput | null)[]>([]);

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      } as const),
    [isRTL]
  );
  
  const dirRow = useMemo(() => ({ flexDirection: isRTL ? "row-reverse" : "row" } as const), [isRTL]);
  const otpRow = useMemo(() => ({ flexDirection: isRTL ? "row-reverse" : "row" } as const), [isRTL]);

  // Auto-focus first box on mount
  useEffect(() => {
    setTimeout(() => {
      inputsRef.current[0]?.focus();
    }, 300);
  }, []);

  // Cooldown countdown timer
  useEffect(() => {
    if (countdown === 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  // Auto-redirect if authenticated
  useEffect(() => {
    if (isAuthenticated) {
      router.replace("/" as any);
    }
  }, [isAuthenticated, router]);

  const handleChangeText = (text: string, index: number) => {
    const val = text.trim();
    if (!val) {
      const newCode = [...code];
      newCode[index] = "";
      setCode(newCode);
      return;
    }

    // Support pasted or entered codes
    if (val.length > 1) {
      const pasteData = val.slice(0, OTP_LENGTH).split("");
      const newCode = [...code];
      pasteData.forEach((char, i) => {
        if (i < OTP_LENGTH) newCode[i] = char;
      });
      setCode(newCode);
      const focusIndex = Math.min(pasteData.length, OTP_LENGTH - 1);
      inputsRef.current[focusIndex]?.focus();
      return;
    }

    const newCode = [...code];
    newCode[index] = val;
    setCode(newCode);

    if (index < OTP_LENGTH - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === "Backspace") {
      // If current field is empty, clear previous field and move focus
      if (!code[index] && index > 0) {
        const newCode = [...code];
        newCode[index - 1] = "";
        setCode(newCode);
        inputsRef.current[index - 1]?.focus();
      }
    }
  };

  const handleVerify = async () => {
    const fullToken = code.join("").trim();
    if (fullToken.length < OTP_LENGTH) {
      Alert.alert(
        t("verify.alertErrorTitle") || "خطأ",
        t("verify.alertInvalidOtp") || `يرجى إدخال رمز التحقق بالكامل المكون من ${OTP_LENGTH} أرقام.`
      );
      return;
    }

    try {
      setLoading(true);
      const result = await verifyOtp(emailParam, fullToken);

      if (!result.success) {
        Alert.alert(
          t("verify.alertErrorTitle") || "خطأ",
          t(result.errorKey) || t("verify.alertInvalidOtp") || "رمز التحقق غير صحيح."
        );
        return;
      }

      Alert.alert(
        t("verify.alertSuccessTitle") || "تم التأكيد",
        t("verify.alertSuccessMsg") || "تم تفعيل بريدك الإلكتروني بنجاح وجاري تسجيل دخولك.",
        [
          {
            text: t("verify.alertSuccessGo") || "متابعة",
            onPress: () => {
              router.replace("/" as any);
            },
          },
        ]
      );
    } catch (err) {
      console.log("[verify] error during verification:", err);
      Alert.alert(
        t("verify.alertErrorTitle") || "خطأ",
        t("verify.alertInvalidOtp") || "تعذر إكمال التحقق."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0) return;
    try {
      setLoadingResend(true);
      const result = await resendOtp(emailParam);

      if (!result.success) {
        Alert.alert(
          t("verify.alertErrorTitle") || "خطأ",
          t(result.errorKey ?? '') || t("verify.alertResendError") || "تعذر إعادة إرسال الرمز."
        );
        return;
      }

      Alert.alert(
        t("verify.alertSuccessTitle") || "تم الإرسال",
        t("verify.alertResendSuccess") || "تم إرسال رمز تحقق جديد إلى بريدك الإلكتروني بنجاح."
      );
      setCountdown(COOLDOWN_SECONDS);
      setCode(Array(OTP_LENGTH).fill(""));
      inputsRef.current[0]?.focus();
    } catch (err) {
      console.log("[verify] error during resend:", err);
      Alert.alert(
        t("verify.alertErrorTitle") || "خطأ",
        t("verify.alertResendError") || "تعذر إعادة إرسال الرمز."
      );
    } finally {
      setLoadingResend(false);
    }
  };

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
              {/* HEADER */}
              <View style={styles.header}>
                <View style={styles.iconContainer}>
                  <Feather name="mail" size={64} color="#ffffff" />
                </View>
                <Text style={styles.title}>{t("verify.title") || "Verify Your Email"}</Text>
                <Text style={styles.subtitle}>
                  {t("verify.subtitle") || `We sent an ${OTP_LENGTH}-digit code to`}
                </Text>
                <Text style={styles.emailHighlight}>{emailParam}</Text>
                <Text style={[styles.subtitle, { marginTop: 6, fontSize: 12, opacity: 0.8 }]}>
                  {t("verify.subtitleHint") || `Check your inbox (and spam folder) for an email from Supabase Auth containing an ${OTP_LENGTH}-digit code — NOT a link.`}
                </Text>
              </View>

              {/* FORM CARD */}
              <View style={styles.card}>
                <Text style={[styles.cardTitle, dirText]}>
                  {t("verify.cardTitle") || `Enter the ${OTP_LENGTH}-digit code`}
                </Text>

                {/* OTP GRID */}
                <View style={[styles.otpContainer, otpRow]}>
                  {code.map((digit, idx) => (
                    <TextInput
                      key={idx}
                      ref={(el) => { inputsRef.current[idx] = el; }}
                      style={styles.otpInput}
                      value={digit}
                      onChangeText={(txt) => handleChangeText(txt, idx)}
                      onKeyPress={(e) => handleKeyPress(e, idx)}
                      keyboardType="numeric"
                      maxLength={OTP_LENGTH}
                      selectTextOnFocus
                      autoCorrect={false}
                      textAlign="center"
                      placeholder="•"
                      placeholderTextColor="#cbd5e1"
                    />
                  ))}
                </View>

                {/* SUBMIT BUTTON */}
                <TouchableOpacity
                  style={[styles.button, loading && styles.buttonDisabled]}
                  onPress={handleVerify}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  <LinearGradient colors={[ORANGE, "#ff9800"]} style={styles.buttonGradient}>
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={styles.buttonText}>{t("verify.verifyBtn") || "Verify Code"}</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                {/* RESEND LINK & TIMER */}
                <View style={styles.resendContainer}>
                  {countdown > 0 ? (
                    <Text style={styles.countdownText}>
                      {t("verify.resendCooldown")
                        ? t("verify.resendCooldown").replace("{{seconds}}", String(countdown))
                        : `Resend in ${countdown}s`}
                    </Text>
                  ) : (
                    <TouchableOpacity
                      onPress={handleResend}
                      disabled={loadingResend}
                      style={styles.resendBtn}
                      activeOpacity={0.8}
                    >
                      {loadingResend ? (
                        <ActivityIndicator size="small" color={ORANGE} />
                      ) : (
                        <Text style={styles.resendText}>{t("verify.resendBtn") || "Resend Code"}</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </View>

                {/* SPAM HINT */}
                <Text style={styles.spamHint}>
                  {t("verify.spamHint") || "💡 Can't find the code? Check your spam or junk folder."}
                </Text>

                {/* ALREADY VERIFIED (clicked the link) */}
                <TouchableOpacity
                  style={styles.alreadyVerifiedBtn}
                  onPress={() => router.replace("/auth/login" as any)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.alreadyVerifiedText}>
                    {t("verify.alreadyVerified") || "Already confirmed via link? Sign In"}
                  </Text>
                </TouchableOpacity>

                {/* BACK TO LOGIN */}
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => router.replace("/auth/login" as any)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.backButtonText}>{t("verify.backToLogin") || "Back to Login"}</Text>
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
  scrollContent: { flexGrow: 1, paddingHorizontal: 20, justifyContent: "center", paddingVertical: 24 },

  header: { alignItems: "center", marginBottom: 24 },
  iconContainer: { marginBottom: 12 },
  title: { fontSize: 26, fontWeight: "800", color: "#fff", marginBottom: 8, textAlign: "center" },
  subtitle: { fontSize: 14, color: "#fff", textAlign: "center", opacity: 0.9, paddingHorizontal: 16, lineHeight: 20 },

  card: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },

  cardTitle: { fontSize: 16, fontWeight: "800", color: "#1e293b", marginBottom: 20, textAlign: "center" },

  otpContainer: {
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 28,
    gap: 8,
  },
  otpInput: {
    flex: 1,
    height: 52,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#e2e8f0",
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
  },

  button: {
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
    marginTop: 8,
  },
  buttonDisabled: { opacity: 0.7 },
  buttonGradient: {
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { color: "#fff", fontWeight: "900", fontSize: 16 },

  resendContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    height: 36,
  },
  resendBtn: { paddingVertical: 6, paddingHorizontal: 12 },
  resendText: { color: ORANGE, fontWeight: "900", fontSize: 14, textDecorationLine: "underline" },
  countdownText: { color: "#64748b", fontWeight: "700", fontSize: 14 },

  emailHighlight: {
    fontSize: 15,
    fontWeight: "900",
    color: "#fff",
    textAlign: "center",
    marginTop: 4,
    letterSpacing: 0.3,
  },

  spamHint: {
    fontSize: 12,
    color: "#94a3b8",
    textAlign: "center",
    marginTop: 16,
    paddingHorizontal: 8,
    lineHeight: 18,
  },

  alreadyVerifiedBtn: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#fff7ed",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fed7aa",
    alignItems: "center",
  },
  alreadyVerifiedText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#f57c00",
    textAlign: "center",
  },

  backButton: { marginTop: 10, paddingVertical: 8, alignItems: "center" },
  backButtonText: { fontSize: 13, color: "#94a3b8", fontWeight: "600", textDecorationLine: "underline", textAlign: "center" },
});
