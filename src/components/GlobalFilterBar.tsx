import React, { useMemo, useState } from "react";
import { Modal, StyleSheet, Text, TouchableOpacity, View, ScrollView, ActivityIndicator, InteractionManager } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useGlobalCatalogFilter } from "@/contexts/GlobalCatalogFilterContext";
import { useI18n, getLocalizedProfessionLabel } from "@/i18n/I18nProvider";

type Props = {
  isRTL: boolean;
  t: (key: string, vars?: any) => string;
  onApply?: () => void;
  onApplied?: () => void;
};

type MenuType = "sector" | "group" | "profession" | null;

export default function GlobalFilterBar({ isRTL, t, onApply, onApplied }: Props) {
  const { lang } = useI18n();
  const {
    loading,
    sectors,
    groups,
    filteredProfessions,
    selectedSectorCode,
    selectedGroupId,
    selectedProfessionDbId,
    setSector,
    setGroup,
    setProfession,
    resetAll,
  } = useGlobalCatalogFilter();

  const [menu, setMenu] = useState<MenuType>(null);

  const pickName = (row?: any) => {
    return getLocalizedProfessionLabel(row, lang) || (isRTL ? "غير محدد" : "Unspecified");
  };

  const selectedSectorLabel = useMemo(() => {
    const row = sectors.find((s) => s.code === selectedSectorCode);
    return row ? pickName(row) : t("globalFilter.all");
  }, [sectors, selectedSectorCode, lang]);

  const selectedGroupLabel = useMemo(() => {
    const row = groups.find((g) => g.id === selectedGroupId);
    return row ? pickName(row) : t("globalFilter.all");
  }, [groups, selectedGroupId, lang]);

  const selectedProfessionLabel = useMemo(() => {
    const row = filteredProfessions.find((p) => p.dbId === selectedProfessionDbId);
    return row ? pickName(row) : t("globalFilter.all");
  }, [filteredProfessions, selectedProfessionDbId, lang]);

  const apply = () => {
    setMenu(null);
    onApplied?.();
    onApply?.();
    InteractionManager.runAfterInteractions(() => {
      resetAll();
    });
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.headRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
        <View style={[styles.titleRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <Feather name="filter" size={14} color="#6b7280" />
          <Text style={styles.title}>{t("globalFilter.title")}</Text>
        </View>
        <TouchableOpacity onPress={resetAll} style={styles.resetBtn} activeOpacity={0.8}>
          <Text style={styles.resetText}>{t("globalFilter.reset")}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.grid}>
        <TouchableOpacity style={styles.selector} onPress={() => setMenu("sector")} activeOpacity={0.85}>
          <Text style={styles.lbl}>{t("globalFilter.mainSector")}</Text>
          <Text style={styles.val} numberOfLines={1}>{selectedSectorLabel}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.selector, !selectedSectorCode && styles.disabled]}
          onPress={() => selectedSectorCode && setMenu("group")}
          activeOpacity={0.85}
        >
          <Text style={styles.lbl}>{t("globalFilter.subSector")}</Text>
          <Text style={styles.val} numberOfLines={1}>{selectedGroupLabel}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.selector, !selectedSectorCode && styles.disabled]}
          onPress={() => selectedSectorCode && setMenu("profession")}
          activeOpacity={0.85}
        >
          <Text style={styles.lbl}>{t("globalFilter.profession")}</Text>
          <Text style={styles.val} numberOfLines={1}>{selectedProfessionLabel}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.apply} onPress={apply} activeOpacity={0.9}>
        <Text style={styles.applyText}>{t("globalFilter.apply")}</Text>
      </TouchableOpacity>

      <Modal visible={!!menu} transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>
                {menu === "sector"
                  ? t("globalFilter.mainSector")
                  : menu === "group"
                  ? t("globalFilter.subSector")
                  : t("globalFilter.profession")}
              </Text>
              <TouchableOpacity onPress={() => setMenu(null)} style={styles.close}>
                <Feather name="x" size={18} color="#f57c00" />
              </TouchableOpacity>
            </View>

            {loading ? (
              <View style={styles.loadingWrap}>
                <ActivityIndicator color="#f57c00" />
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 260 }} showsVerticalScrollIndicator={false}>
                <TouchableOpacity
                  style={styles.opt}
                  onPress={() => {
                    if (menu === "sector") setSector(null);
                    if (menu === "group") setGroup(null);
                    if (menu === "profession") setProfession(null, null);
                    setMenu(null);
                  }}
                >
                  <Text style={styles.optText}>{t("globalFilter.all")}</Text>
                </TouchableOpacity>

                {menu === "sector" &&
                  sectors.map((s) => (
                    <TouchableOpacity
                      key={s.code}
                      style={styles.opt}
                      onPress={() => {
                        setSector(s.code);
                        setMenu(null);
                      }}
                    >
                      <Text style={styles.optText}>{pickName(s)}</Text>
                    </TouchableOpacity>
                  ))}

                {menu === "group" &&
                  groups.map((g) => (
                    <TouchableOpacity
                      key={String(g.id)}
                      style={styles.opt}
                      onPress={() => {
                        setGroup(g.id);
                        setMenu(null);
                      }}
                    >
                      <Text style={styles.optText}>{pickName(g)}</Text>
                    </TouchableOpacity>
                  ))}

                {menu === "profession" &&
                  filteredProfessions.map((p) => (
                    <TouchableOpacity
                      key={String(p.dbId)}
                      style={styles.opt}
                      onPress={() => {
                        setProfession(p, pickName(p));
                        setMenu(null);
                      }}
                    >
                      <Text style={styles.optText}>{pickName(p)}</Text>
                    </TouchableOpacity>
                  ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: 12,
    marginTop: 10,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.08)",
    padding: 10,
  },
  headRow: { alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  titleRow: { alignItems: "center", gap: 6 },
  title: { color: "#6b7280", fontSize: 12, fontWeight: "800" },
  resetBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: "rgba(245,124,0,0.1)" },
  resetText: { color: "#f57c00", fontSize: 11, fontWeight: "800" },
  grid: { gap: 8 },
  selector: { borderWidth: 1, borderColor: "#e5e7eb", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  disabled: { opacity: 0.55 },
  lbl: { color: "#6b7280", fontSize: 11, marginBottom: 2 },
  val: { color: "#111827", fontSize: 12, fontWeight: "700" },
  apply: { marginTop: 8, backgroundColor: "#f57c00", borderRadius: 10, alignItems: "center", paddingVertical: 10 },
  applyText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", paddingHorizontal: 24 },
  modalCard: { backgroundColor: "#fff", borderRadius: 14, padding: 10, borderWidth: 1, borderColor: "#ffcc80" },
  modalHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  modalTitle: { color: "#111827", fontSize: 14, fontWeight: "800" },
  close: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  loadingWrap: { paddingVertical: 20, alignItems: "center" },
  opt: { paddingVertical: 10, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" },
  optText: { color: "#111827", fontSize: 13, fontWeight: "700" },
});

