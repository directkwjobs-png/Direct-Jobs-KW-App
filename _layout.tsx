// app/_layout.tsx
import "react-native-gesture-handler";
import React, { useEffect, useRef, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { prefetchCatalogData } from "./src/lib/catalogPrefetch";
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
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "@/contexts/AuthContext";
import { JobsProvider } from "@/contexts/JobsContext";
import { GlobalCatalogFilterProvider } from "@/contexts/GlobalCatalogFilterContext";
import { SmartFilterOverlayProvider } from "@/contexts/SmartFilterOverlayContext";
import { WalkthroughProvider, useWalkthrough } from "@/contexts/WalkthroughContext";
import GlobalSmartFilterHost from "@/src/components/GlobalSmartFilterHost";
import GlobalBottomNav from "@/src/components/GlobalBottomNav";
import SpotlightView from "@/src/components/SpotlightView";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { I18nProvider } from "@/i18n/I18nProvider";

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
  durationMs = SPLASH_DURATION_MS,
}: {
  onFinish: () => void;
  durationMs?: number;
}) {
  const containerOpacity = useRef(new Animated.Value(1)).current;

  const dScale = useRef(new Animated.Value(0)).current;
  const dRotateY = useRef(new Animated.Value(90)).current;
  const dOpacity = useRef(new Animated.Value(0)).current;

  const directLetters = "DIRECT".split("");
  const directAnims = useRef(
    directLetters.map(() => ({
      translateY: new Animated.Value(50),
      opacity: new Animated.Value(0),
      scale: new Animated.Value(0.3),
    }))
  ).current;

  const jobsOpacity = useRef(new Animated.Value(0)).current;
  const jobsTranslateY = useRef(new Animated.Value(30)).current;
  const jobsScale = useRef(new Animated.Value(0.8)).current;

  const underlineScaleX = useRef(new Animated.Value(0)).current;

  const glowOpacity = useRef(new Animated.Value(0)).current;
  const glowScale = useRef(new Animated.Value(0.8)).current;

  const bgCircle1 = useRef(new Animated.Value(0)).current;
  const bgCircle2 = useRef(new Animated.Value(0)).current;

  const timersRef = useRef<any[]>([]);
  const loopsRef = useRef<Animated.CompositeAnimation[]>([]);

  useEffect(() => {
    const pushTimer = (t: any) => timersRef.current.push(t);

    const loop1 = Animated.loop(
      Animated.sequence([
        Animated.timing(bgCircle1, {
          toValue: 1,
          duration: 2000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bgCircle1, {
          toValue: 0,
          duration: 2000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loopsRef.current.push(loop1);
    loop1.start();

    pushTimer(
      setTimeout(() => {
        const loop2 = Animated.loop(
          Animated.sequence([
            Animated.timing(bgCircle2, {
              toValue: 1,
              duration: 2500,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
            Animated.timing(bgCircle2, {
              toValue: 0,
              duration: 2500,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
          ])
        );
        loopsRef.current.push(loop2);
        loop2.start();
      }, 500)
    );

    Animated.parallel([
      Animated.spring(dScale, {
        toValue: 1,
        speed: 4,
        bounciness: 15,
        useNativeDriver: true,
      }),
      Animated.timing(dRotateY, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.back(1.5)),
        useNativeDriver: true,
      }),
      Animated.timing(dOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();

    pushTimer(
      setTimeout(() => {
        const glowLoop = Animated.loop(
          Animated.sequence([
            Animated.parallel([
              Animated.timing(glowOpacity, {
                toValue: 0.6,
                duration: 1000,
                useNativeDriver: true,
              }),
              Animated.timing(glowScale, {
                toValue: 1.1,
                duration: 1000,
                useNativeDriver: true,
              }),
            ]),
            Animated.parallel([
              Animated.timing(glowOpacity, {
                toValue: 0.2,
                duration: 1000,
                useNativeDriver: true,
              }),
              Animated.timing(glowScale, {
                toValue: 0.9,
                duration: 1000,
                useNativeDriver: true,
              }),
            ]),
          ])
        );
        loopsRef.current.push(glowLoop);
        glowLoop.start();
      }, 400)
    );

    directAnims.forEach((anim, i) => {
      pushTimer(
        setTimeout(() => {
          Animated.parallel([
            Animated.spring(anim.translateY, {
              toValue: 0,
              speed: 12,
              bounciness: 14,
              useNativeDriver: true,
            }),
            Animated.timing(anim.opacity, {
              toValue: 1,
              duration: 200,
              useNativeDriver: true,
            }),
            Animated.spring(anim.scale, {
              toValue: 1,
              speed: 10,
              bounciness: 16,
              useNativeDriver: true,
            }),
          ]).start();
        }, 500 + i * 100)
      );
    });

    pushTimer(
      setTimeout(() => {
        Animated.parallel([
          Animated.timing(jobsOpacity, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.spring(jobsTranslateY, {
            toValue: 0,
            speed: 10,
            bounciness: 12,
            useNativeDriver: true,
          }),
          Animated.spring(jobsScale, {
            toValue: 1,
            speed: 8,
            bounciness: 10,
            useNativeDriver: true,
          }),
        ]).start();
      }, 1200)
    );

    pushTimer(
      setTimeout(() => {
        Animated.spring(underlineScaleX, {
          toValue: 1,
          speed: 6,
          bounciness: 8,
          useNativeDriver: true,
        }).start();
      }, 1500)
    );

    // ✅ closes after 10 seconds
    const fadeMs = 450;
    const holdMs = Math.max(0, durationMs - fadeMs);
    pushTimer(
      setTimeout(() => {
        Animated.timing(containerOpacity, {
          toValue: 0,
          duration: fadeMs,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start(() => onFinish());
      }, holdMs)
    );

    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
      loopsRef.current.forEach((a) => a.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dRotateYDeg = dRotateY.interpolate({
    inputRange: [0, 90],
    outputRange: ["0deg", "90deg"],
  });
  const bgCircle1Scale = bgCircle1.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.3],
  });
  const bgCircle1Opacity = bgCircle1.interpolate({
    inputRange: [0, 1],
    outputRange: [0.1, 0.25],
  });
  const bgCircle2Scale = bgCircle2.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.4],
  });
  const bgCircle2Opacity = bgCircle2.interpolate({
    inputRange: [0, 1],
    outputRange: [0.08, 0.2],
  });

  return (
    <Animated.View style={[splashStyles.container, { opacity: containerOpacity }]}>
      <LinearGradient
        colors={["#FF9800", "#F57C00", "#EF6C00", "#E65100"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View
        pointerEvents="none"
        style={[
          splashStyles.bgCircle,
          splashStyles.bgCircle1,
          { transform: [{ scale: bgCircle1Scale }], opacity: bgCircle1Opacity },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          splashStyles.bgCircle,
          splashStyles.bgCircle2,
          { transform: [{ scale: bgCircle2Scale }], opacity: bgCircle2Opacity },
        ]}
      />

      <Animated.View
        pointerEvents="none"
        style={[
          splashStyles.glow,
          { opacity: glowOpacity, transform: [{ scale: glowScale }] },
        ]}
      />

      <View style={splashStyles.logoContainer}>
        <Animated.View
          style={[
            splashStyles.dContainer,
            { transform: [{ scale: dScale }, { rotateY: dRotateYDeg }], opacity: dOpacity },
          ]}
        >
          <View style={splashStyles.dVerticalBar} />
          <View style={splashStyles.dTopBar} />
          <View style={splashStyles.dCurve} />
          <View style={splashStyles.dBottomBar} />

          <View style={splashStyles.directContainer}>
            {directLetters.map((letter, i) => (
              <Animated.Text
                key={i}
                style={[
                  splashStyles.directLetter,
                  {
                    transform: [
                      { translateY: directAnims[i].translateY },
                      { scale: directAnims[i].scale },
                    ],
                    opacity: directAnims[i].opacity,
                  },
                ]}
              >
                {letter}
              </Animated.Text>
            ))}
          </View>
        </Animated.View>

        <Animated.View
          style={[
            splashStyles.jobsContainer,
            { transform: [{ translateY: jobsTranslateY }, { scale: jobsScale }], opacity: jobsOpacity },
          ]}
        >
          <Text style={splashStyles.jobsText}>JOBS KW</Text>
          <Animated.View
            style={[splashStyles.underline, { transform: [{ scaleX: underlineScaleX }] }]}
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const splashStyles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
  },
  bgCircle: {
    position: "absolute",
    borderRadius: 9999,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  bgCircle1: {
    width: width * 1.2,
    height: width * 1.2,
    top: -width * 0.3,
    left: -width * 0.3,
  },
  bgCircle2: {
    width: width * 0.9,
    height: width * 0.9,
    bottom: -width * 0.2,
    right: -width * 0.2,
  },
  glow: {
    position: "absolute",
    width: width * 0.8,
    height: width * 0.8,
    borderRadius: width * 0.4,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
  },
  logoContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  dContainer: {
    width: width * 0.55,
    height: width * 0.65,
    position: "relative",
  },
  dVerticalBar: {
    position: "absolute",
    top: 0,
    left: 0,
    width: width * 0.1,
    height: "100%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
  },
  dTopBar: {
    position: "absolute",
    top: 0,
    left: width * 0.05,
    width: width * 0.22,
    height: width * 0.07,
    backgroundColor: "#FFFFFF",
  },
  dCurve: {
    position: "absolute",
    top: 0,
    right: 0,
    width: width * 0.28,
    height: "100%",
    backgroundColor: "#FFFFFF",
    borderTopRightRadius: width * 0.32,
    borderBottomRightRadius: width * 0.32,
  },
  dBottomBar: {
    position: "absolute",
    bottom: 0,
    left: width * 0.05,
    width: width * 0.22,
    height: width * 0.07,
    backgroundColor: "#FFFFFF",
  },
  directContainer: {
    position: "absolute",
    left: width * 0.022,
    top: width * 0.08,
    height: width * 0.49,
    width: width * 0.055,
    justifyContent: "space-between",
    alignItems: "center",
  },
  directLetter: {
    fontSize: width * 0.052,
    fontWeight: "900",
    color: "#FF9800",
    textShadowColor: "rgba(0, 0, 0, 0.15)",
    textShadowOffset: { width: 0.5, height: 0.5 },
    textShadowRadius: 1,
  },
  jobsContainer: {
    marginTop: 10,
    alignItems: "center",
  },
  jobsText: {
    fontSize: width * 0.065,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 2,
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  underline: {
    marginTop: 8,
    width: width * 0.45,
    height: 4,
    backgroundColor: "#FFFFFF",
    borderRadius: 2,
  },
});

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
  return (
    <Stack
      screenOptions={{
        headerBackTitle: "رجوع",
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
      <Stack.Screen name="profile" />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

function AppShell() {
  const [showIntro, setShowIntro] = useState(true);
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const omitBottomNav = pathnameOmitsGlobalBottomNav(pathname);
  const { startWalkthrough } = useWalkthrough();

  return (
    <LinearGradient
      colors={["#f57c00", "#fb8c00"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={{ flex: 1 }}
    >
      <StatusBar style="light" backgroundColor="#f57c00" />
      <View style={{ flex: 1, backgroundColor: "#f5f5f5" }}>
        <RootLayoutNav />
      </View>
      <GlobalSmartFilterHost />
      {!omitBottomNav && <GlobalBottomNav />}

      {showIntro && (
        <AppIntroSplash
          durationMs={SPLASH_DURATION_MS}
          onFinish={() => setShowIntro(false)}
        />
      )}

      {/* ✅ Walkthrough overlay — only active on Home or for global nav targets */}
      {pathname === "/" && <SpotlightView />}
    </LinearGradient>
  );
}

export default function RootLayout() {
  const catalogPrefetchStartedRef = useRef(false);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  useEffect(() => {
    if (catalogPrefetchStartedRef.current) return;
    catalogPrefetchStartedRef.current = true;
    prefetchCatalogData().catch(() => {});
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <I18nProvider>
            <AuthProvider>
              <GlobalCatalogFilterProvider>
                <SmartFilterOverlayProvider>
                  <JobsProvider>
                    <WalkthroughProvider>
                      <AppShell />
                    </WalkthroughProvider>
                  </JobsProvider>
                </SmartFilterOverlayProvider>
              </GlobalCatalogFilterProvider>
            </AuthProvider>
          </I18nProvider>
        </GestureHandlerRootView>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

