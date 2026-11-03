import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Dimensions,
  TextInput,
  Linking,
  Modal,
  ActivityIndicator,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useI18n, useT } from "@/i18n/I18nProvider";
import { useMarket } from "@/contexts/MarketContext";
import {
  useCommercialCategoriesQuery,
  useCommercialAdsQuery,
  CommercialAd,
} from "@/src/lib/commercialAds";
import CommercialContactPills from "@/src/components/CommercialContactPills";
import PinBadge from "@/src/components/PinBadge";
import CommercialAdModal, { CommercialAdModalData } from "@/src/components/CommercialAdModal";

const ORANGE = "#E47F07";
const { width } = Dimensions.get("window");
const H_PAD = 12;
const GAP = 10;
const CARD_W = (width - H_PAD * 2 - GAP) / 2;
const CARD_IMG_H = Math.round(CARD_W * (4 / 3));

export default function CommercialAdsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const { activeCountry } = useMarket();

  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [loginModal, setLoginModal] = useState(false);

  const { data: categories = [] } = useCommercialCategoriesQuery();
  const { data: ads = [], isLoading } = useCommercialAdsQuery({
    categoryId: activeCategoryId || undefined,
    q: searchText.trim() || undefined,
    countryCode: activeCountry?.market_code || undefined,
  });

  const pickName = useCallback(
    (item: { name_ar?: string | null; name_en?: string | null }) =>
      (isRTL ? item.name_ar : item.name_en || item.name_ar) || "",
    [isRTL]
  );

  const allLabel = useMemo(() => (t as any)("commercialAds.allCategories") || "All", [t]);

  const [selectedAdModal, setSelectedAdModal] = useState<CommercialAdModalData | null>(null);

  const onBannerPress = useCallback((ad: CommercialAd) => {
    const url = ad.external_url?.trim();
    if (url) {
      Linking.openURL(url).catch(() => {});
    } else {
      setSelectedAdModal({
        id: ad.id,
        imageUrl: ad.image_public_url || "",
        description: ad.description,
        whatsappCountryCode: ad.whatsapp_country_code,
        whatsappNumber: ad.whatsapp_number,
        callCountryCode: ad.call_country_code,
        callNumber: ad.call_number,
      });
    }
  }, []);

  const goCreate = useCallback(() => {
    if (!user?.id) {
      setLoginModal(true);
      return;
    }
    router.push("/commercial/create" as any);
  }, [user?.id, router]);

  const renderBanner = useCallback(
    ({ item }: { item: CommercialAd }) => {
      const imgUri = item.image_public_url || "";
      const isPinned =
        item.pin_status === "active" &&
        !!item.pin_expires_at &&
        new Date(String(item.pin_expires_at)).getTime() > Date.now();
      return (
        <View style={styles.cardWrapper}>
          <TouchableOpacity
            style={styles.cardImg}
            activeOpacity={0.85}
            onPress={() => onBannerPress(item)}
          >
            {imgUri ? (
              <ExpoImage
                source={{ uri: imgUri }}
                style={styles.cardImage}
                contentFit="cover"
                transition={200}
              />
            ) : (
              <View style={[styles.cardImage, styles.cardPlaceholder]}>
                <Feather name="image" size={28} color="#d1d5db" />
              </View>
            )}
            <PinBadge isPinned={isPinned} isRTL={isRTL} compact overlay />
          </TouchableOpacity>

          <CommercialContactPills
            whatsappCountryCode={item.whatsapp_country_code}
            whatsappNumber={item.whatsapp_number}
            callCountryCode={item.call_country_code}
            callNumber={item.call_number}
            wide
            isRTL={isRTL}
          />
        </View>
      );
    },
    [onBannerPress, isRTL]
  );

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.headerRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.replace("/" as any)}
            activeOpacity={0.9}
          >
            <Feather
              name="arrow-left"
              size={16}
              color="#333333"
              style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
            />
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: 10 }}>
            <Text style={[styles.headerTitle, { textAlign: isRTL ? "right" : "left" }]}>
              {(t as any)("commercialAds.title")}
            </Text>
            <Text style={[styles.headerSubtitle, { textAlign: isRTL ? "right" : "left" }]}>
              {(t as any)("commercialAds.subtitle")}
            </Text>
          </View>
        </View>

        <View style={[styles.searchRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <Feather name="search" size={16} color="#6B7280" />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder={(t as any)("commercialAds.searchPlaceholder")}
            placeholderTextColor="#9CA3AF"
            style={[styles.searchInput, { textAlign: isRTL ? "right" : "left" }]}
          />
        </View>
      </SafeAreaView>

      {/* Category strip */}
      <View style={styles.stripWrap}>
        <FlatList
          horizontal
          inverted={isRTL}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: H_PAD, gap: 8 }}
          data={[
            { id: null, label: allLabel, icon: null },
            ...categories.map((c) => ({ id: c.id, label: pickName(c), icon: c.icon })),
          ]}
          keyExtractor={(i) => String(i.id)}
          renderItem={({ item }) => {
            const active = item.id === activeCategoryId;
            const isIconUrl = !!item.icon && (item.icon.startsWith("http") || item.icon.startsWith("https"));
            
            if (active) {
              return (
                <TouchableOpacity
                  onPress={() => setActiveCategoryId(item.id as string | null)}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={['#FF8C00', '#FF5B00']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.chip, styles.chipActive, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                  >
                    {item.icon && (
                      <View style={[styles.chipIconWrap, isRTL ? { marginLeft: 6 } : { marginRight: 6 }]}>
                        {isIconUrl ? (
                          <ExpoImage source={{ uri: item.icon }} style={styles.chipIconImg} contentFit="contain" />
                        ) : (
                          <Text style={styles.chipIconTxt}>{item.icon}</Text>
                        )}
                      </View>
                    )}
                    <Text style={[styles.chipText, styles.chipTextActive]}>{item.label}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              );
            }

            return (
              <TouchableOpacity
                style={[styles.chip, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                onPress={() => setActiveCategoryId(item.id as string | null)}
                activeOpacity={0.85}
              >
                {item.icon && (
                  <View style={[styles.chipIconWrap, isRTL ? { marginLeft: 6 } : { marginRight: 6 }]}>
                    {isIconUrl ? (
                      <ExpoImage source={{ uri: item.icon }} style={styles.chipIconImg} contentFit="contain" />
                    ) : (
                      <Text style={styles.chipIconTxt}>{item.icon}</Text>
                    )}
                  </View>
                )}
                <Text style={styles.chipText}>{item.label}</Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Ads grid */}
      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={ORANGE} size="large" />
        </View>
      ) : (
        <FlatList
          data={ads}
          numColumns={2}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: 0, paddingTop: 6 }}
          columnWrapperStyle={{ gap: GAP, marginBottom: GAP }}
          showsVerticalScrollIndicator={false}
          renderItem={renderBanner}
          ListEmptyComponent={
            <Text style={styles.empty}>{(t as any)("commercialAds.noAds")}</Text>
          }
        />
      )}



      {/* Login modal */}
      <Modal visible={loginModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {isRTL ? "يرجى تسجيل الدخول" : "Login Required"}
            </Text>
            <Text style={styles.modalMsg}>
              {isRTL ? "يجب تسجيل الدخول لنشر إعلان تجاري" : "You must be logged in to post a commercial ad"}
            </Text>
            <TouchableOpacity
              style={styles.modalBtn}
              onPress={() => {
                setLoginModal(false);
                router.push("/auth/login?next=%2Fcommercial%2Fcreate" as any);
              }}
            >
              <Text style={styles.modalBtnText}>{isRTL ? "تسجيل الدخول" : "Login"}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setLoginModal(false)} style={{ marginTop: 10 }}>
              <Text style={styles.modalCancel}>{isRTL ? "إلغاء" : "Cancel"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* Commercial Ad Modal */}
      <CommercialAdModal
        visible={selectedAdModal !== null}
        onClose={() => setSelectedAdModal(null)}
        ad={selectedAdModal}
      />

      {/* ====== AVAILABLE SOON OVERLAY ====== */}
      <View style={styles.comingSoonScreen} pointerEvents="box-none">
        <View style={styles.comingSoonCard}>
          <View style={styles.comingSoonIconWrap}>
            <Feather name="lock" size={38} color="#E47F07" />
          </View>
          <Text style={styles.comingSoonTitle}>
            {isRTL ? "قريباً" : "Available Soon"}
          </Text>
          <Text style={styles.comingSoonDesc}>
            {isRTL
              ? "سيتم إطلاق قسم الإعلانات التجارية قريباً. ترقبوا!"
              : "The commercial ads section will be available soon. Stay tuned!"}
          </Text>
        </View>
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  headerContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    paddingBottom: 14,
  },
  headerRow: { paddingHorizontal: 16, paddingTop: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  backBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { color: "#111111", fontFamily: "Cairo-Black", fontSize: 22 },
  headerSubtitle: { color: "#6F747A", fontFamily: "Cairo-Regular", fontSize: 12, marginTop: 2 },
  searchRow: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: "#F5F5F5",
    borderRadius: 26,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: "center",
    gap: 8,
  },
  searchInput: { flex: 1, color: "#222222", fontFamily: "Cairo-Regular", fontSize: 15, padding: 0 },
  stripWrap: { backgroundColor: "#fff", borderBottomWidth: 1, borderColor: "#f3f4f6", paddingVertical: 10 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "rgba(228, 127, 7, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: {
    borderWidth: 0,
    shadowColor: "#E47F07",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 4,
  },
  chipIconWrap: {
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  chipIconImg: {
    width: "100%",
    height: "100%",
  },
  chipIconTxt: {
    fontSize: 14,
  },
  chipText: { color: "#E47F07", fontWeight: "800", fontSize: 12 },
  chipTextActive: { color: "#fff" },
  cardWrapper: {
    width: CARD_W,
    alignItems: "center",
  },
  cardImg: {
    width: CARD_W,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.20,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 9,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
  },
  cardImage: {
    width: "100%",
    height: CARD_IMG_H,
    backgroundColor: "#f3f4f6",
  },
  cardPlaceholder: { alignItems: "center", justifyContent: "center" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { textAlign: "center", marginTop: 40, color: "#6B7280", fontWeight: "800", fontSize: 14 },
  fab: {
    position: "absolute",
    bottom: 24,
    right: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" },
  modalCard: { backgroundColor: "#fff", borderRadius: 18, padding: 24, width: "80%", alignItems: "center" },
  modalTitle: { fontSize: 16, fontWeight: "900", color: "#111827" },
  modalMsg: { fontSize: 13, color: "#6B7280", marginTop: 8, textAlign: "center", fontWeight: "700" },
  modalBtn: { marginTop: 16, backgroundColor: ORANGE, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 40 },
  modalBtnText: { color: "#fff", fontWeight: "900" },
  modalCancel: { color: "#6B7280", fontWeight: "800" },
  // ── Coming Soon overlay ──────────────────────────────────────────────────
  comingSoonScreen: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
  },
  comingSoonCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 36,
    alignItems: "center",
    marginHorizontal: 32,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 12,
    borderWidth: 1,
    borderColor: "#F1F1F2",
  },
  comingSoonIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#FFF4E6",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  comingSoonTitle: {
    fontSize: 24,
    fontFamily: "Cairo-Black",
    color: "#111827",
    marginBottom: 10,
  },
  comingSoonDesc: {
    fontSize: 14,
    color: "#6B7280",
    fontFamily: "Cairo-SemiBold",
    textAlign: "center",
    lineHeight: 22,
  },
});

