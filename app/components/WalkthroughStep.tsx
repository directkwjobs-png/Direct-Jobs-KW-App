// app/components/WalkthroughStep.tsx
// ═══════════════════════════════════════════════════════════════
// The "Sensor" — wraps any UI element to measure its position
// and report it to the WalkthroughContext. Zero visual impact.
// ═══════════════════════════════════════════════════════════════

import React, { useRef, useCallback, useEffect, type ReactNode } from "react";
import { View, Platform, findNodeHandle, type ViewStyle } from "react-native";
import {
  useWalkthrough,
  type WalkthroughKey,
} from "@/contexts/WalkthroughContext";

interface WalkthroughStepProps {
  /** The unique key matching a step in WALKTHROUGH_STEPS */
  tutorialKey: WalkthroughKey;
  /** The children to render (the original UI — completely untouched) */
  children: ReactNode;
  /** Optional style for the wrapper (e.g., flex: 1 inside flex containers) */
  style?: ViewStyle;
}

/**
 * Wraps a target element to measure its absolute position.
 *
 * Uses `measureInWindow` for pixel-perfect accuracy across all
 * device sizes and notches. The wrapper View has no styling
 * except `collapsable={false}` on Android to prevent the native
 * view system from optimizing it away (which would cause
 * measureInWindow to return 0,0).
 */
export default function WalkthroughStep({
  tutorialKey,
  children,
  style,
}: WalkthroughStepProps) {
  const viewRef = useRef<View>(null);
  const { registerTarget, currentStep, rootScrollRef } = useWalkthrough();
  const isActiveStep = currentStep?.key === tutorialKey;

  const measure = useCallback(() => {
    if (!viewRef.current) return;
    viewRef.current.measure((x, y, width, height, pageX, pageY) => {
      // Validate coordinates (ignore zeroes which happen before mount)
      if (width > 0 && height > 0) {
        registerTarget(tutorialKey, { x: pageX, y: pageY, width, height });
      }
    });
  }, [tutorialKey, registerTarget]);

  // Initial measure
  useEffect(() => {
    const tid = setTimeout(measure, 500);
    return () => clearTimeout(tid);
  }, [measure]);

  // Poll while active to track scroll, and auto-scroll to view!
  useEffect(() => {
    if (!isActiveStep) return;

    // 1. Safe auto-scroll mechanism (avoids Fabric measureLayout crashes)
    if (rootScrollRef?.current) {
      if (tutorialKey === "jobs_part" || tutorialKey === "jobs_intl") {
        // These are at the bottom of the home screen, scroll down smoothly
        rootScrollRef.current.scrollToEnd?.({ animated: true });
      } else if (tutorialKey === "services_card" || tutorialKey === "companies") {
        // These are at the top, ensure we are scrolled up
        rootScrollRef.current.scrollToOffset?.({ offset: 0, animated: true });
      }
    }

    // 2. Poll coordinates to keep the spotlight glued perfectly during the scroll
    const interval = setInterval(measure, 30); 
    return () => clearInterval(interval);
  }, [isActiveStep, measure, rootScrollRef]);

  return (
    <View
      ref={viewRef}
      onLayout={measure}
      // Android: prevent the native view optimizer from collapsing this View,
      // which would make measureInWindow return (0, 0, 0, 0).
      collapsable={false}
      style={style}
    >
      {children}
    </View>
  );
}
