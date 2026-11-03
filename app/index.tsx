// app/index.tsx
// ─── Unified White Card Design System (Matching Figma & Top Card Spec) ─────────

import React, { useCallback, useMemo, useRef, useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  StatusBar,
  Platform,
  ActivityIndicator,
  Image,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";

import { useAuth, isGccNationality, isSaudiNationality, isNoNationality } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";
import { useT, useI18n, SUPPORTED_LANGUAGES } from "@/i18n/I18nProvider";
import { useBannersQuery } from "@/src/lib/banners";
import ImageBannerCarousel from "@/src/components/ImageBannerCarousel";
import { ENABLE_SERVICES_MARKETPLACE } from "@/src/constants/featureFlags";
import { useMarket } from "@/contexts/MarketContext";
import { CountryPickerModal } from "@/src/components/CountryPickerModal";
import { LanguagePickerModal } from "@/src/components/LanguagePickerModal";
import { checkInsideMarketEligibility, showInsideMarketRestrictedAlert } from "@/src/utils/marketEligibility";

// ─── Design Tokens ───────────────────────────────────────────────────────────
const ORANGE          = "#E47F07";
const ORANGE_CTA      = "#FD8D08";

// Header Gradient
const GRAD_HEADER_T   = "#FF9C27";
const GRAD_HEADER_B   = "#FFEDC7";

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
const BORDER_ORANGE   = "#FD8D08";

// Typography Colors
const TEXT_H1         = "#1D1D1D";
const TEXT_DARK       = "#27292B";
const TEXT_MUTED      = "#6B6B6B";

const LOGIN_ROUTE     = "/auth/login" as const;
export const ONBOARDING_KEY = "@onboarding_done_v2";
const ONBOARDING_ROUTE = "/onboarding" as const;

function useSinglePress(delay = 650) {
  const locked = useRef(false);
  return useCallback(
    (fn: () => void) => {
      if (locked.current) return;
      locked.current = true;
      try { fn(); } finally {
        setTimeout(() => (locked.current = false), delay);
      }
    },
    [delay]
  );
}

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

export default function HomeScreen() {
  const router      = useRouter();
  const singlePress = useSinglePress();
  const t           = useT();
  const { dir, lang, setLanguage } = useI18n();
  const { unreadCount } = useNotifications();
  const isRTL       = dir === "rtl";
  const isArabic    = lang === "ar";
  const insets      = useSafeAreaInsets();
  const listRef     = useRef<FlatList>(null);

  const toggleLang = useCallback((newLang: "ar" | "en") => {
    setLanguage(newLang);
  }, [setLanguage]);

  const { isAuthenticated, isLoading, user } = useAuth();
  const [booting, setBooting]           = useState(true);
  const { activeCountry }               = useMarket();
  const isKuwaitMarket                  = (activeCountry?.market_code || "KW").toUpperCase() === "KW";
  const isSaudiMarket                   = (activeCountry?.market_code || "KW").toUpperCase() === "SA";
  const countryName                     = isRTL ? (activeCountry?.name_ar || "الكويت") : (activeCountry?.name_en || "Kuwait");
  const { data: homeBanners = [] }      = useBannersQuery("home", activeCountry?.market_code);
  const onboardingCheckedRef            = useRef(false);
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [showLangModal, setShowLangModal] = useState(false);
  const currentLangItem = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === lang),
    [lang]
  );

  const goLogin = useCallback(() => { router.push(LOGIN_ROUTE); }, [router]);

  useEffect(() => {
    if (onboardingCheckedRef.current) return;
    onboardingCheckedRef.current = true;
    let cancelled = false;
    (async () => {
      try {
        const done = await AsyncStorage.getItem(ONBOARDING_KEY);
        if (done !== "1") {
          if (!cancelled) {
            setTimeout(() => {
              try { router.replace(ONBOARDING_ROUTE as any); }
              catch { router.replace(ONBOARDING_ROUTE as any); }
            }, 300);
          }
          return;
        }
        if (!cancelled) {
          setBooting(false);
        }
      } catch {
        if (!cancelled) {
          setBooting(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  useEffect(() => {
    if (!booting && !isLoading && !isAuthenticated) {
      router.replace(LOGIN_ROUTE as any);
    }
  }, [booting, isLoading, isAuthenticated, router]);

  const dirStyles = useMemo(() => ({
    row:              { flexDirection: isRTL ? "row-reverse" : "row"   } as const,
    rowReverse:       { flexDirection: isRTL ? "row" : "row-reverse"   } as const,
    textAlign:        { textAlign:     isRTL ? "right"       : "left"  } as const,
    alignEnd:         { alignItems:    isRTL ? "flex-end"    : "flex-start" } as const,
    iconMargin:       isRTL
      ? ({ marginLeft: 0, marginRight: 14 } as const)
      : ({ marginLeft: 14, marginRight: 0 } as const),
  }), [isRTL]);

  const F = useMemo(() => ({
    black:      { fontFamily: isArabic ? "Cairo-Black"    : "Inter-Black"    },
    bold:       { fontFamily: isArabic ? "Cairo-Bold"     : "Inter-Bold"     },
    semibold:   { fontFamily: isArabic ? "Cairo-Bold"     : "Inter-Bold"     },
    medium:     { fontFamily: isArabic ? "Cairo-Medium"   : "Inter-Regular"  },
  }), [isArabic]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const goCompaniesView       = useCallback(() => singlePress(() => router.push("/companies/view" as any)), [router, singlePress]);
  const goServicesMarketplace  = useCallback(() => singlePress(() => router.push("/services" as any)), [router, singlePress]);
  const goProfile = useCallback(() => {
    singlePress(() => {
      if (isLoading) return;
      if (!isAuthenticated) { goLogin(); return; }
      router.push("/profile" as any);
    });
  }, [goLogin, isAuthenticated, isLoading, router, singlePress]);
  const goJobSeekerInsideKW   = useCallback(() => singlePress(() => {
    if (isLoading) return;
    if (!isAuthenticated) { goLogin(); return; }

    const eligibility = checkInsideMarketEligibility(user, activeCountry);
    if (!eligibility.eligible) {
      showInsideMarketRestrictedAlert(eligibility, isRTL, router);
      return;
    }

    router.push("/sectors/select?mode=inside_kw" as any);
  }), [goLogin, isAuthenticated, isLoading, router, singlePress, user, activeCountry, isRTL]);
  const goJobSeekerOutsideKW  = useCallback(() => singlePress(() => {
    if (isLoading) return;
    if (!isAuthenticated) { goLogin(); return; }
    router.push("/sectors/select?mode=outside_kw" as any);
  }), [goLogin, isAuthenticated, isLoading, router, singlePress]);
  const goJobSeekerPartTime   = useCallback(() => singlePress(() => {
    if (isLoading) return;
    if (!isAuthenticated) { goLogin(); return; }

    const eligibility = checkInsideMarketEligibility(user, activeCountry);
    if (!eligibility.eligible) {
      showInsideMarketRestrictedAlert(eligibility, isRTL, router);
      return;
    }

    router.push("/sectors/select?mode=part_time_kw" as any);
  }), [goLogin, isAuthenticated, isLoading, router, singlePress, user, activeCountry, isRTL]);
  const goJobSeekerGcc        = useCallback(() => singlePress(() => {
    if (isLoading) return;
    if (!isAuthenticated) { goLogin(); return; }
    if (!isGccNationality(user?.nationality)) {
      Alert.alert(
        isRTL ? "تنبيه" : "Notice",
        isRTL
          ? "هذا القسم مخصص لمواطني دول مجلس التعاون الخليجي فقط. يرجى التأكد من اختيار جنسية خليجية في ملفك الشخصي."
          : "This section is restricted to GCC citizens only. Please ensure your registered nationality is a GCC nationality in your profile."
      );
      return;
    }
    router.push("/sectors/select?mode=gcc" as any);
  }), [goLogin, isAuthenticated, isLoading, isRTL, router, singlePress, user?.nationality]);
  const goJobSeekerNoNationality = useCallback(() => singlePress(() => {
    if (isLoading) return;
    if (!isAuthenticated) { goLogin(); return; }
    if (!isNoNationality(user?.nationality)) {
      Alert.alert(
        isRTL ? "تنبيه" : "Notice",
        isRTL
          ? "هذا القسم مخصص لفئة غير محددي الجنسية فقط. يرجى التأكد من اختيار جنسية غير محددي الجنسية في ملفك الشخصي."
          : "This section is restricted to No-Nationality applicants only. Please ensure your registered nationality is No-Nationality in your profile."
      );
      return;
    }
    router.push("/sectors/select?mode=no_nationality" as any);
  }), [goLogin, isAuthenticated, isLoading, isRTL, router, singlePress, user?.nationality]);
  const goJobSeekerSaudi      = useCallback(() => singlePress(() => {
    if (isLoading) return;
    if (!isAuthenticated) { goLogin(); return; }
    if (!isSaudiNationality(user?.nationality)) {
      Alert.alert(
        isRTL ? "تنبيه" : "Notice",
        isRTL
          ? "هذا القسم مخصص للمواطنين السعوديين فقط. يرجى التأكد من اختيار الجنسية السعودية في ملفك الشخصي."
          : "This section is restricted to Saudi citizens only. Please ensure your registered nationality is Saudi in your profile."
      );
      return;
    }
    router.push("/sectors/select?mode=saudi" as any);
  }), [goLogin, isAuthenticated, isLoading, isRTL, router, singlePress, user?.nationality]);

  if (booting) {
    return (
      <View style={{ flex: 1, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color="#FF9E66" />
        <Text style={{ color: "#FF9E66", marginTop: 10, fontFamily: "Cairo-Bold", fontSize: 14 }}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      {/* ══ HEADER ═══════════════════════════════════════════════════════════ */}
      <LinearGradient
        colors={[GRAD_HEADER_T, GRAD_HEADER_B]}
        start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }}
        style={[styles.headerGrad, { paddingTop: insets.top + 6 }]}
      >
        <View style={[styles.headerRow, { flexDirection: isRTL ? "row-reverse" : "row", justifyContent: "space-between" }]}>
          <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 10 }}>
            <TouchableOpacity
              style={styles.profileHeaderBtn}
              onPress={() => setShowCountryPicker(true)}
              activeOpacity={0.85}
            >
              <Text style={{ fontSize: 18 }}>{activeCountry?.flag_emoji || "🌐"}</Text>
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

      {/* Banner Carousel (Fixed) */}
      {homeBanners.length > 0 && (
        <View style={styles.bannerWrap}>
          <ImageBannerCarousel banners={homeBanners} aspectRatio={2} />
        </View>
      )}

      {/* ══ CONTENT ═══════════════════════════════════════════════════════════ */}
      <FlatList
        ref={listRef}
        data={[{ key: "c" }]}
        keyExtractor={(i) => i.key}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        renderItem={() => (
          <View>
            <View style={styles.section}>
              {/* ════════════════════════════════════════════════════════════
                  1. SERVICES MARKETPLACE (White Card)
               ════════════════════════════════════════════════════════════ */}
              {ENABLE_SERVICES_MARKETPLACE && (
                <TouchableOpacity
                  style={[styles.card, { shadowColor: ICON_ORANGE, shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }]}
                  activeOpacity={0.85}
                  onPress={goServicesMarketplace}
                >
                  <View style={[styles.cardInner, dirStyles.row]}>
                    <IconBubble bgColor={BUBBLE_ORANGE} size={52}>
                      <Feather name="tool" size={24} color={ICON_ORANGE} />
                    </IconBubble>
                    <View style={[styles.cardTexts, dirStyles.iconMargin]}>
                      <Text style={[styles.cardTitle, dirStyles.textAlign, F.bold]}>
                        {t("home.servicesMarketplace") || (isRTL ? "سوق الإعلانات الحرفية و الفنية" : "Services Marketplace")}
                      </Text>
                      <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                        {t("home.servicesMarketplaceSub") || (isRTL ? "تصفح الخدمات أو أضف خدمتك" : "Browse services or post your service")}
                      </Text>
                    </View>
                    <ArrowChip isRTL={isRTL} color={ICON_ORANGE} bgColor={BUBBLE_ORANGE} />
                  </View>
                  <View style={[styles.cardFooter, dirStyles.rowReverse]}>
                    <View style={[styles.badgeSecondary, { borderColor: BORDER_ORANGE }]}>
                      <Text style={[styles.badgeSecondaryTxt, { color: ORANGE_CTA }, F.bold]}>
                        {t("home.browseNow") || (isRTL ? "تصفح الآن" : "Browse Now")}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              )}

              {/* ════════════════════════════════════════════════════════════
                  2. COMPANIES (White Card)
               ════════════════════════════════════════════════════════════ */}
              {user?.role !== 'job_seeker' && (
                <TouchableOpacity
                  style={[styles.card, { shadowColor: ICON_ORANGE, shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }]}
                  activeOpacity={0.85}
                  onPress={goCompaniesView}
                >
                  <View style={[styles.cardInner, dirStyles.row]}>
                    <IconBubble bgColor={BUBBLE_ORANGE} size={52}>
                      <Feather name="briefcase" size={24} color={ICON_ORANGE} />
                    </IconBubble>
                    <View style={[styles.cardTexts, dirStyles.iconMargin]}>
                      <Text style={[styles.cardTitle, dirStyles.textAlign, F.bold]}>
                        {t("home.companies") || "لأصحاب الشركات ورواد الأعمال"}
                      </Text>
                      <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                        {t("home.companies_desc") || t("home.TEST")}
                      </Text>
                    </View>
                    <ArrowChip isRTL={isRTL} color={ICON_ORANGE} bgColor={BUBBLE_ORANGE} />
                  </View>
                  <View style={[styles.cardFooter, dirStyles.rowReverse]}>
                    <View style={[styles.badgeSecondary, { borderColor: BORDER_ORANGE }]}>
                      <Text style={[styles.badgeSecondaryTxt, { color: ORANGE_CTA }, F.bold]}>
                        {t("home.viewCompanies") || (isRTL ? "تصفح الأن" : "View Companies")}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              )}

              {/* ── Section Divider ───────────────────────────────────────── */}
              {user?.role !== 'company' && (
                <>
                  <View style={[styles.dividerRow, dirStyles.row]}>
                <View style={styles.dividerLine} />
                <Text style={[styles.dividerText, F.semibold]}>
                  {t("home.jobSeekersSection") || (isRTL ? "الباحثون عن عمل" : "Job Seekers")}
                </Text>
                <View style={styles.dividerLine} />
              </View>

              {/* ════════════════════════════════════════════════════════════
                  3. JOB SEEKER — INSIDE KUWAIT (White Card Styled)
               ════════════════════════════════════════════════════════════ */}
                <TouchableOpacity
                  style={[styles.card, { shadowColor: ICON_ORANGE, shadowOpacity: 0.34, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } }]}
                  activeOpacity={0.85}
                  onPress={goJobSeekerInsideKW}
                >
                  <View style={[styles.cardInner, dirStyles.row]}>
                    <IconBubble bgColor={BUBBLE_ORANGE} size={52}>
                      <Feather name="users" size={24} color={ICON_ORANGE} />
                    </IconBubble>
                    <View style={[styles.cardTexts, dirStyles.iconMargin]}>
                      <Text style={[styles.cardTitle, dirStyles.textAlign, F.bold]}>
                        {t("home.jobSeeker_inside", { country: countryName })}
                      </Text>
                      <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                        {t("home.jobSeeker_inside_desc", { country: countryName })}
                      </Text>
                    </View>
                    <ArrowChip isRTL={isRTL} color={ICON_ORANGE} bgColor={BUBBLE_ORANGE} />
                  </View>
                  <View style={[styles.cardFooter, dirStyles.rowReverse]}>
                    <LinearGradient
                      colors={['#FF9800', '#FD8D08']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[styles.badgeSecondary, { borderColor: "rgba(255,255,255,0.45)", borderWidth: 1, shadowColor: ORANGE_CTA, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 4 }]}
                    >
                      <Text style={[styles.badgeSecondaryTxt, { color: "#FFFFFF", textShadowColor: "rgba(0,0,0,0.15)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }, F.bold]}>
                        {t("home.applyNow") || (isRTL ? "قدّم الآن" : "Apply Now")}
                      </Text>
                    </LinearGradient>
                  </View>
                </TouchableOpacity>

              {/* ════════════════════════════════════════════════════════════
                  4. JOB SEEKER — OUTSIDE KUWAIT (White Card Styled)
               ════════════════════════════════════════════════════════════ */}
                <TouchableOpacity
                  style={[styles.card, { shadowColor: ICON_ROSE, shadowOpacity: 0.34, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } }]}
                  activeOpacity={0.85}
                  onPress={goJobSeekerOutsideKW}
                >
                  <View style={[styles.cardInner, dirStyles.row]}>
                    <IconBubble bgColor={BUBBLE_ROSE} size={52}>
                      <Feather name="globe" size={24} color={ICON_ROSE} />
                    </IconBubble>
                    <View style={[styles.cardTexts, dirStyles.iconMargin]}>
                      <Text style={[styles.cardTitle, dirStyles.textAlign, F.bold]}>
                        {t("home.jobSeeker_outside", { country: countryName })}
                      </Text>
                      <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                        {t("home.jobSeeker_outside_desc", { country: countryName })}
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
                        {t("home.applyOverseas") || (isRTL ? "قدّم من الخارج" : "Apply Overseas")}
                      </Text>
                    </LinearGradient>
                  </View>
                </TouchableOpacity>

              {/* ════════════════════════════════════════════════════════════
                  5. JOB SEEKER — PART-TIME (White Card Styled)
               ════════════════════════════════════════════════════════════ */}
                {isKuwaitMarket && (
                  <TouchableOpacity
                    style={[styles.card, { shadowColor: ICON_AMBER, shadowOpacity: 0.34, shadowRadius: 10, shadowOffset: { width: 0, height: 5 } }]}
                    activeOpacity={0.85}
                    onPress={goJobSeekerPartTime}
                  >
                    <View style={[styles.cardInner, dirStyles.row]}>
                      <IconBubble bgColor={BUBBLE_AMBER} size={52}>
                        <Feather name="clock" size={24} color={ICON_AMBER} />
                      </IconBubble>
                      <View style={[styles.cardTexts, dirStyles.iconMargin]}>
                        <Text style={[styles.cardTitle, dirStyles.textAlign, F.bold]}>
                          {t("home.jobSeeker_partTime", { country: countryName })}
                        </Text>
                        <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                          {t("home.jobSeeker_partTime_desc", { country: countryName })}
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
                          {t("home.partTime") || (isRTL ? "دوام جزئي" : "Part-Time")}
                        </Text>
                      </LinearGradient>
                    </View>
                  </TouchableOpacity>
                )}

              {/* ════════════════════════════════════════════════════════════
                  6. GCC CITIZENS, NO-NATIONALITY & SAUDI CITIZENS CV UPLOAD
               ════════════════════════════════════════════════════════════ */}
              <View style={[{ flexDirection: isRTL ? "row-reverse" : "row", gap: 10, marginTop: 12 }]}>
                {/* GCC Box (Rendered on all markets) */}
                <TouchableOpacity
                  style={{ flex: 1, shadowColor: "#E47F07", shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}
                  activeOpacity={0.85}
                  onPress={goJobSeekerGcc}
                >
                  <LinearGradient
                    colors={['#FFF4E0', '#FFE0A0', '#FFCB6B']}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    style={{ flex: 1, borderRadius: 20, overflow: 'hidden', borderWidth: 1.5, borderColor: 'rgba(255,200,80,0.55)' }}
                  >
                    {/* Glass inner overlay */}
                    <View style={{ flex: 1, padding: 14, justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,0.28)' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <IconBubble bgColor="rgba(255,255,255,0.55)" size={42}>
                          <Image source={require("../assets/images/arab-man.png")} style={{ width: 22, height: 22, tintColor: "#B45309" }} />
                        </IconBubble>
                      </View>
                      <Text style={[dirStyles.textAlign, F.bold, { color: '#7C3A00', fontSize: 12.5, lineHeight: 18, marginTop: 12 }]} numberOfLines={3}>
                        {t("home.uploadCvGcc") || (isRTL ? "ارفع سيرتك الذاتية\n(مواطنو دول الخليج)" : "Upload your CV\nif you are a GCC citizen")}
                      </Text>
                      <LinearGradient
                        colors={['#F59E0B', '#B45309']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={[styles.badgeSecondary, { borderColor: "rgba(255,255,255,0.5)", borderWidth: 1, marginTop: 12, alignSelf: isRTL ? "flex-end" : "flex-start", shadowColor: "#B45309", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 4 }]}
                      >
                        <Text style={[styles.badgeSecondaryTxt, { color: "#FFFFFF", fontSize: 11, textShadowColor: "rgba(0,0,0,0.15)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }, F.bold]}>
                          {t("home.uploadCvBtn") || (isRTL ? "ارفع CV" : "Upload CV")}
                        </Text>
                      </LinearGradient>
                    </View>
                  </LinearGradient>
                </TouchableOpacity>

                  {/* Saudi Citizens Box (Saudi Market Only) */}
                  {isSaudiMarket && (
                    <TouchableOpacity
                      style={{ flex: 1, shadowColor: "#047857", shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}
                      activeOpacity={0.85}
                      onPress={goJobSeekerSaudi}
                    >
                      <LinearGradient
                        colors={['#065F46', '#047857', '#059669']}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                        style={{ flex: 1, padding: 14, borderRadius: 20, justifyContent: 'space-between', borderWidth: 1.5, borderColor: 'rgba(52,211,153,0.35)' }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <IconBubble bgColor="rgba(255,255,255,0.2)" size={42}>
                            <Image source={require("../assets/images/arab-man.png")} style={{ width: 22, height: 22, tintColor: "#FFFFFF" }} />
                          </IconBubble>
                        </View>
                        <Text style={[dirStyles.textAlign, F.bold, { color: '#FFFFFF', fontSize: 12.5, lineHeight: 18, marginTop: 12 }]} numberOfLines={3}>
                          {t("home.uploadCvSaudi") || (isRTL ? "ارفع سيرتك الذاتية\n(مواطنو المملكة)" : "Upload your CV\nif you are a Saudi citizen")}
                        </Text>
                        <LinearGradient
                          colors={['#10B981', '#047857']}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={[styles.badgeSecondary, { borderColor: "rgba(255,255,255,0.5)", borderWidth: 1, marginTop: 12, alignSelf: isRTL ? "flex-end" : "flex-start", shadowColor: "#047857", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 4 }]}
                        >
                          <Text style={[styles.badgeSecondaryTxt, { color: "#FFFFFF", fontSize: 11, textShadowColor: "rgba(0,0,0,0.15)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }, F.bold]}>
                            {t("home.uploadCvBtn") || (isRTL ? "ارفع CV" : "Upload CV")}
                          </Text>
                        </LinearGradient>
                      </LinearGradient>
                    </TouchableOpacity>
                  )}

                  {/* No-Nationality Box (Kuwait Market Only) */}
                  {isKuwaitMarket && (
                    <TouchableOpacity
                      style={{ flex: 1, shadowColor: ICON_ROSE, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } }}
                      activeOpacity={0.85}
                      onPress={goJobSeekerNoNationality}
                    >
                      <LinearGradient
                        colors={['#BE185D', '#9D174D']}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                        style={{ flex: 1, padding: 14, borderRadius: 20, justifyContent: 'space-between' }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <IconBubble bgColor="rgba(255,255,255,0.2)" size={42}>
                            <Feather name="file-text" size={20} color="#FFFFFF" />
                          </IconBubble>
                        </View>
                        <Text style={[dirStyles.textAlign, F.bold, { color: '#FFFFFF', fontSize: 12.5, lineHeight: 18, marginTop: 12 }]} numberOfLines={3}>
                          {t("home.uploadCvNoNationality") || (isRTL ? "ارفع سيرتك الذاتية\n (غير محددي الجنسية)" : "Upload your CV if you are a no-nationality")}
                        </Text>
                        <LinearGradient
                          colors={['#F43F5E', '#BE185D']}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={[styles.badgeSecondary, { borderColor: "rgba(255,255,255,0.5)", borderWidth: 1, marginTop: 12, alignSelf: isRTL ? "flex-end" : "flex-start", shadowColor: ICON_ROSE, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 6, elevation: 4 }]}
                        >
                          <Text style={[styles.badgeSecondaryTxt, { color: "#FFFFFF", fontSize: 11, textShadowColor: "rgba(0,0,0,0.15)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 }, F.bold]}>
                            {t("home.uploadCvBtn") || (isRTL ? "ارفع CV" : "Upload CV")}
                          </Text>
                        </LinearGradient>
                      </LinearGradient>
                    </TouchableOpacity>
                  )}
                </View>
                </>
              )}

            </View>
          </View>
        )}
      />
      
      <CountryPickerModal 
        visible={showCountryPicker} 
        onClose={() => setShowCountryPicker(false)} 
      />

      <LanguagePickerModal
        visible={showLangModal}
        onClose={() => setShowLangModal(false)}
      />
    </View>
  );
}

// ─── StyleSheet ───────────────────────────────────────────────────────────────
const styles = StyleSheet.create({

  container: { flex: 1, backgroundColor: BG_PAGE },
  listContent: { paddingBottom: 24 },

  // ── Header ─────────────────────────────────────────────────────────────────
  headerGrad: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    position: "relative",
    marginBottom: 4,
  },
  headerTextStackWrap: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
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
  headerTitle: {
    fontSize: 21,
    color: TEXT_DARK,
    letterSpacing: 0.1,
  },
  headerSub: {
    fontSize: 10.5,
    color: TEXT_DARK,
    opacity: 0.75,
    marginTop: 2,
  },

  // ── Banner ─────────────────────────────────────────────────────────────────
  bannerWrap: { marginBottom: 0 },

  // ── Section ────────────────────────────────────────────────────────────────
  section: { paddingHorizontal: 16, paddingTop: 20 },
  sectionTitle: {
    fontSize: 18,
    color: TEXT_H1,
    marginBottom: 14,
  },

  // ── Unified White Card ─────────────────────────────────────────────────────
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

  // ── Section Divider ────────────────────────────────────────────────────────
  dividerRow: {
    alignItems: "center",
    marginVertical: 18,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: BORDER_CARD,
  },
  dividerText: {
    fontSize: 12,
    color: TEXT_MUTED,
    paddingHorizontal: 4,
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

export {};
