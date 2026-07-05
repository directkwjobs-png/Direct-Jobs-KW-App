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
  Switch,
  StatusBar,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useWalkthrough } from "@/contexts/WalkthroughContext";
import { UserRole } from "@/constants/types";
import { useI18n } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";

const ORANGE = "#fd8d08";
const LIGHT_ORANGE = "#fff4e6";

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

  /** ===================== TOGGLE SETTING ===================== */
  const toggleSetting = useCallback(
    (key: string, defaultValue: boolean) => {
      const currentValue = generalSettings[key] ?? defaultValue;
      const nextSettings = { ...generalSettings, [key]: !currentValue };
      saveSettings(nextSettings);
    },
    [generalSettings, saveSettings]
  );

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

  /** ===================== LANGUAGE SELECT ===================== */
  const changeLanguageAlert = useCallback(() => {
    Alert.alert(
      t("settings.language") || "Language",
      t("settings.language_hint") || "Choose language",
      [
        {
          text: t("settings.arabic") || "Arabic",
          onPress: () => void setLanguage("ar"),
        },
        {
          text: t("settings.english") || "English",
          onPress: () => void setLanguage("en"),
        },
        {
          text: t("settings.cancel") || "Cancel",
          style: "cancel",
        },
      ]
    );
  }, [setLanguage, t]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      {/* Header */}
      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[
              styles.headerBackButton,
              isRTL ? { right: 16 } : { left: 16 }
            ]}
            activeOpacity={0.8}
          >
            <Feather
              name={isRTL ? "chevron-right" : "chevron-left"}
              size={22}
              color="#111827"
            />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{t("settings.title")}</Text>
        </View>
      </SafeAreaView>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Account Section */}
        <Text style={[styles.sectionHeaderTitle, dirText]}>{t("settings.account_section")}</Text>
        <View style={styles.sectionCard}>
          {/* Change Password */}
          <TouchableOpacity
            style={[styles.rowContainer, dirRow]}
            activeOpacity={0.7}
            onPress={() => router.push("/auth/change-password" as any)}
          >
            <View style={styles.iconCircle}>
              <Feather name="lock" size={18} color={ORANGE} />
            </View>
            <View style={[styles.rowContent, dirAlign]}>
              <Text style={styles.rowTitle}>{t("settings.password_security")}</Text>
              <Text style={styles.rowSubtitle}>{t("settings.password_security")}</Text>
            </View>
            <Feather
              name={isRTL ? "chevron-left" : "chevron-right"}
              size={18}
              color="#9CA3AF"
              style={styles.chevronIcon}
            />
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* Email */}
          <TouchableOpacity
            style={[styles.rowContainer, dirRow]}
            activeOpacity={0.7}
            onPress={() => router.push("/edit" as any)}
          >
            <View style={styles.iconCircle}>
              <Feather name="mail" size={18} color={ORANGE} />
            </View>
            <View style={[styles.rowContent, dirAlign]}>
              <Text style={styles.rowTitle}>{t("settings.email")}</Text>
              <Text style={styles.rowSubtitle}>{(user as any)?.email || "—"}</Text>
            </View>
            <Feather
              name={isRTL ? "chevron-left" : "chevron-right"}
              size={18}
              color="#9CA3AF"
              style={styles.chevronIcon}
            />
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* Mobile Number */}
          <TouchableOpacity
            style={[styles.rowContainer, dirRow]}
            activeOpacity={0.7}
            onPress={() => router.push("/edit" as any)}
          >
            <View style={styles.iconCircle}>
              <Feather name="phone" size={18} color={ORANGE} />
            </View>
            <View style={[styles.rowContent, dirAlign]}>
              <Text style={styles.rowTitle}>{t("settings.phone")}</Text>
              <Text style={styles.rowSubtitle}>{(user as any)?.phone || "+965 5X XXX XXXX"}</Text>
            </View>
            <Feather
              name={isRTL ? "chevron-left" : "chevron-right"}
              size={18}
              color="#9CA3AF"
              style={styles.chevronIcon}
            />
          </TouchableOpacity>
        </View>

        {/* Notifications Section */}
        <Text style={[styles.sectionHeaderTitle, dirText]}>{t("settings.notifications_section")}</Text>
        <View style={styles.sectionCard}>
          {/* Job Notifications */}
          <View style={[styles.rowContainer, dirRow]}>
            <View style={styles.iconCircle}>
              <Feather name="bell" size={18} color={ORANGE} />
            </View>
            <View style={[styles.rowContent, dirAlign, { justifyContent: "center" }]}>
              <Text style={styles.rowTitle}>{t("settings.job_notifications")}</Text>
            </View>
            <Switch
              value={generalSettings.job_notifications ?? true}
              onValueChange={() => toggleSetting("job_notifications", true)}
              trackColor={{ false: "#E5E7EB", true: ORANGE }}
              thumbColor="#FFFFFF"
              ios_backgroundColor="#E5E7EB"
            />
          </View>

          <View style={styles.divider} />

          {/* Message Notifications */}
          <View style={[styles.rowContainer, dirRow]}>
            <View style={styles.iconCircle}>
              <Feather name="message-circle" size={18} color={ORANGE} />
            </View>
            <View style={[styles.rowContent, dirAlign, { justifyContent: "center" }]}>
              <Text style={styles.rowTitle}>{t("settings.message_notifications")}</Text>
            </View>
            <Switch
              value={generalSettings.message_notifications ?? true}
              onValueChange={() => toggleSetting("message_notifications", true)}
              trackColor={{ false: "#E5E7EB", true: ORANGE }}
              thumbColor="#FFFFFF"
              ios_backgroundColor="#E5E7EB"
            />
          </View>

          <View style={styles.divider} />

          {/* Application Updates */}
          <View style={[styles.rowContainer, dirRow]}>
            <View style={styles.iconCircle}>
              <Feather name="file-text" size={18} color={ORANGE} />
            </View>
            <View style={[styles.rowContent, dirAlign, { justifyContent: "center" }]}>
              <Text style={styles.rowTitle}>{t("settings.order_updates")}</Text>
            </View>
            <Switch
              value={generalSettings.order_updates ?? false}
              onValueChange={() => toggleSetting("order_updates", false)}
              trackColor={{ false: "#E5E7EB", true: ORANGE }}
              thumbColor="#FFFFFF"
              ios_backgroundColor="#E5E7EB"
            />
          </View>
        </View>

        {/* Application Section */}
        <Text style={[styles.sectionHeaderTitle, dirText]}>{t("settings.app_section")}</Text>
        <View style={styles.sectionCard}>
          {/* Night Mode */}
          <View style={[styles.rowContainer, dirRow]}>
            <View style={styles.iconCircle}>
              <Feather name="moon" size={18} color={ORANGE} />
            </View>
            <View style={[styles.rowContent, dirAlign, { justifyContent: "center" }]}>
              <Text style={styles.rowTitle}>{t("settings.dark_mode")}</Text>
            </View>
            <Switch
              value={generalSettings.dark_mode ?? false}
              onValueChange={() => toggleSetting("dark_mode", false)}
              trackColor={{ false: "#E5E7EB", true: ORANGE }}
              thumbColor="#FFFFFF"
              ios_backgroundColor="#E5E7EB"
            />
          </View>

          <View style={styles.divider} />

          {/* Language */}
          <TouchableOpacity
            style={[styles.rowContainer, dirRow]}
            activeOpacity={0.7}
            onPress={changeLanguageAlert}
          >
            <View style={styles.iconCircle}>
              <Feather name="globe" size={18} color={ORANGE} />
            </View>
            <View style={[styles.rowContent, dirAlign]}>
              <Text style={styles.rowTitle}>{t("settings.language")}</Text>
              <Text style={styles.rowSubtitle}>{lang === "ar" ? "العربية" : "English"}</Text>
            </View>
            <Feather
              name={isRTL ? "chevron-left" : "chevron-right"}
              size={18}
              color="#9CA3AF"
              style={styles.chevronIcon}
            />
          </TouchableOpacity>
        </View>

        {/* Support & Tour Section */}
        <Text style={[styles.sectionHeaderTitle, dirText]}>{t("settings.support_section")}</Text>
        <View style={styles.sectionCard}>
          {/* Contact Us */}
          <TouchableOpacity
            style={[styles.rowContainer, dirRow]}
            activeOpacity={0.7}
            onPress={openContactUs}
          >
            <View style={styles.iconCircle}>
              <Feather name="phone" size={18} color={ORANGE} />
            </View>
            <View style={[styles.rowContent, dirAlign]}>
              <Text style={styles.rowTitle}>{t("settings.contact_us")}</Text>
              <Text style={styles.rowSubtitle}>{t("settings.contact_desc")}</Text>
            </View>
            <Feather
              name={isRTL ? "chevron-left" : "chevron-right"}
              size={18}
              color="#9CA3AF"
              style={styles.chevronIcon}
            />
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* App Tour */}
          <TouchableOpacity
            style={[styles.rowContainer, dirRow]}
            activeOpacity={0.7}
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
            <View style={styles.iconCircle}>
              <Feather name="compass" size={18} color={ORANGE} />
            </View>
            <View style={[styles.rowContent, dirAlign]}>
              <Text style={styles.rowTitle}>{t("settings.replay_walkthrough")}</Text>
              <Text style={styles.rowSubtitle}>{t("settings.replay_walkthrough_desc")}</Text>
            </View>
            <Feather
              name={isRTL ? "chevron-left" : "chevron-right"}
              size={18}
              color="#9CA3AF"
              style={styles.chevronIcon}
            />
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          style={[styles.logoutButton, dirRow]}
          activeOpacity={0.8}
          onPress={handleLogout}
        >
          <Feather
            name="log-out"
            size={18}
            color="#DB162B"
            style={{
              transform: [{ scaleX: isRTL ? -1 : 1 }]
            }}
          />
          <Text style={[styles.logoutText, lang === "ar" && { fontSize: 11.25 }]}>{t("settings.logout")}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

