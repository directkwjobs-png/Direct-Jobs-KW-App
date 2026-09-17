import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as FileSystem from "expo-file-system/legacy";
import { Buffer } from "buffer";
import { Feather, Ionicons } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useI18n, useT } from "@/i18n/I18nProvider";
import { useMarket } from "@/contexts/MarketContext";
import { useCommercialCategoriesQuery, useCreateCommercialAdMutation } from "@/src/lib/commercialAds";
import { supabase } from "@/src/lib/supabase";
import {
  invalidFieldMessage,
  requiredFieldMessage,
} from "@/src/lib/errors/fieldMessages";
import DialCodePicker from "@/src/components/DialCodePicker";
import { DEFAULT_DIAL_CODE, DialCode, getDialCodeForMarket } from "@/src/constants/middleEastDialCodes";

const ORANGE = "#f57c00";
const { width: SCREEN_W } = Dimensions.get("window");
const PREVIEW_W = SCREEN_W - 28;
const PREVIEW_H = Math.round(PREVIEW_W * (4 / 3));

const COMMERCIAL_CATEGORY_ICON_MAP: Record<string, string> = {
  food_restaurants: "restaurant-outline",
  electronics: "hardware-chip-outline",
  beauty_salon: "sparkles-outline",
  real_estate: "business-outline",
  automotive: "car-sport-outline",
  fashion: "shirt-outline",
  education: "school-outline",
  health: "fitness-outline",
  home_services: "construct-outline",
  moving_logistics: "cube-outline",
  automotive_services: "build-outline",
  construction: "hammer-outline",
  professional_services: "briefcase-outline",
  events_occasions: "balloon-outline",
  jobs_opportunities: "people-outline",
  nursing: "pulse-outline",
  cctv_cameras: "videocam-outline",
  cleaning_services: "water-outline",
  painting: "color-palette-outline",
  general: "grid-outline",
};

type LocalImg = { uri: string; name: string; mime: string; size?: number };

async function fileUriToUint8Array(uri: string) {
  const res = await fetch(uri);
  if (res.ok) return new Uint8Array(await res.arrayBuffer());
  const b64 = await FileSystem.readAsStringAsync(uri, { encoding: "base64" as any });
  const buf = Buffer.from(b64, "base64");
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

/** Resize to 512px JPEG and return as base64 data URL for the moderation API call */
async function imageUriToModerationDataUrl(uri: string): Promise<string | null> {
  try {
    const m = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 512 } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true }
    );
    return m.base64 ? `data:image/jpeg;base64,${m.base64}` : null;
  } catch { return null; }
}

