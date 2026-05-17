// app/edit.tsx
import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/src/lib/supabase";
import { useI18n, useT } from "@/i18n/I18nProvider";

const ORANGE = "#f57c00";

const POLICY = {
  allowEditFullName: true,
  allowEditEmail: false,
} as const;

const PROFILE_TABLE = "app_profiles";
const COLP = {
  id: "id",
  fullName: "full_name",
  phone: "phone",
} as const;

function normalizeSpaces(s: string) {
  return (s || "").replace(/\s+/g, " ").trim();
}
function isValidFullName(s: string) {
  const v = normalizeSpaces(s);
  return v.length >= 2;
}
function isValidEmail(s: string) {
  const v = (s || "").trim();
  if (!v) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, refreshSession } = useAuth();
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const [initialLoading, setInitialLoading] = useState(true);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const [isSaving, setIsSaving] = useState(false);

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      }) as const,
    [isRTL]
  );

  const dirRow = useMemo(
    () => ({ flexDirection: isRTL ? "row-reverse" : "row" } as const),
    [isRTL]
  );

  useEffect(() => {
    if (!user) {
      router.replace({ pathname: "/auth/login", params: { next: "/edit" } } as any);
    }
  }, [user, router]);

  const loadProfile = useCallback(async () => {
    if (!user?.id) return;

    setInitialLoading(true);
    try {
      const { data: authUserRes } = await supabase.auth.getUser();
      const authEmail = (authUserRes.user?.email || (user.email as string) || "").trim();
      setEmail(authEmail);

      const { data, error } = await supabase
        .from(PROFILE_TABLE)
        .select(`${COLP.fullName}, ${COLP.phone}`)
        .eq(COLP.id, user.id)
        .maybeSingle();

      if (error) {
        console.warn("[edit-profile] loadProfile error:", error.message);
        setFullName(normalizeSpaces((user.fullName as string) || (user.name as string) || ""));
        setPhone(((user.phone as string) || "").trim());
        return;
      }

      const nameFromDb = normalizeSpaces((data?.[COLP.fullName] as string) || "");
      const phoneFromDb = ((data?.[COLP.phone] as string) || "").trim();

      setFullName(nameFromDb || normalizeSpaces((user.fullName as string) || (user.name as string) || ""));
      setPhone(phoneFromDb || ((user.phone as string) || "").trim());
    } catch (e: any) {
      console.warn("[edit-profile] loadProfile exception:", e?.message || e);
      setFullName(normalizeSpaces((user.fullName as string) || (user.name as string) || ""));
      setPhone(((user.phone as string) || "").trim());
      setEmail(((user.email as string) || "").trim());
    } finally {
      setInitialLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    loadProfile();
  }, [user?.id, loadProfile]);

  const handleSave = useCallback(async () => {
    if (!user?.id) return;

    const trimmedName = normalizeSpaces(fullName);
    const trimmedEmail = (email || "").trim();

    if (POLICY.allowEditFullName) {
      if (!isValidFullName(trimmedName)) {
        Alert.alert(t("common.alert.warningTitle"), t("editProfile.alerts.enterFullName"));
        return;
      }
    }

    if (POLICY.allowEditEmail) {
      if (!isValidEmail(trimmedEmail)) {
        Alert.alert(t("common.alert.warningTitle"), t("editProfile.alerts.emailInvalid"));
        return;
      }
    }

    setIsSaving(true);
    try {
      // ✅ 1) تحديث مباشر على app_profiles
      const updateFields: Record<string, any> = {};
      if (POLICY.allowEditFullName) updateFields[COLP.fullName] = trimmedName;

      console.log("[edit-profile] updating DB with:", updateFields);

      const { error: dbErr } = await supabase
        .from(PROFILE_TABLE)
        .update(updateFields)
        .eq(COLP.id, user.id);

      if (dbErr) {
        console.warn("[edit-profile] update error:", dbErr.message, "— trying upsert...");
        const { error: upsertErr } = await supabase
          .from(PROFILE_TABLE)
          .upsert({ [COLP.id]: user.id, ...updateFields }, { onConflict: "id" });

        if (upsertErr) {
          console.warn("[edit-profile] upsert error:", upsertErr.message);
          setIsSaving(false);
          Alert.alert(t("common.alert.errorTitle"), t("editProfile.alerts.saveError"));
          return;
        }
      }

      console.log("[edit-profile] DB updated ✅");

      // ✅ 2) تحديث user_metadata بالـ Auth (fire and forget — لا ننتظره)
      if (POLICY.allowEditFullName) {
        supabase.auth.updateUser({
          data: { display_name: trimmedName, full_name: trimmedName },
        }).then(() => {
          console.log("[edit-profile] Auth metadata updated ✅");
        }).catch((err) => {
          console.warn("[edit-profile] Auth metadata failed (non-critical):", err);
        });
      }

      // ✅ 3) تحديث Auth Email فقط إذا policy تسمح
      if (POLICY.allowEditEmail) {
        const currentAuthEmail = ((user.email as string) || "").trim();
        if (trimmedEmail && trimmedEmail !== currentAuthEmail) {
          supabase.auth.updateUser({ email: trimmedEmail }).then(({ error: authErr }) => {
            if (authErr) {
              console.warn("[edit-profile] auth email update error:", authErr.message);
            }
          }).catch(() => {});
        }
      }

      // ✅ 4) أوقف اللودينق واعرض النتيجة فوراً
      setIsSaving(false);

      Alert.alert(t("editProfile.alerts.savedTitle"), t("editProfile.alerts.savedMsg"), [
        { text: t("common.actions.ok"), onPress: () => router.back() },
      ]);

      // ✅ 5) حدّث الكونتكست (fire and forget)
      refreshSession?.().catch(() => {});

      return;
    } catch (e: any) {
      console.warn("[edit-profile] save exception:", e?.message || e);
      setIsSaving(false);
      Alert.alert(t("common.alert.errorTitle"), t("editProfile.alerts.saveError"));
    }
  }, [user?.id, user?.email, fullName, email, t, router, refreshSession]);

  if (!user) return <View style={styles.container} />;

  const emailEditable = POLICY.allowEditEmail;
  const nameEditable = POLICY.allowEditFullName;

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        translucent={Platform.OS === "android"}
        backgroundColor="transparent"
      />

      <LinearGradient colors={["#ff9800", "#fb8c00", ORANGE]} style={styles.headerGradient}>
        <SafeAreaView edges={["top"]} style={{ flex: 0 }}>
          <View style={[styles.header, dirRow]}>
            <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn} activeOpacity={0.8}>
              <Feather
                name="chevron-left"
                size={20}
                color="#fff"
                style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
              />
            </TouchableOpacity>

            <Text style={[styles.headerTitle, dirText]}>{t("editProfile.headerTitle")}</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      {initialLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={ORANGE} />
          <Text style={[styles.loadingText, dirText]}>
            {t("common.loading") || "Loading..."}
          </Text>
        </View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView
            style={styles.content}
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 0 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.card}>
              <Text style={[styles.cardTitle, dirText]}>{t("editProfile.card.title")}</Text>

              {/* الاسم الكامل */}
              <View style={styles.fieldBlock}>
                <View style={[styles.labelRow, dirRow]}>
                  <Text style={[styles.label, dirText]}>{t("editProfile.fields.fullNameLabel")}</Text>
                  {!nameEditable && (
                    <View style={[styles.lockBadge, dirRow]}>
                      <Feather name="lock" size={12} color="#6B7280" />
                      <Text style={styles.lockText}>{t("common.readOnly") || "Read-only"}</Text>
                    </View>
                  )}
                </View>

                <View style={[styles.inputWrap, dirRow, !nameEditable && styles.inputWrapDisabled]}>
                  <View style={styles.inputIcon}>
                    <Feather name="user" size={18} color="#6b7280" />
                  </View>
                  <TextInput
                    style={[styles.input, dirText]}
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder={t("editProfile.fields.fullNamePlaceholder")}
                    placeholderTextColor="#9ca3af"
                    editable={nameEditable && !isSaving}
                    selectTextOnFocus={nameEditable}
                  />
                </View>
              </View>

              {/* البريد الإلكتروني */}
              <View style={styles.fieldBlock}>
                <View style={[styles.labelRow, dirRow]}>
                  <Text style={[styles.label, dirText]}>
                    {emailEditable
                      ? (t("editProfile.fields.emailLabel") || "Email")
                      : (t("editProfile.fields.emailReadOnlyLabel") || "Email (Read-only)")}
                  </Text>
                  {!emailEditable && (
                    <View style={[styles.lockBadge, dirRow]}>
                      <Feather name="lock" size={12} color="#6B7280" />
                      <Text style={styles.lockText}>
                        {t("editProfile.fields.cantEditEmail") || "لا يمكن تعديل البريد"}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={[styles.inputWrap, dirRow, !emailEditable && styles.inputWrapDisabled]}>
                  <View style={styles.inputIcon}>
                    <Feather name="mail" size={18} color="#6b7280" />
                  </View>
                  <TextInput
                    style={[styles.input, dirText]}
                    value={email}
                    onChangeText={setEmail}
                    placeholder={t("editProfile.fields.emailPlaceholder") as any}
                    placeholderTextColor="#9ca3af"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    editable={emailEditable && !isSaving}
                    selectTextOnFocus={emailEditable}
                  />
                </View>

                {!emailEditable && (
                  <Text style={[styles.miniNote, dirText]}>
                    {t("editProfile.notes.emailReadOnly") ||
                      "البريد مرتبط بحساب تسجيل الدخول (Auth) ولا يمكن تغييره من صفحة الملف الشخصي."}
                  </Text>
                )}
              </View>

              {/* زر الحفظ */}
              <TouchableOpacity
                style={[styles.saveButton, isSaving && { opacity: 0.8 }]}
                onPress={handleSave}
                activeOpacity={0.9}
                disabled={isSaving}
              >
                <LinearGradient colors={[ORANGE, "#ff9800"]} style={styles.saveButtonGradient}>
                  {isSaving ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Text style={styles.saveButtonText}>{t("editProfile.actions.save")}</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              <View style={{ marginTop: 10 }}>
                <Text style={[styles.policyNote, dirText]}>
                  {t("editProfile.notes.policy") ||
                    "ملاحظة: بعض الحقول غير قابلة للتعديل حسب سياسة التطبيق لتجنب تضارب (Auth vs Profile)."}
                </Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F3F4F6" },

  headerGradient: { paddingBottom: 12 },
  header: {
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 8,
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: "800", color: "#fff" },

  content: { flex: 1 },

  loadingBox: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { marginTop: 10, fontSize: 13, fontWeight: "800", color: "#374151" },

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

  fieldBlock: { marginBottom: 14 },
  labelRow: { alignItems: "center", justifyContent: "space-between" },
  label: { fontSize: 13, fontWeight: "700", color: "#374151", marginBottom: 6 },

  lockBadge: {
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(17,24,39,0.06)",
    marginBottom: 6,
  },
  lockText: { fontSize: 11, fontWeight: "800", color: "#6B7280" },

  inputWrap: {
    backgroundColor: "#fff",
    borderRadius: 10,
    height: 46,
    borderWidth: 1.4,
    borderColor: ORANGE,
    alignItems: "center",
    paddingHorizontal: 10,
    gap: 10,
  },
  inputWrapDisabled: {
    borderColor: "rgba(17,24,39,0.15)",
    backgroundColor: "rgba(17,24,39,0.03)",
  },

  input: { flex: 1, color: "#0f172a", fontSize: 14.5, height: 46 },
  inputIcon: { width: 26, alignItems: "center", justifyContent: "center" },

  miniNote: { marginTop: 6, fontSize: 11, color: "#6b7280", lineHeight: 16 },
  policyNote: { fontSize: 11, color: "#6b7280", lineHeight: 16 },

  saveButton: { marginTop: 10 },
  saveButtonGradient: {
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonText: { color: "#fff", fontSize: 15, fontWeight: "800" },
});

