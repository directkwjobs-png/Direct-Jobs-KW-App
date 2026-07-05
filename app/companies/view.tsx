// app/companies/view.tsx

import React, { useCallback, useMemo, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Platform,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";
import { useT, useI18n } from "@/i18n/I18nProvider";
import { useBannersQuery } from "@/src/lib/banners";
import ImageBannerCarousel from "@/src/components/ImageBannerCarousel";
import WalkthroughStep from "@/src/components/WalkthroughStep";

// ─── Design Tokens (Replicated from Home Page) ──────────────────────────────
const ORANGE          = "#E47F07";

// Backgrounds & Surfaces
const BG_PAGE         = "#F8F9FA";
const BG_CARD         = "#FFFFFF";

// Tinted Icon Bubbles (Light pastel fills per category)
const BUBBLE_ORANGE   = "#FFF4E6";   // Local jobs & services
const BUBBLE_ROSE     = "#FFF0F5";   // International jobs
const BUBBLE_AMBER    = "#FEF3E2";   // Part-time jobs

// Icon Colors
const ICON_ORANGE     = "#E47F07";
const ICON_ROSE       = "#BE185D";
const ICON_AMBER      = "#B45309";

// Borders & Shadows
const BORDER_CARD     = "#F1F1F2";

// Typography Colors
const TEXT_DARK       = "#27292B";
const TEXT_MUTED      = "#6B6B6B";
const TEXT_H1         = "#1D1D1D";

// Header Gradient Colors
const GRAD_HEADER_T   = "#FF9C27";
const GRAD_HEADER_B   = "#FFEDC7";

// ─── Circular Icon Bubble ──────────────────────────────────────────────────────
function IconBubble({
  children,
  bgColor,
  size = 52,
}: {
  children: React.ReactNode;
  bgColor: string;
  size?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bgColor,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {children}
    </View>
  );
}

// ─── Arrow Chip ───────────────────────────────────────────────────────────────
function ArrowChip({ isRTL, color = ORANGE, bgColor = BUBBLE_ORANGE }: { isRTL: boolean; color?: string; bgColor?: string }) {
  return (
    <View style={[styles.arrowChip, { backgroundColor: bgColor }]}>
      <Feather
        name={isRTL ? "chevron-left" : "chevron-right"}
        size={18}
        color={color}
      />
    </View>
  );
}

function useSinglePress(delay = 650) {
  const locked = useRef(false);
  return useCallback(
    (fn: () => void) => {
      if (locked.current) return;
      locked.current = true;
      try {
        fn();
      } finally {
        setTimeout(() => (locked.current = false), delay);
      }
    },
    [delay]
  );
}

export default function CompaniesViewScreen() {
  const router = useRouter();
  const singlePress = useSinglePress();
  const t = useT();
  const { dir, lang, setLanguage } = useI18n();
  const isRTL = dir === "rtl";
  const isArabic = lang === "ar";
  const insets = useSafeAreaInsets();

  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { unreadCount } = useNotifications();

  const { data: banners = [] } = useBannersQuery("companies");

  const toggleLang = useCallback((newLang: "ar" | "en") => {
    setLanguage(newLang);
  }, [setLanguage]);

  const dirStyles = useMemo(() => {
    return {
      row: { flexDirection: isRTL ? "row-reverse" : "row" } as const,
      rowReverse: { flexDirection: isRTL ? "row" : "row-reverse" } as const,
      textAlign: { textAlign: isRTL ? "right" : "left" } as const,
      alignEnd: { alignItems: isRTL ? "flex-end" : "flex-start" } as const,
      iconMargin: isRTL
        ? ({ marginRight: 14 } as const)
        : ({ marginLeft: 14 } as const),
    };
  }, [isRTL]);

  const F = useMemo(
    () => ({
      black: { fontFamily: isArabic ? "Cairo-Black" : "System" },
      bold: { fontFamily: isArabic ? "Cairo-Bold" : "System" },
      semibold: { fontFamily: isArabic ? "Cairo-SemiBold" : "System" },
      medium: { fontFamily: isArabic ? "Cairo-Medium" : "System" },
      regular: { fontFamily: isArabic ? "Cairo-Regular" : "System" },
    }),
    [isArabic]
  );

  const goBack = useCallback(() => {
    singlePress(() => {
      try {
        if (router.canGoBack()) {
          router.back();
          return;
        }
      } catch {}
      router.replace("/" as any);
    });
  }, [router, singlePress]);

  const goProfile = useCallback(() => {
    singlePress(() => {
      if (authLoading) return;
      if (!isAuthenticated) {
        router.push("/auth/login" as any);
        return;
      }
      router.push("/profile" as any);
    });
  }, [isAuthenticated, authLoading, router, singlePress]);

  // ✅ شاهد إعلانات داخل الكويت
  const goViewInsideKW = useCallback(() => {
    singlePress(() => {
      router.push({ pathname: "/companies/sectors/select", params: { caseType: "inside", viewOnly: "1" } } as any);
    });
  }, [router, singlePress]);

  // ✅ شاهد إعلانات من الخارج
  const goViewOutsideKW = useCallback(() => {
    singlePress(() => {
      router.push({ pathname: "/companies/sectors/select", params: { caseType: "outside", viewOnly: "1" } } as any);
    });
  }, [router, singlePress]);

  // ✅ شاهد الوظائف الإضافية
  const goViewPartTime = useCallback(() => {
    singlePress(() => {
      router.push({ pathname: "/companies/sectors/select", params: { caseType: "extra", viewOnly: "1" } } as any);
    });
  }, [router, singlePress]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" translucent={Platform.OS === "android"} backgroundColor="transparent" />

      {/* ══ HEADER (Copied Home Page Style) ════════════════════════════════════ */}
      <LinearGradient
        colors={[GRAD_HEADER_T, GRAD_HEADER_B]}
        start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}
        style={[styles.headerGrad, { paddingTop: insets.top + 6 }]}
      >
        {/* زر الرجوع + الايقونات واللغة */}
        <View style={[styles.headerRow, { flexDirection: isRTL ? "row-reverse" : "row", justifyContent: "space-between" }]}>
          <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 10 }}>
            {/* Back Button */}
            <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
              <Feather name="arrow-left" size={20} color="#FFFFFF" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
            </TouchableOpacity>

            <WalkthroughStep tutorialKey="nav_profile">
              <TouchableOpacity
                style={styles.profileHeaderBtn}
                onPress={goProfile}
                activeOpacity={0.85}
              >
                <Feather name="user" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </WalkthroughStep>

            <TouchableOpacity
              style={styles.notificationHeaderBtn}
              onPress={() => router.push("/notifications")}
              activeOpacity={0.85}
            >
              <Feather name="bell" size={20} color="#FFFFFF" />
              {unreadCount > 0 && (
                <View style={styles.headerBadge}>
                  <Text style={styles.headerBadgeTxt}>{unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.langPill}>
            {(["ar", "en"] as const).map((l) => (
              <TouchableOpacity
                key={l}
                style={[styles.langBtn, lang === l && styles.langBtnActive]}
                onPress={() => toggleLang(l)}
                activeOpacity={0.85}
              >
                <Text style={[styles.langBtnTxt, F.bold, lang === l && styles.langBtnTxtActive]}>
                  {l === "ar" ? "ع" : "En"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={[styles.headerTexts, dirStyles.alignEnd]}>
          <Text style={[styles.headerTitle, dirStyles.textAlign, F.black]}>
            {t("home.appTitle")}
          </Text>
          <Text style={[styles.headerSub, dirStyles.textAlign, F.semibold]}>
            {t("home.appSubtitle")}
          </Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          {banners.length > 0 && (
            <View style={styles.bannerPlacement}>
              <ImageBannerCarousel banners={banners} aspectRatio={3} />
            </View>
          )}

          <Text style={[styles.sectionTitle, dirStyles.textAlign, F.bold]}>
            {t("home.chooseAccountType")}
          </Text>

          {/* ════════════════════════════════════════════════════════════
              1. VIEW INSIDE KUWAIT ADS (Replicated Home Style)
           ════════════════════════════════════════════════════════════ */}
          <TouchableOpacity
            style={[styles.card, { shadowColor: ICON_ORANGE, shadowOpacity: 0.34, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } }]}
            activeOpacity={0.85}
            onPress={goViewInsideKW}
          >
            <View style={[styles.cardInner, dirStyles.row]}>
              <IconBubble bgColor={BUBBLE_ORANGE} size={52}>
                <Feather name="users" size={24} color={ICON_ORANGE} />
              </IconBubble>
              <View style={[styles.cardTexts, dirStyles.iconMargin]}>
                <Text style={[styles.cardTitle, dirStyles.textAlign, F.bold]}>
                  {t("view.t1")}
                </Text>
                <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                  {t("view.t2")}
                </Text>
              </View>
              <ArrowChip isRTL={isRTL} color={ICON_ORANGE} bgColor={BUBBLE_ORANGE} />
            </View>
            <View style={[styles.cardFooter, dirStyles.rowReverse]}>
              <View style={[styles.badgeSecondary, { borderColor: ICON_ORANGE }]}>
                <Text style={[styles.badgeSecondaryTxt, { color: ICON_ORANGE }, F.bold]}>
                  {isRTL ? "عرض الإعلانات" : "View Ads"}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          {/* ════════════════════════════════════════════════════════════
              2. VIEW OUTSIDE KUWAIT ADS (Replicated Home Style)
           ════════════════════════════════════════════════════════════ */}
          <TouchableOpacity
            style={[styles.card, { shadowColor: ICON_ROSE, shadowOpacity: 0.34, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } }]}
            activeOpacity={0.85}
            onPress={goViewOutsideKW}
          >
            <View style={[styles.cardInner, dirStyles.row]}>
              <IconBubble bgColor={BUBBLE_ROSE} size={52}>
                <Feather name="globe" size={24} color={ICON_ROSE} />
              </IconBubble>
              <View style={[styles.cardTexts, dirStyles.iconMargin]}>
                <Text style={[styles.cardTitle, dirStyles.textAlign, F.bold]}>
                  {t("view.t3")}
                </Text>
                <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                  {t("view.t4")}
                </Text>
              </View>
              <ArrowChip isRTL={isRTL} color={ICON_ROSE} bgColor={BUBBLE_ROSE} />
            </View>
            <View style={[styles.cardFooter, dirStyles.rowReverse]}>
              <View style={[styles.badgeSecondary, { borderColor: ICON_ROSE }]}>
                <Text style={[styles.badgeSecondaryTxt, { color: ICON_ROSE }, F.bold]}>
                  {isRTL ? "عرض من الخارج" : "View Overseas"}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          {/* ════════════════════════════════════════════════════════════
              3. VIEW PART-TIME ADS (Replicated Home Style)
           ════════════════════════════════════════════════════════════ */}
          <TouchableOpacity
            style={[styles.card, { shadowColor: ICON_AMBER, shadowOpacity: 0.34, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } }]}
            activeOpacity={0.85}
            onPress={goViewPartTime}
          >
            <View style={[styles.cardInner, dirStyles.row]}>
              <IconBubble bgColor={BUBBLE_AMBER} size={52}>
                <Feather name="clock" size={24} color={ICON_AMBER} />
              </IconBubble>
              <View style={[styles.cardTexts, dirStyles.iconMargin]}>
                <Text style={[styles.cardTitle, dirStyles.textAlign, F.bold]}>
                  {t("view.t5")}
                </Text>
                <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                  {t("view.t6")}
                </Text>
                {/* Pill Badge */}
                <View style={styles.partBadge}>
                  <Text style={[styles.partBadgeTxt, F.bold]}>{t("home.jobSeeker_partTime_d")}</Text>
                </View>
              </View>
              <ArrowChip isRTL={isRTL} color={ICON_AMBER} bgColor={BUBBLE_AMBER} />
            </View>
            <View style={[styles.cardFooter, dirStyles.rowReverse]}>
              <View style={[styles.badgeSecondary, { borderColor: ICON_AMBER }]}>
                <Text style={[styles.badgeSecondaryTxt, { color: ICON_AMBER }, F.bold]}>
                  {isRTL ? "دوام جزئي" : "Part-Time"}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG_PAGE },

  // ── Header (Copied from Home Page) ─────────────────────────────────────────
  headerGrad: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  headerRow: {
    alignItems: "center",
    marginBottom: 12,
    paddingTop: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  notificationHeaderBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  profileHeaderBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    backgroundColor: "#EF5350",
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: "#FF9C27",
  },
  headerBadgeTxt: {
    color: "#FFFFFF",
    fontSize: 9,
    fontFamily: "Cairo-Bold",
    lineHeight: 12,
  },
  langPill: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.30)",
    borderRadius: 999,
    padding: 3,
  },
  langBtn: {
    paddingHorizontal: 13,
    paddingVertical: 4,
    borderRadius: 999,
  },
  langBtnActive: { backgroundColor: "#ffffff" },
  langBtnTxt: {
    fontSize: 12,
    color: "rgba(255,255,255,0.88)",
  },
  langBtnTxtActive: { color: ORANGE },
  headerTexts: { paddingBottom: 2 },
  headerTitle: {
    fontSize: 26,
    color: TEXT_DARK,
    letterSpacing: 0.1,
  },
  headerSub: {
    fontSize: 13,
    color: TEXT_DARK,
    opacity: 0.75,
    marginTop: 2,
  },

  section: { paddingHorizontal: 16, paddingVertical: 16 },
  bannerPlacement: { marginHorizontal: -16, marginTop: -16, marginBottom: 12 },
  sectionTitle: { fontSize: 18, color: TEXT_H1, marginBottom: 14 },

  // ── Unified White Card (Replicated from Home Page) ─────────────────────────
  card: {
    marginBottom: 14,
    borderRadius: 20,
    backgroundColor: BG_CARD,
    borderWidth: 1,
    borderColor: BORDER_CARD,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.10,
    shadowRadius: 10,
    elevation: 4,
  },
  cardInner: {
    alignItems: "center",
    padding: 16,
  },
  cardTexts: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    color: TEXT_DARK,
    marginBottom: 3,
    lineHeight: 22,
  },
  cardSub: {
    fontSize: 12,
    color: TEXT_MUTED,
    lineHeight: 18,
  },

  // Arrow Chip
  arrowChip: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },

  // Card Footer Button Tag
  cardFooter: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    paddingTop: 0,
  },
  badgeSecondary: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
    alignSelf: "flex-start",
  },
  badgeSecondaryTxt: {
    fontSize: 12,
    lineHeight: 16,
  },

  // Part-time badge (Figma Warning badge: #FFFAE6)
  partBadge: {
    backgroundColor: "#FFFAE6",
    borderRadius: 24,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: "flex-start",
    marginTop: 6,
  },
  partBadgeTxt: {
    fontSize: 11,
    color: ICON_AMBER,
    lineHeight: 15,
  },
});
