// app/profile.tsx

import React, { useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  StatusBar,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useI18n, useT } from "@/i18n/I18nProvider";

const ORANGE = "#f57c00";

export default function ProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const rowDir = useMemo(
    () => ({ flexDirection: isRTL ? "row-reverse" : "row" } as const),
    [isRTL]
  );

  const textAlign = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      }) as const,
    [isRTL]
  );

  useEffect(() => {
    if (!user) {
      router.replace("/auth/login" as any);
    }
  }, [user, router]);

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ORANGE} />
        <Text style={styles.loadingText}>{t("profile.loading.redirect")}</Text>
      </View>
    );
  }

  // ✅ رجوع للـ index
  const goBackHome = () => router.replace("/" as any);

  // ✅ يفتح صفحة تسجيل الخروج
  const goToLogout = () => router.push("/logout" as any);

  const userName: string =
    (user.name as string) ||
    (user.fullName as string) ||
    (user.username as string) ||
    t("profile.user.fallbackName");

  const firstChar = userName.trim().charAt(0) || "•";

  const avatarUri: string | undefined =
    (user as any)?.avatar ||
    (user as any)?.photoURL ||
    (user as any)?.image ||
    (user as any)?.profileImage ||
    undefined;

  const isCompany = user.role === "company";

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        animated
        translucent={Platform.OS === "android"}
        backgroundColor="transparent"
      />

      <LinearGradient
        colors={["#ff9800", "#fb8c00", ORANGE]}
        style={styles.headerGradient}
      >
        <SafeAreaView edges={["top"]}>
          <View style={[styles.headerRow, rowDir]}>
            {/* ✅ زر الرجوع إلى صفحة index */}
            <TouchableOpacity
              onPress={goBackHome}
              style={styles.headerIconBtn}
              activeOpacity={0.8}
            >
              <Feather
                name="arrow-left"
                size={20}
                color="#fff"
                style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
              />
            </TouchableOpacity>

            <Text style={[styles.headerTitle, textAlign]}>
              {t("profile.header.title")}
            </Text>

            {/* ✅ زر الإعدادات (بقي كما هو) */}
            <TouchableOpacity
              onPress={() => router.push("/settings" as any)}
              style={styles.headerIconBtn}
              activeOpacity={0.8}
            >
              <Feather name="settings" size={20} color="#fff" />
            </TouchableOpacity>
          </View>

          <View style={styles.profileCard}>
            <View style={styles.avatarContainer}>
              <View style={styles.avatar}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
                ) : (
                  <>
                    <Feather name="user" size={40} color="#1a237e" />
                    <Text style={styles.avatarInitial}>{firstChar}</Text>
                  </>
                )}
              </View>
            </View>

            <Text style={styles.userName}>{userName}</Text>
            <Text style={styles.userEmail}>{user.email}</Text>

            <View style={[styles.userBadges, rowDir]}>
              <View style={[styles.badge, rowDir]}>
                <Feather
                  name={isCompany ? "briefcase" : "user"}
                  size={16}
                  color="#ffffff"
                />
                <Text style={styles.badgeText}>
                  {isCompany
                    ? t("profile.badges.company")
                    : t("profile.badges.jobseeker")}
                </Text>
              </View>

              {!!(user as any).twoFactorEnabled && (
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: "rgba(76, 175, 80, 0.25)" },
                    rowDir,
                  ]}
                >
                  <Feather name="check-circle" size={16} color="#ffffff" />
                  <Text style={[styles.badgeText, { color: "#ffffff" }]}>
                    {t("profile.badges.secured")}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!isCompany && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, textAlign]}>
              {t("profile.applications.title")}
            </Text>

            <TouchableOpacity
              style={[styles.myAdsBigButton, rowDir]}
              activeOpacity={0.9}
              onPress={() => router.push("/my-ads" as any)}
            >
              <Feather name="file-text" size={18} color={ORANGE} />
              <Text style={[styles.myAdsBigButtonText, textAlign]}>
                {t("profile.applications.viewMyAds")}
              </Text>
              <Feather
                name="chevron-right"
                size={20}
                color={ORANGE}
                style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.myAdsBigButton, rowDir]}
              activeOpacity={0.9}
              onPress={() => router.push("/services/my-services" as any)}
            >
              <Feather name="tool" size={18} color={ORANGE} />
              <Text style={[styles.myAdsBigButtonText, textAlign]}>
                {isRTL ? "خدماتي" : "My Services"}
              </Text>
              <Feather
                name="chevron-right"
                size={20}
                color={ORANGE}
                style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.myAdsBigButton, rowDir]}
              activeOpacity={0.9}
              onPress={() => router.push("/commercial/my-ads" as any)}
            >
              <Feather name="image" size={18} color={ORANGE} />
              <Text style={[styles.myAdsBigButtonText, textAlign]}>
                {isRTL ? "إعلاناتي التجارية" : "My Commercial Ads"}
              </Text>
              <Feather
                name="chevron-right"
                size={20}
                color={ORANGE}
                style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
              />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, textAlign]}>
            {t("profile.accountInfo.title")}
          </Text>

          <View style={styles.infoCard}>
            <View style={[styles.infoRow, rowDir]}>
              <Feather name="mail" size={20} color="#666" />
              <View style={styles.infoContent}>
                <Text style={[styles.infoLabel, textAlign]}>
                  {t("profile.accountInfo.emailLabel")}
                </Text>
                <Text style={[styles.infoValue, textAlign]}>{user.email}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <View style={[styles.infoRow, rowDir]}>
              <Feather name={isCompany ? "briefcase" : "user"} size={20} color="#666" />
              <View style={styles.infoContent}>
                <Text style={[styles.infoLabel, textAlign]}>
                  {t("profile.accountInfo.typeLabel")}
                </Text>
                <Text style={[styles.infoValue, textAlign]}>
                  {isCompany
                    ? t("profile.badges.company")
                    : t("profile.badges.jobseeker")}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={{ marginTop: 10, alignItems: isRTL ? "flex-end" : "flex-start" }}>
            <TouchableOpacity
              onPress={() => router.push("/terms-and-rules" as any)}
              activeOpacity={0.8}
            >
              <Text
                style={{
                  fontSize: 12,
                  ...textAlign,
                  color: ORANGE,
                  textDecorationLine: "underline",
                }}
              >
                {t("profile.links.terms")}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => router.push("/edit" as any)}
            style={{
              marginTop: 16,
              alignSelf: "center",
              paddingHorizontal: 20,
              paddingVertical: 10,
              borderRadius: 999,
              backgroundColor: ORANGE,
            }}
            activeOpacity={0.9}
          >
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>
              {t("profile.actions.editProfile")}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={goToLogout}
            activeOpacity={0.9}
          >
            <LinearGradient colors={[ORANGE, "#ff9800"]} style={[styles.logoutButtonGradient, rowDir]}>
              <Feather name="log-out" size={20} color="#fff" />
              <Text style={styles.logoutButtonText}>
                {t("profile.actions.logout")}
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          {/* ✅ حذف الحساب */}
          <TouchableOpacity
            style={styles.deleteAccountButton}
            onPress={() => router.push("/auth/delete-account" as any)}
            activeOpacity={0.9}
          >
            <View style={[styles.deleteAccountInner, rowDir]}>
              <Feather name="trash-2" size={18} color="#dc2626" />
              <Text style={styles.deleteAccountText}>
                {isRTL ? "حذف الحساب نهائياً" : "Delete Account Permanently"}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },

  headerGradient: { paddingBottom: 24 },
  headerRow: {
    paddingHorizontal: 20,
    paddingTop: 10,
    marginBottom: 16,
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { fontSize: 26, fontWeight: "800", color: "#fff" },

  // ✅ زر موحّد للهيدر (رجوع + إعدادات)
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },

  profileCard: { alignItems: "center", paddingHorizontal: 20 },
  avatarContainer: { marginBottom: 12 },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: "#ffd700",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 6,
    position: "relative",
  },
  avatarImage: { width: "100%", height: "100%", borderRadius: 48 },
  avatarInitial: {
    position: "absolute",
    bottom: 4,
    right: 8,
    fontSize: 14,
    fontWeight: "800",
    color: "#1a237e",
  },

  userName: {
    fontSize: 22,
    fontWeight: "800",
    color: "#fff",
    marginBottom: 4,
    textAlign: "center",
  },
  userEmail: {
    fontSize: 14,
    color: "rgba(255,255,255,0.9)",
    marginBottom: 10,
    textAlign: "center",
  },

  userBadges: { gap: 8, marginBottom: 6 },
  badge: {
    alignItems: "center",
    backgroundColor: "rgba(245,124,0,0.9)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 6,
  },
  badgeText: { fontSize: 12, fontWeight: "700", color: "#ffffff" },

  content: { flex: 1 },
  scrollContent: { paddingTop: 16, paddingBottom: 0 },

  section: { paddingHorizontal: 20, marginBottom: 24 },
  sectionTitle: { fontSize: 20, fontWeight: "800", color: "#1a237e" },

  myAdsBigButton: {
    marginTop: 12,
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "rgba(245,124,0,0.35)",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  myAdsBigButtonText: { flex: 1, fontSize: 14, fontWeight: "900", color: ORANGE },

  infoCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
    marginTop: 10,
  },
  infoRow: { alignItems: "center", gap: 12 },
  infoContent: { flex: 1 },
  infoLabel: { fontSize: 12, color: "#9ca3af", marginBottom: 2 },
  infoValue: { fontSize: 14, color: "#111827", fontWeight: "700" },
  divider: { height: 1, backgroundColor: "#f3f4f6", marginVertical: 14 },

  logoutButton: {
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
    marginTop: 16,
  },
  logoutButtonGradient: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
    gap: 8,
  },
  logoutButtonText: { fontSize: 15, fontWeight: "800", color: "#fff" },

  deleteAccountButton: {
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#dc2626",
    backgroundColor: "#fef2f2",
    overflow: "hidden",
  },
  deleteAccountInner: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 13,
    gap: 8,
  },
  deleteAccountText: { fontSize: 14, fontWeight: "800", color: "#dc2626" },

  bottomSpace: { height: 20 },

  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f5f5",
  },
  loadingText: { marginTop: 10, fontSize: 14, color: "#4b5563" },
});

export {};

