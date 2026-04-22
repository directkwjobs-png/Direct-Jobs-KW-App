// app/src/components/AppIntroSplash.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Direct Jobs KW — Animated Intro Splash
// Exact pixel-faithful replica of the app icon, animated with pure RN Animated.
//
// Animation timeline (3 s total):
//   0ms  – Orange BG fades in + ambient glow expands
//  80ms  – D letter scales up from centre with spring bounce
// 200ms  – J letter slides in from right + spring
// 500ms  – Connector ring arcs in (rotate + scale)
// 650ms  – Centre dot pulse-pops in
// 900ms  – "Direct Jobs" wordmark fades + slides up
// 1400ms – Subtle logo levitate loop begins
// 2550ms – Full logo + text fades out (450 ms fade → calls onFinish)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  StyleSheet,
  View,
  Text,
  Platform,
} from "react-native";

// ─── Constants ────────────────────────────────────────────────────────────────

const { width, height } = Dimensions.get("window");

// Logo is rendered inside a 78 % wide container, same aspect as the icon
const LOGO_W = width * 0.78;
const LOGO_H = LOGO_W; // square icon

// Derived sizes — ratios taken from the actual icon artwork
const D_W = LOGO_W * 0.50;   // D letter width
const D_H = LOGO_W * 0.55;   // D letter height
const D_THICK = LOGO_W * 0.14; // stroke thickness of D
const D_RADIUS = LOGO_W * 0.12; // outer corner radius

const J_W = LOGO_W * 0.18;   // J bar width
const J_H = LOGO_W * 0.50;   // J bar height
const J_HOOK_R = LOGO_W * 0.09; // hook radius at bottom of J

const DOT_R = LOGO_W * 0.075; // connector dot radius
const RING_R = LOGO_W * 0.105; // ring outer radius
const RING_T = LOGO_W * 0.018; // ring stroke thickness

const ORANGE = "#F47920";
const WHITE  = "#FFFFFF";

const FADE_OUT_MS   = 450;
const TOTAL_HOLD_MS = 3000;              // caller-controlled but defaults to 3 s
const HOLD_MS       = TOTAL_HOLD_MS - FADE_OUT_MS; // ms before fade begins

// ─── Helper spring / timing factories ────────────────────────────────────────

const sp = (
  val: Animated.Value,
  toValue: number,
  speed = 8,
  bounciness = 12
): Animated.CompositeAnimation =>
  Animated.spring(val, { toValue, speed, bounciness, useNativeDriver: true });

const tm = (
  val: Animated.Value,
  toValue: number,
  duration: number,
  easing: (t: number) => number = Easing.out(Easing.cubic)
): Animated.CompositeAnimation =>
  Animated.timing(val, { toValue, duration, easing, useNativeDriver: true });

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  onFinish: () => void;
  durationMs?: number;
}

