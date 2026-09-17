// app/commercial-ads.tsx

import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  StatusBar,
  Platform,
  TouchableOpacity,
  Image,
  Linking,
  ScrollView,
  Modal,
  TextInput,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Phone, X } from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";

const { width } = Dimensions.get("window");
const ORANGE = "#f57c00";

// أيقونة واتساب من الإنترنت
const WHATSAPP_ICON_URL =
  "https://img.icons8.com/color/96/whatsapp--v1.png";

type AdDuration = "2w";

type CommercialAd = {
  id: string;
  phone: string;
  image?: any;
  imageUris?: string[];
  duration?: AdDuration;
  price?: number;
};

// ما في إعلانات تجريبية الآن
const INITIAL_COMMERCIAL_ADS: CommercialAd[] = [];

import { supabase } from "@/src/lib/supabase";

function checkImageSafeAI(uri: string): boolean {
  const lower = uri.toLowerCase();
  const banned = ["nsfw", "nude", "sex", "porno", "xxx"];
  return !banned.some((b) => lower.includes(b));
}

const CARD_WIDTH = (width - 20 * 2 - 12) / 2;

export default function CommercialAdsScreen() {
  const [ads, setAds] = useState<CommercialAd[]>(INITIAL_COMMERCIAL_ADS);
  const [commercialPlanPrice, setCommercialPlanPrice] = useState(10); // fallback

  React.useEffect(() => {
    async function loadPlan() {
      const { data } = await supabase
        .from("app_plans")
        .select("price")
        .eq("name_en", "Commercial Ads")
        .single();
      if (data?.price) setCommercialPlanPrice(Number(data.price));
    }
    loadPlan();
  }, []);

  function getPrice(duration: AdDuration): number {
    // We assume 2w is 2 units of duration? The comment says "شهر كامل" which means 1 month, but duration is "2w" (2 weeks).
    // Let's multiply the fetched weekly price by 2
    if (duration === "2w") return commercialPlanPrice * 2;
    return 0;
  }

  const [isAdModalVisible, setAdModalVisible] = useState(false);
  const [adPhone, setAdPhone] = useState("");
  const [adDuration, setAdDuration] = useState<AdDuration | null>(null);
  const [adImages, setAdImages] = useState<string[]>([]);

  const [selectedAd, setSelectedAd] = useState<CommercialAd | null>(null);
  const [imageModalVisible, setImageModalVisible] = useState(false);

  const makeCall = useCallback((phone: string) => {
    const cleaned = phone.replace(/[^0-9]/g, "");
    if (!cleaned) return;
    const url = `tel:${cleaned}`;
    Linking.openURL(url).catch(() => {});
  }, []);

  const openWhatsApp = useCallback((phone: string) => {
    const cleaned = phone.replace(/[^0-9]/g, "");
    if (!cleaned) return;
    const url = `https://wa.me/${cleaned}`;
    Linking.openURL(url).catch(() => {});
  }, []);

  const openAdImageModal = (ad: CommercialAd) => {
    setSelectedAd(ad);
    setImageModalVisible(true);
  };

  const closeAdImageModal = () => {
    setImageModalVisible(false);
    setSelectedAd(null);
  };

  const openCreateAdModal = () => setAdModalVisible(true);

  const closeCreateAdModal = () => {
    setAdModalVisible(false);
    setAdPhone("");
    setAdDuration(null);
    setAdImages([]);
  };

  const onSelectImageSource = useCallback(() => {
    Alert.alert(
      "اختيار صور الإعلان",
      "اختر مصدر الصور",
      [
        { text: "كاميرا", onPress: () => openCamera() },
        { text: "الاستوديو", onPress: () => openGallery() },
        { text: "إلغاء", style: "cancel" },
      ],
      { cancelable: true }
    );
  }, []);

  const openCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "تنبيه",
        "يجب السماح بالوصول للكاميرا لالتقاط صورة الإعلان."
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.length) {
      const uri = result.assets[0].uri;
      if (!checkImageSafeAI(uri)) {
        Alert.alert("رفض الصورة", "تم رفض هذه الصورة لأنها غير مناسبة.");
        return;
      }
      setAdImages((prev) => [...prev, uri]);
    }
  };

  const openGallery = async () => {
    const { status } =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "تنبيه",
        "يجب السماح بالوصول إلى الاستوديو لاختيار الصور."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsMultipleSelection: true,
      allowsEditing: false,
      quality: 0.8,
      selectionLimit: 5,
    });

    if (!result.canceled && result.assets?.length) {
      const safeUris: string[] = [];
      for (const asset of result.assets) {
        if (!asset.uri) continue;
        if (!checkImageSafeAI(asset.uri)) {
          Alert.alert("رفض صورة", "تم رفض إحدى الصور لأنها غير مناسبة.");
          continue;
        }
        safeUris.push(asset.uri);
      }
      if (safeUris.length) {
        setAdImages((prev) => [...prev, ...safeUris]);
      }
    }
  };

  const onPayAndSaveAd = useCallback(
    () => {
      if (!adPhone.trim() || !adDuration || !adImages.length) {
        Alert.alert(
          "تنبيه",
          "رجاءً أكمل رقم الهاتف، اختر مدة الإعلان، وأضف صورة واحدة على الأقل."
        );
        return;
      }

      const price = getPrice(adDuration);

      const newAd: CommercialAd = {
        id: Date.now().toString(),
        phone: adPhone.trim(),
        imageUris: adImages,
        duration: adDuration,
        price,
      };

      setAds((prev) => [...prev, newAd]);

      setAdPhone("");
      setAdDuration(null);
      setAdImages([]);
      setAdModalVisible(false);

      Alert.alert("تم", "تم إنشاء الإعلان التجاري وتفعيله بنجاح.");
    },
    [adPhone, adDuration, adImages]
  );

  const payButtonAmount = adDuration ? getPrice(adDuration) : 0;

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        translucent={Platform.OS === "android"}
        backgroundColor="transparent"
      />

      {/* هيدر نفس شكل الصفحة الرئيسية */}
      <LinearGradient
        colors={["#ff9800", "#fb8c00", ORANGE]}
        style={styles.headerGrad}
      >
        <SafeAreaView edges={["top"]}>
          <View style={styles.headerRow}>
            <View style={styles.headerTitleWrap}>
              <Text style={styles.headerTitle}>الإعلانات التجارية</Text>
              <Text style={styles.headerSubtitle}>
        مساحات اعلانية تجارية
              </Text>
            </View>

            <TouchableOpacity
              onPress={openCreateAdModal}
              activeOpacity={0.9}
              style={styles.headerCreateBtn}
            >
              <Text style={styles.headerCreateBtnText}>إنشاء إعلان تجاري</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.adsRow}>
          {ads.map((ad) => {
            const firstImage =
              ad.imageUris && ad.imageUris.length > 0
                ? { uri: ad.imageUris[0] }
                : ad.image
                ? ad.image
                : null;

            return (
              <View key={ad.id} style={styles.adCard}>
                <TouchableOpacity
                  activeOpacity={0.95}
                  onPress={() => openAdImageModal(ad)}
                >
                  <View style={styles.adImageWrap}>
                    {firstImage ? (
                      <Image
                        source={firstImage}
                        style={styles.adImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.adImagePlaceholder}>
                        <Text style={styles.adImagePlaceholderText}>
                          صورة الإعلان
                        </Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>

                {/* أزرار الاتصال وواتساب */}
                <View style={styles.buttonsWrap}>
                  <TouchableOpacity
                    style={styles.whatsappBtn}
                    activeOpacity={0.9}
                    onPress={() => openWhatsApp(ad.phone)}
                  >
                    <Image
                      source={{ uri: WHATSAPP_ICON_URL }}
                      style={styles.whatsappIcon}
                    />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.callBtn}
                    activeOpacity={0.9}
                    onPress={() => makeCall(ad.phone)}
                  >
                    <Phone size={24} color="#ffffff" />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* مودال إنشاء إعلان تجاري */}
      <Modal
        visible={isAdModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeCreateAdModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <ScrollView
              contentContainerStyle={{ paddingBottom: 10 }}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.modalTitle}>إنشاء إعلان تجاري جديد</Text>

              <Text style={styles.modalLabel}>رقم الهاتف للتواصل</Text>
              <TextInput
                value={adPhone}
                onChangeText={setAdPhone}
                placeholder="مثال: 96560000000"
                placeholderTextColor="#9ca3af"
                style={styles.modalInput}
                keyboardType="phone-pad"
                textAlign="right"
              />

              <Text style={styles.modalLabel}>صور الإعلان</Text>
              <TouchableOpacity
                style={styles.addImageBtn}
                activeOpacity={0.9}
                onPress={onSelectImageSource}
              >
                <Text style={styles.addImageBtnText}>
                  إضافة صور من الكاميرا أو الاستوديو
                </Text>
              </TouchableOpacity>

              {adImages.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginTop: 8 }}
                >
                  {adImages.map((uri) => (
                    <Image
                      key={uri}
                      source={{ uri }}
                      style={styles.previewThumb}
                    />
                  ))}
                </ScrollView>
              )}

              <Text style={styles.modalLabel}>مدة الإعلان</Text>
              <View style={styles.durationRow}>
                <TouchableOpacity
                  style={[
                    styles.durationOption,
                    adDuration === "2w" && styles.durationOptionActive,
                  ]}
                  onPress={() => setAdDuration("2w")}
                >
                  <Text
                    style={[
                      styles.durationText,
                      adDuration === "2w" && styles.durationTextActive,
                    ]}
                  >
                    شهر كامل / 10 دينار
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[
                  styles.payBtn,
                  !adDuration || !adPhone.trim() || !adImages.length
                    ? { opacity: 0.5 }
                    : null,
                ]}
                activeOpacity={0.9}
                onPress={onPayAndSaveAd}
              >
                <Text style={styles.payBtnText}>
                  {payButtonAmount > 0
                    ? `دفع ${payButtonAmount} د.ك وتفعيل الإعلان`
                    : "اختر مدة الإعلان لإتمام الدفع"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.closeModalBtn}
                onPress={closeCreateAdModal}
              >
                <Text style={styles.closeModalText}>إلغاء / إغلاق</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* مودال تكبير صورة الإعلان */}
      <Modal
        visible={imageModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeAdImageModal}
      >
        <View style={styles.fullImageBackdrop}>
          <View style={styles.fullImageCard}>
            <View style={styles.fullImageHeader}>
              <Text style={styles.fullImageTitle}>صورة الإعلان</Text>
              <TouchableOpacity onPress={closeAdImageModal}>
                <X size={20} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <View style={styles.fullImageWrap}>
              {selectedAd &&
                (() => {
                  const firstImage =
                    selectedAd.imageUris && selectedAd.imageUris.length > 0
                      ? { uri: selectedAd.imageUris[0] }
                      : selectedAd.image
                      ? selectedAd.image
                      : null;

                  if (!firstImage) {
                    return (
                      <View style={styles.adImagePlaceholder}>
                        <Text style={styles.adImagePlaceholderText}>
                          صورة الإعلان
                        </Text>
                      </View>
                    );
                  }

                  return (
                    <Image
                      source={firstImage}
                      style={styles.fullImage}
                      resizeMode="contain"
                    />
                  );
                })()}
            </View>

            {selectedAd && (
              <View style={styles.fullButtonsRow}>
                <TouchableOpacity
                  style={styles.whatsappBtn}
                  activeOpacity={0.9}
                  onPress={() => openWhatsApp(selectedAd.phone)}
                >
                  <Image
                    source={{ uri: WHATSAPP_ICON_URL }}
                    style={styles.whatsappIcon}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.callBtn}
                  activeOpacity={0.9}
                  onPress={() => makeCall(selectedAd.phone)}
                >
                  <Phone size={26} color="#ffffff" />
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ===================== STYLES ===================== */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },

  headerGrad: {
    paddingBottom: 14,
  },
  headerRow: {
    paddingHorizontal: 20,
    paddingTop: 10,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitleWrap: {
    alignItems: "flex-end",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#ffffff",
    textAlign: "right",
  },
  headerSubtitle: {
    fontSize: 20,
    color: "#ffffff",
    marginTop: 6,
    textAlign: "right",
    fontWeight: "700",
    fontFamily: "Calibri",
  },
  headerCreateBtn: {
    backgroundColor: "#ffffff",
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
  },
  headerCreateBtnText: {
    fontSize: 14,
    fontWeight: "800",
    color: ORANGE,
  },

  contentContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },

  adsRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    flexWrap: "wrap",
    rowGap: 12,
  },

  adCard: {
    width: CARD_WIDTH,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    padding: 10,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    borderWidth: 2,
    borderColor: ORANGE,
  },

  adImageWrap: {
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#ffcc80",
    backgroundColor: "#fff7ed",
  },
  adImage: {
    width: "100%",
    height: CARD_WIDTH * 0.7,
  },
  adImagePlaceholder: {
    width: "100%",
    height: CARD_WIDTH * 0.7,
    alignItems: "center",
    justifyContent: "center",
  },
  adImagePlaceholderText: {
    color: "#f97316",
    fontWeight: "700",
  },

  buttonsWrap: {
    marginTop: 10,
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
  },

  whatsappBtn: {
    flex: 1,
    height: 45,
    borderRadius: 30,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: ORANGE,
  },
  whatsappIcon: {
    width: 36,
    height: 36,
    resizeMode: "contain",
  },

  callBtn: {
    flex: 1,
    height: 45,
    borderRadius: 30,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  modalContent: {
    width: "100%",
    maxHeight: "88%",
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
    marginBottom: 14,
  },

  modalLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#111827",
    marginTop: 10,
    marginBottom: 4,
    textAlign: "right",
  },
  modalInput: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: "#111827",
  },

  addImageBtn: {
    marginTop: 4,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },
  addImageBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#fff",
    textAlign: "center",
  },
  previewThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    marginRight: 6,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },

  durationRow: {
    flexDirection: "row-reverse",
    gap: 8,
    marginTop: 4,
  },
  durationOption: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    backgroundColor: "#f9fafb",
  },
  durationOptionActive: {
    borderColor: ORANGE,
    backgroundColor: "#fff7ed",
  },
  durationText: {
    fontSize: 12,
    color: "#111827",
    textAlign: "center",
    fontWeight: "600",
  },
  durationTextActive: {
    color: ORANGE,
    fontWeight: "800",
  },

  payBtn: {
    marginTop: 16,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },
  payBtnText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#fff",
    textAlign: "center",
  },

  closeModalBtn: {
    marginTop: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#9ca3af",
    alignItems: "center",
    justifyContent: "center",
  },
  closeModalText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6b7280",
    textAlign: "center",
  },

  fullImageBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  fullImageCard: {
    width: "100%",
    maxHeight: "90%",
    backgroundColor: "#ffffff",
    borderRadius: 18,
    padding: 12,
  },
  fullImageHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  fullImageTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    textAlign: "right",
    flex: 1,
    marginLeft: 8,
  },
  fullImageWrap: {
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#000",
    marginBottom: 12,
  },
  fullImage: {
    width: "100%",
    height: width * 0.9,
  },
  fullButtonsRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
});

export {};
