// app/onboarding.tsx
// ✨ PREMIUM REDESIGNED ONBOARDING - 4 slides matching Figma design ✨

import React, { useRef, useState, useCallback, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Platform,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Animated,
  ScrollView,
  Image,
  ActivityIndicator,
  ImageBackground,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useI18n, useT, SUPPORTED_LANGUAGES } from "@/i18n/I18nProvider";
import AsyncStorage from "@react-native-async-storage/async-storage";
import VideoSplash from "@/src/components/VideoSplash";
import { LanguagePickerModal } from "@/src/components/LanguagePickerModal";
import { BlurView } from "expo-blur";

const ONBOARDING_KEY = "@onboarding_done_v2";

type Slide = {
  id: number;
  titleKey: string;
  lineKeys: string[];
  image: number;
};

const SLIDES: Slide[] = [
  {
    id: 1,
    titleKey: "onboarding.slide1.title",
    lineKeys: ["onboarding.slide1.line1"],
    image: require("../assets/images/onboarding/slide1.png"),
  },
  {
    id: 2,
    titleKey: "onboarding.slide2.title",
    lineKeys: ["onboarding.slide2.line1"],
    image: require("../assets/images/onboarding/slide2.png"),
  },
  {
    id: 3,
    titleKey: "onboarding.slide3.title",
    lineKeys: ["onboarding.slide3.line1"],
    image: require("../assets/images/onboarding/slide3.png"),
  },
  {
    id: 4,
    titleKey: "onboarding.slide4.title",
    lineKeys: ["onboarding.slide4.line1"],
    image: require("../assets/images/onboarding/slide4.png"),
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
        setTimeout(() => {
          locked.current = false;
        }, delay);
      }
    },
    [delay]
  );
}

function SplashScreen({ onFinish }: { onFinish: () => void }) {
  return <VideoSplash onFinish={onFinish} />;
}

function createStyles(screenWidth: number, insets: { top: number; bottom: number }) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "#FFEAD4",
    },
    safeArea: {
      flex: 1,
    },
    loadingContainer: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    topRow: {
      width: "100%",
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 28,
      paddingTop: insets.top > 0 ? insets.top + 6 : (Platform.OS === "ios" ? 44 : 16),
      paddingBottom: 8,
      zIndex: 99,
    },
    skipBtn: {
      paddingVertical: 6,
      paddingHorizontal: 12,
    },
    skipText: {
      fontSize: 16,
      color: "#242424",
    },
    skipPlaceholder: {
      width: 1,
      height: 1,
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      alignItems: "center",
    },
    slide: {
      width: screenWidth,
      height: "100%",
      paddingHorizontal: 22,
      justifyContent: "center",
      paddingBottom: insets.bottom > 0 ? insets.bottom + 10 : (Platform.OS === "ios" ? 34 : 24),
    },
    card: {
      width: "100%",
      flex: 0.8,
      borderRadius: 36,
      backgroundColor: "rgba(255, 255, 255, 0.05)",
      borderWidth: 1.5,
      borderColor: "#FFD8B3",
      overflow: "hidden",
      justifyContent: "space-between",
    },
    imageContainer: {
      width: "100%",
      aspectRatio: 1,
      borderRadius: 20,
      overflow: "hidden",
    },
    slideImage: {
      width: "100%",
      height: "100%",
      borderRadius: 20,
    },
    textDetails: {
      alignItems: "center",
      marginTop: 10,
    },
    title: {
      fontSize: 24,
      color: "#000000",
      textAlign: "center",
      lineHeight: 32,
    },
    description: {
      fontSize: 14,
      color: "#6F747A",
      textAlign: "center",
      marginTop: 8,
      lineHeight: 22,
    },
    dotsContainer: {
      justifyContent: "center",
      alignItems: "center",
      marginVertical: 14,
      gap: 6,
    },
    dot: {
      height: 8,
      borderRadius: 4,
    },
    dotInactive: {
      width: 8,
      backgroundColor: "#C0C4CC",
    },
    dotActive: {
      width: 28,
      backgroundColor: "#FD8D08",
    },
    bottomNavContainer: {
      width: "100%",
      paddingHorizontal: 12,
      paddingBottom: 8,
    },
    navigationRow: {
      justifyContent: "space-between",
      alignItems: "center",
      width: "100%",
      height: 56,
    },
    navCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      borderWidth: 1.5,
      borderColor: "rgba(253, 141, 8, 0.3)",
      alignItems: "center",
      justifyContent: "center",
      padding: 3,
    },
    navCircleGradient: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
    },
    navCirclePlaceholder: {
      width: 56,
      height: 56,
    },
    startButtonContainer: {
      width: "100%",
      height: 52,
      borderRadius: 16,
      overflow: "hidden",
    },
    startButtonGradient: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    startButtonText: {
      color: "#000000",
      fontSize: 16,
    },
  });
}

