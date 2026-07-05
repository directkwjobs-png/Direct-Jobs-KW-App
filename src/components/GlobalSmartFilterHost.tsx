import React from "react";
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { useI18n, useT } from "@/i18n/I18nProvider";
import { useSmartFilterOverlay } from "@/contexts/SmartFilterOverlayContext";
import GlobalFilterBar from "@/src/components/GlobalFilterBar";

export default function GlobalSmartFilterHost() {
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const { applyHandler, isOpen, close } = useSmartFilterOverlay();

  if (!applyHandler) return null;

  return (
    <Modal visible={isOpen} transparent animationType="slide" onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={close} />
        <View style={styles.sheet}>
          <SafeAreaView edges={["bottom"]}>
            <View style={styles.topRow}>
              <Text style={styles.sheetTitle}>{t("globalFilter.title")}</Text>
              <TouchableOpacity
                onPress={close}
                style={styles.closeBtn}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={t("globalFilter.close")}
              >
                <Feather name="x" size={20} color="#f57c00" />
              </TouchableOpacity>
            </View>

            <GlobalFilterBar
              isRTL={isRTL}
              t={t as any}
              onApply={applyHandler}
              onApplied={close}
            />
          </SafeAreaView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 8,
    paddingBottom: 6,
    borderTopWidth: 1,
    borderColor: "rgba(245,124,0,0.25)",
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    marginBottom: 2,
  },
  sheetTitle: { color: "#111827", fontSize: 14, fontWeight: "800" },
  closeBtn: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
});

