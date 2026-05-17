// app/index.tsx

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
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useT, useI18n } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";
import { useBannersQuery } from "@/src/lib/banners";
import ImageBannerCarousel from "@/src/components/ImageBannerCarousel";
import WalkthroughStep from "@/src/components/WalkthroughStep";
import { useWalkthrough } from "@/contexts/WalkthroughContext";

const ORANGE = "#f57c00";

const LOGIN_ROUTE = "/auth/login" as const;

export const ONBOARDING_KEY = "@onboarding_done_v2";
const ONBOARDING_ROUTE = "/onboarding" as const;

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

const INITIAL_COMPANY_COUNT = 634;

export default function HomeScreen() {
  const router = useRouter();
  const singlePress = useSinglePress();
  const t = useT();
  const { dir, lang, setLanguage } = useI18n();
  const isRTL = dir === "rtl";
  const isArabic = lang === "ar";
  const { startWalkthrough, setRootScrollRef } = useWalkthrough();
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    setRootScrollRef(listRef);
  }, [setRootScrollRef]);

  const toggleLang = useCallback((newLang: "ar" | "en") => {
    setLanguage(newLang);
  }, [setLanguage]);

  const { isAuthenticated, user, isLoading } = useAuth();

  const [booting, setBooting] = useState(true);
  const [companyCount, setCompanyCount] = useState<number>(INITIAL_COMPANY_COUNT);

  const { data: homeBanners = [] } = useBannersQuery("home");

  const onboardingCheckedRef = useRef(false);

  const goLogin = useCallback(() => {
    router.push(LOGIN_ROUTE);
  }, [router]);

  // ✅ ONBOARDING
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
              try {
                router.replace(ONBOARDING_ROUTE as any);
              } catch {
                router.replace(ONBOARDING_ROUTE as any);
              }
            }, 300);
          }
          return;
        }

        if (!cancelled) {
          setBooting(false);
          // ✅ Start the walkthrough only when Home is ready and onboarding is done
          // with a 2-second delay to let the user settle seamlessly.
          setTimeout(() => {
            startWalkthrough();
          }, 2000);
        }
      } catch {
        if (!cancelled) {
          setBooting(false);
          setTimeout(() => {
            startWalkthrough();
          }, 2000);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  // ✅ جلب عدد الشركات
  useEffect(() => {
    if (booting) return;

    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase.rpc("get_company_count");
        if (!cancelled && !error && typeof data === "number") {
          setCompanyCount(data);
        }
      } catch {}
    })();

    return () => {
      cancelled = true;
    };
  }, [booting]);

  const dirStyles = useMemo(() => {
    return {
      row: { flexDirection: isRTL ? "row-reverse" : "row" } as const,
      textAlign: { textAlign: isRTL ? "right" : "left" } as const,
      alignEnd: { alignItems: isRTL ? "flex-end" : "flex-start" } as const,
      badgeRow: { flexDirection: isRTL ? "row-reverse" : "row" } as const,
      actionIconMargin: isRTL
        ? ({ marginLeft: 10, marginRight: 12 } as const)
        : ({ marginLeft: 12, marginRight: 10 } as const),
      // للكارد الأبيض - الزوايا المدورة حسب الاتجاه
      iconBoxRadius: isRTL
        ? ({ borderTopRightRadius: 14, borderBottomRightRadius: 14 } as const)
        : ({ borderTopLeftRadius: 14, borderBottomLeftRadius: 14 } as const),
    };
  }, [isRTL]);

  const fontStyles = useMemo(
    () => ({
      // Main button titles (both white cards and gradient cards)
      buttonTitle: {
        fontFamily: isArabic ? "Almarai-ExtraBold" : "Inter-Black",
      },
      // Button subtexts
      buttonSubtext: {
        fontFamily: isArabic ? "Almarai-Bold" : "Inter-Bold",
      },
      // Section headers
      sectionHeader: {
        fontFamily: isArabic ? "Almarai-ExtraBold" : "Inter-Black",
      },
      // App header title/subtitle
      headerTitle: {
        fontFamily: isArabic ? "Almarai-ExtraBold" : "Inter-Black",
      },
      headerSubtitle: {
        fontFamily: isArabic ? "Almarai-Bold" : "Inter-Bold",
      },
    }),
    [isArabic]
  );

  // ✅ الشركات - الذهاب لصفحة الخيارات (بدون تسجيل دخول)
  const goCompaniesView = useCallback(() => {
    singlePress(() => {
      router.push("/companies/view" as any);
    });
  }, [router, singlePress]);

  const goServicesMarketplace = useCallback(() => {
    singlePress(() => {
      router.push("/services" as any);
    });
  }, [router, singlePress]);

  // ✅ الباحثين - تقديم إعلان داخل الكويت (يطلب تسجيل دخول)
  const goJobSeekerInsideKW = useCallback(() => {
    singlePress(() => {
      if (isLoading) return;

      if (!isAuthenticated) {
        goLogin();
        return;
      }

      router.push("/sectors/select?mode=inside_kw" as any);
    });
  }, [goLogin, isAuthenticated, isLoading, router, singlePress]);

  // ✅ الباحثين - تقديم إعلان من الخارج (يطلب تسجيل دخول)
  const goJobSeekerOutsideKW = useCallback(() => {
    singlePress(() => {
      if (isLoading) return;

      if (!isAuthenticated) {
        goLogin();
        return;
      }

      router.push("/sectors/select?mode=outside_kw" as any);
    });
  }, [goLogin, isAuthenticated, isLoading, router, singlePress]);

  // ✅ الباحثين - تقديم إعلان وظيفة إضافية (يطلب تسجيل دخول)
  const goJobSeekerPartTime = useCallback(() => {
    singlePress(() => {
      if (isLoading) return;

      if (!isAuthenticated) {
        goLogin();
        return;
      }

      router.push("/sectors/select?mode=part_time_kw" as any);
    });
  }, [goLogin, isAuthenticated, isLoading, router, singlePress]);

  // ✅ شاشة تحميل
  if (booting) {
    return (
      <View style={{ flex: 1, backgroundColor: ORANGE, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color="#fff" />
        <Text style={{ color: "#fff", marginTop: 10, fontWeight: "900" }}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent={Platform.OS === "android"} backgroundColor="transparent" />

      <LinearGradient colors={["#ff9800", "#fb8c00", ORANGE]} style={styles.headerGrad}>
        <SafeAreaView edges={["top"]}>
          <View style={[styles.headerTopRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <View style={{ flex: 1 }} />
            <View style={styles.langToggle}>
              <TouchableOpacity
                style={[styles.langBtn, lang === "ar" && styles.langBtnActive]}
                onPress={() => toggleLang("ar")}
                activeOpacity={0.8}
              >
                <Text style={[styles.langBtnText, lang === "ar" && styles.langBtnTextActive]}>ع</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.langBtn, lang === "en" && styles.langBtnActive]}
                onPress={() => toggleLang("en")}
                activeOpacity={0.8}
              >
                <Text style={[styles.langBtnText, lang === "en" && styles.langBtnTextActive]}>En</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={[styles.headerRowTextOnly, dirStyles.alignEnd]}>
            <Text style={[styles.headerTitle, dirStyles.textAlign, fontStyles.headerTitle]}>{t("home.appTitle")}</Text>
            <Text style={[styles.headerSubtitle, dirStyles.textAlign, fontStyles.headerSubtitle]}>{t("home.appSubtitle")}</Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <FlatList
        ref={listRef}
        contentContainerStyle={{ paddingBottom: 0 }}
        data={[{ key: "content" }]}
        keyExtractor={(i) => i.key}
        renderItem={() => (
          <View style={styles.section}>
            {homeBanners.length > 0 && (
              <View style={styles.bannerPlacement}>
                <ImageBannerCarousel banners={homeBanners} aspectRatio={2} />
              </View>
            )}

            <Text style={[styles.sectionTitle, dirStyles.textAlign, fontStyles.sectionHeader]}>{t("home.chooseAccountType")}</Text>

            <WalkthroughStep tutorialKey="services_card">
            <TouchableOpacity style={styles.actionCardCompany} activeOpacity={0.9} onPress={goServicesMarketplace}>
              <View style={[styles.actionCardCompanyInner, dirStyles.row]}>
                <View style={[styles.actionIconBoxOrange, dirStyles.iconBoxRadius]}>
                  <Feather name="tool" size={30} color="#fff" />
                </View>
                <View style={styles.companyTextContainer}>
                  <Text style={[styles.actionTitleCompany, dirStyles.textAlign, fontStyles.buttonTitle]}>
                    {isRTL ? "سوق الاعلانات الحرفية و الفنية" : "Services Marketplace"}
                  </Text>
                  <Text style={[styles.actionTextCompany, dirStyles.textAlign, fontStyles.buttonSubtext]}>
                    {isRTL ? "تصفح الخدمات أو أضف خدمتك" : "Browse services or post your service"}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
            </WalkthroughStep>

            {/* ══════════════════════════════════════════════════════════════ */}
            {/* ✅ زر الشركات - خلفية بيضاء والأيقونة برتقالية */}
            {/* ══════════════════════════════════════════════════════════════ */}
            <WalkthroughStep tutorialKey="companies">
            <TouchableOpacity style={styles.actionCardCompany} activeOpacity={0.9} onPress={goCompaniesView}>
              <View style={[styles.actionCardCompanyInner, dirStyles.row]}>
                {/* الجزء البرتقالي مع الأيقونة */}
                <View style={[styles.actionIconBoxOrange, dirStyles.iconBoxRadius]}>
                  <Feather name="briefcase" size={32} color="#fff" />
                </View>

                <View style={styles.companyTextContainer}>
                  <Text style={[styles.actionTitleCompany, dirStyles.textAlign, fontStyles.buttonTitle]}>
                    {t("home.companies") || "الشركات"}
                  </Text>
                  <Text style={[styles.actionTextCompany, dirStyles.textAlign, fontStyles.buttonSubtext]}>
                    {t("home.TEST")}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
            </WalkthroughStep>

            {/* ══════════════════════════════════════════════════════════════ */}
            {/* ✅ الباحثين عن عمل - داخل الكويت */}
            {/* ══════════════════════════════════════════════════════════════ */}
            <WalkthroughStep tutorialKey="jobs_local">
            <TouchableOpacity style={styles.actionCard} activeOpacity={0.9} onPress={goJobSeekerInsideKW}>
              <LinearGradient colors={[ORANGE, "#ff9800"]} style={[styles.actionCardGrad, dirStyles.row]}>
                <View style={[styles.actionIcon, dirStyles.actionIconMargin]}>
                  <Feather name="users" size={32} color="#fff" />
                </View>
                <View style={styles.cardVerticalDivider} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.actionTitle, dirStyles.textAlign, fontStyles.buttonTitle]}>
                    {t("home.jobSeeker_inside")}
                  </Text>
                  <Text style={[styles.actionText, dirStyles.textAlign, fontStyles.buttonSubtext]}>
                    {t("home.jobSeeker_inside_desc")}
                  </Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>
            </WalkthroughStep>

            {/* ══════════════════════════════════════════════════════════════ */}
            {/* ✅ الباحثين عن عمل - من الخارج */}
            {/* ══════════════════════════════════════════════════════════════ */}
            <WalkthroughStep tutorialKey="jobs_intl">
            <TouchableOpacity style={styles.actionCard} activeOpacity={0.9} onPress={goJobSeekerOutsideKW}>
              <LinearGradient colors={["#BE185D", "#9D174D"]} style={[styles.actionCardGrad, dirStyles.row]}>
                <View style={[styles.actionIcon, dirStyles.actionIconMargin]}>
                  <Feather name="globe" size={32} color="#fff" />
                </View>
                <View style={styles.cardVerticalDivider} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.actionTitle, dirStyles.textAlign, fontStyles.buttonTitle]}>
                    {t("home.jobSeeker_outside")}
                  </Text>
                  <Text style={[styles.actionText, dirStyles.textAlign, fontStyles.buttonSubtext]}>
                    {t("home.jobSeeker_outside_desc")}
                  </Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>
            </WalkthroughStep>

            {/* ══════════════════════════════════════════════════════════════ */}
            {/* ✅ الباحثين عن عمل - وظائف إضافية */}
            {/* ══════════════════════════════════════════════════════════════ */}
            <WalkthroughStep tutorialKey="jobs_part">
            <TouchableOpacity style={styles.actionCard} activeOpacity={0.9} onPress={goJobSeekerPartTime}>
              <LinearGradient colors={["#92400E", "#78350F"]} style={[styles.actionCardGrad, dirStyles.row]}>
                <View style={[styles.actionIcon, dirStyles.actionIconMargin]}>
                  <Feather name="clock" size={32} color="#fff" />
                </View>
                <View style={styles.cardVerticalDivider} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.actionTitle, dirStyles.textAlign, fontStyles.buttonTitle]}>
                    {t("home.jobSeeker_partTime")}
                  </Text>
                  <Text style={[styles.actionText, dirStyles.textAlign, fontStyles.buttonSubtext]}>
                    {t("home.jobSeeker_partTime_desc")}
                  </Text>
                  <Text style={[styles.actionTex, dirStyles.textAlign]}>
                    {t("home.jobSeeker_partTime_d")}
                  </Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>
            </WalkthroughStep>
          </View>
        )}
      />

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  headerGrad: { paddingBottom: 2 },

  headerTopRow: {
    paddingHorizontal: 20,
    paddingTop: 0,
    alignItems: "center",
  },
  langToggle: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 999,
    padding: 3,
  },
  langBtn: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  langBtnActive: {
    backgroundColor: "#fff",
  },
  langBtnText: {
    fontSize: 11,
    fontWeight: "800",
    color: "rgba(255,255,255,0.8)",
  },
  langBtnTextActive: {
    color: ORANGE,
  },

  headerRowTextOnly: {
    paddingHorizontal: 20,
    paddingTop: 0,
  },

  headerTitle: {
    fontSize: 28,
    color: "#fff",
    letterSpacing: 0.4,
    textShadowColor: "rgba(0,0,0,0.18)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#fff",
    marginTop: 0,
  },

  section: { paddingHorizontal: 20, paddingVertical: 16 },
  bannerPlacement: { marginHorizontal: -20, marginTop: -16, marginBottom: 8 },
  sectionTitle: { 
    fontSize: 22, 
    color: "#1a237e", 
    marginBottom: 4,
  },

  actionCard: {
    marginTop: 12,
    borderRadius: 16,
    overflow: "hidden",
    elevation: 4,
  },
  actionCardGrad: { alignItems: "center", padding: 18 },

  actionIcon: {},

  cardVerticalDivider: {
    width: 5,
    height: "200%",
    backgroundColor: "rgba(255,255,255,0.9)",
    marginHorizontal: 4,
  },

  actionTitle: { 
    fontSize: 16, 
    color: "#fff", 
    marginBottom: 4,
  },
  actionText: { 
    fontSize: 14, 
    color: "#fff", 
    opacity: 0.95, 
    lineHeight: 20,
  },

  // ✅ ستايلات خاصة بكارد الشركات (خلفية بيضاء + جزء الأيقونة برتقالي)
  actionCardCompany: {
    marginTop: 12,
    borderRadius: 16,
    overflow: "hidden",
    elevation: 4,
    backgroundColor: "#fff",
    borderWidth: 2,
    borderColor: ORANGE,
  },
  actionCardCompanyInner: {
    alignItems: "center",
    backgroundColor: "#fff",
  },
  actionIconBoxOrange: {
    backgroundColor: ORANGE,
    paddingHorizontal: 22,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "stretch",
  },
  companyTextContainer: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  actionTitleCompany: {
    fontSize: 16,
    color: ORANGE,
    marginBottom: 4,
  },
  actionTextCompany: {
    fontSize: 14.3,
    color: ORANGE,
    opacity: 0.95,
    lineHeight: 24.2,
  },

  actionTex: {
    fontSize: 13,
    fontWeight: "900",
    color: "#ffffff",
    backgroundColor: "#92400E",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 0,
    textAlign: "center",
    marginTop: 8,
    alignSelf: "center",
  },

  companyBadgeRow: { marginTop: 8 },
  companyBadge: {
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.6)",
  },
  companyBadgeText: { 
    fontSize: 12, 
    color: "#fff",
  },

});

export {};

