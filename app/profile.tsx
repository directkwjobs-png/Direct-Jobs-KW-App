// app/profile.tsx

import React, { useEffect, useState, useCallback, useMemo } from "react";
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
  Alert,
  Linking,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useI18n, getLocalizedProfessionName } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";
import { ENABLE_SERVICES_MARKETPLACE } from "@/src/constants/featureFlags";

const ORANGE = "#fd8d08";
const LIGHT_ORANGE = "#fff4e6";
const CREAM_BG = "#fff9f2";

const CONTACT_NUMBERS = ["+965 55587660", "+965 55587990"] as const;

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { t, lang, dir } = useI18n();

  const isRTL = dir === "rtl";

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

  // States for counts
  const [appCount, setAppCount] = useState(0);
  const [chatCount, setChatCount] = useState(0);
  const [professionLabel, setProfessionLabel] = useState("");
  const [applicationPhoto, setApplicationPhoto] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  // Redirect if not authenticated
  useEffect(() => {
    if (!user) {
      router.replace("/auth/login" as any);
    }
  }, [user, router]);

  // Load stats & photo dynamically
  const loadProfileData = useCallback(async () => {
    if (!user?.id) return;
    try {
      // 1) Fetch applications count
      const { count: countApps, error: errApps } = await supabase
        .from("app_applications")
        .select("id", { count: "exact", head: true })
        .eq("applicant_user_id", user.id);

      if (!errApps && countApps !== null) {
        setAppCount(countApps);
      }

      // 2) Fetch chats count
      let chatQuery = supabase.from("app_chat_rooms").select("id", { count: "exact", head: true });
      if (user.role === "job_seeker") {
        chatQuery = chatQuery.eq("applicant_user_id", user.id);
      }
      const { count: countChats, error: errChats } = await chatQuery;

      if (!errChats && countChats !== null) {
        setChatCount(countChats);
      }

      // 3) Fetch profession from last application/ad
      const { data: lastAd, error: errAd } = await supabase
        .from("app_applications")
        .select("id, profession:app_professions(id,name_key,profession_code,name_ar,name_en,name_hi,name_ur,name_bn,name_tl,name_in,name_ml,name_te,name_ta)")
        .eq("applicant_user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!errAd && lastAd) {
        const prof = (lastAd as any)?.profession;
        const loc = getLocalizedProfessionName(prof, lang);
        if (loc) {
          setProfessionLabel(loc);
        } else if (prof?.name_key) {
          setProfessionLabel(t(prof.name_key));
        }
      }

      // 4) Fetch the applicant's uploaded photo from their application attachments
      const { data: userApps } = await supabase
        .from("app_applications")
        .select("id")
        .eq("applicant_user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5);

      if (userApps && userApps.length > 0) {
        const appIds = userApps.map((a: any) => a.id);
        const { data: attachData } = await supabase
          .from("app_application_attachments")
          .select("application_id, storage_bucket, storage_path, kind, created_at")
          .in("application_id", appIds)
          .order("created_at", { ascending: false });

        if (Array.isArray(attachData) && attachData.length > 0) {
          const photoRow =
            attachData.find((a: any) => a.kind === "photo") ||
            attachData.find((a: any) => a.kind === "ai_avatar") ||
            attachData.find(
              (a: any) =>
                (a.kind || "").toLowerCase().includes("photo") ||
                (a.storage_path || "").toLowerCase().includes("/photo/")
            );

          if (photoRow?.storage_bucket && photoRow?.storage_path) {
            const { data: signed } = await supabase.storage
              .from(photoRow.storage_bucket)
              .createSignedUrl(photoRow.storage_path, 86400 * 7);

            const resolvedUrl =
              signed?.signedUrl ||
              supabase.storage.from(photoRow.storage_bucket).getPublicUrl(photoRow.storage_path).data?.publicUrl;

            if (resolvedUrl) {
              setApplicationPhoto(resolvedUrl);
            }
          }
        }
      }
    } catch (e) {
      console.log("[Profile] error loading stats:", e);
    } finally {
      setLoadingData(false);
    }
  }, [user?.id, user?.role, t, lang]);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  useFocusEffect(
    useCallback(() => {
      loadProfileData();
    }, [loadProfileData])
  );

  /** ===================== CALL SUPPORT ===================== */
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

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ORANGE} />
        <Text style={styles.loadingText}>{t("profile.loading.redirect")}</Text>
      </View>
    );
  }

  const userName =
    (user.fullName as string) ||
    (user.name as string) ||
    (user.username as string) ||
    t("profile.user.fallbackName");

  const firstChar = userName.trim().charAt(0) || "•";

  const avatarUri: string | undefined =
    applicationPhoto ||
    (user as any)?.avatar ||
    (user as any)?.photoURL ||
    (user as any)?.image ||
    (user as any)?.profileImage ||
    undefined;

  const isCompany = user.role === "company";
  const isAdvertiser = user.role === "advertiser";

  // Calculate dynamic completion score
  let completionScore = 20; // Starts at 20% for registered account details
  let tipText = "";

  if (user.fullName || user.name) completionScore += 20;
  if (user.phone) completionScore += 20;

  if (avatarUri) {
    completionScore += 20;
  } else {
    tipText = t("profile.progress.addAvatar");
  }

  if (appCount > 0) {
    completionScore += 20;
  } else if (!tipText) {
    tipText = t("profile.progress.addResume");
  }

  if (!user.phone && !tipText) {
    tipText = t("profile.progress.addPhone");
  }

  if (!tipText) {
    tipText = t("profile.progress.complete");
  }

  // Display label for profession
  const professionText =
    professionLabel ||
    (isCompany ? t("profile.badges.company") : isAdvertiser ? (isRTL ? "مُعلن" : "Advertiser") : t("profile.badges.jobseeker"));

  /** ===================== LOGOUT ===================== */
  const handleLogout = () => {
    Alert.alert(
      t("profile.logout.title") || "Logout",
      t("profile.logout.message") || "Are you sure you want to logout?",
      [
        { text: t("profile.logout.cancel") || "Cancel", style: "cancel" },
        {
          text: t("profile.logout.confirm") || "Logout",
          style: "destructive",
          onPress: () => {
            router.replace("/auth/login" as any);
            logout().catch(() => {});
          },
        },
      ]
    );
  };

  /** ===================== MENU CLICKS ===================== */
  const handleMenuPress = (key: string, route: string | null) => {
    if (key === "support") {
      openContactUs();
    } else if (route) {
      router.push(route as any);
    }
  };

  const menuItems = [
    { key: "editProfile", label: t("profile.menu.editProfile"), icon: "user", route: "/edit" },
    { key: "support", label: t("profile.menu.support"), icon: "headphones", route: null },
    { key: "myAds", label: t("profile.menu.myAds"), icon: "briefcase", route: "/my-ads" },
    ...(ENABLE_SERVICES_MARKETPLACE
      ? [{ key: "myServices", label: t("profile.menu.myServices"), icon: "briefcase", route: "/services/my-services" }]
      : []),
    { key: "myCommercialAds", label: t("profile.menu.myCommercialAds"), icon: "briefcase", route: "/commercial/my-ads" },
    { key: "notifications", label: t("profile.menu.notifications"), icon: "bell", route: "/notifications" },
    { key: "settings", label: t("profile.menu.settings"), icon: "settings", route: "/settings" },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      {/* Header */}
      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            onPress={() => router.push("/settings" as any)}
            style={[
              styles.headerIconCircle,
              isRTL ? { left: 16 } : { right: 16 }
            ]}
            activeOpacity={0.8}
          >
            <Feather name="settings" size={20} color="#111827" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>{t("profile.header.title")}</Text>

          <TouchableOpacity
            onPress={() => router.replace("/" as any)}
            style={[
              styles.headerIconCircle,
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
        </View>
      </SafeAreaView>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* User Card Row */}
        <View style={[styles.userRow, dirRow]}>
          {/* Avatar with orange border */}
          <View style={styles.avatarContainer}>
            <View style={styles.avatarBorder}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarInitial}>{firstChar}</Text>
                </View>
              )}
            </View>
          </View>

          {/* User details */}
          <View style={[styles.userDetails, dirAlign]}>
            <Text style={styles.userName}>{userName}</Text>
            <Text style={styles.userProfession}>{professionText}</Text>
          </View>
        </View>


        {/* Statistics Block */}
        <View style={[styles.statsRow, dirRow]}>
          <View style={styles.statsCard}>
            <Text style={styles.statsValue}>{appCount}</Text>
            <Text style={styles.statsLabel}>{t("profile.stats.applications")}</Text>
          </View>
        </View>

        {/* Action Menu List */}
        <View style={styles.menuCard}>
          {menuItems.map((item, index) => (
            <View key={item.key}>
              <TouchableOpacity
                style={[styles.menuRow, dirRow]}
                activeOpacity={0.7}
                onPress={() => handleMenuPress(item.key, item.route)}
              >
                <View style={styles.iconCircle}>
                  <Feather name={item.icon as any} size={18} color={ORANGE} />
                </View>
                <View style={[styles.menuTextContainer, dirAlign]}>
                  <Text style={styles.menuLabel}>{item.label}</Text>
                </View>
                <Feather
                  name={isRTL ? "chevron-left" : "chevron-right"}
                  size={18}
                  color="#9CA3AF"
                  style={styles.chevronIcon}
                />
              </TouchableOpacity>
              {index < menuItems.length - 1 && <View style={styles.divider} />}
            </View>
          ))}
        </View>

        {/* Permanent Delete Account */}
        <TouchableOpacity
          style={[styles.deleteButton, dirRow]}
          activeOpacity={0.8}
          onPress={() => router.push("/auth/delete-account" as any)}
        >
          <Feather
            name="trash-2"
            size={16}
            color="#DB162B"
            style={{
              marginLeft: isRTL ? 6 : 0,
              marginRight: isRTL ? 0 : 6,
            }}
          />
          <Text style={styles.deleteText}>
            {isRTL ? "حذف الحساب نهائياً" : "Delete Account Permanently"}
          </Text>
        </TouchableOpacity>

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
          <Text style={[styles.logoutText, lang === "ar" && { fontSize: 11.25 }]}>{t("profile.actions.logout")}</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

