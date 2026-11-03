// app/companies/view.tsx

import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Platform,
  ScrollView,
  Image,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";
import { useT, useI18n, SUPPORTED_LANGUAGES } from "@/i18n/I18nProvider";
import LanguagePickerModal from "@/src/components/LanguagePickerModal";
import { useBannersQuery } from "@/src/lib/banners";
import ImageBannerCarousel from "@/src/components/ImageBannerCarousel";
import { useMarket } from "@/contexts/MarketContext";

// ─── Design Tokens (Replicated from Home Page) ──────────────────────────────
const ORANGE          = "#E47F07";

// Backgrounds & Surfaces
const BG_PAGE         = "#F8F9FA";
const BG_CARD         = "#FFFFFF";

// Tinted Icon Bubbles (Light pastel fills per category)
const BUBBLE_ORANGE   = "#FFF4E6";   // Local jobs & services
const BUBBLE_ROSE     = "#FFF0F5";   // International jobs
const BUBBLE_AMBER    = "#FEF3E2";   // Part-time jobs
const BUBBLE_TERRACOTTA = "#FFF7ED"; // GCC citizens

// Icon Colors
const ICON_ORANGE     = "#E47F07";
const ICON_ROSE       = "#BE185D";
const ICON_AMBER      = "#B45309";
const ICON_TERRACOTTA = "#EA580C";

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

  const { activeCountry } = useMarket();
  const isKuwaitMarket = (activeCountry?.market_code || "KW").toUpperCase() === "KW";
  const isSaudiMarket = (activeCountry?.market_code || "KW").toUpperCase() === "SA";
  const countryName = isRTL ? (activeCountry?.name_ar || "الكويت") : (activeCountry?.name_en || "Kuwait");
  const { data: banners = [] } = useBannersQuery("companies", activeCountry?.market_code);

  const [showLangModal, setShowLangModal] = useState(false);
  const currentLangItem = useMemo(
    () => SUPPORTED_LANGUAGES.find((item) => item.code === lang) || SUPPORTED_LANGUAGES[0],
    [lang]
  );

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
      black: { fontFamily: isArabic ? "Cairo-Black" : "Inter-Black" },
      bold: { fontFamily: isArabic ? "Cairo-Bold" : "Inter-Bold" },
      semibold: { fontFamily: isArabic ? "Cairo-Bold" : "Inter-Bold" },
      medium: { fontFamily: isArabic ? "Cairo-Medium" : "Inter-Regular" },
      regular: { fontFamily: isArabic ? "Cairo-Regular" : "Inter-Regular" },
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

  // ✅ تصفح طلبات مواطني دول مجلس التعاون
  // Flow: sector banners (select) → sector applications grid (category-applicants)
  const goBrowseGcc = useCallback(() => {
    singlePress(() => {
      router.push({ pathname: "/companies/sectors/select", params: { caseType: "gcc", viewOnly: "1" } } as any);
    });
  }, [router, singlePress]);

  // ✅ تصفح طلبات غير محددي الجنسية
  // Flow: sector banners (select) → sector applications grid (category-applicants)
  const goBrowseNoNationality = useCallback(() => {
    singlePress(() => {
      router.push({ pathname: "/companies/sectors/select", params: { caseType: "no_nationality", viewOnly: "1" } } as any);
    });
  }, [router, singlePress]);

  // ✅ تصفح طلبات الكوادر السعودية
  const goBrowseSaudi = useCallback(() => {
    singlePress(() => {
      router.push({ pathname: "/companies/sectors/select", params: { caseType: "saudi", viewOnly: "1" } } as any);
    });
  }, [router, singlePress]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" translucent={Platform.OS === "android"} backgroundColor="transparent" />

      {/* ══ HEADER (Copied Home Page Style) ════════════════════════════════════ */}
      <LinearGradient
        colors={[GRAD_HEADER_T, GRAD_HEADER_B]}
        start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}
        style={[styles.headerGrad, { paddingTop: insets.top + 2 }]}
      >
        {/* زر الرجوع + الايقونات واللغة */}
        <View style={[styles.headerRow, { flexDirection: isRTL ? "row-reverse" : "row", justifyContent: "space-between" }]}>
          <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 10 }}>
            {/* Back Button */}
            <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
              <Feather name="arrow-left" size={20} color="#FFFFFF" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.profileHeaderBtn}
              onPress={goProfile}
              activeOpacity={0.85}
            >
              <Feather name="user" size={20} color="#FFFFFF" />
            </TouchableOpacity>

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

          <TouchableOpacity
            style={styles.langPill}
            onPress={() => setShowLangModal(true)}
            activeOpacity={0.85}
          >
            <View style={[styles.langBtn, styles.langBtnActive, { paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
              <Text style={{ fontSize: 13 }}>{currentLangItem?.flag || '🌐'}</Text>
              <Text style={[styles.langBtnTxtActive, F.bold, { fontSize: 12 }]}>
                {currentLangItem?.code.toUpperCase() || 'AR'}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.headerTextStackWrap}>
          <Text style={[styles.headerTitle, { textAlign: "center" }, F.black]} numberOfLines={1}>
            {t("home.appTitle")}
          </Text>
          <Text style={[styles.headerSub, { textAlign: "center" }, F.semibold]} numberOfLines={1}>
            {t("home.appSubtitle")}
          </Text>
        </View>
      </LinearGradient>

      {banners.length > 0 && (
        <View style={styles.bannerPlacement}>
          <ImageBannerCarousel banners={banners} aspectRatio={2.5} />
        </View>
      )}

      <ScrollView contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>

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
                  {t("view.t1", { country: countryName })}
                </Text>
                <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                  {t("view.t2", { country: countryName })}
                </Text>
              </View>
              <ArrowChip isRTL={isRTL} color={ICON_ORANGE} bgColor={BUBBLE_ORANGE} />
            </View>
            <View style={[styles.cardFooter, dirStyles.rowReverse]}>
              <LinearGradient
                colors={['#FF9800', '#FD8D08']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.badgeSecondary, { borderColor: "rgba(255,255,255,0.45)", borderWidth: 1, shadowColor: ICON_ORANGE, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 4 }]}
              >
                <Text style={[styles.badgeSecondaryTxt, { color: "#FFFFFF", textShadowColor: "rgba(0,0,0,0.15)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }, F.bold]}>
                  {t("view.viewAds") || (isRTL ? "عرض الإعلانات" : "View Ads")}
                </Text>
              </LinearGradient>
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
                  {t("view.t3", { country: countryName })}
                </Text>
                <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                  {t("view.t4", { country: countryName })}
                </Text>
              </View>
              <ArrowChip isRTL={isRTL} color={ICON_ROSE} bgColor={BUBBLE_ROSE} />
            </View>
            <View style={[styles.cardFooter, dirStyles.rowReverse]}>
              <LinearGradient
                colors={['#FB7185', '#BE185D']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.badgeSecondary, { borderColor: "rgba(255,255,255,0.45)", borderWidth: 1, shadowColor: ICON_ROSE, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 4 }]}
              >
                <Text style={[styles.badgeSecondaryTxt, { color: "#FFFFFF", textShadowColor: "rgba(0,0,0,0.15)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }, F.bold]}>
                  {t("view.viewOverseas") || (isRTL ? "عرض من الخارج" : "View Overseas")}
                </Text>
              </LinearGradient>
            </View>
          </TouchableOpacity>

          {/* ════════════════════════════════════════════════════════════
              3. VIEW PART-TIME ADS (Replicated Home Style)
           ════════════════════════════════════════════════════════════ */}
          {isKuwaitMarket && (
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
                    {t("view.t5", { country: countryName })}
                  </Text>
                  <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                    {t("view.t6", { country: countryName })}
                  </Text>
                  {/* Pill Badge */}
                  <View style={styles.partBadge}>
                    <Text style={[styles.partBadgeTxt, F.bold]}>{t("home.jobSeeker_partTime_d")}</Text>
                  </View>
                </View>
                <ArrowChip isRTL={isRTL} color={ICON_AMBER} bgColor={BUBBLE_AMBER} />
              </View>
              <View style={[styles.cardFooter, dirStyles.rowReverse]}>
                <LinearGradient
                  colors={['#FBBF24', '#B45309']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[styles.badgeSecondary, { borderColor: "rgba(255,255,255,0.45)", borderWidth: 1, shadowColor: ICON_AMBER, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 4 }]}
                >
                  <Text style={[styles.badgeSecondaryTxt, { color: "#FFFFFF", textShadowColor: "rgba(0,0,0,0.15)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }, F.bold]}>
                    {t("view.partTime") || (isRTL ? "دوام جزئي" : "Part-Time")}
                  </Text>
                </LinearGradient>
              </View>
            </TouchableOpacity>
          )}

          {/* ════════════════════════════════════════════════════════════
              4. BROWSE GCC CITIZENS, NO-NATIONALITY & SAUDI CITIZENS (2 Boxes)
           ════════════════════════════════════════════════════════════ */}
          <View style={[{ flexDirection: isRTL ? "row-reverse" : "row", gap: 10, marginTop: 12 }]}>
            {/* Browse GCC Box */}
            <TouchableOpacity
              style={{ flex: 1, shadowColor: "#E47F07", shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}
              activeOpacity={0.85}
              onPress={goBrowseGcc}
            >
              <LinearGradient
                colors={['#FFF4E0', '#FFE0A0', '#FFCB6B']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={{ flex: 1, borderRadius: 20, overflow: 'hidden', borderWidth: 1.5, borderColor: 'rgba(255,200,80,0.55)' }}
              >
                {/* Glass inner overlay */}
                <View style={{ flex: 1, padding: 14, justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,0.28)' }}>
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <IconBubble bgColor="rgba(255,255,255,0.55)" size={42}>
                      <Image source={require("../../assets/images/arab-man.png")} style={{ width: 22, height: 22, tintColor: "#B45309" }} />
                    </IconBubble>
                    <View style={styles.gccPill}>
                      <Text style={[styles.gccPillTxt, F.bold]}>{t("view.employmentPill") || (isRTL ? "توظيف" : "employment")}</Text>
                    </View>
                  </View>
                  <Text style={[dirStyles.textAlign, F.bold, { color: '#7C3A00', fontSize: 12.5, lineHeight: 18, marginTop: 12 }]} numberOfLines={3}>
                    {t("view.browseGcc") || (isRTL ? "تصفح طلبات مواطني دول مجلس التعاون" : "Browse GCC citizens applications")}
                  </Text>
                  <LinearGradient
                    colors={['#F59E0B', '#B45309']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.badgeSecondary, { borderColor: "rgba(255,255,255,0.5)", borderWidth: 1, marginTop: 12, alignSelf: isRTL ? "flex-end" : "flex-start", shadowColor: "#B45309", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 4 }]}
                  >
                    <Text style={[styles.badgeSecondaryTxt, { color: "#FFFFFF", fontSize: 11, textShadowColor: "rgba(0,0,0,0.15)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }, F.bold]}>
                      {t("view.browseNow") || (isRTL ? "تصفح الآن" : "Browse Applications")}
                    </Text>
                  </LinearGradient>
                </View>
              </LinearGradient>
            </TouchableOpacity>

            {/* Browse Saudi Citizens Box (Saudi Market Only) */}
            {isSaudiMarket && (
              <TouchableOpacity
                style={{ flex: 1, shadowColor: "#047857", shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}
                activeOpacity={0.85}
                onPress={goBrowseSaudi}
              >
                <LinearGradient
                  colors={['#065F46', '#047857', '#059669']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={{ flex: 1, padding: 14, borderRadius: 20, justifyContent: 'space-between', borderWidth: 1.5, borderColor: 'rgba(52,211,153,0.35)' }}
                >
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <IconBubble bgColor="rgba(255,255,255,0.2)" size={42}>
                      <Image source={require("../../assets/images/arab-man.png")} style={{ width: 22, height: 22, tintColor: "#FFFFFF" }} />
                    </IconBubble>
                    <View style={[styles.gccPill, { backgroundColor: "rgba(255,255,255,0.25)" }]}>
                      <Text style={[styles.gccPillTxt, F.bold, { color: "#FFFFFF" }]}>{t("view.saudizationPill") || (isRTL ? "توطين" : "Saudization")}</Text>
                    </View>
                  </View>
                  <Text style={[dirStyles.textAlign, F.bold, { color: '#FFFFFF', fontSize: 12.5, lineHeight: 18, marginTop: 12 }]} numberOfLines={3}>
                    {t("view.browseSaudi") || (isRTL ? "تصفح طلبات التوظيف للمواطنين السعوديين" : "Browse Saudi citizens applications")}
                  </Text>
                  <LinearGradient
                    colors={['#10B981', '#047857']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.badgeSecondary, { borderColor: "rgba(255,255,255,0.5)", borderWidth: 1, marginTop: 12, alignSelf: isRTL ? "flex-end" : "flex-start", shadowColor: "#047857", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 4 }]}
                  >
                    <Text style={[styles.badgeSecondaryTxt, { color: "#FFFFFF", fontSize: 11, textShadowColor: "rgba(0,0,0,0.15)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }, F.bold]}>
                      {t("view.browseNow") || (isRTL ? "تصفح الآن" : "Browse Applications")}
                    </Text>
                  </LinearGradient>
                </LinearGradient>
              </TouchableOpacity>
            )}

            {/* Browse No-Nationality Box (Kuwait Market Only) */}
            {isKuwaitMarket && (
              <TouchableOpacity
                style={{ flex: 1, shadowColor: ICON_ROSE, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } }}
                activeOpacity={0.85}
                onPress={goBrowseNoNationality}
              >
                <LinearGradient
                  colors={['#BE185D', '#9D174D']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={{ flex: 1, padding: 14, borderRadius: 20, justifyContent: 'space-between' }}
                >
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <IconBubble bgColor="rgba(255,255,255,0.2)" size={42}>
                      <Feather name="file-text" size={20} color="#FFFFFF" />
                    </IconBubble>
                    <View style={styles.bedounPill}>
                      <Text style={[styles.bedounPillTxt, F.bold]}>{t("view.employmentPill") || (isRTL ? "توظيف" : "employment")}</Text>
                    </View>
                  </View>
                  <Text style={[dirStyles.textAlign, F.bold, { color: '#FFFFFF', fontSize: 12.5, lineHeight: 18, marginTop: 12 }]} numberOfLines={3}>
                    {t("view.browseNoNationality") || (isRTL ? "تصفح طلبات غير محددي الجنسية" : "Browse no-nationality applications")}
                  </Text>
                  <LinearGradient
                    colors={['#F43F5E', '#BE185D']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.badgeSecondary, { borderColor: "rgba(255,255,255,0.5)", borderWidth: 1, marginTop: 12, alignSelf: isRTL ? "flex-end" : "flex-start", shadowColor: ICON_ROSE, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 4 }]}
                  >
                    <Text style={[styles.badgeSecondaryTxt, { color: "#FFFFFF", fontSize: 11, textShadowColor: "rgba(0,0,0,0.15)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }, F.bold]}>
                      {t("view.browseNow") || (isRTL ? "تصفح الآن" : "Browse Applications")}
                    </Text>
                  </LinearGradient>
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>

        </View>
      </ScrollView>

      <LanguagePickerModal
        visible={showLangModal}
        onClose={() => setShowLangModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG_PAGE },

  // ── Header (Copied from Home Page) ─────────────────────────────────────────
  headerGrad: {
    paddingHorizontal: 14,
    paddingBottom: 5,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    position: "relative",
    marginBottom: 2,
    paddingTop: 4,
  },
  headerTextStackWrap: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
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
    fontSize: 15,
    color: TEXT_DARK,
    letterSpacing: 0.1,
  },
  headerSub: {
    fontSize: 8.5,
    color: TEXT_DARK,
    opacity: 0.75,
    marginTop: 1,
  },

  section: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16 },
  bannerPlacement: { marginHorizontal: 0, marginTop: 0, marginBottom: 0 },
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

  // GCC pill badge
  gccPill: {
    backgroundColor: "rgba(124, 58, 0, 0.12)",
    borderColor: "rgba(124, 58, 0, 0.25)",
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  gccPillTxt: {
    fontSize: 11,
    color: "#7C3A00",
    lineHeight: 15,
  },

  // Bedoun pill badge
  bedounPill: {
    backgroundColor: "rgba(255, 255, 255, 0.20)",
    borderColor: "rgba(255, 255, 255, 0.35)",
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  bedounPillTxt: {
    fontSize: 11,
    color: "#FFFFFF",
    lineHeight: 15,
  },
});
