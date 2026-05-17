import React, { useMemo } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { deriveAdStatus } from "@/src/lib/adLifecycle";

type Props = {
  expiresAt: string | null | undefined;
  paymentStatus?: string | null;
  isRTL?: boolean;
  compact?: boolean;
};

export function computeDaysLeft(expiresAt: string | null | undefined): number | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (isNaN(ms)) return null;
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
}

export default function DaysLeftBadge({ expiresAt, paymentStatus, isRTL, compact }: Props) {
  const { status } = useMemo(
    () => deriveAdStatus({ expiresAt, paymentStatus }),
    [expiresAt, paymentStatus]
  );
  const days = useMemo(() => computeDaysLeft(expiresAt), [expiresAt]);

  if (status === "pending" || days === null) return null;

  const expired = days <= 0;
  const urgent = !expired && days <= 3;

  const bg = expired ? "#FEE2E2" : urgent ? "#FEF3C7" : "#ECFDF5";
  const color = expired ? "#B91C1C" : urgent ? "#92400E" : "#065F46";
  const icon = expired ? "x-circle" : urgent ? "alert-triangle" : "clock";

  const label = expired
    ? (isRTL ? "منتهي" : "Expired")
    : days === 1
    ? (isRTL ? "يوم واحد متبقي" : "1 day left")
    : (isRTL ? `${days} يوم متبقي` : `${days} days left`);

  if (compact) {
    return (
      <View style={[cs.row, { backgroundColor: bg, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }]}>
        <Feather name={icon as any} size={11} color={color} />
        <Text style={[cs.compactText, { color }]}>{expired ? (isRTL ? "منتهي" : "Exp") : `${days}d`}</Text>
      </View>
    );
  }

  return (
    <View style={[cs.badge, { backgroundColor: bg }]}>
      <Feather name={icon as any} size={13} color={color} />
      <Text style={[cs.text, { color }]}>{label}</Text>
    </View>
  );
}

const cs = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 8,
    alignSelf: "flex-start",
  },
  text: { fontSize: 12, fontWeight: "800" },
  row: { flexDirection: "row", alignItems: "center", gap: 3 },
  compactText: { fontSize: 10, fontWeight: "800" },
});
