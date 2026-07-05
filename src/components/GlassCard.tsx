/**
 * GlassCard.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * A premium frosted-glass card component for the Direct Jobs app.
 *
 * Uses:
 *   • expo-blur (BlurView) for real platform blur (iOS) with fallback for Android
 *   • expo-linear-gradient for layered glass sheen and gradient border ring
 *   • designTokens.ts for all color, shadow, and radius values
 *
 * Intensity levels:
 *   light  → subtle frosting (navigation bars, floating chips)
 *   medium → standard cards (job cards, modals)
 *   heavy  → prominent panels (premium feature cards, banners)
 *
 * Props allow toggling the gradient sheen, border ring, and drop shadow
 * independently for maximum flexibility.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React from 'react';
import {
  View,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Colors,
  Gradients,
  Shadows,
  Radii,
  Brand,
} from '../theme/designTokens';

// ─── Types ────────────────────────────────────────────────────────────────────

export type GlassIntensity = 'light' | 'medium' | 'heavy';
export type GlassTheme     = 'dark' | 'light';

export interface GlassCardProps {
  /** Card contents */
  children: React.ReactNode;

  /** Glass frost intensity preset */
  intensity?:     GlassIntensity;

  /** Color theme — affects the glass base and sheen */
  theme?:         GlassTheme;

  /** Show a gradient sheen overlay (the "gloss" layer) */
  sheen?:         boolean;

  /** Show a gradient border ring */
  gradientBorder?: boolean;

  /** Show drop shadow */
  shadow?:        boolean;

  /** Show an orange glow shadow (for featured / highlighted cards) */
  glow?:          boolean;

  /** Override gradient stop colors for the sheen */
  sheenColors?:   string[];

  /** Override the border radius */
  borderRadius?:  number;

  /** Override container styles */
  style?:         StyleProp<ViewStyle>;

  /** Override inner content container styles */
  contentStyle?:  StyleProp<ViewStyle>;

  /** Accessibility label */
  accessibilityLabel?: string;

  /** Test ID */
  testID?: string;
}

// ─── Intensity configuration ──────────────────────────────────────────────────

const INTENSITY_CONFIG = {
  light: {
    blurIntensity:   15,
    blurTint:        'dark' as const,
    baseBg:          'rgba(255,255,255,0.05)',
    sheenOpacity:    0.06,
    borderOpacity:   0.10,
  },
  medium: {
    blurIntensity:   25,
    blurTint:        'dark' as const,
    baseBg:          'rgba(255,255,255,0.07)',
    sheenOpacity:    0.10,
    borderOpacity:   0.15,
  },
  heavy: {
    blurIntensity:   40,
    blurTint:        'dark' as const,
    baseBg:          'rgba(255,255,255,0.10)',
    sheenOpacity:    0.16,
    borderOpacity:   0.22,
  },
} as const;

// ─── Component ────────────────────────────────────────────────────────────────

export default function GlassCard({
  children,
  intensity         = 'medium',
  theme             = 'dark',
  sheen             = true,
  gradientBorder    = true,
  shadow            = true,
  glow              = false,
  sheenColors,
  borderRadius,
  style,
  contentStyle,
  accessibilityLabel,
  testID,
}: GlassCardProps) {

  const config = INTENSITY_CONFIG[intensity];
  const radius = borderRadius ?? Radii.card;

  // ── Border ring gradient colors ────────────────────────────────────────────
  // RN doesn't support gradient borders natively; we fake it by rendering
  // a slightly larger LinearGradient behind the card, with padding acting as
  // the "border" thickness.
  const borderGradientColors: [string, string, ...string[]] = [
    `rgba(255,255,255,${config.borderOpacity + 0.08})`,
    `rgba(255,255,255,${config.borderOpacity})`,
    `rgba(255,124,0,${config.borderOpacity * 0.6})`,
    `rgba(255,255,255,${(config.borderOpacity * 0.5).toFixed(3)})`,
  ];

  // ── Sheen gradient ─────────────────────────────────────────────────────────
  const defaultSheen: [string, string] =
    theme === 'dark'
      ? [(Colors as any).glassHighlight ?? 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']
      : ['rgba(255,255,255,0.55)', 'rgba(255,255,255,0)'];

  const resolvedSheen = (sheenColors ?? defaultSheen) as [string, string, ...string[]];

  // ── Shadow preset ──────────────────────────────────────────────────────────
  const shadowStyle = glow
    ? ((Shadows as any).glowOrange ?? { shadowColor: '#fd8d08', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 })
    : shadow
      ? ((Shadows as any).card ?? { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 4, elevation: 3 })
      : undefined;

  return (
    <View
      style={[styles.outerWrapper, shadowStyle as ViewStyle, style]}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
    >
      {/* Gradient border ring layer */}
      {gradientBorder && (
        <LinearGradient
          colors={borderGradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            StyleSheet.absoluteFillObject,
            { borderRadius: radius + 1.5 },
          ]}
        />
      )}

      {/* Main glass surface */}
      <View
        style={[
          styles.cardInner,
          {
            borderRadius:    radius,
            backgroundColor: config.baseBg,
            // Inset 1.5px if border ring is active
            ...(gradientBorder && {
              margin: 1.5,
            }),
          },
        ]}
      >
        {/* BlurView — real frosted glass on iOS, translucent fallback on Android */}
        <BlurView
          intensity={config.blurIntensity}
          tint={config.blurTint}
          style={[StyleSheet.absoluteFillObject, { borderRadius: radius }]}
          experimentalBlurMethod="dimezisBlurView"
        />

        {/* Glass sheen overlay (top-half highlight) */}
        {sheen && (
          <LinearGradient
            colors={resolvedSheen}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 0.6 }}
            style={[
              styles.sheenLayer,
              { borderTopLeftRadius: radius, borderTopRightRadius: radius },
            ]}
            pointerEvents="none"
          />
        )}

        {/* Content */}
        <View style={[styles.content, contentStyle]}>
          {children}
        </View>
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  outerWrapper: {
    // Shadow is applied here so it bleeds outside the rounded clip
  },
  cardInner: {
    overflow: 'hidden',
  },
  sheenLayer: {
    ...StyleSheet.absoluteFillObject,
    // Only covers the top ~60% via gradient — no explicit height needed
  },
  content: {
    // Position above all absolute layers
    zIndex: 1,
  },
});
