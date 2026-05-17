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
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useT, useI18n } from "@/i18n/I18nProvider";
import { useBannersQuery } from "@/src/lib/banners";
import ImageBannerCarousel from "@/src/components/ImageBannerCarousel";

const ORANGE = "#f57c00";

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
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const { data: banners = [] } = useBannersQuery("companies");

  const dirStyles = useMemo(() => {
    return {
      row: { flexDirection: isRTL ? "row-reverse" : "row" } as const,
      textAlign: { textAlign: isRTL ? "right" : "left" } as const,
      alignEnd: { alignItems: isRTL ? "flex-end" : "flex-start" } as const,
      actionIconMargin: isRTL
        ? ({ marginLeft: 10, marginRight: 12 } as const)
        : ({ marginLeft: 12, marginRight: 10 } as const),
    };
  }, [isRTL]);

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
      <StatusBar barStyle="light-content" translucent={Platform.OS === "android"} backgroundColor="transparent" />

      <LinearGradient colors={["#ff9800", "#fb8c00", ORANGE]} style={styles.headerGrad}>
        <SafeAreaView edges={["top"]}>
          {/* زر الرجوع */}
          <View style={[styles.headerTopRow, dirStyles.row]}>
            <TouchableOpacity onPress={goBack} activeOpacity={0.85} style={styles.backBtn}>
              <Feather name="arrow-left" size={20} color="#fff" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
          </View>

          <View style={[styles.headerRowTextOnly, dirStyles.alignEnd]}>
            <Text style={[styles.headerTitle, dirStyles.textAlign]}>
              {t("home.appTitle") }
            </Text>
            <Text style={[styles.headerSubtitle, dirStyles.textAlign]}>
              {t("home.appSubtitle")}
            </Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View style={styles.section}>
          {banners.length > 0 && (
            <View style={styles.bannerPlacement}>
              <ImageBannerCarousel banners={banners} aspectRatio={3} />
            </View>
          )}

          <Text style={[styles.sectionTitle, dirStyles.textAlign]}>
            {t("home.chooseAccountType")}
          </Text>

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* ✅ شاهد إعلانات الباحثين داخل الكويت */}
        {/* ══════════════════════════════════════════════════════════════ */}
        <TouchableOpacity style={styles.actionCard} activeOpacity={0.9} onPress={goViewInsideKW}>
          <LinearGradient colors={[ORANGE, "#ff9800"]} style={[styles.actionCardGrad, dirStyles.row]}>
            <View style={[styles.actionIcon, dirStyles.actionIconMargin]}>
              <Feather name="users" size={32} color="#fff" />
            </View>
            <View style={styles.cardVerticalDivider} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.actionTitle, dirStyles.textAlign]}>
              {t("view.t1")}
              </Text>
              <Text style={[styles.actionText, dirStyles.textAlign]}>
              {t("view.t2")}
              </Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* ✅ شاهد إعلانات الباحثين من الخارج */}
        {/* ══════════════════════════════════════════════════════════════ */}
        <TouchableOpacity style={styles.actionCard} activeOpacity={0.9} onPress={goViewOutsideKW}>
          <LinearGradient colors={["#BE185D", "#9D174D"]} style={[styles.actionCardGrad, dirStyles.row]}>
            <View style={[styles.actionIcon, dirStyles.actionIconMargin]}>
              <Feather name="globe" size={32} color="#fff" />
            </View>
            <View style={styles.cardVerticalDivider} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.actionTitle, dirStyles.textAlign]}>
              {t("view.t3")}
              </Text>
              <Text style={[styles.actionText, dirStyles.textAlign]}>
              {t("view.t4")}
              </Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* ✅ شاهد إعلانات الوظائف الإضافية */}
        {/* ══════════════════════════════════════════════════════════════ */}
        <TouchableOpacity style={styles.actionCard} activeOpacity={0.9} onPress={goViewPartTime}>
          <LinearGradient colors={["#92400E", "#78350F"]} style={[styles.actionCardGrad, dirStyles.row]}>
            <View style={[styles.actionIcon, dirStyles.actionIconMargin]}>
              <Feather name="clock" size={32} color="#fff" />
            </View>
            <View style={styles.cardVerticalDivider} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.actionTitle, dirStyles.textAlign]}>
              {t("view.t5")}
              </Text>
              <Text style={[styles.actionText, dirStyles.textAlign]}>
              {t("view.t6")}
              </Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  
  headerGrad: { paddingBottom: 4 },

  headerTopRow: {
    paddingHorizontal: 12,
    paddingTop: 2,
    alignItems: "center",
    justifyContent: "flex-start",
  },

  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },

  headerRowTextOnly: {
    paddingHorizontal: 20,
    paddingTop: 2,
  },

  headerTitle: {
    fontSize: 28,
    fontWeight: "900",
    color: "#fff",
    letterSpacing: 0.4,
    textShadowColor: "rgba(0,0,0,0.18)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  headerSubtitle: {
    fontSize: 18,
    color: "#fff",
    marginTop: 6,
    fontWeight: "700",
  },

  section: { paddingHorizontal: 20, paddingVertical: 16 },
  bannerPlacement: { marginHorizontal: -20, marginTop: -16, marginBottom: 8 },
  sectionTitle: { fontSize: 22, fontWeight: "800", color: "#1a237e", marginBottom: 4 },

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

  actionTitle: { fontSize: 15, fontWeight: "800", color: "#fff", marginBottom: 4 },
  actionText: { fontSize: 16, color: "#fff", opacity: 0.95, lineHeight: 20 },
});


