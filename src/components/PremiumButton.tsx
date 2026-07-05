/**
 * PremiumButton.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * A fully animated, design-token-driven button component for the Direct Jobs
 * app. Consumes Colors, Gradients, Shadows, Radii, and Typography from
 * designTokens.ts.
 *
 * Variants:
 *   gradient → LinearGradient fill + glow shadow (premium CTA)
 *   solid    → Flat brand-color fill
 *   outline  → Transparent fill + border
 *   ghost    → No background, text only
 *
 * Sizes: sm | md | lg
 *
 * Features:
 *   • Reanimated press scale animation (withSpring)
 *   • Glow shadow ring on gradient variant
 *   • Loading spinner state
 *   • Optional left/right icon slot
 *   • RTL-aware label alignment
 *   • Fully typed props
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React, { useCallback } from 'react';
import {
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  View,
  Platform,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import {
  Colors,
  Gradients,
  Shadows,
  Radii,
  Typography,
  Brand,
} from '../theme/designTokens';

const SPRING_CONFIG = {
  damping: 15,
  stiffness: 150,
  mass: 0.8,
};


// ─── Types ────────────────────────────────────────────────────────────────────

export type ButtonVariant = 'gradient' | 'solid' | 'outline' | 'ghost';
export type ButtonSize    = 'sm' | 'md' | 'lg';

export interface PremiumButtonProps {
  /** Button label text */
  label: string;
  /** Press handler */
  onPress: () => void;
  /** Visual variant */
  variant?: ButtonVariant;
  /** Size preset */
  size?: ButtonSize;
  /** Show loading spinner and disable interaction */
  loading?: boolean;
  /** Disable the button */
  disabled?: boolean;
  /** Element rendered to the LEFT of the label */
  leftIcon?: React.ReactNode;
  /** Element rendered to the RIGHT of the label */
  rightIcon?: React.ReactNode;
  /** Override gradient colors (gradient variant only) */
  gradientColors?: string[];
  /** Override border radius */
  borderRadius?: number;
  /** Override container style */
  style?: StyleProp<ViewStyle>;
  /** Override label style */
  labelStyle?: StyleProp<TextStyle>;
  /** Full width */
  fullWidth?: boolean;
  /** Accessibility label */
  accessibilityLabel?: string;
  /** Unique test ID */
  testID?: string;
}

// ─── Size configuration map ───────────────────────────────────────────────────

const SIZE_CONFIG = {
  sm: {
    height:          40,
    paddingH:        16,
    fontSize:        13,
    iconSize:        16,
    loaderSize:      14,
    fontSpec:        (Typography as any).buttonSm ?? { fontFamily: 'Cairo', fontSize: 13, fontWeight: '700' },
  },
  md: {
    height:          52,
    paddingH:        24,
    fontSize:        15,
    iconSize:        20,
    loaderSize:      18,
    fontSpec:        (Typography as any).button ?? { fontFamily: 'Cairo', fontSize: 15, fontWeight: '700' },
  },
  lg: {
    height:          60,
    paddingH:        32,
    fontSize:        17,
    iconSize:        22,
    loaderSize:      20,
    fontSpec:        (Typography as any).buttonLg ?? { fontFamily: 'Cairo', fontSize: 17, fontWeight: '700' },
  },
} as const;

// ─── Animated TouchableOpacity wrapper ───────────────────────────────────────

const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

// ─── Component ────────────────────────────────────────────────────────────────

