import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useI18n, useT } from "@/i18n/I18nProvider";
import { useCommercialAdQuery, useUpdateCommercialAdMutation } from "@/src/lib/commercialAds";
import {
  normalizeThrownError,
  resolveUserErrorMessage,
} from "@/src/lib/errors/appError";
import DialCodePicker from "@/src/components/DialCodePicker";
import { DEFAULT_DIAL_CODE, DialCode, MIDDLE_EAST_DIAL_CODES } from "@/src/constants/middleEastDialCodes";

const ORANGE = "#f57c00";

export default function EditCommercialAdScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const { data, isLoading } = useCommercialAdQuery(id);
  const updateMutation = useUpdateCommercialAdMutation();

  const [description, setDescription] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [waDialCode, setWaDialCode] = useState<DialCode>(DEFAULT_DIAL_CODE);
  const [waNumber, setWaNumber] = useState("");
  const [callDialCode, setCallDialCode] = useState<DialCode>(DEFAULT_DIAL_CODE);
  const [callNumber, setCallNumber] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (data && !loaded) {
      setDescription(data.description || "");
      setExternalUrl(data.external_url || "");
      const foundWa = MIDDLE_EAST_DIAL_CODES.find((c) => c.dialCode === data.whatsapp_country_code);
      setWaDialCode(foundWa || DEFAULT_DIAL_CODE);
      setWaNumber(data.whatsapp_number || "");
      const foundCall = MIDDLE_EAST_DIAL_CODES.find((c) => c.dialCode === data.call_country_code);
      setCallDialCode(foundCall || DEFAULT_DIAL_CODE);
      setCallNumber(data.call_number || "");
      setLoaded(true);
    }
  }, [data, loaded]);

  const ct = (key: string) => (t as any)(key);

  const onSave = async () => {
    const ct = (t as any);
    if (!waNumber.trim()) {
      Alert.alert(ct("commercialAds.create.notice"), ct("commercialAds.create.waRequired"));
      return;
    }
    if (!callNumber.trim()) {
      Alert.alert(ct("commercialAds.create.notice"), ct("commercialAds.create.callRequired"));
      return;
    }
    try {
      await updateMutation.mutateAsync({
        id: String(id),
        patch: {
          description: description.trim() || null,
          external_url: externalUrl.trim() || null,
          whatsapp_country_code: waDialCode.dialCode,
          whatsapp_number: waNumber.trim(),
          call_country_code: callDialCode.dialCode,
          call_number: callNumber.trim(),
        },
      });
      Alert.alert(isRTL ? "تم" : "Done", isRTL ? "تم حفظ التعديلات" : "Changes saved");
      router.back();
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

  if (!user?.id) {
    router.replace(`/auth/login?next=${encodeURIComponent(`/commercial/edit/${String(id || "")}`)}` as any);
    return null;
  }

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
          <Text style={styles.headerTitle}>
            {ct("commercialAds.manage.editTitle")}
          </Text>
        </View>
      </SafeAreaView>

      {isLoading ? (
        <Text style={styles.loading}>{ct("commercialAds.loading")}</Text>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 0 }}>
          <Text style={[styles.label, { textAlign: isRTL ? "right" : "left" }]}>
            {ct("commercialAds.create.description")}
          </Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder={isRTL ? "كلمات مفتاحية..." : "Keywords..."}
            placeholderTextColor="#9CA3AF"
            style={[styles.input, styles.textArea, { textAlign: isRTL ? "right" : "left" }]}
            multiline
          />

          <Text style={[styles.label, { textAlign: isRTL ? "right" : "left", marginTop: 12 }]}>
            {ct("commercialAds.create.externalUrl")}
          </Text>
          <TextInput
            value={externalUrl}
            onChangeText={setExternalUrl}
            placeholder="https://..."
            placeholderTextColor="#9CA3AF"
            style={[styles.input, { textAlign: isRTL ? "right" : "left" }]}
            autoCapitalize="none"
            keyboardType="url"
          />

          {/* WhatsApp */}
          <Text style={[styles.label, { textAlign: isRTL ? "right" : "left", marginTop: 16 }]}>
            {ct("commercialAds.create.whatsappNumber")} *
          </Text>
          <View style={[styles.phoneRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <DialCodePicker value={waDialCode} onChange={setWaDialCode} isRTL={isRTL} />
            <TextInput
              value={waNumber}
              onChangeText={(v) => setWaNumber(v.replace(/[^0-9]/g, ""))}
              placeholder={isRTL ? "رقم الجوال" : "Mobile number"}
              placeholderTextColor="#9CA3AF"
              style={[styles.input, { flex: 1, textAlign: isRTL ? "right" : "left" }]}
              keyboardType="phone-pad"
              maxLength={12}
            />
          </View>

          {/* Direct Call */}
          <Text style={[styles.label, { textAlign: isRTL ? "right" : "left", marginTop: 12 }]}>
            {ct("commercialAds.create.callNumber")} *
          </Text>
          <View style={[styles.phoneRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <DialCodePicker value={callDialCode} onChange={setCallDialCode} isRTL={isRTL} />
            <TextInput
              value={callNumber}
              onChangeText={(v) => setCallNumber(v.replace(/[^0-9]/g, ""))}
              placeholder={isRTL ? "رقم الجوال" : "Mobile number"}
              placeholderTextColor="#9CA3AF"
              style={[styles.input, { flex: 1, textAlign: isRTL ? "right" : "left" }]}
              keyboardType="phone-pad"
              maxLength={12}
            />
          </View>

          <TouchableOpacity
            style={[styles.submit, updateMutation.isPending && { opacity: 0.7 }]}
            onPress={onSave}
            disabled={updateMutation.isPending}
          >
            {updateMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>{ct("commercialAds.manage.save")}</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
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
  label: { color: "#111827", fontWeight: "900", marginBottom: 6, fontSize: 13 },
  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: "#111827",
    fontWeight: "700",
  },
  textArea: { minHeight: 80, textAlignVertical: "top" },
  phoneRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  submit: { marginTop: 20, backgroundColor: ORANGE, borderRadius: 12, alignItems: "center", paddingVertical: 14 },
  submitText: { color: "#fff", fontWeight: "900", fontSize: 15 },
});
