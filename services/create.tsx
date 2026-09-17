import React, { useEffect, useMemo, useState } from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Image as ExpoImage } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { Buffer } from "buffer";

import { useAuth } from "@/contexts/AuthContext";
import { useI18n, useT } from "@/i18n/I18nProvider";
import {
  useCreateServiceAdMutation,
  useServiceCategoriesQuery,
  useServiceSubcategoriesQuery,
} from "@/src/lib/servicesMarketplace";
import { supabase } from "@/src/lib/supabase";
import DialCodePicker from "@/src/components/DialCodePicker";
import { DEFAULT_DIAL_CODE, DialCode } from "@/src/constants/middleEastDialCodes";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";

const ORANGE = "#f57c00";

const SERVICE_SUBCATEGORY_ICON_MAP: Record<string, string> = {
  electrical: "lightning-bolt-outline",
  plumbing: "pipe-wrench",
  ac_refrigeration: "air-conditioner",
  general_repairs: "tools",
  painting: "brush-variant",
  carpentry: "saw-blade",
  aluminum_glass: "window-open-variant",
  gypsum_decor: "wall",
  home_cleaning: "home-sparkles",
  office_cleaning: "office-building-cog-outline",
  deep_cleaning: "broom",
  carpet_sofa_cleaning: "sofa-outline",
  furniture_moving: "sofa-single-outline",
  packing_services: "package-variant-closed",
  delivery_services: "truck-fast-outline",
  pickup_truck: "pickup",
  car_mechanic: "engine-outline",
  car_electrician: "car-electric",
  oil_change: "oil",
  battery_replacement: "car-battery",
  tailoring: "needle",
  ironing: "iron-outline",
  home_assistance: "hand-heart-outline",
  gardening: "flower-outline",
  landscaping: "pine-tree",
  tree_cutting: "tree-outline",
  cctv_installation: "cctv",
  alarm_systems: "alarm-light-outline",
  smart_home: "home-automation",
  mason: "wall",
  tile_worker: "view-quilt-outline",
  welder: "welding-torch",
  steel_work: "hammer-wrench",
  washing_machine_repair: "washing-machine",
  refrigerator_repair: "fridge-outline",
  oven_repair: "stove",
  ac_appliances: "air-filter",
};

type LocalImg = { uri: string; name: string; mime: string; size?: number };

