import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { useI18n, useT } from "@/i18n/I18nProvider";
import { useGlobalCatalogFilter } from "@/contexts/GlobalCatalogFilterContext";
import { useSmartFilterOverlay } from "@/contexts/SmartFilterOverlayContext";

export default function SmartFilterHeaderButton() {
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const { applyHandler, open } = useSmartFilterOverlay();
  const { selectedSectorCode, selectedGroupId, selectedProfessionDbId } = useGlobalCatalogFilter();

  const activeCount = useMemo(() => {
    let n = 0;
    if (selectedSectorCode) n += 1;
    if (selectedGroupId) n += 1;
    if (selectedProfessionDbId) n += 1;
    return n;
  }, [selectedSectorCode, selectedGroupId, selectedProfessionDbId]);

  if (!applyHandler) return <View style={styles.placeholder} />;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      style={[styles.btn, { flexDirection: isRTL ? "row-reverse" : "row" }]}
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={t("globalFilter.filterProfession")}
    >
      <View style={styles.iconWrap}>
        <Feather name="filter" size={17} color="#fff" />
        {activeCount > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{activeCount}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.label} numberOfLines={1}>
        {t("globalFilter.filterProfession")}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  placeholder: { width: 38, height: 38 },
  btn: {
    height: 38,
    paddingHorizontal: 10,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  iconWrap: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
    maxWidth: 120,
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#111827",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  badgeText: { color: "#fff", fontSize: 9, fontWeight: "800" },
});

