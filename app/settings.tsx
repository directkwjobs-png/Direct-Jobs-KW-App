// app/settings.tsx

import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useWalkthrough } from "@/contexts/WalkthroughContext";
import { UserRole } from "@/constants/types";
import { useI18n } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";

const ORANGE = "#f57c00";

/**
 * جدول إعدادات عام.
 * ملاحظة مهمة: في الـ schema عندك العمود اسمه "notifications" وليس "settings".
 * لذلك نخزن كل إعداداتنا العامة ضمن notifications كـ JSON.
 */
const SETTINGS_TABLE = "app_user_settings";
const SETTINGS_COLUMN = "notifications"; // ✅ العمود الصحيح

// ✅ Edge Function التي تقوم بالـ upsert بدل Postgres المباشر
const SAVE_SETTINGS_FN = "save_user_settings";

/** Prevent spam clicks / double taps */
function useSinglePress(delay = 650) {
  const ref = React.useRef(false);
  return React.useCallback(
    async (fn: () => Promise<void> | void) => {
      if (ref.current) return;
      ref.current = true;
      try {
        await fn();
      } finally {
        setTimeout(() => (ref.current = false), delay);
      }
    },
    [delay]
  );
}

const CONTACT_NUMBERS = ["+965 55587660", "+965 55587990"] as const;

