import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert, ActivityIndicator, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useI18n, useT } from "@/i18n/I18nProvider";
import { useAuth } from "@/contexts/AuthContext";
import { useServiceAdQuery, useUpdateServiceAdMutation } from "@/src/lib/servicesMarketplace";
import {
  normalizeThrownError,
  resolveUserErrorMessage,
} from "@/src/lib/errors/appError";
import DialCodePicker from "@/src/components/DialCodePicker";
import { DEFAULT_DIAL_CODE, DialCode, MIDDLE_EAST_DIAL_CODES } from "@/src/constants/middleEastDialCodes";

const ORANGE = "#f57c00";

export default function EditServiceScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { dir } = useI18n();
  const t = useT();
  const { user } = useAuth();
  const isRTL = dir === "rtl";
  const { data, isLoading } = useServiceAdQuery(id);
  const up = useUpdateServiceAdMutation();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [waDialCode, setWaDialCode] = useState<DialCode>(DEFAULT_DIAL_CODE);
  const [waNumber, setWaNumber] = useState("");
  const [callDialCode, setCallDialCode] = useState<DialCode>(DEFAULT_DIAL_CODE);
  const [callNumber, setCallNumber] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (data && !loaded) {
      setTitle(data.title || "");
      setDescription(data.description || "");
      setPrice(typeof data.price === "number" ? String(data.price) : "");
      const foundWa = MIDDLE_EAST_DIAL_CODES.find((c) => c.dialCode === data.whatsapp_country_code);
      setWaDialCode(foundWa || DEFAULT_DIAL_CODE);
      setWaNumber(data.whatsapp_number || "");
      const foundCall = MIDDLE_EAST_DIAL_CODES.find((c) => c.dialCode === data.call_country_code);
      setCallDialCode(foundCall || DEFAULT_DIAL_CODE);
      setCallNumber(data.call_number || "");
      setLoaded(true);
    }
  }, [data, loaded]);

  if (!user?.id) {
    router.replace(`/auth/login?next=${encodeURIComponent(`/services/edit/${String(id || "")}`)}` as any);
    return null;
  }

  const ct = (key: string) => (t as any)(key);

  const onSave = async () => {
    if (!id) return;
    if (!waNumber.trim()) {
      Alert.alert(ct("commercialAds.create.notice"), ct("commercialAds.create.waRequired"));
      return;
    }
    if (!callNumber.trim()) {
      Alert.alert(ct("commercialAds.create.notice"), ct("commercialAds.create.callRequired"));
      return;
    }
    try {
      await up.mutateAsync({
        id: String(id),
        patch: {
          title: title.trim(),
          description: description.trim(),
          price: Number(price || 0),
          whatsapp_country_code: waDialCode.dialCode,
          whatsapp_number: waNumber.trim(),
          call_country_code: callDialCode.dialCode,
          call_number: callNumber.trim(),
        },
      });
      router.replace(`/services/my-services/${id}` as any);
    } catch (e: any) {
      const errInfo = normalizeThrownError(e);
      Alert.alert(
        t("common.alert.errorTitle") || "Error",
        resolveUserErrorMessage(
          t,
          errInfo,
          "common.errors.generic",
          String(e?.message || e)
        )
      );
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[styles.backBtn, isRTL ? { right: 16 } : { left: 16 }]}
            activeOpacity={0.8}
          >
            <Feather
              name="arrow-left"
              size={20}
              color="#333333"
              style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
            />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{isRTL ? "تعديل الخدمة" : "Edit Service"}</Text>
        </View>
      </SafeAreaView>
      {isLoading ? (
        <Text style={styles.loading}>{isRTL ? "جار التحميل..." : "Loading..."}</Text>
      ) : (
        <View style={styles.card}>
          <TextInput value={title} onChangeText={setTitle} placeholder={isRTL ? "العنوان" : "Title"} placeholderTextColor="#9CA3AF" style={[styles.input, { textAlign: isRTL ? "right" : "left" }]} />
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder={isRTL ? "الوصف" : "Description"}
            placeholderTextColor="#9CA3AF"
            style={[styles.input, styles.textArea, { textAlign: isRTL ? "right" : "left" }]}
            multiline
          />
          <TextInput value={price} onChangeText={setPrice} placeholder={isRTL ? "السعر" : "Price"} placeholderTextColor="#9CA3AF" style={[styles.input, { textAlign: isRTL ? "right" : "left" }]} keyboardType="decimal-pad" />

          {/* WhatsApp */}
          <Text style={[styles.fieldLabel, { textAlign: isRTL ? "right" : "left" }]}>
            {ct("commercialAds.create.whatsappNumber")} *
          </Text>
          <View style={[styles.phoneRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <DialCodePicker value={waDialCode} onChange={setWaDialCode} isRTL={isRTL} />
            <TextInput
              value={waNumber}
              onChangeText={(v) => setWaNumber(v.replace(/[^0-9]/g, ""))}
              placeholder={isRTL ? "رقم الجوال" : "Mobile number"}
              placeholderTextColor="#9CA3AF"
              style={[styles.input, { flex: 1, marginBottom: 0, textAlign: isRTL ? "right" : "left" }]}
              keyboardType="phone-pad"
              maxLength={12}
            />
          </View>

          {/* Direct Call */}
          <Text style={[styles.fieldLabel, { textAlign: isRTL ? "right" : "left", marginTop: 10 }]}>
            {ct("commercialAds.create.callNumber")} *
          </Text>
          <View style={[styles.phoneRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <DialCodePicker value={callDialCode} onChange={setCallDialCode} isRTL={isRTL} />
            <TextInput
              value={callNumber}
              onChangeText={(v) => setCallNumber(v.replace(/[^0-9]/g, ""))}
              placeholder={isRTL ? "رقم الجوال" : "Mobile number"}
              placeholderTextColor="#9CA3AF"
              style={[styles.input, { flex: 1, marginBottom: 0, textAlign: isRTL ? "right" : "left" }]}
              keyboardType="phone-pad"
              maxLength={12}
            />
          </View>

          <TouchableOpacity style={styles.save} onPress={onSave} disabled={up.isPending}>
            {up.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{isRTL ? "حفظ" : "Save"}</Text>}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  headerContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  header: {
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    backgroundColor: "#FFFFFF",
  },
  backBtn: {
    position: "absolute",
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Cairo-Bold",
    color: "#111111",
    zIndex: 1,
    textAlign: "center",
  },
  loading: { textAlign: "center", marginTop: 30, color: "#6B7280", fontWeight: "800" },
  card: {
    margin: 14,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#fed7aa",
    borderRadius: 14,
    padding: 14,
  },
  input: {
    marginBottom: 10,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: "#111827",
    fontWeight: "700",
  },
  textArea: { minHeight: 100, textAlignVertical: "top" },
  fieldLabel: { color: "#111827", fontWeight: "900", fontSize: 13, marginBottom: 6, marginTop: 4 },
  phoneRow: { gap: 8, alignItems: "center", marginBottom: 10 },
  save: { marginTop: 6, backgroundColor: ORANGE, borderRadius: 12, alignItems: "center", paddingVertical: 12 },
  saveText: { color: "#fff", fontWeight: "900" },
});
