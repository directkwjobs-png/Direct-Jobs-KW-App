import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Linking } from "react-native";
import { FontAwesome } from "@expo/vector-icons";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { buildWaNumber, buildTelNumber, formatDisplayNumber } from "@/src/constants/middleEastDialCodes";

const WA_GREEN = "#25D366";
const ORANGE = "#E47F07";

type Props = {
  whatsappCountryCode?: string | null;
  whatsappNumber?: string | null;
  callCountryCode?: string | null;
  callNumber?: string | null;
  /** compact = icon-only (for narrow grid cards) */
  compact?: boolean;
  /** wide = equal-width pills centered below a card (for grid view) */
  wide?: boolean;
  isRTL?: boolean;
};

export default function CommercialContactPills({
  whatsappCountryCode,
  whatsappNumber,
  callCountryCode,
  callNumber,
  compact = false,
  wide = false,
  isRTL = false,
}: Props) {
  const hasWa = !!(whatsappCountryCode && whatsappNumber?.trim());
  const hasCall = !!(callCountryCode && callNumber?.trim());

  if (!hasWa && !hasCall) return null;

  const openWa = () => {
    if (!hasWa) return;
    const num = buildWaNumber(whatsappCountryCode!, whatsappNumber!);
    Linking.openURL(`https://wa.me/${num}`).catch(() => {});
  };

  const openCall = () => {
    if (!hasCall) return;
    const num = buildTelNumber(callCountryCode!, callNumber!);
    Linking.openURL(`tel:${num}`).catch(() => {});
  };

  if (wide) {
    return (
      <View style={[styles.wideRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
        {hasWa && (
          <TouchableOpacity
            style={[styles.widePill, styles.waPill]}
            onPress={openWa}
            activeOpacity={0.82}
            accessibilityLabel="WhatsApp"
          >
            <FontAwesome name="whatsapp" size={15} color="#fff" />
            <Text style={styles.widePillText} numberOfLines={1}>
              {isRTL ? "واتساب" : "WhatsApp"}
            </Text>
          </TouchableOpacity>
        )}
        {hasCall && (
          <TouchableOpacity
            style={{ flex: 1 }}
            onPress={openCall}
            activeOpacity={0.82}
            accessibilityLabel="Call"
          >
            <LinearGradient
              colors={['#FF8C00', '#FF5B00']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.widePill, styles.callPill]}
            >
              <Feather name="phone" size={13} color="#fff" />
              <Text style={styles.widePillText} numberOfLines={1}>
                {isRTL ? "اتصال" : "Call"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.row, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
      {hasWa && (
        <TouchableOpacity
          style={[styles.pill, styles.waPill, compact && styles.pillCompact]}
          onPress={openWa}
          activeOpacity={0.82}
          hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          accessibilityLabel="WhatsApp"
        >
          <FontAwesome name="whatsapp" size={compact ? 15 : 16} color="#fff" />
          {!compact && (
            <Text style={styles.pillText} numberOfLines={1}>
              {formatDisplayNumber(whatsappCountryCode!, whatsappNumber!)}
            </Text>
          )}
        </TouchableOpacity>
      )}
      {hasCall && (
        <TouchableOpacity
          onPress={openCall}
          activeOpacity={0.82}
          hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
          accessibilityLabel="Call"
        >
          <LinearGradient
            colors={['#FF8C00', '#FF5B00']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.pill, styles.callPill, compact && styles.pillCompact]}
          >
            <Feather name="phone" size={compact ? 13 : 14} color="#fff" />
            {!compact && (
              <Text style={styles.pillText} numberOfLines={1}>
                {formatDisplayNumber(callCountryCode!, callNumber!)}
              </Text>
            )}
          </LinearGradient>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 6,
    flexWrap: "wrap",
    marginTop: 6,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pillCompact: {
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  waPill: { backgroundColor: WA_GREEN },
  callPill: { backgroundColor: ORANGE },
  pillText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 11,
  },

  /* ── wide / floating mode (used under grid cards) ── */
  wideRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 8,
    width: "100%",
    justifyContent: "center",
  },
  widePill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 8,
    /* floating elevation */
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  widePillText: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 12,
  },
});