/** ===================== Styles ===================== */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
  },
  headerContainer: {
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    shadowColor: "#000",
    shadowOpacity: 0.02,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    zIndex: 10,
  },
  headerContent: {
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    backgroundColor: "#ffffff",
  },
  headerBackButton: {
    position: "absolute",
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Cairo-Bold",
    color: "#111827",
    textAlign: "center",
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },
  sectionHeaderTitle: {
    fontSize: 14,
    fontFamily: "Cairo-Bold",
    color: "#6F747A",
    marginBottom: 8,
    marginTop: 10,
    paddingHorizontal: 4,
  },
  sectionCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOpacity: 0.02,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
    overflow: "hidden",
  },
  rowContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: LIGHT_ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },
  rowContent: {
    flex: 1,
    paddingHorizontal: 12,
  },
  rowTitle: {
    fontSize: 14,
    fontFamily: "Cairo-Bold",
    color: "#111827",
  },
  rowSubtitle: {
    fontSize: 12,
    fontFamily: "Cairo-Regular",
    color: "#6F747A",
    marginTop: 2,
  },
  chevronIcon: {
    alignSelf: "center",
  },
  divider: {
    height: 1,
    backgroundColor: "#F3F4F6",
  },
  logoutButton: {
    backgroundColor: "#FEE8EA",
    borderRadius: 24,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    marginBottom: 8,
    gap: 8,
  },
  logoutText: {
    fontSize: 15,
    fontFamily: "Cairo-Bold",
    color: "#DB162B",
  },
});