export default function SettingsScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { t, lang, dir, setLanguage } = useI18n();
  const { clearWalkthroughCompletion, startWalkthrough } = useWalkthrough();

  const isRTL = dir === "rtl";
  const singlePress = useSinglePress();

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

  const dirAlign = useMemo(
    () => ({ alignItems: isRTL ? "flex-end" : "flex-start" } as const),
    [isRTL]
  );

  const role: UserRole | null = user ? (user as any).role : null;
  const isJobSeeker = role === "job_seeker";
  const isCompany = role === "company";

  // إعدادات عامة (مخزنة JSON)
  const [generalSettings, setGeneralSettings] = useState<Record<string, any>>({});

  /** ===================== DB SYNC (WRITE VIA EDGE FUNCTION) ===================== */
  const saveSettings = useCallback(
    async (next: Record<string, any>) => {
      // 1) update UI immediately
      setGeneralSettings(next);

      // 2) Edge Function best-effort (بدون Postgres direct write)
      if (!user?.id) return;

      // لا نعلّق الواجهة—fire-and-forget
      void (async () => {
        try {
          const { error } = await supabase.functions.invoke(SAVE_SETTINGS_FN, {
            body: { [SETTINGS_COLUMN]: next }, // { notifications: {...} }
          });

          if (error) {
            console.log("[settings] save fn error:", error);
          }
        } catch (e) {
          console.log("[settings] save fn exception:", e);
        }
      })();
    },
    [user?.id]
  );

  /** ===================== LOAD SETTINGS (DB READ-ONLY) ===================== */
  const loadSettings = useCallback(async () => {
    // DB read (best-effort)
    if (!user?.id) return;

    try {
      const { data, error } = await supabase
        .from(SETTINGS_TABLE)
        .select(`${SETTINGS_COLUMN}`) // ✅ notifications
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) {
        console.log("[settings] load db error:", error);
        return;
      }

      // إذا ما في row: خليه يعتمد على local + أنشئ سجل عبر Edge Function
      if (!data) {
        await saveSettings({});
        return;
      }

      const dbSettings = (data as any)?.[SETTINGS_COLUMN] || {};
      setGeneralSettings(dbSettings);
    } catch (e) {
      console.log("[settings] load db exception:", e);
    }
  }, [saveSettings, user?.id]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  /** ===================== LOGOUT ===================== */
  const handleLogout = useCallback(() => {
    Alert.alert(
      t("settings.logout_confirm_title"),
      t("settings.logout_confirm_msg"),
      [
        { text: t("settings.cancel"), style: "cancel" },
        {
          text: t("settings.logout_confirm"),
          style: "destructive",
          onPress: () =>
            singlePress(async () => {
              await logout();
              router.replace("/auth/login" as any);
            }),
        },
      ]
    );
  }, [logout, router, singlePress, t]);

  /** ===================== CONTACT US ===================== */
  const callNumber = useCallback(
    (phone: string) => {
      const cleaned = phone.replace(/\s+/g, "");
      Linking.openURL(`tel:${cleaned}`).catch(() => {
        Alert.alert(
          t("common.alert.errorTitle") || "Error",
          t("settings.call_error") || "Cannot open phone app"
        );
      });
    },
    [t]
  );

  const openContactUs = useCallback(() => {
    const title = t("settings.contact_us");
    const desc = t("settings.contact_desc");

    const buttons = [
      ...CONTACT_NUMBERS.map((n) => ({
        text: n,
        onPress: () => callNumber(n),
      })),
      { text: t("settings.cancel") || "Cancel", style: "cancel" as const },
    ];

    Alert.alert(title, desc, buttons);
  }, [callNumber, t]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <LinearGradient colors={["#ff9800", "#fb8c00", ORANGE]} style={styles.headerGradient}>
        <SafeAreaView edges={["top"]} style={{ flex: 0 }}>
          <View style={[styles.header, dirRow]}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={[
                styles.headerIconBtn,
                { marginLeft: isRTL ? 8 : 0, marginRight: isRTL ? 0 : 8 },
              ]}
              activeOpacity={0.8}
            >
              <Feather
                name="chevron-left"
                size={20}
                color="#fff"
                style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
              />
            </TouchableOpacity>

            <View style={[styles.headerTitleWrap, dirRow]}>
              <Feather name="settings" size={18} color="#fff" />
              <Text style={[styles.headerTitle, dirText]}>{t("settings.title")}</Text>
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 0 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Account */}
        <View style={styles.sectionCard}>
          <View style={[styles.sectionHeaderRow, dirRow]}>
            <Feather name="shield" size={18} color={ORANGE} />
            <Text style={[styles.sectionTitle, dirText]}>{t("settings.account_section")}</Text>
          </View>

          <View style={[styles.infoRow, dirRow]}>
            <View style={[styles.infoRight, dirAlign]}>
              <Text style={[styles.infoLabel, dirText]}>{t("settings.full_name")}</Text>
              <Text style={[styles.infoValue, dirText]}>{(user as any)?.fullName || "—"}</Text>
            </View>
          </View>

          <View style={[styles.infoRow, dirRow]}>
            <View style={[styles.infoRight, dirAlign]}>
              <Text style={[styles.infoLabel, dirText]}>{t("settings.email")}</Text>
              <Text style={[styles.infoValue, dirText]}>{(user as any)?.email || "—"}</Text>
            </View>
          </View>

          <View style={[styles.infoRow, dirRow]}>
            <View style={[styles.infoRight, dirAlign]}>
              <Text style={[styles.infoLabel, dirText]}>{t("settings.account_type")}</Text>
              <Text style={[styles.infoValue, dirText]}>
                {isJobSeeker
                  ? t("settings.account_job_seeker")
                  : isCompany
                  ? t("settings.account_company")
                  : t("settings.account_unknown")}
              </Text>
            </View>
          </View>
        </View>

        {/* Language */}
        <View style={styles.sectionCard}>
          <View style={[styles.sectionHeaderRow, dirRow]}>
            <Feather name="globe" size={18} color={ORANGE} />
            <Text style={[styles.sectionTitle, dirText]}>{t("settings.language_section")}</Text>
          </View>

          <Text style={[styles.sectionHint, dirText]}>{t("settings.language_hint")}</Text>

          <View style={[styles.languageRow, dirRow]}>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => singlePress(() => setLanguage("ar"))}
              style={[styles.languageBtn, lang === "ar" && styles.languageBtnActive]}
            >
              <Text
                style={[styles.languageBtnText, lang === "ar" && styles.languageBtnTextActive]}
              >
                {t("settings.arabic")}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => singlePress(() => setLanguage("en"))}
              style={[styles.languageBtn, lang === "en" && styles.languageBtnActive]}
            >
              <Text
                style={[styles.languageBtnText, lang === "en" && styles.languageBtnTextActive]}
              >
                {t("settings.english")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* App tour replay */}
        <View style={styles.sectionCard}>
          <View style={[styles.sectionHeaderRow, dirRow]}>
            <Feather name="map" size={18} color={ORANGE} />
            <Text style={[styles.sectionTitle, dirText]}>{t("settings.walkthrough_section")}</Text>
          </View>
          <Text style={[styles.sectionHint, dirText]}>{t("settings.replay_walkthrough_desc")}</Text>
          <TouchableOpacity
            style={[styles.settingsItem, dirRow]}
            activeOpacity={0.8}
            onPress={() =>
              Alert.alert(
                t("settings.replay_walkthrough_confirm_title"),
                t("settings.replay_walkthrough_confirm_msg"),
                [
                  { text: t("settings.cancel"), style: "cancel" },
                  {
                    text: t("settings.replay_walkthrough_confirm"),
                    onPress: () =>
                      void singlePress(async () => {
                        await clearWalkthroughCompletion();
                        router.replace("/" as any);
                        setTimeout(() => startWalkthrough({ force: true }), 2500);
                      }),
                  },
                ]
              )
            }
          >
            <Text style={[styles.settingsItemText, dirText]}>{t("settings.replay_walkthrough")}</Text>
            <Feather
              name="chevron-left"
              size={18}
              color="#6b7280"
              style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
            />
          </TouchableOpacity>
        </View>

        {/* Support + Change password + Logout */}
        <View style={styles.sectionCard}>
          <View style={[styles.sectionHeaderRow, dirRow]}>
            <Feather name="help-circle" size={18} color={ORANGE} />
            <Text style={[styles.sectionTitle, dirText]}>{t("settings.support_section")}</Text>
          </View>

          {/* Contact Us */}
          <TouchableOpacity
            style={[styles.actionRow, dirRow]}
            activeOpacity={0.8}
            onPress={openContactUs}
          >
            <View style={[styles.actionRight, dirAlign]}>
              <Text style={[styles.actionTitle, dirText]}>{t("settings.contact_us")}</Text>
              <Text style={[styles.actionSubtitle, dirText]}>{t("settings.contact_desc")}</Text>

              <View
                style={{
                  marginTop: 8,
                  gap: 6,
                  alignSelf: isRTL ? "flex-end" : "flex-start",
                }}
              >
                {CONTACT_NUMBERS.map((n) => (
                  <TouchableOpacity
                    key={n}
                    onPress={() => callNumber(n)}
                    activeOpacity={0.85}
                    style={[styles.phonePill, dirRow]}
                  >
                    <Feather name="phone" size={14} color="#111827" />
                    <Text style={[styles.phoneText, dirText]}>{n}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </TouchableOpacity>

          {/* Change Password */}
          <TouchableOpacity
            onPress={() => router.push("/auth/change-password" as any)}
            style={[styles.settingsItem, dirRow]}
            activeOpacity={0.8}
          >
            <Text style={[styles.settingsItemText, dirText]}>{t("settings.change_password")}</Text>
            <Feather
              name="chevron-left"
              size={18}
              color="#6b7280"
              style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
            />
          </TouchableOpacity>

          {/* Logout */}
          <TouchableOpacity
            style={[styles.logoutRow, dirRow]}
            activeOpacity={0.9}
            onPress={handleLogout}
          >
            <Feather name="log-out" size={18} color="#b91c1c" />
            <Text style={[styles.logoutText, dirText]}>{t("settings.logout")}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

/** ===================== Styles ===================== */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F3F4F6" },

  headerGradient: { paddingBottom: 12 },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 8,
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
  headerTitleWrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    flex: 1,
    justifyContent: "flex-start",
  },
  headerTitle: { fontSize: 18, fontWeight: "900", color: "#fff" },

  content: { flex: 1 },

  sectionCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(15,23,42,0.04)",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  sectionHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: "#111827" },
  sectionHint: { fontSize: 12, color: "#6b7280", marginBottom: 8, lineHeight: 18 },

  infoRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    marginTop: 2,
  },
  infoRight: { flex: 1, alignItems: "flex-end" },
  infoLabel: { fontSize: 11, color: "#9ca3af", fontWeight: "700" },
  infoValue: { fontSize: 13, color: "#111827", fontWeight: "700", marginTop: 2 },

  languageRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
  },
  languageBtn: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
  },
  languageBtnActive: { borderColor: ORANGE, backgroundColor: "#FFF7ED" },
  languageBtnText: { fontSize: 13, color: "#4b5563", fontWeight: "700" },
  languageBtnTextActive: { color: ORANGE },

  actionRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    marginTop: 4,
  },
  actionRight: { flex: 1, alignItems: "flex-end" },
  actionTitle: { fontSize: 13, fontWeight: "800", color: "#111827" },
  actionSubtitle: { fontSize: 11, color: "#6b7280", marginTop: 2, lineHeight: 17 },

  phonePill: {
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(17,24,39,0.06)",
    alignSelf: "flex-start",
  },
  phoneText: { fontSize: 12, fontWeight: "800", color: "#111827" },

  settingsItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    marginTop: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  settingsItemText: { fontSize: 14, fontWeight: "700", color: "#111827" },

  logoutRow: {
    marginTop: 10,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
  },
  logoutText: { fontSize: 13, fontWeight: "900", color: "#b91c1c" },
});

export {};

