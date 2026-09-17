import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  Modal,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Image as ExpoImage } from "expo-image";

import { useAuth } from "@/contexts/AuthContext";
import { useI18n } from "@/i18n/I18nProvider";
import { useServiceCategoriesQuery } from "@/src/lib/servicesMarketplace";

const ORANGE = "#f57c00";

export default function ServicesHomeScreen() {
  const router = useRouter();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [authModal, setAuthModal] = useState(false);
  const { data: categories = [], isLoading } = useServiceCategoriesQuery();

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return categories;
    return categories.filter(
      (c) =>
        c.name_ar.toLowerCase().includes(s) ||
        String(c.name_en || "").toLowerCase().includes(s) ||
        String(c.slug || "").toLowerCase().includes(s)
    );
  }, [categories, q]);

  const openCreate = () => {
    if (user?.id) router.push("/services/create" as any);
    else setAuthModal(true);
  };

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: ORANGE }}>
        <View style={[styles.header, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.replace("/" as any)}
            activeOpacity={0.9}
          >
            <Feather
              name="arrow-left"
              size={20}
              color="#fff"
              style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
            />
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { textAlign: isRTL ? "right" : "left" }]}>
              {isRTL ? "سوق الاعلانات الحرفية و الفنية" : "Services Marketplace"}
            </Text>
            <Text style={[styles.sub, { textAlign: isRTL ? "right" : "left" }]}>
              {isRTL ? "تصفح الخدمات أو أضف خدمتك" : "Browse services or post your service"}
            </Text>
          </View>
          <TouchableOpacity style={styles.postBtn} onPress={openCreate}>
            <Feather name="plus-circle" size={16} color="#fff" />
            <Text style={styles.postBtnText}>{isRTL ? "أضف إعلانك" : "Post your Ad"}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <View style={styles.content}>
        <View style={[styles.searchRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <Feather name="search" size={16} color="#6B7280" />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder={isRTL ? "ابحث عن خدمة..." : "Search services..."}
            placeholderTextColor="#9CA3AF"
            style={[styles.searchInput, { textAlign: isRTL ? "right" : "left" }]}
          />
        </View>

        <Text style={[styles.sectionTitle, { textAlign: isRTL ? "right" : "left" }]}>
          {isRTL ? "الفئات" : "Categories"}
        </Text>

        {isLoading ? (
          <ActivityIndicator color={ORANGE} style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(i) => i.id}
            numColumns={3}
            columnWrapperStyle={{ gap: 12 }}
            contentContainerStyle={{ gap: 12, paddingBottom: 20 }}
            renderItem={({ item }) => {
              const isIconUrl = !!item.icon && (item.icon.startsWith("http") || item.icon.startsWith("https"));
              return (
                <TouchableOpacity
                  style={styles.card}
                  onPress={() => router.push(`/services/category/${item.id}` as any)}
                  activeOpacity={0.9}
                >
                  <View style={styles.iconCircle}>
                    {isIconUrl ? (
                      <ExpoImage
                        source={{ uri: item.icon! }}
                        style={styles.cardIconImg}
                        contentFit="contain"
                      />
                    ) : (
                      <Text style={styles.cardIcon}>{item.icon || "🛠️"}</Text>
                    )}
                  </View>
                  <Text style={[styles.cardTitle, { textAlign: "center", fontSize: isRTL ? 14 : 12, fontWeight: isRTL ? "800" : "600" }]}>
                    {isRTL ? item.name_ar : item.name_en || item.name_ar}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        )}
      </View>

      <Modal visible={authModal} transparent animationType="fade" onRequestClose={() => setAuthModal(false)}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{isRTL ? "تسجيل الدخول مطلوب" : "Login Required"}</Text>
            <Text style={styles.modalMsg}>
              {isRTL ? "يجب تسجيل الدخول لنشر خدمتك" : "You must login to post your service"}
            </Text>

            <TouchableOpacity
              style={styles.primary}
              onPress={() => {
                setAuthModal(false);
                router.push("/auth/login?next=%2Fservices%2Fcreate" as any);
              }}
            >
              <Text style={styles.primaryText}>{isRTL ? "تسجيل الدخول" : "Login"}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondary}
              onPress={() => {
                setAuthModal(false);
                router.push("/auth/account-selection?next=%2Fservices%2Fcreate" as any);
              }}
            >
              <Text style={styles.secondaryText}>{isRTL ? "إنشاء حساب" : "Register"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  header: { backgroundColor: ORANGE, padding: 16, gap: 10, alignItems: "center" },
  title: { fontSize: 22, color: "#fff", fontWeight: "900" },
  sub: { fontSize: 12, color: "#fff" },
  postBtn: {
    backgroundColor: "#1f2937",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  postBtnText: { color: "#fff", fontWeight: "900", fontSize: 12 },
  content: { padding: 14, flex: 1 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  searchRow: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    alignItems: "center",
    paddingHorizontal: 10,
    marginBottom: 12,
  },
  myBtn: {
    marginBottom: 10,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fdba74",
    paddingVertical: 10,
    alignItems: "center",
  },
  myBtnText: { color: ORANGE, fontWeight: "900", fontSize: 13 },
  searchInput: { flex: 1, paddingVertical: 10, fontWeight: "700", color: "#111827" },
  sectionTitle: { fontSize: 14, fontWeight: "900", color: "#111827", marginBottom: 8 },
  card: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingHorizontal: 8,
    minHeight: 110,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  iconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "#FFF7ED",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  cardIcon: {
    fontSize: 76,
  },
  cardIconImg: {
    width: "85%",
    height: "85%",
  },
  cardTitle: { color: "#1F2937", fontWeight: "600", fontSize: 12 },
  loading: { textAlign: "center", color: "#6B7280", marginTop: 20, fontWeight: "700" },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", paddingHorizontal: 24 },
  modal: { backgroundColor: "#fff", borderRadius: 16, padding: 16 },
  modalTitle: { fontSize: 18, fontWeight: "900", textAlign: "center", color: "#111827" },
  modalMsg: { marginTop: 8, color: "#6B7280", textAlign: "center", fontWeight: "700" },
  primary: { marginTop: 14, backgroundColor: ORANGE, borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  primaryText: { color: "#fff", fontWeight: "900" },
  secondary: {
    marginTop: 10,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fdba74",
  },
  secondaryText: { color: ORANGE, fontWeight: "900" },
});


