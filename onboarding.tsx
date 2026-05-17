// app/onboarding.tsx
// ✨ PREMIUM ONBOARDING - Splash مع الشعار ثم 3 صفحات ✨

import React, { useRef, useState, useCallback, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  StatusBar,
  Platform,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Animated,
  Easing,
  ScrollView,
  Image,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useI18n, useT } from "@/i18n/I18nProvider";
import AsyncStorage from "@react-native-async-storage/async-storage";

const { width, height } = Dimensions.get("window");
const ONBOARDING_KEY = "@onboarding_done_v2";

// ✅ Splash duration = 5 seconds
const SPLASH_DURATION_MS = 5_000;

type Slide = {
  id: number;
  titleKey: string;
  lineKeys: string[];
  image: any | null;
};

const SLIDES: Slide[] = [
  {
    id: 1,
    titleKey: "onboarding.slide1.title",
    lineKeys: ["onboarding.slide1.line1"],
    image: null,
  },
  {
    id: 2,
    titleKey: "onboarding.slide2.title",
    lineKeys: ["onboarding.slide2.line1"],
    image: null,
  },
  {
    id: 3,
    titleKey: "onboarding.slide3.title",
    lineKeys: ["onboarding.slide3.line1", "onboarding.slide3.line2"],
    image: null,
  },
];

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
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

// ═══════════════════════════════════════════════════════════════
// 🎯 SPLASH SCREEN COMPONENT - شاشة الشعار مع الحركات
// ═══════════════════════════════════════════════════════════════

