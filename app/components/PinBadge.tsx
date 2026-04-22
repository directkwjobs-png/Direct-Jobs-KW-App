import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useT } from "@/app/i18n/I18nProvider";

type Props = {
  isPinned: boolean;
  isRTL?: boolean;
  compact?: boolean;
  overlay?: boolean;
};

export default function PinBadge({ isPinned, isRTL = false, compact = false, overlay = false }: Props) {
  const t = useT();
  if (!isPinned) return null;
  return (
    <View
      style={[
        styles.badge,
        compact && styles.compact,
        overlay && styles.overlay,
        overlay && (isRTL ? styles.overlayLeft : styles.overlayRight),
        { flexDirection: isRTL ? "row-reverse" : "row" },
      ]}
    >
      <MaterialCommunityIcons name="pin" size={compact ? 12 : 13} color="#ef4444" />
      <Text style={[styles.text, compact && styles.textCompact]}>
        {(t as any)("pin.badge", { defaultValue: isRTL ? "مثبت" : "Pinned" })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    backgroundColor: "#111827",
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
    alignItems: "center",
    gap: 5,
    marginTop: 6,
  },
  compact: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  overlay: {
    position: "absolute",
    top: 8,
    zIndex: 5,
    marginTop: 0,
  },
  overlayLeft: {
    left: 8,
  },
  overlayRight: {
    right: 8,
  },
  text: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 11,
  },
  textCompact: {
    fontSize: 10,
  },
});
