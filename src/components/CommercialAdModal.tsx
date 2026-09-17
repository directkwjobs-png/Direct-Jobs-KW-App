import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Dimensions,
  ActivityIndicator,
  Alert,
  Share,
  Linking,
  Platform,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, FontAwesome } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Haptics from "expo-haptics";

import { useI18n } from "@/i18n/I18nProvider";

const ORANGE = "#E47F07";
const WA_GREEN = "#25D366";

export interface CommercialAdModalData {
  id: string;
  imageUrl: string;
  description?: string | null;
  whatsappCountryCode?: string | null;
  whatsappNumber?: string | null;
  callCountryCode?: string | null;
  callNumber?: string | null;
}

export interface CommercialAdModalProps {
  visible: boolean;
  onClose: () => void;
  ad?: CommercialAdModalData | null;
}

export default function CommercialAdModal({
  visible,
  onClose,
  ad,
}: CommercialAdModalProps) {
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const [saving, setSaving] = useState(false);
  const insets = useSafeAreaInsets();

  if (!ad || !ad.imageUrl) return null;

  const hasPhone = !!ad.callNumber?.trim();
  const hasWhatsApp = !!ad.whatsappNumber?.trim();

  // 1. Phone Call Action
  const handleCall = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const code = (ad.callCountryCode || "").replace(/[^0-9+]/g, "");
    const num = (ad.callNumber || "").replace(/[^0-9]/g, "");
    const fullNum = code ? `${code}${num}` : num;
    Linking.openURL(`tel:${fullNum}`).catch(() => {
      Alert.alert(isRTL ? "خطأ" : "Error", isRTL ? "تعذر إجراء الاتصال" : "Unable to make phone call");
    });
  };

  // 2. WhatsApp Action
  const handleWhatsApp = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const code = (ad.whatsappCountryCode || "965").replace(/[^0-9]/g, "");
    const num = (ad.whatsappNumber || "").replace(/[^0-9]/g, "");
    const fullNum = `${code}${num}`;
    Linking.openURL(`https://wa.me/${fullNum}`).catch(() => {
      Alert.alert(isRTL ? "خطأ" : "Error", isRTL ? "تطبيق واتساب غير مثبت" : "WhatsApp is not installed");
    });
  };

  // 3. Share Ad Link
  const handleShare = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const appAdUrl = `https://directjobs.app/commercial/${ad.id}`;
      const msg = isRTL
        ? `شاهد هذا الإعلان التجاري على تطبيق ديركت جوبز:\n${appAdUrl}`
        : `Check out this commercial ad on Direct Jobs:\n${appAdUrl}`;

      await Share.share({
        title: isRTL ? "إعلان تجاري" : "Commercial Ad",
        message: msg,
        url: appAdUrl,
      });
    } catch (err) {
      console.log("[CommercialAdModal] Share error:", err);
    }
  };

  // 4. Download and Share Image (Opens native share sheet with Save option)
  const handleSaveImage = async () => {
    try {
      setSaving(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Download image to a temp path
      const ext = ad.imageUrl.split(".").pop()?.split("?")[0]?.toLowerCase() || "jpg";
      const filename = `direct_jobs_ad_${ad.id}_${Date.now()}.${ext}`;
      const tempUri = `${FileSystem.cacheDirectory}${filename}`;

      const downloadRes = await FileSystem.downloadAsync(ad.imageUrl, tempUri);
      if (downloadRes.status !== 200) throw new Error("Download failed");

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloadRes.uri, {
          dialogTitle: isRTL ? "حفظ أو مشاركة الصورة" : "Save or Share Image",
        });
      } else {
        Alert.alert(
          isRTL ? "غير مدعوم" : "Not Supported",
          isRTL ? "مشاركة الملفات غير مدعومة على هذا الجهاز" : "File sharing is not supported on this device"
        );
      }
    } catch (err) {
      console.log("[CommercialAdModal] Share/Save error:", err);
      Alert.alert(
        isRTL ? "خطأ" : "Error",
        isRTL ? "تعذر معالجة الصورة" : "Failed to process image"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          {/* Top Corner Controls Bar */}
          <View style={[styles.topBar, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            {/* Close Button */}
            <TouchableOpacity style={styles.topIconBtn} onPress={onClose} activeOpacity={0.82}>
              <Feather name="x" size={20} color="#FFFFFF" />
            </TouchableOpacity>

            {/* Corner Utilities (Share & Save) */}
            <View style={{ flexDirection: isRTL ? "row-reverse" : "row", gap: 10 }}>
              {/* Share Icon Button */}
              <TouchableOpacity style={styles.topIconBtn} onPress={handleShare} activeOpacity={0.82}>
                <Feather name="share-2" size={18} color="#FFFFFF" />
              </TouchableOpacity>

              {/* Save Image Icon Button */}
              <TouchableOpacity
                style={styles.topIconBtn}
                onPress={handleSaveImage}
                disabled={saving}
                activeOpacity={0.82}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Feather name="download" size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Full Banner View */}
          <View style={styles.imageContainer}>
            <ExpoImage
              source={{ uri: ad.imageUrl }}
              style={styles.fullImage}
              contentFit="contain"
              transition={300}
            />
            {!!ad.description && (
              <View style={styles.descBox}>
                <Text style={[styles.descText, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={3}>
                  {ad.description}
                </Text>
              </View>
            )}
          </View>

          {/* Contact Pills Footer (Exact Commercial Contact Pills Style) */}
          {(hasPhone || hasWhatsApp) && (
            <View style={styles.contactFooter}>
              <View style={[styles.wideRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                {hasWhatsApp && (
                  <TouchableOpacity
                    style={[styles.widePill, styles.waPill]}
                    onPress={handleWhatsApp}
                    activeOpacity={0.82}
                  >
                    <FontAwesome name="whatsapp" size={16} color="#FFFFFF" />
                    <Text style={styles.widePillText} numberOfLines={1}>
                      {isRTL ? "واتساب" : "WhatsApp"}
                    </Text>
                  </TouchableOpacity>
                )}

                {hasPhone && (
                  <TouchableOpacity
                    style={{ flex: 1 }}
                    onPress={handleCall}
                    activeOpacity={0.82}
                  >
                    <LinearGradient
                      colors={['#FF8C00', '#FF5B00']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={[styles.widePill, styles.callPill]}
                    >
                      <Feather name="phone" size={15} color="#FFFFFF" />
                      <Text style={styles.widePillText} numberOfLines={1}>
                        {isRTL ? "اتصال" : "Call"}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.94)",
  },
  container: {
    flex: 1,
    justifyContent: "space-between",
  },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "android" ? 10 : 4,
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 10,
  },
  topIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.28)",
    alignItems: "center",
    justifyContent: "center",
  },
  imageContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
    marginVertical: 10,
  },
  fullImage: {
    width: "100%",
    height: "82%",
    borderRadius: 16,
  },
  descBox: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 12,
    width: "100%",
  },
  descText: {
    color: "#E5E7EB",
    fontSize: 13,
    fontFamily: "Cairo-Regular",
    lineHeight: 20,
  },
  contactFooter: {
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === "ios" ? 10 : 20,
  },
  /* ── Contact Pills (Exact Commercial Ads Page Style) ── */
  wideRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    justifyContent: "center",
  },
  widePill: {
    flex: 1,
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 16,
    /* floating elevation */
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  waPill: {
    backgroundColor: WA_GREEN,
  },
  callPill: {
    backgroundColor: ORANGE,
  },
  widePillText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 13,
    fontFamily: "Cairo-Bold",
  },
});
