// src/components/GlobalBottomNav.tsx
// ─── Structure: ORIGINAL (preserved) ─────────────────────────────────────────
// ─── Styling:   FIGMA "Choose" component 228:3881 ────────────────────────────
//
// Figma specs:
//  - height: 82px, padding: 16px, gap: 16px
//  - background: white (#ffffff) with 1px top border (#F1F1F2) + top shadow
//  - inactive label/icon color: #939393
//  - active label/icon color: #E47F07
//  - font: Cairo, 14px, weight 600
//  - FAB: white circle, orange gradient fill, orange icon

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  Animated,
  I18nManager,
  Platform,
  Alert,
} from "react-native";
import { useRouter, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { useAuth } from "@/contexts/AuthContext";
import { useChatUnread } from "@/contexts/ChatContext";
import { useI18n, useT } from "@/i18n/I18nProvider";

// ─── Design Tokens ─────────────────────────────────────────────────────────
const ORANGE         = "#FF5B00";   // Peach theme active state & primary accent
const ORANGE_LIGHT   = "#FF8C00";   // Peach FAB gradient top
const INACTIVE       = "#939393";   // inactive tab color (Figma all non-active tabs)
const NAV_BG         = "#FFFFFF";   // bar background
const NAV_BORDER     = "#F1F1F2";   // top hairline border

const isRTL_Static = I18nManager.isRTL;

// ─── NavItem ────────────────────────────────────────────────────────────────
// Keeps ORIGINAL animation logic, updates icon/label color per Figma
function NavItem({
  icon,
  label,
  onPress,
  isActive,
  isCommercial = false,
  badge,
  accessibilityLabel,
}: {
  icon: (color: string) => React.ReactNode;
  label: string;
  onPress: () => void;
  isActive: boolean;
  isCommercial?: boolean;
  badge?: number;
  accessibilityLabel?: string;
}) {
  const animation = useRef(new Animated.Value(isActive ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(animation, {
      toValue: isActive ? 1 : 0,
      useNativeDriver: true,
      friction: 10,
      tension: 60,
    }).start();
  }, [isActive]);

  const scale = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12],
  });

  const iconColor  = isActive ? ORANGE : INACTIVE;
  const labelColor = isActive ? ORANGE : INACTIVE;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={styles.navItem}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Animated.View style={{ transform: [{ scale }], alignItems: "center", gap: 5 }}>
        {/* Icon wrapper — badge overlaid on top-right */}
        <View style={{ position: "relative" }}>
          {icon(iconColor)}
          {badge !== undefined && badge > 0 && (
            <View style={styles.navBadge}>
              <Text style={styles.navBadgeText}>
                {badge > 99 ? "99+" : badge}
              </Text>
            </View>
          )}
        </View>
        <Text
          style={[
            isCommercial ? styles.navLabelCommercial : styles.navLabel,
            { color: labelColor },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
        {/* Active indicator dot */}
        {isActive && <View style={styles.activeDot} />}
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── useSinglePress (ORIGINAL) ───────────────────────────────────────────────
function useSinglePress(delay = 420) {
  const locked = useRef(false);
  return useCallback(
    (fn: () => void) => {
      if (locked.current) return;
      locked.current = true;
      try { fn(); } finally {
        setTimeout(() => { locked.current = false; }, delay);
      }
    },
    [delay]
  );
}

// ─── GlobalBottomNav ─────────────────────────────────────────────────────────
export default function GlobalBottomNav() {
  const router    = useRouter();
  const pathname  = usePathname();
  const insets    = useSafeAreaInsets();
  const single    = useSinglePress();
  const { isAuthenticated, isLoading } = useAuth();
  const { dir }   = useI18n();
  const t         = useT();
  const isRTL     = dir === "rtl";
  const unreadCount = useChatUnread();

  // ── Handlers (ORIGINAL — unchanged) ────────────────────────────────────
  const goHome = useCallback(
    () => single(() => {
      if (isLoading) return;
      if (!isAuthenticated) { router.push("/auth/login" as any); return; }
      router.replace("/" as any);
    }),
    [isLoading, isAuthenticated, router, single]
  );
  const goSearch = useCallback(
    () => single(() => {
      if (isLoading) return;
      if (!isAuthenticated) { router.push("/auth/login" as any); return; }
      router.push("/search" as any);
    }),
    [isLoading, isAuthenticated, router, single]
  );
  const goCommercialAds = useCallback(
    () => single(() => {
      if (isLoading) return;
      if (!isAuthenticated) { router.push("/auth/login" as any); return; }
      router.push("/commercial" as any);
    }),
    [isLoading, isAuthenticated, router, single]
  );
  const goProfile = useCallback(() => {
    single(() => {
      if (isLoading) return;
      if (!isAuthenticated) { router.push("/auth/login" as any); return; }
      router.push("/profile" as any);
    });
  }, [isAuthenticated, isLoading, router, single]);

  const goCreateGateway = useCallback(
    () => single(() => {
      if (isLoading) return;
      if (!isAuthenticated) { router.push("/auth/login" as any); return; }
      Alert.alert(
        t("common.commercialSoonTitle") || (isRTL ? "قريباً" : "Available Soon"),
        t("common.commercialSoonMsg") || (isRTL ? "سيتم إطلاق الإعلانات التجارية قريباً. ترقبوا!" : "Commercial Ads will be available soon. Stay tuned!")
      );
    }),
    [isLoading, isAuthenticated, isRTL, router, single, t]
  );

  // ── Chat tab handler ───────────────────────────────────────────────────
  const goChats = useCallback(() => {
    single(() => {
      if (isLoading) return;
      if (!isAuthenticated) { router.push("/auth/login" as any); return; }
      router.push("/chats" as any);
    });
  }, [isAuthenticated, isLoading, router, single]);

  // ── Labels (ORIGINAL + chats) ──────────────────────────────────────────
  const labels = useMemo(() => ({
    home:       t("bottomNav.home") || (isRTL ? "الرئيسية" : "Home"),
    profile:    t("bottomNav.account") || (isRTL ? "حسابي" : "Account"),
    commercial: t("bottomNav.commercial") || (isRTL ? "الاعلانات التجارية" : "Commercial"),
    chats:      t("bottomNav.chats") || (isRTL ? "المحادثات" : "Chats"),
    search:     t("bottomNav.search") || (isRTL ? "بحث" : "Search"),
    create:     t("bottomNav.add") || (isRTL ? "إضافة" : "Add"),
  }), [t, isRTL]);

  // ── Active path check (ORIGINAL) ───────────────────────────────────────
  const checkActive = (path: string) => {
    if (path === "/") return pathname === "/";
    return pathname.startsWith(path);
  };

  // ── Nav items: Figma 5-tab layout matching design screenshot ─────────────
  // Figma order (RTL, right→left): حسابي | المحادثات | [FAB] | الوظائف | الرئيسية
  const navItems = useMemo(() => {
    const items = [
      {
        key: "chats",
        icon: (c: string) => <Feather name="message-circle" size={23} color={c} />,
        label: labels.chats,
        onPress: goChats,
        isActive: checkActive("/chats"),
        badge: unreadCount,
      },
      {
        key: "search",
        icon: (c: string) => <Feather name="search" size={23} color={c} />,
        label: labels.search,
        onPress: goSearch,
        isActive: checkActive("/search"),
        accessibilityLabel: isRTL ? "البحث" : "Search",
      },
      {
        key: "commercial",
        icon: (c: string) => <MaterialCommunityIcons name="bullhorn-outline" size={26} color={c} />,
        label: labels.commercial,
        onPress: goCommercialAds,
        isActive: checkActive("/commercial"),
        isCommercial: true,
        accessibilityLabel: t("commercialAds.title"),
      },
      {
        key: "home",
        icon: (c: string) => <Feather name="home" size={23} color={c} />,
        label: labels.home,
        onPress: goHome,
        isActive: checkActive("/"),
      },
    ];

    // Centre FAB
    const createBtn = {
      key: "create_gateway",
      isFab: true,
      icon: (c: string) => <Feather name="plus" size={30} color={c} />,
      label: labels.create,
      onPress: goCreateGateway,
      isActive: false,
    };

    // Insert FAB at centre slot (index 2 of 5 items → position 2 in the 6-slot row)
    const ordered = isRTL ? [...items].reverse() : items;
    ordered.splice(2, 0, createBtn as any);
    return ordered;
  }, [goCommercialAds, goHome, goProfile, goSearch, goChats, goCreateGateway, isRTL, labels, t, pathname, unreadCount]);

  // ── Premium pill label animations ──────────────────────────────────────
  // 1. Entrance: scale + opacity fade-in on mount
  const pillEntrance = useRef(new Animated.Value(0)).current;
  // 2. Breathing: slow scale pulse for the pill container
  const pillBreath  = useRef(new Animated.Value(0)).current;
  // 3. Halo bloom: pulsing shadow opacity for the FAB
  const haloBloom   = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Entrance fires once after a short delay
    Animated.sequence([
      Animated.delay(400),
      Animated.spring(pillEntrance, {
        toValue: 1,
        useNativeDriver: true,
        tension: 65,
        friction: 8,
      }),
    ]).start();

    // Breathing pulse loop (1.6 s cycle)
    Animated.loop(
      Animated.sequence([
        Animated.timing(pillBreath, { toValue: 1, duration: 1600, useNativeDriver: true }),
        Animated.timing(pillBreath, { toValue: 0, duration: 1600, useNativeDriver: true }),
      ])
    ).start();

    // Halo bloom loop on the FAB (slightly out-of-phase for organic feel)
    Animated.sequence([
      Animated.delay(200),
      Animated.loop(
        Animated.sequence([
          Animated.timing(haloBloom, { toValue: 1, duration: 1400, useNativeDriver: true }),
          Animated.timing(haloBloom, { toValue: 0, duration: 1400, useNativeDriver: true }),
        ])
      ),
    ]).start();
  }, []);

  const pillEntranceStyle = {
    opacity: pillEntrance,
    transform: [{
      translateY: pillEntrance.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }),
    }],
  };
  // Gentle breath animation is removed for the label to maintain crisp legibility,
  // matching best practices for bottom navigation text clarity.
  // Halo: subtle FAB scale bloom only, no opacity shift
  const haloStyle = {
    transform: [{ scale: haloBloom.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }],
  };

  return (
    <View style={styles.bottomArea}>

      {/* ── FAB — positioned above the bar ─────────────────────────────── */}
      <View
        style={[styles.fabWrapper, { bottom: Math.max(insets.bottom, 0) + 14 }]}
        pointerEvents="box-none"
      >
        {navItems.map((item: any) => {
          if (!item.isFab) return null;
          return (
            // Animated.View wrapping the FAB carries the halo bloom scale
            <Animated.View key="fab_anim" style={haloStyle}>
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={item.onPress}
                style={styles.fabButton}
              >
                <LinearGradient
                  colors={[ORANGE_LIGHT, ORANGE]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.fabGrad}
                >
                  <Feather name="plus" size={32} color="#fff" />
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          );
        })}

        {/* label lives in the tab row placeholder — see below */}
      </View>

      {/* ── Tab Bar — Figma "Choose" white bar ─────────────────────────── */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        {navItems.map((item: any) => {

          // FAB slot — wider invisible placeholder so adjacent icons
          // don't crowd under the floating button
          if (item.isFab) {
            // Render label at the same vertical position as all other tab labels.
            // marginTop = icon-height(23) + gap(5) = 28, matching NavItem's layout.
            return (
              <View key={item.key} style={styles.fabPlaceholder} pointerEvents="none">
                <Text
                  style={styles.fabLabel}
                  numberOfLines={1}
                >
                  {isRTL ? "أضف إعلانك" : "Add your ad"}
                </Text>
              </View>
            );
          }

          return (
            <NavItem
              key={item.key}
              icon={item.icon}
              label={item.label}
              onPress={item.onPress}
              isActive={item.isActive}
              isCommercial={item.isCommercial}
              badge={item.badge}
              accessibilityLabel={item.accessibilityLabel}
            />
          );
        })}
      </View>
    </View>
  );
}

