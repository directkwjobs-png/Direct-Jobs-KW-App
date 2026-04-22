// app/components/SpotlightView.tsx
// ═══════════════════════════════════════════════════════════════
// The "Aesthetic Layer" — Full-screen overlay with SVG-masked
// cutout, pulsating neon glow, and bilingual step card.
// All animations run on the UI thread via Reanimated v4.
// ═══════════════════════════════════════════════════════════════

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  withDelay,
  Easing,
  interpolate,
} from "react-native-reanimated";
import Svg, { Defs, Mask, Rect, LinearGradient as SvgLinearGradient, Stop } from "react-native-svg";
import * as Haptics from "expo-haptics";

import {
  useWalkthrough,
  WALKTHROUGH_STEPS,
} from "@/contexts/WalkthroughContext";
import { useI18n } from "@/app/i18n/I18nProvider";

// ── SVG Animated Component ─────────────────────────────────────
const AnimatedRect = Animated.createAnimatedComponent(Rect);

// ── Constants ──────────────────────────────────────────────────
const BRAND_ORANGE = "#f57c00";
const SPOTLIGHT_PADDING = 8;
const CORNER_RADIUS = 14;

// ── Component ──────────────────────────────────────────────────
export default function SpotlightView() {
  const { width: screenW, height: screenH } = useWindowDimensions();
  const {
    isActive,
    currentStep,
    targets,
    nextStep,
    skip,
    activeStepIndex,
  } = useWalkthrough();
  const { lang, dir } = useI18n();
  const isRTL = dir === "rtl";
  const isAr = lang === "ar";

  const spotlightContainerRef = useRef<View>(null);
  const [spotYOffset, setSpotYOffset] = useState(0);

  // ── Local visibility (for fade-out delay) ────────────────────
  const [visible, setVisible] = useState(false);

  // ── Shared values ────────────────────────────────────────────
  const spotX = useSharedValue(0);
  const spotY = useSharedValue(0);
  const spotW = useSharedValue(1);
  const spotH = useSharedValue(1);
  const overlayOpacity = useSharedValue(0);
  const glowPulse = useSharedValue(0);
  const cardOpacity = useSharedValue(0);

  // ── Show / Hide lifecycle ────────────────────────────────────
  useEffect(() => {
    if (isActive) {
      setVisible(true);

      // Measure this container's exact absolute Y offset on screen 
      // This kills the "40% higher" bug caused by SafeArea insets/status bars!
      setTimeout(() => {
        spotlightContainerRef.current?.measure((_x, _y, _w, _h, _pX, pY) => {
          setSpotYOffset(pY || 0);
        });
      }, 50);

      overlayOpacity.value = withTiming(1, { duration: 500 });
      glowPulse.value = withRepeat(
        withTiming(1, {
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
        }),
        -1,
        true
      );
    } else if (visible) {
      overlayOpacity.value = withTiming(0, { duration: 300 });
      glowPulse.value = 0;
      const tid = setTimeout(() => setVisible(false), 350);
      return () => clearTimeout(tid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  // ── Animate spotlight to current target ──────────────────────
  useEffect(() => {
    if (!currentStep) return;
    const rect = targets[currentStep.key];
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const PAD = SPOTLIGHT_PADDING;
    const isFirst = activeStepIndex === 0;
    const duration = isFirst ? 0 : 500;
    const delayObj = isFirst ? 0 : 1000; // ⏳ 1-second delay for scrolling action!
    const easing = Easing.out(Easing.cubic);

    const newX = rect.x - PAD;
    const newY = rect.y - PAD - spotYOffset; // ✅ apply absolute layout offset fix
    const newW = rect.width + PAD * 2;
    const newH = rect.height + PAD * 2;

    if (isFirst) {
      // Jump instantly — overlay is still fading in
      spotX.value = newX;
      spotY.value = newY;
      spotW.value = newW;
      spotH.value = newH;
    } else {
      // ✅ Delay displacement by 1 second to let scroll finish, then animate 
      spotX.value = withDelay(delayObj, withTiming(newX, { duration, easing }));
      spotY.value = withDelay(delayObj, withTiming(newY, { duration, easing }));
      spotW.value = withDelay(delayObj, withTiming(newW, { duration, easing }));
      spotH.value = withDelay(delayObj, withTiming(newH, { duration, easing }));
    }

    // ✅ Card entrance animation (waits for displacement to complete)
    cardOpacity.value = 0;
    cardOpacity.value = withDelay(
      delayObj + duration + 100,
      withTiming(1, { duration: 400 })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep, targets, activeStepIndex]);

  // ── SVG cutout animated props ────────────────────────────────
  const cutoutProps = useAnimatedProps(() => ({
    x: spotX.value,
    y: spotY.value,
    width: Math.max(spotW.value, 1),
    height: Math.max(spotH.value, 1),
  }));

  // ── Glow ring (inner, brighter) ──────────────────────────────
  const glowBorderStyle = useAnimatedStyle(() => ({
    position: "absolute" as const,
    left: spotX.value - 4,
    top: spotY.value - 4,
    width: spotW.value + 8,
    height: spotH.value + 8,
    borderRadius: CORNER_RADIUS + 2,
    borderWidth: interpolate(glowPulse.value, [0, 1], [2, 3.5]),
    borderColor: "#ffffff", // Changed to white for better pop against orange scrim
    opacity: interpolate(glowPulse.value, [0, 1], [0.6, 1]),
  }));

  // ── Glow ring (outer, softer aura) ───────────────────────────
  const glowAuraStyle = useAnimatedStyle(() => ({
    position: "absolute" as const,
    left: spotX.value - 10,
    top: spotY.value - 10,
    width: spotW.value + 20,
    height: spotH.value + 20,
    borderRadius: CORNER_RADIUS + 8,
    borderWidth: interpolate(glowPulse.value, [0, 1], [1, 2.5]),
    borderColor: "#ffffff",
    opacity: interpolate(glowPulse.value, [0, 1], [0.2, 0.5]),
  }));

  // ── Overlay fade ─────────────────────────────────────────────
  const overlayFadeStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  // ── Card fade + slide ────────────────────────────────────────
  const cardFadeStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [
      { translateY: interpolate(cardOpacity.value, [0, 1], [10, 0]) },
    ],
  }));

  // ── Handlers ─────────────────────────────────────────────────
  const handleNext = useCallback(() => {
    const isLast = activeStepIndex === WALKTHROUGH_STEPS.length - 1;
    if (isLast) {
      Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    nextStep();
  }, [nextStep, activeStepIndex]);

  const handleSkip = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    skip();
  }, [skip]);

  // ── Guard: nothing to render ─────────────────────────────────
  if (!visible || !currentStep) return null;

  const targetRect = targets[currentStep.key];
  const hasTarget =
    targetRect && targetRect.width > 0 && targetRect.height > 0;

  // ── Card positioning ─────────────────────────────────────────
  // Place the card above or below the target based on screen position
  const targetCenterY = hasTarget
    ? targetRect.y + targetRect.height / 2
    : screenH / 2;
  const showCardBelow = targetCenterY < screenH * 0.5;

  const cardPositionStyle: Record<string, number> = {};
  if (hasTarget) {
    if (showCardBelow) {
      cardPositionStyle.top =
        targetRect.y + targetRect.height + SPOTLIGHT_PADDING + 24;
    } else {
      cardPositionStyle.bottom =
        screenH - (targetRect.y - SPOTLIGHT_PADDING) + 24;
    }
  } else {
    cardPositionStyle.top = screenH * 0.35;
  }

  const totalSteps = WALKTHROUGH_STEPS.length;
  const isLastStep = activeStepIndex === totalSteps - 1;

  // ── Render ───────────────────────────────────────────────────
  return (
    <Animated.View
      ref={spotlightContainerRef as any}
      style={[styles.overlay, overlayFadeStyle]}
      pointerEvents="auto"
    >
      {/* ═══ SVG: Theme gradient scrim with animated cutout hole ═══ */}
      <Svg
        width={screenW}
        height={screenH}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <SvgLinearGradient id="scrimGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#f57c00" stopOpacity="0.88" />
            <Stop offset="1" stopColor="#a33a00" stopOpacity="0.95" />
          </SvgLinearGradient>
          <Mask id="spotlight-mask">
            <Rect
              x={0}
              y={0}
              width={screenW}
              height={screenH}
              fill="white"
            />
            <AnimatedRect
              fill="black"
              rx={CORNER_RADIUS}
              animatedProps={cutoutProps}
            />
          </Mask>
        </Defs>
        <Rect
          x={0}
          y={0}
          width={screenW}
          height={screenH}
          fill="url(#scrimGrad)"
          mask="url(#spotlight-mask)"
        />
      </Svg>

      {/* ═══ Glow: Outer aura (soft) ═══ */}
      {hasTarget && (
        <Animated.View style={glowAuraStyle} pointerEvents="none" />
      )}

      {/* ═══ Glow: Inner bright border ═══ */}
      {hasTarget && (
        <Animated.View style={glowBorderStyle} pointerEvents="none" />
      )}

      {/* ═══ Touch blocker (blocks interaction with underlying UI) ═══ */}
      <Pressable style={StyleSheet.absoluteFill} onPress={() => {}} />

      {/* ═══ Step Card ═══ */}
      <Animated.View
        style={[styles.cardContainer, cardPositionStyle, cardFadeStyle]}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.card,
            { alignItems: isRTL ? "flex-end" : "flex-start" },
          ]}
        >
          {/* Progress dots */}
          <View style={styles.dotsRow}>
            {WALKTHROUGH_STEPS.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  i === activeStepIndex && styles.dotActive,
                  i < activeStepIndex && styles.dotCompleted,
                ]}
              />
            ))}
          </View>

          {/* Step counter */}
          <Text style={styles.stepCounter}>
            {isAr
              ? `${activeStepIndex + 1} من ${totalSteps}`
              : `${activeStepIndex + 1} of ${totalSteps}`}
          </Text>

          {/* Title */}
          <Text
            style={[
              styles.cardTitle,
              { textAlign: isRTL ? "right" : "left" },
            ]}
          >
            {isAr ? currentStep.titleAr : currentStep.titleEn}
          </Text>

          {/* Description */}
          <Text
            style={[
              styles.cardDesc,
              { textAlign: isRTL ? "right" : "left" },
            ]}
          >
            {isAr ? currentStep.descAr : currentStep.descEn}
          </Text>

          {/* Buttons */}
          <View
            style={[
              styles.buttonRow,
              { flexDirection: isRTL ? "row-reverse" : "row" },
            ]}
          >
            <TouchableOpacity
              onPress={handleSkip}
              style={styles.skipBtn}
              activeOpacity={0.7}
            >
              <Text style={styles.skipBtnText}>
                {isAr ? "تخطي" : "Skip"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleNext}
              style={styles.nextBtn}
              activeOpacity={0.85}
            >
              <Text style={styles.nextBtnText}>
                {isLastStep
                  ? isAr
                    ? "تم!"
                    : "Done!"
                  : isAr
                  ? "التالي"
                  : "Continue"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

// ── Styles ─────────────────────────────────────────────────────
const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 10,
  },
  cardContainer: {
    position: "absolute",
    left: 20,
    right: 20,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 22,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 12,
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 14,
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#e0e0e0",
  },
  dotActive: {
    backgroundColor: BRAND_ORANGE,
    width: 22,
    borderRadius: 4,
  },
  dotCompleted: {
    backgroundColor: "#ffcc80",
  },
  stepCounter: {
    fontSize: 12,
    fontWeight: "700",
    color: "#9e9e9e",
    marginBottom: 6,
    alignSelf: "center",
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#1a1a1a",
    marginBottom: 8,
    width: "100%",
  },
  cardDesc: {
    fontSize: 15,
    fontWeight: "500",
    color: "#555",
    lineHeight: 22,
    marginBottom: 20,
    width: "100%",
  },
  buttonRow: {
    alignItems: "center",
    gap: 12,
    width: "100%",
  },
  skipBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  skipBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#9e9e9e",
  },
  nextBtn: {
    flex: 1,
    backgroundColor: BRAND_ORANGE,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: BRAND_ORANGE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  nextBtnText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#fff",
  },
});
