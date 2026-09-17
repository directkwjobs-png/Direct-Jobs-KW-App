import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  TextInput,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { MIDDLE_EAST_DIAL_CODES, DialCode } from "@/src/constants/middleEastDialCodes";

type Props = {
  value: DialCode;
  onChange: (c: DialCode) => void;
  isRTL?: boolean;
};

export default function DialCodePicker({ value, onChange, isRTL }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = search.trim()
    ? MIDDLE_EAST_DIAL_CODES.filter(
        (c) =>
          c.nameEn.toLowerCase().includes(search.toLowerCase()) ||
          c.nameAr.includes(search) ||
          c.dialCode.includes(search)
      )
    : MIDDLE_EAST_DIAL_CODES;

  return (
    <>
      <TouchableOpacity
        style={[styles.trigger, { flexDirection: isRTL ? "row-reverse" : "row" }]}
        onPress={() => { setOpen(true); setSearch(""); }}
        activeOpacity={0.8}
      >
        <Text style={styles.flag}>{value.flag}</Text>
        <Text style={styles.code}>{value.dialCode}</Text>
        <Feather name="chevron-down" size={14} color="#6B7280" />
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={[styles.sheetHeader, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <View style={[styles.searchWrap, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                <Feather name="search" size={14} color="#6B7280" />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={isRTL ? "ابحث..." : "Search..."}
                  placeholderTextColor="#9CA3AF"
                  style={[styles.searchInput, { textAlign: isRTL ? "right" : "left" }]}
                  autoFocus
                />
              </View>
              <TouchableOpacity onPress={() => setOpen(false)} style={styles.closeBtn}>
                <Feather name="x" size={18} color="#374151" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={filtered}
              keyExtractor={(c) => c.iso2}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.row,
                    item.iso2 === value.iso2 && styles.rowActive,
                    { flexDirection: isRTL ? "row-reverse" : "row" },
                  ]}
                  onPress={() => { onChange(item); setOpen(false); }}
                >
                  <Text style={styles.rowFlag}>{item.flag}</Text>
                  <Text style={[styles.rowName, { textAlign: isRTL ? "right" : "left" }]}>
                    {isRTL ? item.nameAr : item.nameEn}
                  </Text>
                  <Text style={styles.rowCode}>{item.dialCode}</Text>
                  {item.iso2 === value.iso2 && (
                    <Feather name="check" size={14} color="#f57c00" />
                  )}
                </TouchableOpacity>
              )}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <View style={{ padding: 24, alignItems: "center" }}>
                  <Feather name="search" size={24} color="#9CA3AF" style={{ marginBottom: 8 }} />
                  <Text style={{ color: "#6B7280", fontSize: 14, fontWeight: "600", textAlign: "center" }}>
                    {isRTL ? "لا توجد نتائج" : "No data found"}
                  </Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 11,
    gap: 4,
  },
  flag: { fontSize: 18 },
  code: { color: "#111827", fontWeight: "800", fontSize: 13 },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "72%",
    paddingBottom: 24,
  },
  sheetHeader: {
    padding: 14,
    gap: 10,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  searchWrap: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#f3f4f6",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  searchInput: { flex: 1, color: "#111827", fontWeight: "700", fontSize: 13, padding: 0 },
  closeBtn: { padding: 4 },

  row: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f9fafb",
  },
  rowActive: { backgroundColor: "#fff7ed" },
  rowFlag: { fontSize: 20 },
  rowName: { flex: 1, color: "#111827", fontWeight: "700", fontSize: 14 },
  rowCode: { color: "#6B7280", fontWeight: "700", fontSize: 13 },
});