export default function CreateCommercialAdScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const { activeCountry } = useMarket();

  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [weeks, setWeeks] = useState(1);
  const [image, setImage] = useState<LocalImg | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [moderating, setModerating] = useState(false);
  const [step, setStep] = useState(1); // Wizard step

  const [waDialCode, setWaDialCode] = useState<DialCode>(() => getDialCodeForMarket(activeCountry?.market_code));
  const [waNumber, setWaNumber] = useState("");
  const [callDialCode, setCallDialCode] = useState<DialCode>(() => getDialCodeForMarket(activeCountry?.market_code));
  const [callNumber, setCallNumber] = useState("");

  useEffect(() => {
    if (activeCountry?.market_code) {
      const defaultDial = getDialCodeForMarket(activeCountry.market_code);
      setWaDialCode(defaultDial);
      setCallDialCode(defaultDial);
    }
  }, [activeCountry?.market_code]);

  const { data: categories = [] } = useCommercialCategoriesQuery();
  const createMutation = useCreateCommercialAdMutation();

  useEffect(() => {
    if (!user?.id) {
      router.replace("/auth/login?next=%2Fcommercial%2Fcreate" as any);
    }
  }, [user?.id, router]);

  const [pricePerWeek, setPricePerWeek] = useState(5); // fallback default

  useEffect(() => {
    async function loadPlan() {
      const { data } = await supabase
        .from("app_plans")
        .select("price")
        .eq("name_en", "Commercial Ads")
        .single();
      if (data?.price) {
        setPricePerWeek(Number(data.price));
      }
    }
    loadPlan();
  }, []);

  const totalPrice = useMemo(() => weeks * pricePerWeek, [weeks, pricePerWeek]);

  const getCommercialCategoryIcon = (slug?: string | null, iconRaw?: string | null) => {
    const key = (slug || "").trim().toLowerCase();
    if (key && COMMERCIAL_CATEGORY_ICON_MAP[key]) return COMMERCIAL_CATEGORY_ICON_MAP[key];

    const icon = (iconRaw || "").trim();
    const isLikelyMdiName = !!icon && !icon.includes(" ") && !/[\uD800-\uDBFF\uDC00-\uDFFF]/.test(icon);
    if (isLikelyMdiName) return icon;

    return "storefront-outline";
  };

  const pickImage = async () => {
    if (moderating || submitting) return;
    const mediaTypes = (ImagePicker as any).MediaType?.Images
      ? [(ImagePicker as any).MediaType.Images]
      : ["images"];
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes,
      quality: 0.85,
      allowsEditing: true,
      aspect: [3, 4],
    });
    if (res.canceled || !res.assets?.length) return;

    const asset = res.assets[0];
    const manipulated = await ImageManipulator.manipulateAsync(
      asset.uri,
      [{ resize: { width: 1200 } }],
      { compress: 0.82, format: ImageManipulator.SaveFormat.JPEG }
    );

    // ── AI Content Moderation ─────────────────────────────────────────────────
    setModerating(true);
    try {
      const dataUrl = await imageUriToModerationDataUrl(manipulated.uri);
      if (!dataUrl) {
        Alert.alert(
          isRTL ? "خطأ" : "Error",
          isRTL ? "تعذر معالجة الصورة للفحص." : "Could not process image for safety check."
        );
        return;
      }
      const { data: modResult } = await supabase.functions.invoke("moderate_image", {
        body: { image: dataUrl, context: "commercial_ad" },
      });
      if (modResult?.rejection_code === "JOB_VACANCY_NOT_ALLOWED") {
        Alert.alert(
          isRTL ? "إعلان توظيف غير مصرح به" : "Unauthorized Job Vacancy Ad",
          isRTL
            ? "عذراً، يمنع نشر إعلانات التوظيف والوظائف الشاغرة ضمن البنرات التجارية. لنشر إعلان وظيفة، يرجى التوجه لقسم الوظائف المخصص."
            : "Job vacancy and hiring announcements are not permitted as commercial banners. To post a job, please use the Job Postings section."
        );
        return;
      }
      if (modResult?.flagged) {
        Alert.alert(
          isRTL ? "الصورة مرفوضة" : "Image Rejected",
          isRTL
            ? "هذه الصورة تنتهك سياسة المحتوى. الرجاء اختيار صورة أخرى."
            : "This image violates our content policy. Please choose a different image."
        );
        return;
      }
      if (modResult?.ok === false) {
        Alert.alert(
          isRTL ? "فشل الفحص" : "Check Failed",
          isRTL
            ? "لا يمكن التحقق من أمان الصورة. حاول مجدداً."
            : "Could not verify image safety. Please try again."
        );
        return;
      }
    } finally {
      setModerating(false);
    }
    // ─────────────────────────────────────────────────────────────────────────

    setImage({
      uri: manipulated.uri,
      name: `banner_${Date.now()}.jpg`,
      mime: "image/jpeg",
      size: undefined,
    });
  };

  const submit = async () => {
    const ct = (t as any);
    if (!categoryId) {
      Alert.alert(
        ct("commercialAds.create.notice"),
        requiredFieldMessage(isRTL ? "الفئة" : "Category", isRTL)
      );
      return;
    }
    if (!image) {
      Alert.alert(
        ct("commercialAds.create.notice"),
        requiredFieldMessage(isRTL ? "صورة البنر" : "Banner image", isRTL)
      );
      return;
    }
    if (!waNumber.trim()) {
      Alert.alert(
        ct("commercialAds.create.notice"),
        requiredFieldMessage(ct("commercialAds.create.whatsappNumber"), isRTL)
      );
      return;
    }
    if (!callNumber.trim()) {
      Alert.alert(
        ct("commercialAds.create.notice"),
        requiredFieldMessage(ct("commercialAds.create.callNumber"), isRTL)
      );
      return;
    }
    const onlyDigits = /^\d+$/;
    if (!onlyDigits.test(waNumber.trim())) {
      Alert.alert(
        ct("commercialAds.create.notice"),
        invalidFieldMessage(ct("commercialAds.create.whatsappNumber"), isRTL)
      );
      return;
    }
    if (!onlyDigits.test(callNumber.trim())) {
      Alert.alert(
        ct("commercialAds.create.notice"),
        invalidFieldMessage(ct("commercialAds.create.callNumber"), isRTL)
      );
      return;
    }
    // soft warning: check expected digit count
    if (waNumber.trim().length < waDialCode.digits - 1) {
      Alert.alert(ct("commercialAds.create.notice"), ct("commercialAds.create.numberTooShort"), [
        { text: ct("commercialAds.manage.cancel"), style: "cancel" },
        { text: isRTL ? "متابعة" : "Continue anyway", onPress: () => doSubmit() },
      ]);
      return;
    }
    doSubmit();
  };

  const doSubmit = async () => {
    const ct = (t as any);
    setSubmitting(true);
    try {
      const uid = user?.id;
      if (!uid) throw new Error("Not authenticated");
      if (!image) throw new Error("Missing banner image");

      const ext = "jpg";
      const path = `${uid}/commercial/${Date.now()}.${ext}`;
      const bytes = await fileUriToUint8Array(image.uri);
      const { error: uploadErr } = await supabase.storage.from("applications").upload(path, bytes, {
        contentType: image.mime,
        upsert: true,
      });
      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage.from("applications").getPublicUrl(path);

      const res = await createMutation.mutateAsync({
        category_id: categoryId,
        description: description.trim() || null,
        external_url: externalUrl.trim() || null,
        ad_duration_weeks: weeks,
        whatsapp_country_code: waDialCode.dialCode,
        whatsapp_number: waNumber.trim(),
        call_country_code: callDialCode.dialCode,
        call_number: callNumber.trim(),
        image: {
          storage_bucket: "applications",
          storage_path: path,
          public_url: urlData.publicUrl || null,
          mime_type: image.mime,
          size_bytes: image.size || null,
        },
        country_code: activeCountry?.market_code || "KW",
      });

      if (!res?.adId) throw new Error("Missing ad id");
      router.replace({ pathname: "/commercial/payment" as any, params: { adId: res.adId } } as any);
    } catch (e: any) {
      Alert.alert(
        (t as any)("commercialAds.create.error"),
        String(e?.message || e)
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              if (step === 2) setStep(1);
              else router.back();
            }}
            style={[styles.backBtn, isRTL ? { right: 16 } : { left: 16 }]}
            activeOpacity={0.8}
          >
            <Feather
              name="arrow-left"
              size={16}
              color="#333333"
              style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
            />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {step === 1 ? (isRTL ? "اختر الفئة" : "Select Category") : (t as any)("commercialAds.create.title")}
          </Text>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 40 }}>
        {step === 1 && (
          <View style={styles.wizardGrid}>
            {categories.map((c) => {
              const iconName = getCommercialCategoryIcon(c.slug, c.icon);
              return (
                <TouchableOpacity
                  key={c.id}
                  style={styles.wizardCard}
                  activeOpacity={0.85}
                  onPress={() => {
                    setCategoryId(c.id);
                    setStep(2);
                  }}
                >
                  <View style={styles.wizardIconWrap}>
                    <Ionicons
                      name={iconName as any}
                      size={28}
                      color={ORANGE}
                    />
                  </View>
                  <Text style={styles.wizardCardText} numberOfLines={2}>
                    {isRTL ? c.name_ar : c.name_en || c.name_ar}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {step === 2 && (
          <>
            {/* Banner image */}
        <Text style={[styles.label, { textAlign: isRTL ? "right" : "left", marginTop: 16 }]}>
          {(t as any)(image ? "commercialAds.create.changeBanner" : "commercialAds.create.uploadBanner")}
        </Text>
        <TouchableOpacity style={styles.bannerPick} onPress={pickImage} disabled={moderating || submitting}>
          {moderating ? (
            <View style={styles.bannerEmpty}>
              <ActivityIndicator color={ORANGE} size="large" />
              <Text style={[styles.bannerEmptyText, { color: ORANGE, marginTop: 8 }]}>
                {isRTL ? "جاري الفحص..." : "Checking image..."}
              </Text>
            </View>
          ) : image ? (
            <ExpoImage source={{ uri: image.uri }} style={styles.bannerPreview} contentFit="cover" />
          ) : (
            <View style={styles.bannerEmpty}>
              <Feather name="image" size={36} color="#d1d5db" />
              <Text style={styles.bannerEmptyText}>3:4</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Description */}
        <Text style={[styles.label, { textAlign: isRTL ? "right" : "left", marginTop: 16 }]}>
          {(t as any)("commercialAds.create.description")}
        </Text>
        <Text style={[styles.hint, { textAlign: isRTL ? "right" : "left" }]}>
          {(t as any)("commercialAds.create.descriptionHint")}
        </Text>
        <View style={styles.inputWrap}>
          <Feather name="file-text" size={16} color="#9CA3AF" />
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder={isRTL ? "كلمات مفتاحية..." : "Keywords..."}
            placeholderTextColor="#9CA3AF"
            style={[styles.inputField, { textAlign: isRTL ? "right" : "left" }]}
            multiline
          />
        </View>

        {/* External URL */}
        <Text style={[styles.label, { textAlign: isRTL ? "right" : "left", marginTop: 12 }]}>
          {(t as any)("commercialAds.create.externalUrl")}
        </Text>
        <View style={styles.inputWrap}>
          <Feather name="link" size={16} color="#9CA3AF" />
          <TextInput
            value={externalUrl}
            onChangeText={setExternalUrl}
            placeholder="https://..."
            placeholderTextColor="#9CA3AF"
            style={[styles.inputField, { textAlign: isRTL ? "right" : "left" }]}
            autoCapitalize="none"
            keyboardType="url"
          />
        </View>

        {/* WhatsApp contact */}
        <Text style={[styles.label, { textAlign: isRTL ? "right" : "left", marginTop: 16 }]}>
          {(t as any)("commercialAds.create.whatsappNumber")} *
        </Text>
        <View style={[styles.phoneRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <DialCodePicker value={waDialCode} onChange={setWaDialCode} isRTL={isRTL} />
          <View style={[styles.inputWrap, { flex: 1 }]}>
            <TextInput
              value={waNumber}
              onChangeText={(v) => setWaNumber(v.replace(/[^0-9]/g, ""))}
              placeholder={isRTL ? "رقم الجوال" : "Mobile number"}
              placeholderTextColor="#9CA3AF"
              style={[styles.inputField, { textAlign: isRTL ? "right" : "left" }]}
              keyboardType="phone-pad"
              maxLength={12}
            />
          </View>
        </View>

        {/* Direct call contact */}
        <Text style={[styles.label, { textAlign: isRTL ? "right" : "left", marginTop: 12 }]}>
          {(t as any)("commercialAds.create.callNumber")} *
        </Text>
        <View style={[styles.phoneRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <DialCodePicker value={callDialCode} onChange={setCallDialCode} isRTL={isRTL} />
          <View style={[styles.inputWrap, { flex: 1 }]}>
            <TextInput
              value={callNumber}
              onChangeText={(v) => setCallNumber(v.replace(/[^0-9]/g, ""))}
              placeholder={isRTL ? "رقم الجوال" : "Mobile number"}
              placeholderTextColor="#9CA3AF"
              style={[styles.inputField, { textAlign: isRTL ? "right" : "left" }]}
              keyboardType="phone-pad"
              maxLength={12}
            />
          </View>
        </View>

        {/* Duration */}
        <Text style={[styles.label, { textAlign: isRTL ? "right" : "left", marginTop: 16 }]}>
          {(t as any)("commercialAds.create.duration")}
        </Text>
        <View style={[styles.durationRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity
            style={styles.durationBtn}
            onPress={() => setWeeks((w) => Math.max(1, w - 1))}
          >
            <Feather name="minus" size={18} color={ORANGE} />
          </TouchableOpacity>
          <View style={styles.durationDisplay}>
            <Text style={styles.durationText}>
              {weeks} {isRTL ? "أسبوع" : weeks === 1 ? "week" : "weeks"} — {Math.round((totalPrice * (activeCountry?.exchange_rate || 1)) * 1000) / 1000} {isRTL ? (activeCountry?.currency_symbol || "د.ك") : (activeCountry?.currency_code || "KWD")}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.durationBtn}
            onPress={() => setWeeks((w) => w + 1)}
          >
            <Feather name="plus" size={18} color={ORANGE} />
          </TouchableOpacity>
        </View>

            {/* Submit */}
            <TouchableOpacity
              style={[styles.submit, submitting && { opacity: 0.7 }]}
              onPress={submit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitText}>{(t as any)("commercialAds.create.continuePayment")}</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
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
    width: 28,
    height: 28,
    borderRadius: 14,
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
  label: { color: "#111827", fontWeight: "900", marginBottom: 6, fontSize: 13 },
  hint: { color: "#9CA3AF", fontWeight: "600", fontSize: 11, marginBottom: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#fdba74",
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: { backgroundColor: ORANGE, borderColor: ORANGE },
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
  chipText: { color: ORANGE, fontWeight: "800", fontSize: 12 },
  chipTextActive: { color: "#fff" },
  bannerPick: {
    width: PREVIEW_W,
    height: PREVIEW_H,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#fdba74",
    borderStyle: "dashed",
    backgroundColor: "#fff",
  },
  bannerPreview: { width: "100%", height: "100%" },
  bannerEmpty: { flex: 1, alignItems: "center", justifyContent: "center" },
  bannerEmptyText: { color: "#d1d5db", fontWeight: "800", marginTop: 4 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 8,
  },
  inputField: { flex: 1, color: "#111827", fontWeight: "700", fontSize: 13, padding: 0 },
  phoneRow: { gap: 8, alignItems: "center" },
  durationRow: { alignItems: "center", gap: 12 },
  durationBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fdba74",
    alignItems: "center",
    justifyContent: "center",
  },
  durationDisplay: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    paddingVertical: 10,
    alignItems: "center",
  },
  durationText: { color: "#111827", fontWeight: "900", fontSize: 14 },
  submit: { marginTop: 20, backgroundColor: ORANGE, borderRadius: 12, alignItems: "center", paddingVertical: 14 },
  submitText: { color: "#fff", fontWeight: "900", fontSize: 15 },
  wizardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
  },
  wizardCard: {
    width: "48%",
    backgroundColor: "#FFF7ED",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: "#FFEDD5",
  },
  wizardIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#FFEDD5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  wizardIconImg: {
    width: 36,
    height: 36,
  },
  wizardIconTxt: {
    fontSize: 28,
  },
  wizardCardText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1f2937",
    textAlign: "center",
  },
});