export default function OnboardingScreen() {
  const router = useRouter();
  const t = useT();
  const { lang, dir, setLanguage } = useI18n();
  const isRTL = dir === "rtl";
  const isArabic = lang === "ar";
  const singlePress = useSinglePress();
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const currentLanguage = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === lang),
    [lang]
  );
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(width, insets), [width, insets]);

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

  const onboardingDoneRef = useRef<boolean | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const toOffsetX = useCallback((idx: number) => idx * width, [width]);
  const fromOffsetX = useCallback(
    (x: number) => clamp(Math.round(x / width), 0, SLIDES.length - 1),
    [width]
  );

  useEffect(() => {
    onboardingDoneRef.current = onboardingDone;
  }, [onboardingDone]);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(ONBOARDING_KEY)
      .then((v) => {
        if (!mounted) return;
        const done = v === "1";
        setOnboardingDone(done);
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
    });

    return () => {
      cancelled = true;
    };
  }, [showSplash, initialIndex, toOffsetX]);

  const handleSplashFinish = useCallback(() => {
    const resolveAfterStorage = () => {
      const done = onboardingDoneRef.current;

      if (done === null) {
        requestAnimationFrame(resolveAfterStorage);
        return;
      }

      setShowSplash(false);

      if (done === true) {
        router.replace("/");
        return;
      }
    };

    setTimeout(resolveAfterStorage, 300);
  }, [router]);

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
      router.replace("/auth/login" as any);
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

  const goBack = useCallback(() => {
    singlePress(() => {
      if (index > 0) {
        const prev = index - 1;
        setIndex(prev);
        scrollRef.current?.scrollTo({ x: toOffsetX(prev), y: 0, animated: true });
      }
    });
  }, [index, singlePress, toOffsetX]);

  const openLanguagePicker = useCallback(() => {
    singlePress(() => {
      setShowLanguageModal(true);
    });
  }, [singlePress]);

  const F = useMemo(
    () => ({
      bold: { fontFamily: isArabic ? "Cairo-Bold" : "Inter-Bold" },
      medium: { fontFamily: isArabic ? "Cairo-Medium" : "Inter-Medium" },
      regular: { fontFamily: isArabic ? "Cairo-Regular" : "Inter-Regular" },
    }),
    [isArabic]
  );

  const isTiny = height < 740;
  const cardPadding = isTiny ? 12 : 18;
  const textPaddingH = isTiny ? 12 : 20;

  if (showSplash) {
    return <SplashScreen onFinish={handleSplashFinish} />;
  }

  if (!ready) {
    return (
      <ImageBackground
        source={require("../assets/images/onboarding/bg.png")}
        style={styles.container}
        resizeMode="cover"
      >
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FD8D08" />
        </View>
      </ImageBackground>
    );
  }

  return (
    <ImageBackground
      source={require("../assets/images/onboarding/bg.png")}
      style={styles.container}
      resizeMode="cover"
    >
      <StatusBar
        barStyle="dark-content"
        translucent={Platform.OS === "android"}
        backgroundColor="transparent"
      />

      <View style={styles.safeArea}>
            <View style={[styles.topRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <TouchableOpacity onPress={openLanguagePicker} activeOpacity={0.7} style={styles.skipBtn}>
                <Text style={[styles.skipText, F.medium]}>
                  {currentLanguage ? `${currentLanguage.flag}  ${currentLanguage.name}` : 'Language'}
                </Text>
              </TouchableOpacity>
              
              {index < SLIDES.length - 1 ? (
                <TouchableOpacity onPress={finishOnboarding} activeOpacity={0.7} style={styles.skipBtn}>
                  <Text style={[styles.skipText, F.medium]}>{t("onboarding.actions.skip")}</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.skipPlaceholder} />
              )}
            </View>

            <ScrollView
              ref={scrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={onScrollEnd}
              scrollEventThrottle={16}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                { useNativeDriver: false }
              )}
              style={[styles.scrollView, !isRTL && { transform: [{ scaleX: -1 }] }]}
              contentContainerStyle={styles.scrollContent}
            >
              {SLIDES.map((slide, i) => {
                const isLastSlide = i === SLIDES.length - 1;

                return (
                  <View key={slide.id} style={[styles.slide, !isRTL && { transform: [{ scaleX: -1 }] }]}>
                    <BlurView
                      intensity={80}
                      tint="light"
                      style={[styles.card, { padding: cardPadding }]}
                    >
                      <View style={styles.imageContainer}>
                        <Image source={slide.image} style={styles.slideImage} resizeMode="cover" />
                      </View>

                      <View style={[styles.textDetails, { paddingHorizontal: textPaddingH }]}>
                        <Text
                          style={[styles.title, F.bold]}
                          numberOfLines={2}
                          adjustsFontSizeToFit
                        >
                          {t(slide.titleKey)}
                        </Text>
                        <Text
                          style={[styles.description, F.regular]}
                          numberOfLines={3}
                          adjustsFontSizeToFit
                        >
                          {t(slide.lineKeys[0])}
                        </Text>
                      </View>

                      <View
                        style={[styles.dotsContainer, { flexDirection: !isRTL ? "row-reverse" : "row" }]}
                      >
                        {SLIDES.map((s, dotIndex) => {
                          const isActive = dotIndex === i;
                          return (
                            <View
                              key={s.id}
                              style={[styles.dot, isActive ? styles.dotActive : styles.dotInactive]}
                            />
                          );
                        })}
                      </View>

                      <View style={styles.bottomNavContainer}>
                        {!isLastSlide ? (
                          <View
                            style={[
                              styles.navigationRow,
                              { flexDirection: isRTL ? "row-reverse" : "row" },
                            ]}
                          >
                            <TouchableOpacity
                              style={styles.navCircle}
                              onPress={goNext}
                              activeOpacity={0.7}
                            >
                              <LinearGradient
                                colors={["#FFEDC7", "#FD8D08"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 0, y: 1 }}
                                style={styles.navCircleGradient}
                              >
                                <Feather name={isRTL ? "chevron-right" : "chevron-left"} size={22} color="#ffffff" />
                              </LinearGradient>
                            </TouchableOpacity>

                            {i > 0 ? (
                              <TouchableOpacity
                                style={styles.navCircle}
                                onPress={goBack}
                                activeOpacity={0.7}
                              >
                                <LinearGradient
                                  colors={["#FFEDC7", "#FD8D08"]}
                                  start={{ x: 0, y: 0 }}
                                  end={{ x: 0, y: 1 }}
                                  style={styles.navCircleGradient}
                                >
                                  <Feather name={isRTL ? "chevron-left" : "chevron-right"} size={22} color="#ffffff" />
                                </LinearGradient>
                              </TouchableOpacity>
                            ) : (
                              <View style={styles.navCirclePlaceholder} />
                            )}
                          </View>
                        ) : (
                          <TouchableOpacity
                            onPress={finishOnboarding}
                            activeOpacity={0.8}
                            style={styles.startButtonContainer}
                          >
                            <LinearGradient
                              colors={["#FFEDC7", "#FD8D08"]}
                              start={{ x: 0, y: 0 }}
                              end={{ x: 1, y: 0 }}
                              style={styles.startButtonGradient}
                            >
                              <Text style={[styles.startButtonText, F.bold]}>
                                {t("onboarding.actions.startNow")}
                              </Text>
                            </LinearGradient>
                          </TouchableOpacity>
                        )}
                      </View>
                    </BlurView>
                  </View>
                );
              })}
            </ScrollView>
          </View>

      <LanguagePickerModal
        visible={showLanguageModal}
        onClose={() => setShowLanguageModal(false)}
      />
    </ImageBackground>
  );
}
