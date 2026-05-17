// app/_layout.tsx
import "react-native-gesture-handler";
import React, { useEffect, useRef, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { prefetchCatalogData } from "@/src/lib/catalogPrefetch";
import {
  I18nManager,
  View,
  StyleSheet,
  Animated,
  Easing,
  Dimensions,
  Text,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { 
  useFonts,
  Almarai_400Regular,
  Almarai_700Bold,
  Almarai_800ExtraBold 
} from '@expo-google-fonts/almarai';
import { 
  Inter_400Regular, 
  Inter_700Bold, 
  Inter_900Black 
} from '@expo-google-fonts/inter';

import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { JobsProvider } from "@/contexts/JobsContext";
import { GlobalCatalogFilterProvider } from "@/contexts/GlobalCatalogFilterContext";
import { SmartFilterOverlayProvider } from "@/contexts/SmartFilterOverlayContext";
import { WalkthroughProvider } from "@/contexts/WalkthroughContext";
import GlobalSmartFilterHost from "@/src/components/GlobalSmartFilterHost";
import GlobalBottomNav from "@/src/components/GlobalBottomNav";
import SpotlightView from "@/src/components/SpotlightView";
import { I18nProvider, useI18n, useT } from "@/i18n/I18nProvider";
import VideoSplash from "@/src/components/VideoSplash";
import { GlobalAlertProvider } from "@/src/contexts/GlobalAlertContext";
import { DeviceCompatibilityProvider } from "@/contexts/DeviceCompatibilityContext";

// ✅ keep native splash until we hide it
SplashScreen.preventAutoHideAsync().catch(() => {});

if (I18nManager.allowRTL) {
  I18nManager.allowRTL(false);
}
if (I18nManager.forceRTL) {
  I18nManager.forceRTL(false);
}
if (I18nManager.swapLeftAndRightInRTL) {
  I18nManager.swapLeftAndRightInRTL(false);
}

const queryClient = new QueryClient();

const { width } = Dimensions.get("window");

// ✅ Splash duration = 10 seconds
const SPLASH_DURATION_MS = 3_000;


// ═══════════════════════════════════════════════════════════════
// 🎯 SAME SPLASH FROM onboarding.tsx (COPY/PASTE)
// ═══════════════════════════════════════════════════════════════

function AppIntroSplash({
  onFinish,
}: {
  onFinish: () => void;
}) {
  return <VideoSplash onFinish={onFinish} />;
}

const splashStyles = StyleSheet.create({}); // Empty as we moved styles to VideoSplash

// ═══════════════════════════════════════════════════════════════
// NAV
// ═══════════════════════════════════════════════════════════════

function pathnameOmitsGlobalBottomNav(pathname: string | undefined) {
  if (!pathname) return false;
  if (pathname === "/onboarding" || pathname === "/payment-result") return true;
  if (pathname.endsWith("/payment")) return true;
  return false;
}

function RootLayoutNav() {
  const t = useT();

  return (
    <Stack
      screenOptions={{
        headerBackTitle: t("common.back", { defaultValue: "Back" } as any),
        headerShown: false,
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="auth/login" />
      <Stack.Screen name="auth/register" />
      <Stack.Screen name="auth/verify" />
      <Stack.Screen name="sectors/select" />
      <Stack.Screen name="sectors/[id]" />
      <Stack.Screen name="jobs/[id]" />
      <Stack.Screen name="my-ads/index" />
      <Stack.Screen name="my-ads/[id]" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

function AppShell({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { isReady: i18nReady } = useI18n();
  const { isLoading: authLoading } = useAuth();

  const pathname = usePathname();
  const omitBottomNav = pathnameOmitsGlobalBottomNav(pathname);

  const [showIntro, setShowIntro] = useState(true);

  // ✅ Hide native splash only when everything is loaded
  useEffect(() => {
    if (fontsLoaded && i18nReady && !authLoading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, i18nReady, authLoading]);

  // If providers aren't ready yet, keep the tree stable but hide the shell
  const appIsReady = fontsLoaded && i18nReady;

  return (
    <LinearGradient
      colors={["#f57c00", "#fb8c00"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={{ flex: 1 }}
    >
      <StatusBar style="light" backgroundColor="#f57c00" />
      <View style={{ flex: 1, backgroundColor: "#f5f5f5" }}>
        {appIsReady ? <RootLayoutNav /> : <View style={{ flex: 1, backgroundColor: "#fb8c00" }} />}
      </View>
      
      <GlobalSmartFilterHost />
      {appIsReady && !omitBottomNav && <GlobalBottomNav />}

      {showIntro && (
        <AppIntroSplash
          onFinish={() => {
            setTimeout(() => {
              setShowIntro(false);
            }, 300);
          }}
        />
      )}

      {/* ✅ Walkthrough overlay — only active on Home or for global nav targets */}
      {appIsReady && pathname === "/" && <SpotlightView />}
    </LinearGradient>
  );
}

export default function RootLayout() {
  const catalogPrefetchStartedRef = useRef(false);

  const [fontsLoaded] = useFonts({
    'Almarai-Regular': Almarai_400Regular,
    'Almarai-Bold': Almarai_700Bold,
    'Almarai-ExtraBold': Almarai_800ExtraBold,
    'Inter-Regular': Inter_400Regular,
    'Inter-Bold': Inter_700Bold,
    'Inter-Black': Inter_900Black,
  });

  useEffect(() => {
    if (catalogPrefetchStartedRef.current) return;
    catalogPrefetchStartedRef.current = true;
    prefetchCatalogData().catch(() => {});
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <DeviceCompatibilityProvider>
            <I18nProvider>
              <AuthProvider>
                <GlobalCatalogFilterProvider>
                  <SmartFilterOverlayProvider>
                    <JobsProvider>
                      <WalkthroughProvider>
                        <GlobalAlertProvider>
                          <AppShell fontsLoaded={fontsLoaded} />
                        </GlobalAlertProvider>
                      </WalkthroughProvider>
                    </JobsProvider>
                  </SmartFilterOverlayProvider>
                </GlobalCatalogFilterProvider>
              </AuthProvider>
            </I18nProvider>
          </DeviceCompatibilityProvider>
        </GestureHandlerRootView>
      </QueryClientProvider>
    </View>
  );
}