async function fileUriToUint8Array(uri: string) {
  const res = await fetch(uri);
  if (res.ok) return new Uint8Array(await res.arrayBuffer());
  const b64 = await FileSystem.readAsStringAsync(uri, { encoding: "base64" as any });
  const buf = Buffer.from(b64, "base64");
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

export default function CreateServiceScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { dir } = useI18n();
  const t = useT();
  const isRTL = dir === "rtl";

  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [waDialCode, setWaDialCode] = useState<DialCode>(DEFAULT_DIAL_CODE);
  const [waNumber, setWaNumber] = useState("");
  const [callDialCode, setCallDialCode] = useState<DialCode>(DEFAULT_DIAL_CODE);
  const [callNumber, setCallNumber] = useState("");
  const [images, setImages] = useState<LocalImg[]>([]);
  const [step, setStep] = useState(1); // Wizard step

  const { data: categories = [] } = useServiceCategoriesQuery();
  const { data: subs = [], isLoading: subsLoading } = useServiceSubcategoriesQuery(categoryId || undefined);
  const createMutation = useCreateServiceAdMutation();

  // Automatically skip step 2 if the selected category has no subcategories
  useEffect(() => {
    if (step === 2 && categoryId && !subsLoading && subs.length === 0) {
      setStep(3);
    }
  }, [step, categoryId, subsLoading, subs.length]);

  useEffect(() => {
    if (!user?.id) {
      router.replace("/auth/login?next=%2Fservices%2Fcreate" as any);
    }
  }, [user?.id, router]);

  const categoryLabel = useMemo(() => {
    const c = categories.find((x) => x.id === categoryId);
    if (!c) return isRTL ? "اختر فئة" : "Select Category";
    return isRTL ? c.name_ar : c.name_en || c.name_ar;
  }, [categories, categoryId, isRTL]);

  const needsSubcategory = subs.length > 0;

  const subcategoryLabel = useMemo(() => {
    if (!needsSubcategory) return isRTL ? "لا يوجد قسم فرعي لهذه الفئة" : "No subcategory for this category";
    const s = subs.find((x) => x.id === subcategoryId);
    if (!s) return isRTL ? "اختر قسم فرعي" : "Select Subcategory";
    return isRTL ? s.name_ar : s.name_en || s.name_ar;
  }, [subs, subcategoryId, isRTL, needsSubcategory]);

  const getServiceSubcategoryIcon = (slug?: string | null) => {
    const key = (slug || "").trim().toLowerCase();
    if (key && SERVICE_SUBCATEGORY_ICON_MAP[key]) return SERVICE_SUBCATEGORY_ICON_MAP[key];
    return "layers-outline";
  };

  const pickImages = async () => {
    const mediaTypes = (ImagePicker as any).MediaType?.Images
      ? [(ImagePicker as any).MediaType.Images]
      : ["images"];
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes,
      quality: 0.75,
      allowsMultipleSelection: true,
      selectionLimit: 8,
    });
    if (res.canceled) return;

    const mapped = res.assets.map((a: any, i: number) => ({
      uri: a.uri,
      name: a.fileName || `service_${Date.now()}_${i}.jpg`,
      mime: a.mimeType || "image/jpeg",
      size: a.fileSize,
    }));
    setImages((prev) => [...prev, ...mapped].slice(0, 8));
  };

  const uploadImages = async () => {
    const out: Array<{
      storage_bucket: string;
      storage_path: string;
      public_url: string | null;
      mime_type: string | null;
      size_bytes: number | null;
      sort_order: number;
      is_cover: boolean;
    }> = [];
    const uid = user?.id;
    if (!uid) return out;

    console.log("[services][create] uploadImages start", { count: images.length, userId: uid });
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      const ext = (img.name.split(".").pop() || "jpg").replace(/[^\w]/g, "");
      const path = `${uid}/services/${Date.now()}_${i}.${ext}`;
      const bytes = await fileUriToUint8Array(img.uri);
      const { error } = await supabase.storage.from("applications").upload(path, bytes, {
        contentType: img.mime,
        upsert: true,
      });
      if (error) throw error;
      const { data } = supabase.storage.from("applications").getPublicUrl(path);
      out.push({
        storage_bucket: "applications",
        storage_path: path,
        public_url: data.publicUrl || null,
        mime_type: img.mime,
        size_bytes: img.size || null,
        sort_order: i,
        is_cover: i === 0,
      });
    }
    return out;
  };

  const ct = (key: string) => (t as any)(key);

  const submit = () => {
    if (!categoryId || (needsSubcategory && !subcategoryId) || !title.trim() || !description.trim() || !price.trim()) {
      Alert.alert(ct("commercialAds.create.notice"), isRTL ? "يرجى إكمال كل الحقول المطلوبة" : "Please complete all required fields");
      return;
    }
    const numPrice = Number(price);
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      Alert.alert(ct("commercialAds.create.notice"), isRTL ? "السعر غير صالح" : "Invalid price");
      return;
    }
    if (!waNumber.trim()) {
      Alert.alert(ct("commercialAds.create.notice"), ct("commercialAds.create.waRequired"));
      return;
    }
    if (!callNumber.trim()) {
      Alert.alert(ct("commercialAds.create.notice"), ct("commercialAds.create.callRequired"));
      return;
    }
    const onlyDigits = /^\d+$/;
    if (!onlyDigits.test(waNumber.trim())) {
      Alert.alert(ct("commercialAds.create.notice"), ct("commercialAds.create.invalidNumber"));
      return;
    }
    if (!onlyDigits.test(callNumber.trim())) {
      Alert.alert(ct("commercialAds.create.notice"), ct("commercialAds.create.invalidNumber"));
      return;
    }
    if (waNumber.trim().length < waDialCode.digits - 1) {
      Alert.alert(ct("commercialAds.create.notice"), ct("commercialAds.create.numberTooShort"), [
        { text: isRTL ? "إلغاء" : "Cancel", style: "cancel" },
        { text: isRTL ? "متابعة" : "Continue anyway", onPress: () => doSubmit(numPrice) },
      ]);
      return;
    }
    doSubmit(numPrice);
  };

  const doSubmit = async (numPrice: number) => {
    try {
      const uploaded = await uploadImages();
      const res = await createMutation.mutateAsync({
        category_id: categoryId,
        subcategory_id: needsSubcategory ? subcategoryId : null,
        title: title.trim(),
        description: description.trim(),
        price: numPrice,
        whatsapp_country_code: waDialCode.dialCode,
        whatsapp_number: waNumber.trim(),
        call_country_code: callDialCode.dialCode,
        call_number: callNumber.trim(),
        country_code: "KW",
        images: uploaded,
      });
      if (!res?.serviceId) throw new Error("Missing service id");
      router.replace({ pathname: "/services/payment" as any, params: { serviceId: res.serviceId } } as any);
    } catch (e: any) {
      Alert.alert(isRTL ? "خطأ" : "Error", String(e?.message || e));
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: ORANGE }}>
        <View style={[styles.header, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity 
            style={styles.back}
            onPress={() => {
              if (step === 3) {
                if (needsSubcategory) setStep(2);
                else setStep(1);
              } else if (step === 2) {
                setStep(1);
              } else {
                router.back();
              }
            }}
          >
           <Text style={styles.backText}>{isRTL ? "رجوع" : "Back"}</Text>
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { textAlign: isRTL ? "right" : "left" }]}>
            {step === 1 && (isRTL ? "اختر الفئة" : "Select Category")}
            {step === 2 && (isRTL ? "اختر القسم الفرعي" : "Select Subcategory")}
            {step === 3 && (isRTL ? "إضافة إعلان" : "Post Ad")}
          </Text>
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 40 }}>
        {step === 1 && (
          <View style={styles.wizardGrid}>
            {categories.map((c) => {
              const isIconUrl = !!c.icon && (c.icon.startsWith("http") || c.icon.startsWith("https"));
              return (
                <TouchableOpacity
                  key={c.id}
                  style={styles.wizardCard}
                  activeOpacity={0.8}
                  onPress={() => {
                    setCategoryId(c.id);
                    setSubcategoryId("");
                    setStep(2);
                  }}
                >
                  <View style={styles.wizardIconWrap}>
                    {c.icon && isIconUrl ? (
                      <ExpoImage
                        source={{ uri: c.icon }}
                        style={styles.wizardIconImg}
                        contentFit="contain"
                      />
                    ) : (
                      <MaterialCommunityIcons 
                        name={(c.icon && !c.icon.includes(" ") && !/[\uD800-\uDBFF\uDC00-\uDFFF]/.test(c.icon)) ? (c.icon as any) : "briefcase-outline"} 
                        size={32} 
                        color="#f57c00" 
                      />
                    )}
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
          <View style={styles.wizardGrid}>
            {subsLoading ? (
               <ActivityIndicator color={ORANGE} style={{ margin: 20, alignSelf: "center" }} />
            ) : (
              subs.map((s) => (
                <TouchableOpacity
                  key={s.id}
                  style={styles.wizardCard}
                  activeOpacity={0.8}
                  onPress={() => {
                    setSubcategoryId(s.id);
                    setStep(3);
                  }}
                >
                  <View style={styles.wizardIconWrap}>
                    <MaterialCommunityIcons
                      name={getServiceSubcategoryIcon(s.slug) as any}
                      size={72}
                      color="#f57c00"
                    />
                  </View>
                  <Text style={styles.wizardCardText} numberOfLines={2}>
                    {isRTL ? s.name_ar : s.name_en || s.name_ar}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        {step === 3 && (
          <>
            <Text style={[styles.standaloneHint, { textAlign: isRTL ? "right" : "left", marginTop: 0 }]}>
              {categoryLabel} {needsSubcategory ? `> ${subcategoryLabel}` : ""}
            </Text>

            <Text style={[styles.label, { textAlign: isRTL ? "right" : "left", marginTop: 16 }]}>
              {ct("commercialAds.create.description")}
            </Text>

        <TextInput value={title} onChangeText={setTitle} placeholder={isRTL ? "العنوان" : "Title"} placeholderTextColor="#9CA3AF" style={[styles.input, { textAlign: isRTL ? "right" : "left" }]} />
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder={isRTL ? "الوصف" : "Description"}
          placeholderTextColor="#9CA3AF"
          style={[styles.input, styles.textArea, { textAlign: isRTL ? "right" : "left" }]}
          multiline
        />
        <TextInput value={price} onChangeText={setPrice} placeholder={isRTL ? "السعر" : "Price"} placeholderTextColor="#9CA3AF" keyboardType="decimal-pad" style={[styles.input, { textAlign: isRTL ? "right" : "left" }]} />
        {/* WhatsApp contact */}
        <Text style={[styles.label, { textAlign: isRTL ? "right" : "left", marginTop: 12 }]}>
          {ct("commercialAds.create.whatsappNumber")} *
        </Text>
        <View style={[styles.phoneRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <DialCodePicker value={waDialCode} onChange={setWaDialCode} isRTL={isRTL} />
          <TextInput
            value={waNumber}
            onChangeText={(v) => setWaNumber(v.replace(/[^0-9]/g, ""))}
            placeholder={isRTL ? "رقم الجوال" : "Mobile number"}
            placeholderTextColor="#9CA3AF"
            style={[styles.input, { flex: 1, marginTop: 0, textAlign: isRTL ? "right" : "left" }]}
            keyboardType="phone-pad"
            maxLength={12}
          />
        </View>

        {/* Direct call contact */}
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
            style={[styles.input, { flex: 1, marginTop: 0, textAlign: isRTL ? "right" : "left" }]}
            keyboardType="phone-pad"
            maxLength={12}
          />
        </View>

        <TouchableOpacity style={styles.attachBtn} onPress={pickImages}>
          <Text style={styles.attachBtnText}>
            {isRTL ? `إضافة صور (${images.length})` : `Upload images (${images.length})`}
          </Text>
        </TouchableOpacity>

            <TouchableOpacity style={[styles.submit, createMutation.isPending && { opacity: 0.7 }]} onPress={submit} disabled={createMutation.isPending}>
              {createMutation.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitText}>{isRTL ? "متابعة للدفع" : "Continue to Payment"}</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  header: { backgroundColor: ORANGE, padding: 16, alignItems: "center", gap: 10 },
  back: { backgroundColor: "rgba(255,255,255,0.22)", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  backText: { color: "#fff", fontWeight: "800" },
  headerTitle: { flex: 1, color: "#fff", fontWeight: "900", fontSize: 18 },
  label: { color: "#111827", fontWeight: "900", marginBottom: 8, fontSize: 13 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#fdba74",
  },
  chipActive: { backgroundColor: ORANGE, borderColor: ORANGE },
  chipText: { color: ORANGE, fontWeight: "800", fontSize: 12 },
  chipTextActive: { color: "#fff" },
  selected: { marginTop: 6, color: "#6B7280", fontSize: 12, fontWeight: "700" },
  standaloneHint: { marginTop: 10, color: "#6B7280", fontSize: 13, fontWeight: "700", lineHeight: 18 },
  input: {
    marginTop: 8,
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
  phoneRow: { gap: 8, alignItems: "center" },
  attachBtn: {
    marginTop: 10,
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#fdba74",
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 12,
  },
  attachBtnText: { color: ORANGE, fontWeight: "900" },
  submit: { marginTop: 14, backgroundColor: ORANGE, borderRadius: 12, alignItems: "center", paddingVertical: 13 },
  submitText: { color: "#fff", fontWeight: "900" },
  wizardGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
  },
  wizardCard: {
    width: "48%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: "#f3f4f6",
  },
  wizardIconWrap: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "#fff7ed",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  wizardIconImg: {
    width: 60,
    height: 60,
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

