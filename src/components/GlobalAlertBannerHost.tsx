import React, { useEffect, useRef } from "react";
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type {
  AppAlertButton,
  AppAlertPayload,
  AppAlertVariant,
} from "@/src/lib/alerts/types";

type Props = {
  current: AppAlertPayload | null;
  isRTL: boolean;
  onPressButton: (button: AppAlertButton, index: number) => void;
  onDismiss: () => void;
  autoDismissProgress: Animated.Value;
  showAutoDismissProgress: boolean;
};

const VARIANT_COLORS: Record<
  AppAlertVariant,
  { bg: string; border: string; icon: string }
> = {
  error: { bg: "#FEE2E2", border: "#FCA5A5", icon: "#B91C1C" },
  destructive: { bg: "#FEE2E2", border: "#FCA5A5", icon: "#B91C1C" },
  warning: { bg: "#FFEDD5", border: "#FDBA74", icon: "#C2410C" },
  success: { bg: "#DCFCE7", border: "#86EFAC", icon: "#166534" },
  info: { bg: "#FFEDD5", border: "#FDBA74", icon: "#C2410C" },
};

function getButtonStyle(button: AppAlertButton) {
  if (button.style === "destructive") return styles.btnDanger;
  if (button.style === "cancel") return styles.btnCancel;
  return styles.btnDefault;
}

function getButtonTextStyle(button: AppAlertButton) {
  if (button.style === "destructive") return styles.btnDangerText;
  if (button.style === "cancel") return styles.btnCancelText;
  return styles.btnDefaultText;
}

function iconForVariant(variant: AppAlertVariant) {
  if (variant === "success") return "check-circle";
  if (variant === "warning") return "alert-triangle";
  if (variant === "destructive") return "alert-octagon";
  return "alert-circle";
}

export default function GlobalAlertBannerHost({
  current,
  isRTL,
  onPressButton,
  onDismiss,
  autoDismissProgress,
  showAutoDismissProgress,
}: Props) {
  const insets = useSafeAreaInsets();
  const iconScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!current) return;
    iconScale.setValue(0.95);
    Animated.sequence([
      Animated.timing(iconScale, {
        toValue: 1.08,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.timing(iconScale, {
        toValue: 1,
        duration: 140,
        useNativeDriver: true,
      }),
    ]).start();
  }, [current?.id, iconScale]);

  if (!current) return null;

  const variant: AppAlertVariant = current.variant || "info";
  const colors = VARIANT_COLORS[variant];
  const buttons =
    current.buttons && current.buttons.length
      ? current.buttons
      : [{ text: isRTL ? "حسنا" : "OK", style: "default" as const }];

  const progressWidth = autoDismissProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ["100%", "0%"],
  });

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          top: Math.max(insets.top, 8),
          left: 12,
          right: 12,
        },
      ]}
    >
      <View
        style={[
          styles.banner,
          {
            backgroundColor: colors.bg,
            borderColor: colors.border,
          },
        ]}
      >
        <View
          style={[
            styles.headerRow,
            { flexDirection: isRTL ? "row-reverse" : "row" },
          ]}
        >
          <Animated.View style={{ transform: [{ scale: iconScale }] }}>
            <View
              style={[
                styles.iconWrap,
                {
                  backgroundColor: "#fff",
                },
              ]}
            >
              <Feather
                name={iconForVariant(variant) as any}
                size={16}
                color={colors.icon}
              />
            </View>
          </Animated.View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { textAlign: isRTL ? "right" : "left" }]}>
              {current.title}
            </Text>
            {!!current.message && (
              <Text
                style={[styles.message, { textAlign: isRTL ? "right" : "left" }]}
              >
                {current.message}
              </Text>
            )}
          </View>
          <TouchableOpacity
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel={isRTL ? "إغلاق التنبيه" : "Dismiss alert"}
            style={styles.closeBtn}
          >
            <Feather name="x" size={18} color="#374151" />
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.btnRow,
            { flexDirection: isRTL ? "row-reverse" : "row" },
          ]}
        >
          {buttons.map((btn, index) => (
            <TouchableOpacity
              key={`${current.id}_${index}_${btn.text || "btn"}`}
              onPress={() => onPressButton(btn, index)}
              accessibilityRole="button"
              style={[styles.btnBase, getButtonStyle(btn)]}
            >
              <Text style={getButtonTextStyle(btn)}>
                {btn.text || (isRTL ? "حسنا" : "OK")}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {showAutoDismissProgress && (
          <View style={styles.progressTrack}>
            <Animated.View
              style={[
                styles.progressBar,
                { width: progressWidth, backgroundColor: colors.icon },
              ]}
            />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    zIndex: 9999,
    elevation: 15,
  },
  banner: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 8,
  },
  headerRow: {
    alignItems: "flex-start",
    gap: 10,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: "#111827",
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 20,
  },
  message: {
    marginTop: 2,
    color: "#374151",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.7)",
  },
  btnRow: {
    marginTop: 10,
    gap: 8,
    flexWrap: "wrap",
  },
  btnBase: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
  },
  btnDefault: {
    backgroundColor: "#f57c00",
    borderColor: "#f57c00",
  },
  btnCancel: {
    backgroundColor: "#fff",
    borderColor: "#D1D5DB",
  },
  btnDanger: {
    backgroundColor: "#B91C1C",
    borderColor: "#B91C1C",
  },
  btnDefaultText: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 12,
  },
  btnCancelText: {
    color: "#111827",
    fontWeight: "900",
    fontSize: 12,
  },
  btnDangerText: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 12,
  },
  progressTrack: {
    marginTop: 10,
    height: 3,
    borderRadius: 999,
    backgroundColor: "rgba(17,24,39,0.12)",
    overflow: "hidden",
  },
  progressBar: {
    height: "100%",
    borderRadius: 999,
  },
});