// ─── Styles — Figma "Choose" Component ──────────────────────────────────────
const styles = StyleSheet.create({

  bottomArea: {
    backgroundColor: "transparent",
  },

  bottomBar: {
    backgroundColor: NAV_BG,
    borderTopWidth: 1,
    borderTopColor: NAV_BORDER,
    paddingHorizontal: 6,
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
    minHeight: 82,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 10,
  },

  navItem: {
    alignItems: "center",
    justifyContent: "flex-start",
    flex: 1,
    paddingTop: 4,
    minWidth: 0,
  },

  // Fixed-width spacer matching the FAB's visual footprint
  // so adjacent tabs don't slide under the floating button
  fabPlaceholder: {
    width: 68,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 4,
  },

  navLabel: {
    fontSize: 10,
    lineHeight: 13,
    textAlign: "center",
    fontFamily: isRTL_Static ? "Cairo-SemiBold" : "Inter-Regular",
  },
  navLabelCommercial: {
    fontSize: 8,
    lineHeight: 11,
    textAlign: "center",
    fontFamily: isRTL_Static ? "Cairo-SemiBold" : "Inter-Regular",
  },

  // Active indicator dot below label
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: ORANGE,
    marginTop: 2,
  },

  // ── Unread badge on chat icon (Figma: orange filled, white text) ──
  navBadge: {
    position: "absolute",
    top: -5,
    right: -8,
    backgroundColor: ORANGE,
    borderRadius: 9,
    minWidth: 17,
    height: 17,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  navBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontFamily: "Cairo-Bold",
    lineHeight: 13,
  },

  // FAB
  fabWrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 20,
    elevation: 20,
  },
  fabButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    // Multi-layer bloom: tight sharp halo + wide soft bloom
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 18,
    transform: [{ translateY: -8 }],
  },
  fabGrad: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },

  // ── FAB caption label ─────────────────────────────────────────────────
  // Lives inside the fabPlaceholder slot in the actual tab row — same baseline
  // as every other tab label. marginTop = icon(23) + gap(5) = 28px.
  // Styling: Solid orange without text-shadows or opacity fades to ensure
  // crisp, high-contrast readability matching the navigation bar standards.
  fabLabel: {
    marginTop: 32,
    fontSize: isRTL_Static ? 12 : 10,
    lineHeight: isRTL_Static ? 15 : 13,
    fontFamily: isRTL_Static ? "Tajawal-Black" : "Inter-Black",
    color: "#E27352", // Dark peach
    letterSpacing: 0.2,
    textAlign: "center",
  },
});