function SplashScreen({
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
      Animated.spring(dScale, { toValue: 1, speed: 4, bounciness: 15, useNativeDriver: true }),
      Animated.timing(dRotateY, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.back(1.5)),
        useNativeDriver: true,
      }),
      Animated.timing(dOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start();

    pushTimer(
      setTimeout(() => {
        const glowLoop = Animated.loop(
          Animated.sequence([
            Animated.parallel([
              Animated.timing(glowOpacity, { toValue: 0.6, duration: 1000, useNativeDriver: true }),
              Animated.timing(glowScale, { toValue: 1.1, duration: 1000, useNativeDriver: true }),
            ]),
            Animated.parallel([
              Animated.timing(glowOpacity, { toValue: 0.2, duration: 1000, useNativeDriver: true }),
              Animated.timing(glowScale, { toValue: 0.9, duration: 1000, useNativeDriver: true }),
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
            Animated.spring(anim.translateY, { toValue: 0, speed: 12, bounciness: 14, useNativeDriver: true }),
            Animated.timing(anim.opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
            Animated.spring(anim.scale, { toValue: 1, speed: 10, bounciness: 16, useNativeDriver: true }),
          ]).start();
        }, 500 + i * 100)
      );
    });

    pushTimer(
      setTimeout(() => {
        Animated.parallel([
          Animated.timing(jobsOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
          Animated.spring(jobsTranslateY, { toValue: 0, speed: 10, bounciness: 12, useNativeDriver: true }),
          Animated.spring(jobsScale, { toValue: 1, speed: 8, bounciness: 10, useNativeDriver: true }),
        ]).start();
      }, 1200)
    );

    pushTimer(
      setTimeout(() => {
        Animated.spring(underlineScaleX, { toValue: 1, speed: 6, bounciness: 8, useNativeDriver: true }).start();
      }, 1500)
    );

    // ✅ يغلق بعد 5 ثواني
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
  }, []);

  const dRotateYDeg = dRotateY.interpolate({ inputRange: [0, 90], outputRange: ["0deg", "90deg"] });
  const bgCircle1Scale = bgCircle1.interpolate({ inputRange: [0, 1], outputRange: [1, 1.3] });
  const bgCircle1Opacity = bgCircle1.interpolate({ inputRange: [0, 1], outputRange: [0.1, 0.25] });
  const bgCircle2Scale = bgCircle2.interpolate({ inputRange: [0, 1], outputRange: [1, 1.4] });
  const bgCircle2Opacity = bgCircle2.interpolate({ inputRange: [0, 1], outputRange: [0.08, 0.2] });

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

      <Animated.View pointerEvents="none" style={[splashStyles.glow, { opacity: glowOpacity, transform: [{ scale: glowScale }] }]} />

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
                    transform: [{ translateY: directAnims[i].translateY }, { scale: directAnims[i].scale }],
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
          <Animated.View style={[splashStyles.underline, { transform: [{ scaleX: underlineScaleX }] }]} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const splashStyles = StyleSheet.create({
  container: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", zIndex: 100 },
  bgCircle: { position: "absolute", borderRadius: 9999, backgroundColor: "rgba(255, 255, 255, 0.1)" },
  bgCircle1: { width: width * 1.2, height: width * 1.2, top: -width * 0.3, left: -width * 0.3 },
  bgCircle2: { width: width * 0.9, height: width * 0.9, bottom: -width * 0.2, right: -width * 0.2 },
  glow: {
    position: "absolute",
    width: width * 0.8,
    height: width * 0.8,
    borderRadius: width * 0.4,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
  },
  logoContainer: { alignItems: "center", justifyContent: "center" },
  dContainer: { width: width * 0.55, height: width * 0.65, position: "relative" },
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
  jobsContainer: { marginTop: 10, alignItems: "center" },
  jobsText: {
    fontSize: width * 0.065,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 2,
    textShadowColor: "rgba(0, 0, 0, 0.3)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  underline: { marginTop: 8, width: width * 0.45, height: 4, backgroundColor: "#FFFFFF", borderRadius: 2 },
});

// ═══════════════════════════════════════════════════════════════
// 📱 MAIN ONBOARDING SCREEN
// ═══════════════════════════════════════════════════════════════

export default function OnboardingScreen() {
  const router = useRouter();
  const t = useT();
  const { lang, dir, setLanguage } = useI18n();
  const isRTL = dir === "rtl";
  const singlePress = useSinglePress();
  const insets = useSafeAreaInsets();

  const { startAt } = useLocalSearchParams<{ startAt?: string }>();

  const initialIndex = useMemo(() => {
    if (!startAt) return 0;
    const n = parseInt(startAt, 10);
    if (Number.isNaN(n)) return 0;
    return clamp(n - 1, 0, SLIDES.length - 1);
  }, [startAt]);

  const [showSplash, setShowSplash] = useState(true);
  const [index, setIndex] = useState(initialIndex);
  const [ready, setReady] = useState(false);

  const [onboardingDone, setOnboardingDone] = useState<boolean | null>(null);

  const scrollRef = useRef<ScrollView>(null);

  const scrollX = useRef(new Animated.Value(0)).current;
  const sceneOpacity = useRef(new Animated.Value(0)).current;
  const titleSlide = useRef(new Animated.Value(0)).current;
  const titleScale = useRef(new Animated.Value(0)).current;
  const textBoxSlide = useRef(new Animated.Value(0)).current;
  const ctaPulse = useRef(new Animated.Value(0)).current;
  const ctaGlow = useRef(new Animated.Value(0)).current;
  const dotsScale = useRef(SLIDES.map(() => new Animated.Value(1))).current;
  const dotsGlow = useRef(new Animated.Value(0)).current;

  const ctaPulseLoopRef = useRef<Animated.CompositeAnimation | null>(null);
  const ctaGlowLoopRef = useRef<Animated.CompositeAnimation | null>(null);
  const dotsGlowLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  const toOffsetX = useCallback((idx: number) => idx * width, []);
  const fromOffsetX = useCallback((x: number) => clamp(Math.round(x / width), 0, SLIDES.length - 1), []);

  const playSceneEntry = useCallback(() => {
    sceneOpacity.setValue(0);
    titleSlide.setValue(70);
    titleScale.setValue(0.6);
    textBoxSlide.setValue(80);

    Animated.timing(sceneOpacity, {
      toValue: 1,
      duration: 350,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    setTimeout(() => {
      Animated.parallel([
        Animated.spring(titleSlide, { toValue: 0, speed: 12, bounciness: 14, useNativeDriver: true }),
        Animated.spring(titleScale, { toValue: 1, speed: 10, bounciness: 16, useNativeDriver: true }),
      ]).start();
    }, 120);

    setTimeout(() => {
      Animated.spring(textBoxSlide, { toValue: 0, speed: 10, bounciness: 12, useNativeDriver: true }).start();
    }, 240);
  }, [sceneOpacity, titleSlide, titleScale, textBoxSlide]);

  const startCtaAnimation = useCallback(() => {
    ctaPulseLoopRef.current?.stop();
    ctaGlowLoopRef.current?.stop();
    ctaPulseLoopRef.current = null;
    ctaGlowLoopRef.current = null;

    if (index !== SLIDES.length - 1) {
      ctaPulse.setValue(0);
      ctaGlow.setValue(0);
      return;
    }

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(ctaPulse, { toValue: 1, duration: 800, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(ctaPulse, { toValue: 0, duration: 800, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ])
    );
    ctaPulseLoopRef.current = pulseLoop;
    pulseLoop.start();

    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(ctaGlow, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(ctaGlow, { toValue: 0, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    ctaGlowLoopRef.current = glowLoop;
    glowLoop.start();
  }, [index, ctaPulse, ctaGlow]);

  const animateDots = useCallback(
    (activeIndex: number) => {
      dotsScale.forEach((scale, i) => {
        Animated.spring(scale, {
          toValue: i === activeIndex ? 1.35 : 1,
          speed: 18,
          bounciness: 12,
          useNativeDriver: true,
        }).start();
      });

      dotsGlowLoopRef.current?.stop();
      dotsGlowLoopRef.current = null;

      const glowLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(dotsGlow, { toValue: 1, duration: 800, useNativeDriver: true }),
          Animated.timing(dotsGlow, { toValue: 0.45, duration: 800, useNativeDriver: true }),
        ])
      );
      dotsGlowLoopRef.current = glowLoop;
      glowLoop.start();
    },
    [dotsScale, dotsGlow]
  );

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(ONBOARDING_KEY)
      .then((v) => {
        if (!mounted) return;
        setOnboardingDone(v === "1");
      })
      .catch(() => {
        if (!mounted) return;
        setOnboardingDone(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (showSplash) return;

    let cancelled = false;
    requestAnimationFrame(() => {
      if (cancelled) return;
      scrollRef.current?.scrollTo({ x: toOffsetX(initialIndex), y: 0, animated: false });
      setReady(true);
      playSceneEntry();
      animateDots(initialIndex);
    });

    return () => {
      cancelled = true;
    };
  }, [showSplash, animateDots, initialIndex, playSceneEntry, toOffsetX]);

  useEffect(() => {
    if (!ready || showSplash) return;
    playSceneEntry();
    startCtaAnimation();
    animateDots(index);
  }, [index, ready, showSplash, playSceneEntry, startCtaAnimation, animateDots]);

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    setIndex(fromOffsetX(x));
  };

  const markOnboardingDone = useCallback(async () => {
    try {
      await AsyncStorage.setItem(ONBOARDING_KEY, "1");
    } catch {}
  }, []);

  const finishOnboarding = useCallback(() => {
    singlePress(async () => {
      await markOnboardingDone();
      router.replace("/" as any);
    });
  }, [markOnboardingDone, router, singlePress]);

  const goNext = useCallback(() => {
    singlePress(() => {
      if (index < SLIDES.length - 1) {
        const next = index + 1;
        setIndex(next);
        scrollRef.current?.scrollTo({ x: toOffsetX(next), y: 0, animated: true });
      } else {
        finishOnboarding();
      }
    });
  }, [finishOnboarding, index, singlePress, toOffsetX]);

  const goLogin = useCallback(
    (type: "jobseeker") => {
      singlePress(async () => {
        await markOnboardingDone();
        router.replace({ pathname: "/auth/login", params: { type } } as any);
      });
    },
    [markOnboardingDone, router, singlePress]
  );

  // ✅ NEW: زر الشركات — يروح للرئيسية مباشرة
  const goCompany = useCallback(() => {
    singlePress(async () => {
      await markOnboardingDone();
      router.replace("/" as any);
    });
  }, [markOnboardingDone, router, singlePress]);

  const changeLang = useCallback(
    (target: "ar" | "en") => {
      setLanguage(target).catch(() => {});
    },
    [setLanguage]
  );

  const slideProgress = (i: number) => {
    const centerX = i * width;
    return scrollX.interpolate({
      inputRange: [centerX - width, centerX, centerX + width],
      outputRange: [0, 1, 0],
      extrapolate: "clamp",
    });
  };

  const ctaScaleVal = ctaPulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const ctaGlowOpacity = ctaGlow.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.8] });
  const dirRow = { flexDirection: isRTL ? "row-reverse" : "row" } as const;

  // ✅ Responsive لتفادي القص على iPhone (النص تحت الصورة)
  const isSmall = height < 820;
  const isTiny = height < 740;

  const badgeSize = isTiny ? 68 : isSmall ? 78 : 90;
  const imageH = isTiny ? height * 0.18 : isSmall ? height * 0.21 : height * 0.26;

  const imageMB = isTiny ? 8 : isSmall ? 10 : 14;
  const titleMB = isTiny ? 6 : 10;

  const titleSize = isTiny ? 21 : isSmall ? 23 : 27;
  const lineSize = isTiny ? 12.5 : isSmall ? 13.5 : 15;
  const lineHeight = isTiny ? 19 : isSmall ? 21 : 24;

  const textBoxPadV = isTiny ? 10 : 14;
  const textBoxPadH = isTiny ? 12 : 16;

  // Splash always first
  if (showSplash) {
    return (
      <SplashScreen
        durationMs={SPLASH_DURATION_MS}
        onFinish={() => {
          setShowSplash(false);
          if (onboardingDone === true) {
            router.replace("/" as any);
          }
        }}
      />
    );
  }

  if (!ready) {
    return (
      <LinearGradient colors={["#ff9800", "#fb8c00", "#f57c00"]} style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#fff" />
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={["#ff9800", "#fb8c00", "#f57c00"]} style={styles.container}>
      <StatusBar barStyle="light-content" translucent={Platform.OS === "android"} backgroundColor="transparent" />

      {/* ✅ top+bottom safe area لتجنب القص */}
      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        {/* Language Row */}
        <Animated.View
          style={[
            styles.langRow,
            { justifyContent: isRTL ? "flex-end" : "flex-start" },
            dirRow,
            { opacity: sceneOpacity },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => changeLang("en")}
            style={[styles.langBtn, lang === "en" ? styles.langBtnSolid : styles.langBtnOutline]}
          >
            <Text style={[styles.langText, { color: lang === "en" ? "#fff" : "#ff9800" }]}>
              {t("onboarding.lang.en")}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => changeLang("ar")}
            style={[styles.langBtn, lang === "ar" ? styles.langBtnSolid : styles.langBtnOutline]}
          >
            <Text style={[styles.langText, { color: lang === "ar" ? "#fff" : "#ff9800" }]}>
              {t("onboarding.lang.ar")}
            </Text>
          </TouchableOpacity>
        </Animated.View>

        <Animated.ScrollView
          style={{ flex: 1 }}
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScrollEnd}
          scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true })}
        >
          {SLIDES.map((slide, i) => {
            const p = slideProgress(i);
            const titleParallaxX = p.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] });
            const boxParallaxY = p.interpolate({ inputRange: [0, 1], outputRange: [50, 0] });
            const isLastSlide = i === SLIDES.length - 1;

            // ✅ السلايد الأخير أصغر عشان يبان الزرين
            const slideBadgeSize = isLastSlide ? (isTiny ? 50 : isSmall ? 56 : 64) : badgeSize;
            const slideImageH = isLastSlide ? (isTiny ? height * 0.13 : isSmall ? height * 0.15 : height * 0.18) : imageH;
            const slideImageMB = isLastSlide ? (isTiny ? 6 : 8) : imageMB;
            const slideTitleMB = isLastSlide ? (isTiny ? 4 : 6) : titleMB;
            const slideTextBoxPadV = isLastSlide ? (isTiny ? 6 : 8) : textBoxPadV;
            const slideBadgeMB = isLastSlide ? (isTiny ? 4 : 6) : (isTiny ? 6 : 10);

            return (
              <View key={slide.id} style={styles.slide}>
                {/* Badge */}
                <View style={[styles.badgeWrap, { marginBottom: slideBadgeMB }]}>
                  <View
                    style={[
                      styles.badgeCircle,
                      {
                        width: slideBadgeSize,
                        height: slideBadgeSize,
                        borderRadius: slideBadgeSize / 2,
                      },
                    ]}
                  >
                    <Text style={[styles.badgeText, isLastSlide && { fontSize: 14 }]}>{t("onboarding.goalsBadge")}</Text>
                  </View>
                </View>

                {/* Image */}
                <View style={[styles.imageWrap, { height: slideImageH, marginBottom: slideImageMB }]}>
                  {slide.image ? (
                    <Image source={slide.image} resizeMode="cover" style={styles.image} />
                  ) : (
                    <View style={styles.imagePlaceholder}>
                      <Feather name="image" size={34} color="rgba(255,255,255,0.9)" />
                    </View>
                  )}
                </View>

                {/* Title */}
                <Animated.Text
                  style={[
                    styles.title,
                    {
                      fontSize: isLastSlide ? (isTiny ? 19 : isSmall ? 21 : 24) : titleSize,
                      marginBottom: slideTitleMB,
                      opacity: Animated.multiply(sceneOpacity, p),
                      transform: [{ translateX: titleParallaxX }, { translateY: titleSlide }, { scale: titleScale }],
                      textAlign: "center",
                    },
                  ]}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {t(slide.titleKey)}
                </Animated.Text>

                {/* Text Box */}
                <Animated.View
                  style={[
                    styles.textBox,
                    {
                      paddingVertical: slideTextBoxPadV,
                      paddingHorizontal: textBoxPadH,
                      opacity: Animated.multiply(sceneOpacity, p),
                      transform: [{ translateY: Animated.add(boxParallaxY, textBoxSlide) }],
                    },
                  ]}
                >
                  {slide.lineKeys.map((k, idx) => (
                    <Text
                      key={idx}
                      style={[
                        styles.lineText,
                        {
                          fontSize: isLastSlide ? (isTiny ? 11.5 : isSmall ? 12.5 : 14) : lineSize,
                          lineHeight: isLastSlide ? (isTiny ? 17 : isSmall ? 19 : 22) : lineHeight,
                        },
                      ]}
                      numberOfLines={isTiny ? 3 : 4}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      {t(k)}
                    </Text>
                  ))}
                </Animated.View>

                {/* ✅ Last Slide CTA - باحثون عن عمل + أصحاب شركات */}
                {isLastSlide && (
                  <Animated.View
                    style={[
                      styles.loginButtonsWrap,
                      {
                        opacity: Animated.multiply(sceneOpacity, p),
                        transform: [{ translateY: textBoxSlide }],
                        marginTop: isTiny ? 6 : 10,
                      },
                    ]}
                  >
                    {/* ✅ زر الباحثين عن عمل */}
                    <View style={styles.ctaContainer}>
                      <Animated.View
                        pointerEvents="none"
                        style={[styles.ctaGlow, { opacity: ctaGlowOpacity, transform: [{ scale: ctaScaleVal }] }]}
                      />
                      <Animated.View style={{ transform: [{ scale: ctaScaleVal }] }}>
                        <TouchableOpacity activeOpacity={0.85} style={styles.mainLoginBtn} onPress={() => goLogin("jobseeker")}>
                          <Text style={styles.mainLoginText}>{t("onboarding.login.jobseeker")}</Text>
                        </TouchableOpacity>
                      </Animated.View>
                    </View>

                    {/* ✅ زر أصحاب الشركات — نفس الوميض والستايل */}
                    <View style={styles.ctaContainer}>
                      <Animated.View
                        pointerEvents="none"
                        style={[styles.ctaGlow, { opacity: ctaGlowOpacity, transform: [{ scale: ctaScaleVal }] }]}
                      />
                      <Animated.View style={{ transform: [{ scale: ctaScaleVal }] }}>
                        <TouchableOpacity activeOpacity={0.85} style={styles.mainLoginBtn} onPress={goCompany}>
                          <Text style={styles.mainLoginText}>{t("onboarding.login.company")}</Text>
                        </TouchableOpacity>
                      </Animated.View>
                    </View>

                  </Animated.View>
                )}
              </View>
            );
          })}
        </Animated.ScrollView>

        {/* ✅ Bottom bar — منزّل للأسفل بالكامل */}
        <Animated.View
          style={[
            styles.bottomBar,
            {
              opacity: sceneOpacity,
              paddingBottom: Math.max(4, insets.bottom + 2),
              marginTop: 0,
            },
          ]}
        >
          <View style={[styles.dotsRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            {SLIDES.map((s, i) => (
              <Animated.View
                key={s.id}
                style={[
                  styles.dot,
                  i === index && styles.dotActive,
                  { transform: [{ scale: dotsScale[i] }], opacity: i === index ? dotsGlow : 0.5 },
                ]}
              />
            ))}
          </View>

          {index < SLIDES.length - 1 && (
            <TouchableOpacity activeOpacity={0.85} style={[styles.nextBtn, dirRow]} onPress={goNext}>
              <Text style={styles.nextText}>
                {t("onboarding.actions.next")}
              </Text>
              <Feather name={isRTL ? "arrow-left" : "arrow-right"} size={18} color="#ff9800" />
            </TouchableOpacity>
          )}
        </Animated.View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },

  loadingContainer: { flex: 1, alignItems: "center", justifyContent: "center" },

  langRow: { paddingHorizontal: 18, paddingTop: 8, gap: 10, zIndex: 10 },
  langBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 22,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  langBtnOutline: { backgroundColor: "#fff", borderWidth: 2, borderColor: "#ff9800" },
  langBtnSolid: { backgroundColor: "#ff9800", borderWidth: 2, borderColor: "#fff" },
  langText: { fontSize: 13, fontWeight: "900" },

  slide: {
    width,
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 8,
    alignItems: "center",
    justifyContent: "flex-start",
  },

  badgeWrap: { alignItems: "center", justifyContent: "center" },
  badgeCircle: {
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    shadowColor: "#fff",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
  },
  badgeText: { fontSize: 17, color: "#fff", fontWeight: "900" },

  imageWrap: {
    width: width * 0.78,
    borderRadius: 28,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 15 },
    shadowOpacity: 0.3,
    shadowRadius: 25,
    elevation: 15,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  image: {
    width: "100%",
    height: "100%",
    borderRadius: 28,
    borderWidth: 3,
    borderColor: "rgba(255,183,77,0.8)",
    backgroundColor: "transparent",
  },
  imagePlaceholder: {
    width: "100%",
    height: "100%",
    borderRadius: 28,
    borderWidth: 3,
    borderColor: "rgba(255,183,77,0.8)",
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },

  title: {
    fontWeight: "900",
    color: "#fff",
    letterSpacing: 0.5,
    textShadowColor: "rgba(0,0,0,0.2)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },

  textBox: {
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.9)",
    borderRadius: 20,
    width: "95%",
    alignItems: "center",
    shadowColor: "#fff",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
  },
  lineText: {
    color: "#fff",
    textAlign: "center",
    marginBottom: 4,
    fontWeight: "800",
  },

  loginButtonsWrap: { width: "100%", gap: 12 },
  ctaContainer: { position: "relative", alignItems: "center" },
  ctaGlow: {
    position: "absolute",
    width: "110%",
    height: "130%",
    borderRadius: 25,
    backgroundColor: "rgba(255,255,255,0.3)",
  },
  mainLoginBtn: {
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 20,
    shadowOpacity: 0.25,
    elevation: 10,
    width: "100%",
  },
  mainLoginText: { color: "#ff9800", fontSize: 14, fontWeight: "900" },

  bottomBar: {
    paddingHorizontal: 24,
    paddingTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dotsRow: { gap: 8, alignItems: "center" },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.5)" },
  dotActive: {
    width: 24,
    backgroundColor: "#fff",
    borderRadius: 12,
    shadowColor: "#fff",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
  },

  nextBtn: {
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  nextText: { fontSize: 15, fontWeight: "900", color: "#ff9800" },
});

export {};
