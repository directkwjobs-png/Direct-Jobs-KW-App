import "react-native-url-polyfill/auto";
// app/_layout.tsx
import "react-native-gesture-handler";
import React, { useEffect, useRef, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { requestTrackingPermissionsAsync } from 'expo-tracking-transparency';
import { Settings } from 'react-native-fbsdk-next';
import { prefetchCatalogData } from "@/src/lib/catalogPrefetch";
import {
  I18nManager,
  View,
  StyleSheet,
  Animated,
  Easing,
  Dimensions,
  Text,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";

// Disable global font scaling to prevent Android "enlarged UI" overlap issues
interface TextWithDefaultProps extends React.FC<any> {
  defaultProps?: any;
}
if (Text && (Text as unknown as TextWithDefaultProps).defaultProps == null) {
  (Text as unknown as TextWithDefaultProps).defaultProps = {};
}
if (Text) {
  (Text as unknown as TextWithDefaultProps).defaultProps.allowFontScaling = false;
}
if (TextInput && (TextInput as unknown as TextWithDefaultProps).defaultProps == null) {
  (TextInput as unknown as TextWithDefaultProps).defaultProps = {};
}
if (TextInput) {
  (TextInput as unknown as TextWithDefaultProps).defaultProps.allowFontScaling = false;
}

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
import {
  Cairo_200ExtraLight,
  Cairo_300Light,
  Cairo_400Regular,
  Cairo_500Medium,
  Cairo_600SemiBold,
  Cairo_700Bold,
  Cairo_900Black,
} from '@expo-google-fonts/cairo';
import { Tajawal_900Black } from '@expo-google-fonts/tajawal';

import { Brand } from "@/src/theme/designTokens";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { JobsProvider } from "@/contexts/JobsContext";
import { MarketProvider } from "@/contexts/MarketContext";
import { GlobalCatalogFilterProvider } from "@/contexts/GlobalCatalogFilterContext";
import { SmartFilterOverlayProvider } from "@/contexts/SmartFilterOverlayContext";
import GlobalSmartFilterHost from "@/src/components/GlobalSmartFilterHost";
import GlobalBottomNav from "@/src/components/GlobalBottomNav";
import { I18nProvider, useI18n, useT } from "@/i18n/I18nProvider";
import VideoSplash from "@/src/components/VideoSplash";
import { GlobalAlertProvider } from "@/src/contexts/GlobalAlertContext";
import { DeviceCompatibilityProvider } from "@/contexts/DeviceCompatibilityContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { ChatProvider } from "@/contexts/ChatContext";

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
  if (pathname.startsWith("/auth")) return true;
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
      <Stack.Screen name="notifications" />
      <Stack.Screen name="chats/index" />
      <Stack.Screen name="chats/[id]" />
      <Stack.Screen name="onboarding" options={{ contentStyle: { backgroundColor: "transparent" } }} />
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
      // Small delay to ensure the fallback background is visible if needed
      setTimeout(() => {
        SplashScreen.hideAsync().catch(() => {});
      }, 50);
    }
  }, [fontsLoaded, i18nReady, authLoading]);

  // If providers aren't ready yet, keep the tree stable but hide the shell
  const appIsReady = fontsLoaded && i18nReady;

  return (
    <LinearGradient
      colors={[Brand.primary, Brand.accent]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <StatusBar style="light" />
        <View style={{ flex: 1, backgroundColor: Brand.accent }}>
          {appIsReady ? <RootLayoutNav /> : <View style={{ flex: 1, backgroundColor: Brand.accent }} />}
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
      </KeyboardAvoidingView>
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
    'Cairo-ExtraLight': Cairo_200ExtraLight,
    'Cairo-Light': Cairo_300Light,
    'Cairo-Regular': Cairo_400Regular,
    'Cairo-Medium': Cairo_500Medium,
    'Cairo-SemiBold': Cairo_600SemiBold,
    'Cairo-Bold': Cairo_700Bold,
    'Cairo-Black': Cairo_900Black,
    'Cairo': Cairo_400Regular,
    'Tajawal-Black': Tajawal_900Black,
  });

  useEffect(() => {
    if (catalogPrefetchStartedRef.current) return;
    catalogPrefetchStartedRef.current = true;
    prefetchCatalogData().catch(() => {});
  }, []);

  useEffect(() => {
    const initializeFacebookSDK = async () => {
      try {
        const { status } = await requestTrackingPermissionsAsync();
        Settings.initializeSDK();
        if (status === 'granted') {
          Settings.setAdvertiserTrackingEnabled(true);
        }
      } catch (err) {
        console.warn('Facebook SDK initialization error:', err);
      }
    };
    initializeFacebookSDK();
  }, []);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <View style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <DeviceCompatibilityProvider>
            <I18nProvider>
              <MarketProvider>
                <AuthProvider>
                  <NotificationProvider>
                    <ChatProvider>
                      <GlobalCatalogFilterProvider>
                        <SmartFilterOverlayProvider>
                          <JobsProvider>
                            <GlobalAlertProvider>
                              <AppShell fontsLoaded={fontsLoaded} />
                            </GlobalAlertProvider>
                          </JobsProvider>
                        </SmartFilterOverlayProvider>
                      </GlobalCatalogFilterProvider>
                    </ChatProvider>
                  </NotificationProvider>
                </AuthProvider>
              </MarketProvider>
            </I18nProvider>
          </DeviceCompatibilityProvider>
        </GestureHandlerRootView>
      </QueryClientProvider>
    </View>
  );
}

