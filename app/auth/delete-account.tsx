// app/auth/delete-account.tsx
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
import {
  normalizeInvokeError,
  resolveUserErrorMessage,
  type AppErrorInfo,
} from "@/src/lib/errors/appError";

const ORANGE = "#f57c00";
const RED = "#dc2626";

export default function DeleteAccountScreen() {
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

  const [password, setPassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      router.replace("/auth/login" as any);
    }
  }, [user, router]);

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ORANGE} />
      </View>
    );
  }

  const CONFIRM_WORD = isRTL ? "حذف" : "DELETE";

  const handleDeleteAccount = async () => {
    if (loading) return;

    // ✅ 1) تحقق من كلمة المرور
    if (!password || password.length < 6) {
      Alert.alert(
        isRTL ? "تنبيه" : "Warning",
        isRTL ? "يرجى إدخال كلمة المرور الحالية." : "Please enter your current password."
      );
      return;
    }

    // ✅ 2) تحقق من كلمة التأكيد
    if (confirmText.trim() !== CONFIRM_WORD) {
      Alert.alert(
        isRTL ? "تنبيه" : "Warning",
        isRTL
          ? `يرجى كتابة "${CONFIRM_WORD}" للتأكيد.`
          : `Please type "${CONFIRM_WORD}" to confirm.`
      );
      return;
    }

    // ✅ 3) تأكيد أخير
    Alert.alert(
      isRTL ? "⚠️ تأكيد الحذف النهائي" : "⚠️ Final Confirmation",
      isRTL
        ? "هل أنت متأكد؟ سيتم حذف حسابك وجميع بياناتك نهائياً ولا يمكن استرجاعها."
        : "Are you sure? Your account and all data will be permanently deleted and cannot be recovered.",
      [
        {
          text: isRTL ? "إلغاء" : "Cancel",
          style: "cancel",
        },
        {
          text: isRTL ? "نعم، احذف حسابي" : "Yes, delete my account",
          style: "destructive",
          onPress: doDelete,
        },
      ]
    );
  };

  const doDelete = async () => {
    try {
      setLoading(true);
      console.log("[delete-account] starting...");

      const { data, error } = await supabase.functions.invoke("delete_account", {
        body: { password },
      });

      if (error) {
        console.log("[delete-account] invoke error:", error);
        setLoading(false);
        const info = normalizeInvokeError(error, data);
        Alert.alert(
          t("common.alert.errorTitle") || (isRTL ? "خطأ" : "Error"),
          resolveUserErrorMessage(
            t,
            info,
            "common.errors.delete_account_failed",
            isRTL
              ? "حدث خطأ أثناء حذف الحساب. حاول مرة أخرى."
              : "An error occurred while deleting your account. Please try again."
          )
        );
        return;
      }

      const result = data as any;

      if (result?.error === "WRONG_PASSWORD") {
        setLoading(false);
        const info: AppErrorInfo = { code: "WRONG_PASSWORD", rawMessage: "" };
        Alert.alert(
          t("common.alert.errorTitle") || (isRTL ? "خطأ" : "Error"),
          resolveUserErrorMessage(
            t,
            info,
            "common.errors.wrong_password",
            isRTL ? "كلمة المرور غير صحيحة." : "Incorrect password."
          )
        );
        return;
      }

      if (result?.error === "RATE_LIMITED") {
        setLoading(false);
        const info: AppErrorInfo = { code: "RATE_LIMITED", rawMessage: "" };
        Alert.alert(
          t("auth.rateLimit.title") || (isRTL ? "محاولات كثيرة" : "Too Many Attempts"),
          resolveUserErrorMessage(
            t,
            info,
            "auth.rateLimit.deleteAccountMsg",
            isRTL
              ? "محاولات حذف كثيرة جداً. الرجاء الانتظار 15 دقيقة والمحاولة مجدداً."
              : "Too many deletion attempts. Please wait 15 minutes and try again."
          )
        );
        return;
      }

      if (!result?.ok) {
        setLoading(false);
        console.log("[delete-account] failed:", result);
        const info: AppErrorInfo = {
          code: String(result?.error || "DELETE_ACCOUNT_FAILED").toUpperCase(),
          rawMessage: String(result?.error || ""),
        };
        Alert.alert(
          t("common.alert.errorTitle") || (isRTL ? "خطأ" : "Error"),
          resolveUserErrorMessage(
            t,
            info,
            "common.errors.delete_account_failed",
            isRTL ? "فشل حذف الحساب. حاول مرة أخرى." : "Failed to delete account. Please try again."
          )
        );
        return;
      }

      console.log("[delete-account] success ✅");
      setLoading(false);

      // ✅ نعرض الرسالة أولاً ثم نسوي signOut بعد ما المستخدم يضغط OK
      Alert.alert(
        isRTL ? "تم الحذف" : "Account Deleted",
        isRTL
          ? "تم حذف حسابك نهائياً. شكراً لاستخدامك التطبيق."
          : "Your account has been permanently deleted. Thank you for using our app.",
        [
          {
            text: isRTL ? "حسناً" : "OK",
            onPress: () => {
              // fire-and-forget signOut
              supabase.auth.signOut().catch(() => {});
              setTimeout(() => {
                router.replace("/auth/login" as any);
              }, 300);
            },
          },
        ],
        { cancelable: false }
      );
    } catch (e) {
      console.log("[delete-account] exception:", e);
      setLoading(false);
      Alert.alert(
        t("common.alert.errorTitle") || (isRTL ? "خطأ" : "Error"),
        t("common.errors.unexpected") || (isRTL ? "حدث خطأ غير متوقع." : "An unexpected error occurred.")
      );
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.header, dirRow]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
            <Feather name="arrow-left" size={20} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, dirText]}>{isRTL ? "حذف الحساب" : "Delete Account"}</Text>
        </View>
      </SafeAreaView>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={styles.content}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 0 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ⚠️ تحذير */}
          <View style={styles.warningBox}>
            <Feather name="alert-triangle" size={24} color={RED} />
            <Text style={[styles.warningTitle, dirText]}>
              {isRTL ? "تحذير: هذا الإجراء لا يمكن التراجع عنه!" : "Warning: This action cannot be undone!"}
            </Text>
            <Text style={[styles.warningText, dirText]}>
              {isRTL
                ? "عند حذف حسابك سيتم:\n• حذف جميع بياناتك الشخصية\n• حذف جميع إعلاناتك وطلباتك\n• حذف جميع المرفقات\n• لن تتمكن من تسجيل الدخول مرة أخرى"
                : "When you delete your account:\n• All your personal data will be deleted\n• All your ads and applications will be deleted\n• All attachments will be deleted\n• You will not be able to log in again"}
            </Text>
          </View>

          <View style={styles.card}>
            {/* كلمة المرور */}
            <View style={styles.fieldBlock}>
              <Text style={[styles.label, dirText]}>
                {isRTL ? "كلمة المرور الحالية" : "Current Password"}
              </Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={[styles.input, dirText]}
                  value={password}
                  onChangeText={setPassword}
                  placeholder={isRTL ? "أدخل كلمة المرور" : "Enter your password"}
                  placeholderTextColor="#9ca3af"
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={200}
                />
                <View style={[styles.inputIcon, isRTL ? { right: 10 } : { left: 10 }]}>
                  <Feather name="lock" size={18} color="#6b7280" />
                </View>
              </View>
            </View>

            {/* تأكيد الحذف */}
            <View style={styles.fieldBlock}>
              <Text style={[styles.label, dirText]}>
                {isRTL
                  ? `اكتب "${CONFIRM_WORD}" للتأكيد`
                  : `Type "${CONFIRM_WORD}" to confirm`}
              </Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={[styles.input, dirText]}
                  value={confirmText}
                  onChangeText={setConfirmText}
                  placeholder={CONFIRM_WORD}
                  placeholderTextColor="#9ca3af"
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={20}
                />
                <View style={[styles.inputIcon, isRTL ? { right: 10 } : { left: 10 }]}>
                  <Feather name="alert-circle" size={18} color={RED} />
                </View>
              </View>
            </View>

            {/* زر الحذف */}
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={handleDeleteAccount}
              activeOpacity={0.9}
              disabled={loading}
            >
              <LinearGradient
                colors={[RED, "#b91c1c"]}
                style={[styles.deleteButtonGradient, loading && { opacity: 0.7 }]}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <View style={[styles.deleteBtnContent, dirRow]}>
                    <Feather name="trash-2" size={18} color="#fff" />
                    <Text style={styles.deleteButtonText}>
                      {isRTL ? "حذف حسابي نهائياً" : "Permanently Delete My Account"}
                    </Text>
                  </View>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* زر الإلغاء */}
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => router.back()}
            activeOpacity={0.9}
          >
            <Text style={[styles.cancelButtonText, dirText]}>
              {isRTL ? "إلغاء والرجوع" : "Cancel and go back"}
            </Text>
          </TouchableOpacity>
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

  warningBox: {
    backgroundColor: "#fef2f2",
    borderWidth: 1.5,
    borderColor: RED,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    alignItems: "center",
    gap: 8,
  },
  warningTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: RED,
    textAlign: "center",
  },
  warningText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#7f1d1d",
    lineHeight: 22,
  },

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
    borderColor: RED,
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

  deleteButton: { marginTop: 10 },
  deleteButtonGradient: {
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtnContent: {
    alignItems: "center",
    gap: 8,
  },
  deleteButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
  },

  cancelButton: {
    marginTop: 16,
    backgroundColor: "#fff",
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: "#d1d5db",
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6b7280",
  },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f5f5",
  },
});


