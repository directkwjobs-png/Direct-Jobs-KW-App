import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useI18n } from "@/i18n/I18nProvider";
import { useCommercialAdQuery } from "@/src/lib/commercialAds";
import CommercialAdModal, { CommercialAdModalData } from "@/src/components/CommercialAdModal";

const ORANGE = "#E47F07";

export default function CommercialAdDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const { data: ad, isLoading, isError } = useCommercialAdQuery(id);

  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/commercial" as any);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={ORANGE} />
      </View>
    );
  }

  if (isError || !ad) {
    return (
      <View style={styles.center}>
        <Feather name="alert-circle" size={48} color="#9CA3AF" />
        <Text style={styles.errorText}>
          {isRTL ? "لم يتم العثور على الإعلان" : "Ad not found"}
        </Text>
        <TouchableOpacity style={styles.backHomeBtn} onPress={handleClose}>
          <Text style={styles.backHomeTxt}>{isRTL ? "الرئيسية" : "Home"}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const modalData: CommercialAdModalData = {
    id: ad.id,
    imageUrl: ad.image_public_url || "",
    description: ad.description,
    whatsappCountryCode: ad.whatsapp_country_code,
    whatsappNumber: ad.whatsapp_number,
    callCountryCode: ad.call_country_code,
    callNumber: ad.call_number,
  };

  return (
    <View style={styles.container}>
      <CommercialAdModal
        visible={true}
        onClose={handleClose}
        ad={modalData}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.94)",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.94)",
    padding: 20,
  },
  errorText: {
    color: "#9CA3AF",
    fontSize: 16,
    fontFamily: "Cairo-Bold",
    marginTop: 12,
  },
  backHomeBtn: {
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 10,
    backgroundColor: ORANGE,
    borderRadius: 12,
  },
  backHomeTxt: {
    color: "#FFFFFF",
    fontFamily: "Cairo-Bold",
  },
});
