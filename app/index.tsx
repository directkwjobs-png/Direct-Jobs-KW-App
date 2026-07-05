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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";
import { useT, useI18n } from "@/i18n/I18nProvider";
import { useBannersQuery } from "@/src/lib/banners";
import ImageBannerCarousel from "@/src/components/ImageBannerCarousel";
import WalkthroughStep from "@/src/components/WalkthroughStep";
import { useWalkthrough } from "@/contexts/WalkthroughContext";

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

// Icon Colors
const ICON_ORANGE     = "#E47F07";
const ICON_ROSE       = "#BE185D";
const ICON_AMBER      = "#B45309";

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
  const { startWalkthrough, setRootScrollRef } = useWalkthrough();
  const listRef     = useRef<FlatList>(null);

  useEffect(() => { setRootScrollRef(listRef); }, [setRootScrollRef]);

  const toggleLang = useCallback((newLang: "ar" | "en") => {
    setLanguage(newLang);
  }, [setLanguage]);

  const { isAuthenticated, isLoading } = useAuth();
  const [booting, setBooting]           = useState(true);
  const { data: homeBanners = [] }      = useBannersQuery("home");
  const onboardingCheckedRef            = useRef(false);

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
          setTimeout(() => { startWalkthrough(); }, 2000);
        }
      } catch {
        if (!cancelled) {
          setBooting(false);
          setTimeout(() => { startWalkthrough(); }, 2000);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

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
    semibold:   { fontFamily: isArabic ? "Cairo-SemiBold" : "Inter-SemiBold" },
    medium:     { fontFamily: isArabic ? "Cairo-Medium"   : "Inter-Medium"   },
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
    router.push("/sectors/select?mode=inside_kw" as any);
  }), [goLogin, isAuthenticated, isLoading, router, singlePress]);
  const goJobSeekerOutsideKW  = useCallback(() => singlePress(() => {
    if (isLoading) return;
    if (!isAuthenticated) { goLogin(); return; }
    router.push("/sectors/select?mode=outside_kw" as any);
  }), [goLogin, isAuthenticated, isLoading, router, singlePress]);
  const goJobSeekerPartTime   = useCallback(() => singlePress(() => {
    if (isLoading) return;
    if (!isAuthenticated) { goLogin(); return; }
    router.push("/sectors/select?mode=part_time_kw" as any);
  }), [goLogin, isAuthenticated, isLoading, router, singlePress]);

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
          <Text style={[styles.headerTitle, dirStyles.textAlign, F.black]}>{t("home.appTitle")}</Text>
          <Text style={[styles.headerSub,   dirStyles.textAlign, F.semibold]}>{t("home.appSubtitle")}</Text>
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
              {/* Section Title */}
              <Text style={[styles.sectionTitle, dirStyles.textAlign, F.bold]}>
                {t("home.chooseAccountType")}
              </Text>

              {/* ════════════════════════════════════════════════════════════
                  1. SERVICES MARKETPLACE (White Card)
               ════════════════════════════════════════════════════════════ */}
              <WalkthroughStep tutorialKey="services_card">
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
                        {isRTL ? "سوق الإعلانات الحرفية و الفنية" : "Services Marketplace"}
                      </Text>
                      <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                        {isRTL ? "تصفح الخدمات أو أضف خدمتك" : "Browse services or post your service"}
                      </Text>
                    </View>
                    <ArrowChip isRTL={isRTL} color={ICON_ORANGE} bgColor={BUBBLE_ORANGE} />
                  </View>
                  <View style={[styles.cardFooter, dirStyles.rowReverse]}>
                    <View style={[styles.badgeSecondary, { borderColor: BORDER_ORANGE }]}>
                      <Text style={[styles.badgeSecondaryTxt, { color: ORANGE_CTA }, F.bold]}>
                        {isRTL ? "تصفح الآن" : "Browse Now"}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </WalkthroughStep>

              {/* ════════════════════════════════════════════════════════════
                  2. COMPANIES (White Card)
               ════════════════════════════════════════════════════════════ */}
              <WalkthroughStep tutorialKey="companies">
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
                        {isRTL ? "عرض الشركات" : "View Companies"}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </WalkthroughStep>

              {/* ── Section Divider ───────────────────────────────────────── */}
              <View style={[styles.dividerRow, dirStyles.row]}>
                <View style={styles.dividerLine} />
                <Text style={[styles.dividerText, F.semibold]}>
                  {isRTL ? "الباحثون عن عمل" : "Job Seekers"}
                </Text>
                <View style={styles.dividerLine} />
              </View>

              {/* ════════════════════════════════════════════════════════════
                  3. JOB SEEKER — INSIDE KUWAIT (White Card Styled)
               ════════════════════════════════════════════════════════════ */}
              <WalkthroughStep tutorialKey="jobs_local">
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
                        {t("home.jobSeeker_inside")}
                      </Text>
                      <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                        {t("home.jobSeeker_inside_desc")}
                      </Text>
                    </View>
                    <ArrowChip isRTL={isRTL} color={ICON_ORANGE} bgColor={BUBBLE_ORANGE} />
                  </View>
                  <View style={[styles.cardFooter, dirStyles.rowReverse]}>
                    <View style={[styles.badgeSecondary, { borderColor: BORDER_ORANGE }]}>
                      <Text style={[styles.badgeSecondaryTxt, { color: ORANGE_CTA }, F.bold]}>
                        {isRTL ? "قدّم الآن" : "Apply Now"}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </WalkthroughStep>

              {/* ════════════════════════════════════════════════════════════
                  4. JOB SEEKER — OUTSIDE KUWAIT (White Card Styled)
               ════════════════════════════════════════════════════════════ */}
              <WalkthroughStep tutorialKey="jobs_intl">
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
                        {t("home.jobSeeker_outside")}
                      </Text>
                      <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                        {t("home.jobSeeker_outside_desc")}
                      </Text>
                    </View>
                    <ArrowChip isRTL={isRTL} color={ICON_ROSE} bgColor={BUBBLE_ROSE} />
                  </View>
                  <View style={[styles.cardFooter, dirStyles.rowReverse]}>
                    <View style={[styles.badgeSecondary, { borderColor: ICON_ROSE }]}>
                      <Text style={[styles.badgeSecondaryTxt, { color: ICON_ROSE }, F.bold]}>
                        {isRTL ? "قدّم من الخارج" : "Apply Overseas"}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </WalkthroughStep>

              {/* ════════════════════════════════════════════════════════════
                  5. JOB SEEKER — PART-TIME (White Card Styled)
               ════════════════════════════════════════════════════════════ */}
              <WalkthroughStep tutorialKey="jobs_part">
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
                        {t("home.jobSeeker_partTime")}
                      </Text>
                      <Text style={[styles.cardSub, dirStyles.textAlign, F.semibold]}>
                        {t("home.jobSeeker_partTime_desc")}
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
              </WalkthroughStep>

            </View>
          </View>
        )}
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
    paddingBottom: 20,
  },
  headerRow: {
    alignItems: "center",
    marginBottom: 12,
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
