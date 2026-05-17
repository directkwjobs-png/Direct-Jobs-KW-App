import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { View, StyleSheet, TouchableOpacity, Text, Animated, I18nManager, Platform } from "react-native";
import { useRouter, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { useAuth } from "@/contexts/AuthContext";
import { useI18n, useT } from "@/i18n/I18nProvider";
import WalkthroughStep from "@/src/components/WalkthroughStep";
import type { WalkthroughKey } from "@/contexts/WalkthroughContext";

/** 
 * Surgical NavItem component for hover/active animations.
 * Keeps existing styles but adds Animated wrappers.
 */
function NavItem({ 
  icon, 
  label, 
  onPress, 
  isActive, 
  isCommercial = false, 
  accessibilityLabel 
}: { 
  icon: React.ReactNode; 
  label: string; 
  onPress: () => void; 
  isActive: boolean; 
  isCommercial?: boolean;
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
    outputRange: [1, 1.15],
  });

  const opacity = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [0.65, 1], // Dim inactive items slightly for focus
  });

  return (
    <TouchableOpacity 
      onPress={onPress} 
      activeOpacity={0.8} 
      style={styles.navItem}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Animated.View style={{ transform: [{ scale }], opacity, alignItems: "center", gap: 6 }}>
        {icon}
        <Text style={isCommercial ? styles.navLabelCommercial : styles.navLabel} numberOfLines={1}>
          {label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

function useSinglePress(delay = 420) {
  const locked = useRef(false);
  return useCallback(
    (fn: () => void) => {
      if (locked.current) return;
      locked.current = true;
      try {
        fn();
      } finally {
        setTimeout(() => {
          locked.current = false;
        }, delay);
      }
    },
    [delay]
  );
}

const isRTL_Static = I18nManager.isRTL;

export default function GlobalBottomNav() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const single = useSinglePress();
  const { isAuthenticated, isLoading } = useAuth();
  const { dir } = useI18n();
  const t = useT();
  const isRTL = dir === "rtl";

  const goHome = useCallback(() => single(() => router.replace("/" as any)), [router, single]);
  const goSearch = useCallback(() => single(() => router.push("/search" as any)), [router, single]);
  const goCommercialAds = useCallback(() => single(() => router.push("/commercial" as any)), [router, single]);
  const goProfile = useCallback(() => {
    single(() => {
      if (isLoading) return;
      if (!isAuthenticated) {
        router.push("/auth/login" as any);
        return;
      }
      router.push("/profile" as any);
    });
  }, [isAuthenticated, isLoading, router, single]);

  const labels = useMemo(
    () => ({
      home: isRTL ? "الرئيسية" : "Home",
      profile: isRTL ? "الحساب" : "Profile",
      commercial: isRTL ? "الاعلانات التجارية" : "Commercial Ads",
      search: isRTL ? "بحث" : "Search",
      create: isRTL ? "إضافة" : "Add",
    }),
    [isRTL]
  );

  const goCreateGateway = useCallback(() => single(() => router.push("/create-gateway" as any)), [router, single]);

  // Surgical check for active navigation path
  const checkActive = (path: string) => {
    if (path === "/") return pathname === "/";
    return pathname.startsWith(path);
  };

  const navItems = useMemo(() => {
    const items = [
      {
        key: "profile",
        icon: <Feather name="user" size={24} color="#fff" />,
        label: labels.profile,
        onPress: goProfile,
        isActive: checkActive("/profile"),
      },
      {
        key: "home",
        icon: <Feather name="home" size={24} color="#fff" />,
        label: labels.home,
        onPress: goHome,
        isActive: checkActive("/"),
      },
      {
        key: "commercial",
        icon: <MaterialCommunityIcons name="bullhorn-outline" size={28} color="#fff" />,
        label: labels.commercial,
        onPress: goCommercialAds,
        isActive: checkActive("/commercial"),
        isCommercial: true,
        accessibilityLabel: t("commercialAds.title"),
      },
      {
        key: "search",
        icon: <Feather name="search" size={26} color="#fff" />,
        label: labels.search,
        onPress: goSearch,
        isActive: checkActive("/search"),
      }
    ];

    // Inject the Floating Action Button exactly in the middle
    const createBtn = {
      key: "create_gateway",
      isFab: true,
      icon: <Feather name="plus" size={32} color="#f57c00" />,
      label: labels.create,
      onPress: goCreateGateway,
      isActive: false,
    };

    const ordered = isRTL ? [...items].reverse() : items;
    ordered.splice(2, 0, createBtn as any); // Insert at index 2 (middle of 4)
    return ordered;
  }, [goCommercialAds, goHome, goProfile, goSearch, goCreateGateway, isRTL, labels, t, pathname]);

  return (
    <View style={styles.bottomArea}>
      {/* Absolute positioning wrapper for the FAB to overflow the navbar */}
      <View style={[styles.fabWrapper, { bottom: Math.max(insets.bottom, 0) + 15 }]} pointerEvents="box-none">
        {navItems.map((item: any) => {
          if (!item.isFab) return null;
          return (
            <WalkthroughStep key="fab" tutorialKey="nav_create">
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={item.onPress}
                style={styles.fabButton}
              >
                <View style={styles.fabInner}>
                  {item.icon}
                </View>
              </TouchableOpacity>
            </WalkthroughStep>
          );
        })}
      </View>

      <LinearGradient 
        colors={["#f57c00", "#fb8c00"]} 
        start={{ x: 0, y: 0 }} 
        end={{ x: 1, y: 0 }} 
        style={[styles.bottomBarGradient, { paddingBottom: Math.max(insets.bottom, 0) }]}
      >
        <View style={styles.bottomBar}>
          {navItems.map((item: any) => {
            if (item.isFab) {
              // Render an empty invisible placeholder taking exactly 1 flex slot
              return <View key={item.key} style={styles.navItem} pointerEvents="none" />;
            }

            // ✅ Walkthrough target key mapping
            const tutorialKeyMap: Record<string, WalkthroughKey> = {
              profile: "nav_profile",
              commercial: "nav_commercial",
              search: "nav_search",
            };
            const tutKey = tutorialKeyMap[item.key];

            if (tutKey) {
              return (
                <WalkthroughStep key={item.key} tutorialKey={tutKey} style={{ flex: 1 }}>
                  <NavItem
                    icon={item.icon}
                    label={item.label}
                    onPress={item.onPress}
                    isActive={item.isActive}
                    isCommercial={item.isCommercial}
                    accessibilityLabel={item.accessibilityLabel}
                  />
                </WalkthroughStep>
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
                accessibilityLabel={item.accessibilityLabel}
              />
            );
          })}
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  bottomArea: {
    backgroundColor: "transparent",
  },
  bottomBarGradient: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: "hidden",
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-around",
  },
  navItem: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
  },
  navLabel: {
    color: "#fff",
    fontSize: 13,
    lineHeight: 16,
    textAlign: "center",
    fontFamily: isRTL_Static ? 'Almarai-Bold' : 'Inter-Bold',
    fontWeight: Platform.OS === 'ios' ? undefined : '800',
  },
  navLabelCommercial: {
    color: "#fff",
    fontSize: 9,
    lineHeight: 12,
    textAlign: "center",
    fontFamily: isRTL_Static ? 'Almarai-Bold' : 'Inter-Bold',
    fontWeight: Platform.OS === 'ios' ? undefined : '800',
  },
  fabWrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "flex-end",
    zIndex: 10,
    elevation: 10,
  },
  fabButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    // Shift it upward slightly out of the navbar
    transform: [{ translateY: -10 }],
  },
  fabInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#fff",
    borderWidth: 2,
    borderColor: "#ffe0b2", // Light orange tint on border
    alignItems: "center",
    justifyContent: "center",
  },
});