/** ===================== Styles ===================== */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F9FAFB",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: "#6F747A",
    fontFamily: "Cairo-Regular",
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
  headerIconCircle: {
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
    paddingTop: 24,
    paddingBottom: 32,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginBottom: 20,
    gap: 16,
  },
  avatarContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  avatarBorder: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3.5,
    borderColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 45,
  },
  avatarFallback: {
    width: "100%",
    height: "100%",
    borderRadius: 45,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    fontSize: 28,
    fontFamily: "Cairo-Bold",
    color: "#4B5563",
  },
  userDetails: {
    flex: 1,
    justifyContent: "center",
  },
  userName: {
    fontSize: 18,
    fontFamily: "Cairo-Bold",
    color: "#111827",
  },
  userProfession: {
    fontSize: 13,
    fontFamily: "Cairo-Regular",
    color: "#6F747A",
    marginTop: 2,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
    gap: 4,
  },
  userLocation: {
    fontSize: 12,
    fontFamily: "Cairo-Regular",
    color: "#6F747A",
  },
  progressContainer: {
    marginBottom: 24,
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "#F3F4F6",
    overflow: "hidden",
    marginBottom: 8,
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 4,
    backgroundColor: ORANGE,
  },
  progressText: {
    fontSize: 12,
    fontFamily: "Cairo-Regular",
    color: "#6F747A",
    lineHeight: 18,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
    gap: 12,
  },
  statsCard: {
    flex: 1,
    backgroundColor: CREAM_BG,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#FFEEDD",
  },
  statsValue: {
    fontSize: 18,
    fontFamily: "Cairo-Bold",
    color: ORANGE,
  },
  statsLabel: {
    fontSize: 12,
    fontFamily: "Cairo-Regular",
    color: "#111827",
    marginTop: 4,
  },
  menuCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOpacity: 0.02,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  menuRow: {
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
  menuTextContainer: {
    flex: 1,
    paddingHorizontal: 12,
    justifyContent: "center",
  },
  menuLabel: {
    fontSize: 14,
    fontFamily: "Cairo-Bold",
    color: "#111827",
  },
  chevronIcon: {
    alignSelf: "center",
  },
  divider: {
    height: 1,
    backgroundColor: "#F3F4F6",
  },
  deleteButton: {
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#FEE2E2",
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: "#FFF5F5",
  },
  deleteText: {
    fontSize: 13,
    fontFamily: "Cairo-Bold",
    color: "#DB162B",
  },
  logoutButton: {
    backgroundColor: "#FEE8EA",
    borderRadius: 24,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  logoutText: {
    fontSize: 15,
    fontFamily: "Cairo-Bold",
    color: "#DB162B",
  },
});