export default function PremiumButton({
  label,
  onPress,
  variant       = 'gradient',
  size          = 'md',
  loading       = false,
  disabled      = false,
  leftIcon,
  rightIcon,
  gradientColors,
  borderRadius,
  style,
  labelStyle,
  fullWidth     = false,
  accessibilityLabel,
  testID,
}: PremiumButtonProps) {

  const config = SIZE_CONFIG[size];
  const isGradient = variant === 'gradient';
  const isOutline  = variant === 'outline';
  const isGhost    = variant === 'ghost';
  const isSolid    = variant === 'solid';
  const isDisabled = disabled || loading;

  const radius = borderRadius ?? (size === 'lg' ? ((Radii as any).buttonLg ?? (Radii as any).Button ?? 16) : ((Radii as any).button ?? (Radii as any).Button ?? 12));

  // ── Animation ──────────────────────────────────────────────────────────────
  const scaleValue = useSharedValue(1);
  const opacityVal = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform:  [{ scale: scaleValue.value }],
    opacity:    opacityVal.value,
  }));

  const handlePressIn = useCallback(() => {
    scaleValue.value = withSpring(0.96, SPRING_CONFIG);
    opacityVal.value = withTiming(0.88, { duration: 80 });
  }, [scaleValue, opacityVal]);

  const handlePressOut = useCallback(() => {
    scaleValue.value = withSpring(1, SPRING_CONFIG);
    opacityVal.value = withTiming(1, { duration: 120 });
  }, [scaleValue, opacityVal]);

  // ── Derived styles ─────────────────────────────────────────────────────────
  const containerBase: ViewStyle = {
    height:         config.height,
    borderRadius:   radius,
    alignItems:     'center',
    justifyContent: 'center',
    flexDirection:  'row',
    gap:            8,
    paddingHorizontal: config.paddingH,
    ...(fullWidth && { alignSelf: 'stretch' }),
    ...(!fullWidth && { alignSelf: 'flex-start' }),
    // Shadow only on gradient/solid
    ...(isGradient && !isDisabled && ((Shadows as any).glowOrange ?? { shadowColor: '#fd8d08', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 })),
    ...((isSolid)   && !isDisabled && ((Shadows as any).card ?? { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 4, elevation: 3 })),
  };

  const solidBg: ViewStyle = {
    backgroundColor: isSolid
      ? Brand.primary
      : isOutline
        ? 'transparent'
        : isGhost
          ? 'transparent'
          : 'transparent',
    borderWidth:   isOutline ? 1.5 : 0,
    borderColor:   isOutline ? Brand.primary : 'transparent',
  };

  const disabledOverlay: ViewStyle = isDisabled ? {
    opacity: 0.45,
  } : {};

  const textColor =
    isGradient || isSolid ? '#ffffff' :
    isOutline  || isGhost ? Brand.primary :
    '#ffffff';

  const labelBaseStyle: TextStyle = {
    ...config.fontSpec,
    color: textColor,
    includeFontPadding: false,
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  const innerContent = (
    <>
      {loading ? (
        <ActivityIndicator
          size={size === 'sm' ? 'small' : 'large'}
          color={textColor}
          style={styles.loader}
        />
      ) : (
        <>
          {leftIcon  && <View style={styles.iconWrap}>{leftIcon}</View>}
          <Text
            style={[labelBaseStyle, labelStyle]}
            numberOfLines={1}
            allowFontScaling={false}
          >
            {label}
          </Text>
          {rightIcon && <View style={styles.iconWrap}>{rightIcon}</View>}
        </>
      )}
    </>
  );

  if (isGradient) {
    const stops = (gradientColors ?? (Gradients as any).primary ?? (Gradients as any).gradient ?? ['#ffedc7', '#fd8d08']) as [string, string, ...string[]];

    return (
      <AnimatedTouchable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={isDisabled}
        activeOpacity={1}
        style={[animatedStyle, containerBase, disabledOverlay, style]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        testID={testID}
      >
        <LinearGradient
          colors={stops}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[StyleSheet.absoluteFillObject, { borderRadius: radius }]}
        />
        {innerContent}
      </AnimatedTouchable>
    );
  }

  return (
    <AnimatedTouchable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={isDisabled}
      activeOpacity={1}
      style={[animatedStyle, containerBase, solidBg, disabledOverlay, style]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      testID={testID}
    >
      {innerContent}
    </AnimatedTouchable>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  loader: {
    // keeps button height stable during loading
  },
  iconWrap: {
    alignItems:     'center',
    justifyContent: 'center',
  },
});