export default function AppIntroSplash({
  onFinish,
  durationMs = TOTAL_HOLD_MS,
}: Props) {
  // ── animation values ──────────────────────────────────────────────────────
  const rootOpacity   = useRef(new Animated.Value(0)).current;

  // ambient glow
  const glowScale     = useRef(new Animated.Value(0.3)).current;
  const glowOpacity   = useRef(new Animated.Value(0)).current;

  // D letter
  const dScale        = useRef(new Animated.Value(0)).current;
  const dOpacity      = useRef(new Animated.Value(0)).current;

  // J letter
  const jTransX       = useRef(new Animated.Value(60)).current;
  const jScale        = useRef(new Animated.Value(0.4)).current;
  const jOpacity      = useRef(new Animated.Value(0)).current;

  // connector ring
  const ringRotate    = useRef(new Animated.Value(0)).current; // 0–1 → 0–360°
  const ringScale     = useRef(new Animated.Value(0.1)).current;
  const ringOpacity   = useRef(new Animated.Value(0)).current;

  // centre dot
  const dotScale      = useRef(new Animated.Value(0)).current;
  const dotOpacity    = useRef(new Animated.Value(0)).current;
  const dotPulse      = useRef(new Animated.Value(1)).current;

  // wordmark
  const wordOpacity   = useRef(new Animated.Value(0)).current;
  const wordTransY    = useRef(new Animated.Value(22)).current;

  // levitate loop
  const levitate      = useRef(new Animated.Value(0)).current;

  // final exit fade
  const exitOpacity   = useRef(new Animated.Value(1)).current;

  // keep refs for cleanup
  const timers  = useRef<ReturnType<typeof setTimeout>[]>([]);
  const loops   = useRef<Animated.CompositeAnimation[]>([]);

  const push = (t: ReturnType<typeof setTimeout>) => timers.current.push(t);

  useEffect(() => {
    const holdMs = Math.max(0, durationMs - FADE_OUT_MS);

    // ── Phase 0 : BG fades in immediately ─────────────────────────────────
    tm(rootOpacity, 1, 280, Easing.out(Easing.quad)).start();

    // ── Phase 1 : Glow expands (0 ms) ─────────────────────────────────────
    Animated.parallel([
      tm(glowOpacity, 1, 500),
      sp(glowScale, 1, 3, 6),
    ]).start();

    // ── Phase 2 : D letter springs in (80 ms) ─────────────────────────────
    push(setTimeout(() => {
      Animated.parallel([
        sp(dScale, 1, 4, 18),
        tm(dOpacity, 1, 180),
      ]).start();
    }, 80));

    // ── Phase 3 : J letter slides in (200 ms) ─────────────────────────────
    push(setTimeout(() => {
      Animated.parallel([
        sp(jTransX, 0, 6, 10),
        sp(jScale,  1, 5, 14),
        tm(jOpacity, 1, 200),
      ]).start();
    }, 200));

    // ── Phase 4 : Connector ring arcs in (500 ms) ─────────────────────────
    push(setTimeout(() => {
      Animated.parallel([
        tm(ringRotate, 1, 600, Easing.out(Easing.back(1.4))),
        sp(ringScale, 1, 5, 10),
        tm(ringOpacity, 1, 240),
      ]).start();
    }, 500));

    // ── Phase 5 : Centre dot pops in (650 ms) ────────────────────────────
    push(setTimeout(() => {
      Animated.parallel([
        sp(dotScale, 1, 3, 24),
        tm(dotOpacity, 1, 180),
      ]).start(() => {
        // persistent dot heartbeat
        const beat = Animated.loop(
          Animated.sequence([
            tm(dotPulse, 1.18, 500, Easing.inOut(Easing.sin)),
            tm(dotPulse, 1.00, 500, Easing.inOut(Easing.sin)),
          ])
        );
        loops.current.push(beat);
        beat.start();
      });
    }, 650));

    // ── Phase 6 : Wordmark slides up and fades in (900 ms) ────────────────
    push(setTimeout(() => {
      Animated.parallel([
        tm(wordOpacity, 1, 420, Easing.out(Easing.quad)),
        sp(wordTransY, 0, 7, 6),
      ]).start();
    }, 900));

    // ── Phase 7 : Levitate loop starts (1400 ms) ──────────────────────────
    push(setTimeout(() => {
      const lev = Animated.loop(
        Animated.sequence([
          tm(levitate, -8, 1200, Easing.inOut(Easing.sin)),
          tm(levitate,  0, 1200, Easing.inOut(Easing.sin)),
        ])
      );
      loops.current.push(lev);
      lev.start();
    }, 1400));

    // ── Phase 8 : Exit fade ───────────────────────────────────────────────
    push(setTimeout(() => {
      loops.current.forEach(l => l.stop());
      tm(exitOpacity, 0, FADE_OUT_MS, Easing.in(Easing.cubic)).start(onFinish);
    }, holdMs));

    return () => {
      timers.current.forEach(clearTimeout);
      loops.current.forEach(l => l.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Derived interpolations ─────────────────────────────────────────────────
  const ringRotateDeg = ringRotate.interpolate({
    inputRange:  [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const dotScaleCombined = Animated.multiply(dotScale, dotPulse);

  return (
    <Animated.View
      style={[styles.root, { opacity: Animated.multiply(rootOpacity, exitOpacity) }]}
    >
      {/* ── Ambient radial glow ── */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glow,
          { opacity: glowOpacity, transform: [{ scale: glowScale }] },
        ]}
      />

      {/* ── Logo + wordmark wrapper (levitates together) ── */}
      <Animated.View
        style={[
          styles.logoWrapper,
          { transform: [{ translateY: levitate }] },
        ]}
      >
        {/* ════════════════════════════════════════
            DJ MARK
            ════════════════════════════════════════ */}
        <View style={styles.djMark}>

          {/* ── D Letter ── */}
          <Animated.View
            style={[
              styles.dLetter,
              {
                opacity: dOpacity,
                transform: [{ scale: dScale }],
              },
            ]}
          >
            {/* Outer rounded rect (white) */}
            <View style={styles.dOuter}>
              {/* Inner cutout (orange) — creates the D opening */}
              <View style={styles.dInner} />
            </View>
          </Animated.View>

          {/* ── Connector: ring + dot ── */}
          <View style={styles.connector}>
            {/* Ring arc */}
            <Animated.View
              style={[
                styles.ring,
                {
                  opacity: ringOpacity,
                  transform: [{ scale: ringScale }, { rotate: ringRotateDeg }],
                },
              ]}
            />
            {/* Centre dot */}
            <Animated.View
              style={[
                styles.dot,
                {
                  opacity: dotOpacity,
                  transform: [{ scale: dotScaleCombined as any }],
                },
              ]}
            >
              {/* Orange core inside white ring */}
              <View style={styles.dotCore} />
            </Animated.View>
          </View>

          {/* ── J Letter ── */}
          <Animated.View
            style={[
              styles.jLetter,
              {
                opacity: jOpacity,
                transform: [{ translateX: jTransX }, { scale: jScale }],
              },
            ]}
          >
            {/* J vertical bar */}
            <View style={styles.jBar} />
            {/* J hook at bottom-left */}
            <View style={styles.jHook} />
          </Animated.View>

        </View>

        {/* ── "Direct Jobs" wordmark ── */}
        <Animated.View
          style={[
            styles.wordmarkWrap,
            {
              opacity: wordOpacity,
              transform: [{ translateY: wordTransY }],
            },
          ]}
        >
          <Text style={styles.wordText} numberOfLines={1} adjustsFontSizeToFit>
            Direct Jobs
          </Text>
          {/* Subtle underline (like a tagline accent) */}
          <View style={styles.wordUnderline} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },

  // ── Glow ──────────────────────────────────────────────────────────────────
  glow: {
    position: "absolute",
    width: width * 1.1,
    height: width * 1.1,
    borderRadius: width * 0.55,
    backgroundColor: "rgba(255,255,255,0.06)",
  },

  // ── Logo wrapper ──────────────────────────────────────────────────────────
  logoWrapper: {
    alignItems: "center",
  },

  // ── DJ Mark container ─────────────────────────────────────────────────────
  djMark: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    width: LOGO_W,
    height: LOGO_H * 0.62,
  },

  // ── D Letter ──────────────────────────────────────────────────────────────
  // Technique: nested View trick — white outer rounded rect minus orange inner
  // rounded rect (same radius, inset by `D_THICK`) = hollow "D" bowl effect.
  dLetter: {
    width: D_W,
    height: D_H,
    justifyContent: "center",
    alignItems: "center",
  },
  dOuter: {
    width: D_W,
    height: D_H,
    backgroundColor: WHITE,
    borderRadius: D_RADIUS,
    // Right side gets the large semi-circular bow of the D
    borderTopRightRadius: D_H * 0.5,
    borderBottomRightRadius: D_H * 0.5,
    justifyContent: "center",
    alignItems: "flex-end",
    // Shadow for depth
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: { elevation: 4 },
    }),
  },
  dInner: {
    // The orange cutout that makes D hollow
    width: D_W - D_THICK * 1.7,
    height: D_H - D_THICK * 2,
    backgroundColor: ORANGE,
    borderRadius: D_RADIUS * 0.7,
    borderTopRightRadius: (D_H - D_THICK * 2) * 0.5,
    borderBottomRightRadius: (D_H - D_THICK * 2) * 0.5,
    marginRight: D_THICK * 0.15,
  },

  // ── Connector (ring + dot) ────────────────────────────────────────────────
  connector: {
    width: RING_R * 2 + 4,
    height: RING_R * 2 + 4,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: -RING_R * 0.3, // slight overlap to touch D and J
    zIndex: 10,
  },
  ring: {
    position: "absolute",
    width: RING_R * 2,
    height: RING_R * 2,
    borderRadius: RING_R,
    borderWidth: RING_T,
    // Only 3/4 of the ring visible — gives the arc / "connection" feel
    borderTopColor: WHITE,
    borderRightColor: WHITE,
    borderBottomColor: WHITE,
    borderLeftColor: "transparent",
    ...Platform.select({
      ios: {
        shadowColor: WHITE,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.4,
        shadowRadius: 6,
      },
    }),
  },
  dot: {
    width: DOT_R * 2,
    height: DOT_R * 2,
    borderRadius: DOT_R,
    backgroundColor: WHITE,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
      },
      android: { elevation: 3 },
    }),
  },
  dotCore: {
    width: DOT_R * 1.1,
    height: DOT_R * 1.1,
    borderRadius: DOT_R * 0.55,
    backgroundColor: ORANGE,
  },

  // ── J Letter ──────────────────────────────────────────────────────────────
  // Built from a vertical bar + a bottom hook (separate View with border radius)
  jLetter: {
    width: J_W + J_HOOK_R,
    height: J_H,
    position: "relative",
  },
  jBar: {
    position: "absolute",
    top: 0,
    right: 0,
    width: J_W,
    height: J_H * 0.82,
    backgroundColor: WHITE,
    borderTopLeftRadius: J_W * 0.4,
    borderTopRightRadius: J_W * 0.4,
  },
  jHook: {
    position: "absolute",
    bottom: 0,
    left: 0,
    width: J_W + J_HOOK_R,
    height: J_H * 0.35,
    backgroundColor: WHITE,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: (J_W + J_HOOK_R) * 0.5,
    borderBottomRightRadius: J_W * 0.4,
  },

  // ── Wordmark ──────────────────────────────────────────────────────────────
  wordmarkWrap: {
    marginTop: LOGO_W * 0.06,
    alignItems: "center",
  },
  wordText: {
    fontFamily: "Nunito_900Black",
    fontSize: width * 0.088,
    color: WHITE,
    letterSpacing: 0.5,
    includeFontPadding: false,
    textShadowColor: "rgba(0,0,0,0.12)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  wordUnderline: {
    marginTop: 6,
    width: width * 0.35,
    height: 2.5,
    backgroundColor: "rgba(255,255,255,0.45)",
    borderRadius: 2,
  },
});
