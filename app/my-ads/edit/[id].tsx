// app/my-ads/edit/[id].tsx

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Platform,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Image,
  Modal,
  FlatList,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";

import { useT, useI18n } from "@/i18n/I18nProvider";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/src/lib/supabase";

const ORANGE = "#f57c00";
const UPDATE_MY_AD_FN = "update_my_ad";
const FN_MODERATE_IMAGE = "moderate_image";
const FN_FINALIZE = "finalize_application_attachments";
const BUCKET = "applications";

// ✅ Countries loaded from DB (no hardcoded list)

function normalizeForSearch(input: string): string {
  return input.trim().toLowerCase().replace(/[\u0623\u0625\u0622]/g, "\u0627").replace(/[\u064B-\u0652]/g, "").replace(/\s+/g, " ");
}

type PickedFile = { name: string; uri: string; mime?: string; size?: number };

type ModerateImageRes = {
  ok: boolean;
  flagged?: boolean;
  categories?: Record<string, boolean>;
  reason?: string;
};

type DbApplication = {
  id: string;
  status: string | null;
  mode: string | null;
  apply_case: string | null;
  ad_title: string | null;
  created_at: string | null;
  expires_at: string | null;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  age: number | string | null;
  nationality_code: string | null;
  experience_years: number | string | null;
  bio: string | null;
  profession_id: number | null;
  applicant_user_id: string | null;
  profession?: { id: number; name_key: string; profession_code?: string | null } | null;
};

type DbAttachment = {
  id: string;
  kind: string;
  storage_bucket: string;
  storage_path: string;
  original_name: string | null;
  mime_type: string | null;
};

/* ========================= Helpers ========================= */
function toNumberOrNull(v: string) {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isNaN(n) ? null : n;
}

function safeFileName(name: string) {
  return name.replace(/[^\w.-]+/g, "").replace(/\+/g, "_").slice(0, 120);
}

async function ensureUploadsDir() {
  const base = FileSystem.documentDirectory;
  if (!base) throw new Error("No storage directory");
  const dir = `${base}uploads/`;
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  return dir;
}

async function persistPickedAsset(asset: any, fallbackName: string) {
  const from = asset?.fileCopyUri || asset?.uri;
  const name = safeFileName(asset?.name || fallbackName);
  if (!from) throw new Error("No file uri");
  if (Platform.OS === "web") return from;
  const dir = await ensureUploadsDir();
  const to = `${dir}${Date.now()}_${name}`;
  try {
    await FileSystem.copyAsync({ from, to });
    return to;
  } catch {
    const base64 = await FileSystem.readAsStringAsync(from, { encoding: "base64" as any });
    await FileSystem.writeAsStringAsync(to, base64, { encoding: "base64" as any });
    return to;
  }
}

async function fileUriToUint8Array(uri: string): Promise<Uint8Array> {
  try {
    const res = await fetch(uri);
    if (res.ok) return new Uint8Array(await res.arrayBuffer());
  } catch {}
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: "base64" as any });
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function imageUriToModerationDataUrl(uri: string) {
  if (Platform.OS === "web") {
    if (uri.startsWith("data:")) return uri;
    if (uri.startsWith("http")) return uri;
    const res = await fetch(uri);
    const blob = await res.blob();
    const b64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read image"));
      reader.onloadend = () => {
        const out = String(reader.result || "");
        const part = out.includes(",") ? out.split(",")[1] : "";
        resolve(part);
      };
      reader.readAsDataURL(blob);
    });
    return `data:${blob.type || "image/jpeg"};base64,${b64}`;
  }

  const manipulated = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 512 } }],
    { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true }
  );

  if (!manipulated.base64) throw new Error("No base64 produced for moderation");
  return `data:image/jpeg;base64,${manipulated.base64}`;
}

async function invokeEdge<T>(fn: string, body: any): Promise<T> {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) throw error;
  return data as T;
}

/* ========================= Screen ========================= */
export default function EditMyAdScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const { user, isAuthenticated } = useAuth();

  const adId = useMemo(() => (params?.id ? String(params.id) : ""), [params?.id]);
  const userId = useMemo(() => (user?.id ? String(user.id) : ""), [user?.id]);

  const dirText = useMemo(
    () => ({ textAlign: isRTL ? "right" : "left", writingDirection: isRTL ? "rtl" : "ltr" } as const),
    [isRTL]
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [app, setApp] = useState<DbApplication | null>(null);

  // form states
  const [adTitle, setAdTitle] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [age, setAge] = useState("");
  const [nationalityCode, setNationalityCode] = useState("");
  const [nationalityText, setNationalityText] = useState("");
  const [nationalityModalVisible, setNationalityModalVisible] = useState(false);
  const [nationalitySearch, setNationalitySearch] = useState("");

  // ✅ Countries from DB
  type CountryRow = { code: string; name_ar: string; name_en: string; dial_code: string; flag: string };
  const [dbCountries, setDbCountries] = useState<CountryRow[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("app_countries")
          .select("code, name_ar, name_en, dial_code, flag, sort_order")
          .eq("is_active", true)
          .order("sort_order", { ascending: true });
        if (!error && data?.length && !cancelled) setDbCountries(data as any);
      } catch {}
    })();
    return () => { cancelled = true; };
  }, []);

  const countryName = useCallback((code: string) => {
    const c = dbCountries.find((x) => x.code === code);
    if (!c) return code;
    return isRTL ? c.name_ar : c.name_en;
  }, [dbCountries, isRTL]);

  // ✅ Re-update nationalityText when dbCountries loads after form hydration (race-condition fix)
  useEffect(() => {
    if (!nationalityCode) return;
    const resolved = countryName(nationalityCode);
    // Only update if the current text is still the raw code (not yet localized)
    if (resolved !== nationalityCode) {
      setNationalityText(resolved);
    }
  }, [dbCountries, nationalityCode, countryName]);

  const [yearsExp, setYearsExp] = useState("");
  const [bio, setBio] = useState("");

  // image checking state
  const [isCheckingImage, setIsCheckingImage] = useState(false);
  const [checkingLabel, setCheckingLabel] = useState("");

  // existing attachments from DB
  const [existingAttachments, setExistingAttachments] = useState<DbAttachment[]>([]);

  // new file picks
  const [newAvatar, setNewAvatar] = useState<PickedFile | null>(null);
  const [newCV, setNewCV] = useState<PickedFile | null>(null);
  const [newCerts, setNewCerts] = useState<PickedFile[]>([]);

  // track which existing ones to remove
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());

  const goBack = useCallback(() => router.back(), [router]);

  useEffect(() => {
    if (!isAuthenticated) router.replace("/auth/login" as any);
  }, [isAuthenticated, router]);

  const hydrateForm = useCallback((row: DbApplication) => {
    setAdTitle(row.ad_title || "");
    setFullName(row.full_name || "");
    setPhone(row.phone || "");
    setEmail(row.email || "");
    setAge(row.age !== null && row.age !== undefined ? String(row.age) : "");
    setNationalityCode(row.nationality_code || "");
    setNationalityText(row.nationality_code ? countryName(row.nationality_code) : "");
    setYearsExp(row.experience_years !== null && row.experience_years !== undefined ? String(row.experience_years) : "");
    setBio(row.bio || "");
  }, [t, countryName]);

  const fetchAd = useCallback(async () => {
    if (!adId || !userId) return;
    setLoading(true);
    try {
      const res = await supabase
        .from("app_applications")
        .select(`id, status, mode, apply_case, ad_title, created_at, expires_at, full_name, phone, email, age, nationality_code, experience_years, bio, profession_id, applicant_user_id, profession:app_professions(id,name_key,profession_code)`)
        .eq("id", adId)
        .eq("applicant_user_id", userId)
        .maybeSingle();

      if (res.error) throw res.error;
      const row = (res.data as unknown as DbApplication | null) || null;
      if (!row) {
        setApp(null);
        Alert.alert(
          t("common.errorTitle", { defaultValue: "Error" } as any),
          t("myAds.edit.notFoundOrNoPermission", { defaultValue: "This ad was not found or you don't have permission to edit it." } as any)
        );
        return;
      }
      setApp(row);
      hydrateForm(row);

      // fetch existing attachments
      const attRes = await supabase
        .from("app_application_attachments")
        .select("id, kind, storage_bucket, storage_path, original_name, mime_type")
        .eq("application_id", adId);

      setExistingAttachments((attRes.data as DbAttachment[]) || []);
    } catch (e) {
      console.log("[edit ad] fetch error:", e);
      Alert.alert(
        t("common.errorTitle", { defaultValue: "Error" } as any),
        t("common.unexpected", { defaultValue: "Something went wrong." } as any)
      );
    } finally {
      setLoading(false);
    }
  }, [adId, userId, t, hydrateForm]);

  useEffect(() => {
    if (!adId || !userId) return;
    fetchAd();
  }, [adId, userId, fetchAd]);

  // ── Existing attachment helpers ──
  const existingByKind = useMemo(() => {
    const visible = existingAttachments.filter((a) => !removedIds.has(a.id));
    return {
      photo: visible.find((a) => a.kind === "photo") || null,
      cv: visible.find((a) => a.kind === "cv") || null,
      certs: visible.filter((a) => a.kind === "certificate"),
    };
  }, [existingAttachments, removedIds]);

  const getPublicUrl = useCallback((bucket: string, path: string) => {
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data?.publicUrl || "";
  }, []);

  const removeExisting = useCallback((id: string) => {
    setRemovedIds((prev) => new Set(prev).add(id));
  }, []);

  // ── Image moderation ──
  const checkImageWithOpenAI = useCallback(
    async (uri: string, label: string) => {
      setIsCheckingImage(true);
      setCheckingLabel(label);
      try {
        const dataUrlOrUrl = await imageUriToModerationDataUrl(uri);
        const res = await invokeEdge<ModerateImageRes>(FN_MODERATE_IMAGE, { image: dataUrlOrUrl });

        if (res?.flagged) {
          Alert.alert(
            t("jobs.application.alerts.imageRejectedTitle", { defaultValue: "الصورة مرفوضة" } as any),
            t("jobs.application.alerts.imageRejectedBody", { defaultValue: "رجاءً اختر صورة محترمة." } as any)
          );
          return false;
        }
        if (res?.ok === false && !res?.flagged) {
          Alert.alert(
            t("jobs.application.alerts.titleError", { defaultValue: "خطأ" } as any),
            t("jobs.application.alerts.imageCheckFailed", { defaultValue: "فشل التحقق من الصورة. حاول مرة أخرى." } as any)
          );
          return false;
        }
        return true;
      } catch (e: any) {
        console.log("[moderate_image] error:", e);
        Alert.alert(
          t("jobs.application.alerts.titleError", { defaultValue: "خطأ" } as any),
          t("jobs.application.alerts.imageCheckFailed", { defaultValue: "فشل التحقق من الصورة. حاول مرة أخرى." } as any)
        );
        return false;
      } finally {
        setIsCheckingImage(false);
        setCheckingLabel("");
      }
    },
    [t]
  );

  // ── Nationality helpers ──
  const filteredNationalities = useMemo(() => {
    const q = normalizeForSearch(nationalitySearch);
    if (!q) return dbCountries;
    return dbCountries.filter((c) =>
      normalizeForSearch(c.name_ar).includes(q) || normalizeForSearch(c.name_en).includes(q) || normalizeForSearch(c.code).includes(q)
    );
  }, [nationalitySearch, dbCountries]);

  const chooseNationality = useCallback((code: string) => {
    setNationalityCode(code);
    setNationalityText(countryName(code));
    setNationalityModalVisible(false);
  }, [countryName]);

  // ── File name safety check ──
  const isImageSafe = useCallback((file: PickedFile) => {
    const bad = ["nude", "naked", "sex", "boobs", "xxx"];
    const n = (file.name || "").toLowerCase();
    return !bad.some((w) => n.includes(w));
  }, []);

  // ── File Pickers ──
  const mediaTypes = (ImagePicker as any).MediaType?.Images ?? ImagePicker.MediaTypeOptions.Images;

  const pickAvatar = useCallback(async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
      mediaTypes,
    });

    if (!r.canceled && r.assets?.[0]) {
      const a = r.assets[0];
      const uri = await persistPickedAsset({ uri: a.uri, name: (a as any).fileName || "photo.jpg" }, "photo.jpg");
      const f: PickedFile = {
        uri,
        name: safeFileName((a as any).fileName || "photo.jpg"),
        mime: (a as any).mimeType || "image/jpeg",
        size: (a as any).fileSize,
      };

      if (!isImageSafe(f)) {
        Alert.alert(
          t("jobs.application.alerts.imageRejectedTitle", { defaultValue: "الصورة مرفوضة" } as any),
          t("jobs.application.alerts.imageRejectedBody", { defaultValue: "رجاءً اختر صورة محترمة." } as any)
        );
        return;
      }

      // ✅ فحص الصورة بـ OpenAI
      const ok = await checkImageWithOpenAI(
        f.uri,
        t("jobs.application.attachments.avatarLabel", { defaultValue: "فحص صورة الشخصية…" } as any)
      );
      if (!ok) return;

      setNewAvatar(f);
      // remove existing photo if present
      const existing = existingAttachments.find((att) => att.kind === "photo" && !removedIds.has(att.id));
      if (existing) removeExisting(existing.id);
    }
  }, [mediaTypes, isImageSafe, checkImageWithOpenAI, t, existingAttachments, removedIds, removeExisting]);

  const pickCV = useCallback(async () => {
    const r = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      type: [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ],
      multiple: false,
    });

    if (!r.canceled && r.assets?.[0]) {
      const a = r.assets[0];
      const uri = await persistPickedAsset(a, "cv.pdf");
      setNewCV({
        uri,
        name: safeFileName(a.name || "cv.pdf"),
        mime: a.mimeType || "application/pdf",
        size: a.size,
      });
      // remove existing CV if present
      const existing = existingAttachments.find((att) => att.kind === "cv" && !removedIds.has(att.id));
      if (existing) removeExisting(existing.id);
    }
  }, [existingAttachments, removedIds, removeExisting]);

  const pickCerts = useCallback(async () => {
    const r = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
      type: ["application/pdf", "image/*"],
    });

    if (!r.canceled && r.assets?.length) {
      const accepted: PickedFile[] = [];

      for (const a of r.assets) {
        const uri = await persistPickedAsset(a, a.name || "certificate");
        const file: PickedFile = {
          uri,
          name: safeFileName(a.name || "certificate"),
          mime: a.mimeType,
          size: a.size,
        };

        const isImg = (file.mime || "").startsWith("image/");
        if (isImg) {
          // ✅ فحص صور الشهادات بـ OpenAI
          const ok = await checkImageWithOpenAI(
            file.uri,
            (t("jobs.application.attachments.certsLabel", { defaultValue: "فحص الشهادة…" } as any)) + ` (${file.name})`
          );
          if (!ok) continue;
        }
        accepted.push(file);
      }

      if (accepted.length) {
        setNewCerts((prev) => [...prev, ...accepted]);
      }
    }
  }, [checkImageWithOpenAI, t]);

  // ── Validate ──
  const validate = useCallback(() => {
    if (!fullName.trim()) {
      Alert.alert(
        t("common.errorTitle", { defaultValue: "Error" } as any),
        t("jobs.application.alerts.missingFullName", { defaultValue: "Full name is required." } as any)
      );
      return false;
    }
    if (!phone.trim()) {
      Alert.alert(
        t("common.errorTitle", { defaultValue: "Error" } as any),
        t("jobs.application.alerts.missingPhone", { defaultValue: "Phone is required." } as any)
      );
      return false;
    }
    if (email.trim() && !email.includes("@")) {
      Alert.alert(
        t("common.errorTitle", { defaultValue: "Error" } as any),
        t("jobs.application.alerts.invalidEmail", { defaultValue: "Invalid email." } as any)
      );
      return false;
    }
    return true;
  }, [email, fullName, phone, t]);

  // ── Save ──
  const onSave = useCallback(async () => {
    if (!app || saving || !userId) return;
    if (!validate()) return;

    try {
      setSaving(true);

      // 1. Update text fields via edge function
      const patch: any = {
        ad_title: adTitle.trim() ? adTitle.trim() : null,
        full_name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim() ? email.trim() : null,
        age: toNumberOrNull(age),
        nationality_code: nationalityCode.trim() ? nationalityCode.trim().toUpperCase() : (nationalityText.trim() || null),
        experience_years: toNumberOrNull(yearsExp),
        bio: bio.trim() ? bio.trim() : null,
      };

      const { data, error } = await supabase.functions.invoke(UPDATE_MY_AD_FN, {
        body: { id: app.id, patch },
      });

      console.log("[edit ad] response:", JSON.stringify({ ok: (data as any)?.ok, err: error?.message }));

      if (error || !(data as any)?.ok) {
        const errMsg = error?.message || (data as any)?.error || "Update failed";
        console.log("[edit ad] update failed:", errMsg);
        Alert.alert(t("common.errorTitle", { defaultValue: "خطأ" } as any), errMsg);
        return;
      }

      const updated = (data as any)?.application as DbApplication | null;
      if (!updated) {
        Alert.alert(
          t("common.errorTitle", { defaultValue: "Error" } as any),
          t("myAds.details.alerts.updateNoPermission", { defaultValue: "Update failed." } as any)
        );
        return;
      }

      // 2. Delete removed attachments from DB + storage
      if (removedIds.size > 0) {
        for (const rmId of removedIds) {
          const att = existingAttachments.find((a) => a.id === rmId);
          if (att) {
            try {
              await supabase.storage.from(att.storage_bucket).remove([att.storage_path]);
            } catch (e) {
              console.log("[edit ad] storage remove error:", e);
            }
            await supabase.from("app_application_attachments").delete().eq("id", rmId);
          }
        }
      }

      // 3. Upload new files
      const newFiles: Array<{ kind: string; file: PickedFile }> = [];
      if (newAvatar) newFiles.push({ kind: "photo", file: newAvatar });
      if (newCV) newFiles.push({ kind: "cv", file: newCV });
      for (const c of newCerts) newFiles.push({ kind: "certificate", file: c });

      if (newFiles.length > 0) {
        const finalizeRows: Array<{
          kind: string;
          storage_bucket: string;
          storage_path: string;
          original_name: string;
          mime_type: string | null;
          size_bytes: number | null;
        }> = [];

        for (const nf of newFiles) {
          const ext = nf.file.name.split(".").pop() || "bin";
          const safeName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
          const storagePath = `${userId}/${app.id}/${nf.kind}/${safeName}`;
          const contentType = nf.file.mime || "application/octet-stream";

          try {
            const bytes = await fileUriToUint8Array(nf.file.uri);
            const { error: upErr } = await supabase.storage
              .from(BUCKET)
              .upload(storagePath, bytes, { contentType, upsert: true });

            if (upErr) {
              console.log(`[edit ad] upload error ${nf.kind}:`, upErr);
              continue;
            }

            finalizeRows.push({
              kind: nf.kind,
              storage_bucket: BUCKET,
              storage_path: storagePath,
              original_name: nf.file.name,
              mime_type: contentType,
              size_bytes: nf.file.size || null,
            });
          } catch (e) {
            console.log(`[edit ad] upload exception ${nf.kind}:`, e);
          }
        }

        // finalize: insert attachment records in DB
        if (finalizeRows.length > 0) {
          await supabase.functions.invoke(FN_FINALIZE, {
            body: { applicationId: app.id, attachments: finalizeRows },
          });
        }
      }

      setApp(updated);

      Alert.alert(
        t("common.successTitle", { defaultValue: "Success" } as any),
        t("myAds.edit.savedMsg", { defaultValue: "Saved successfully." } as any),
        [
          {
            text: t("common.ok", { defaultValue: "OK" } as any),
            onPress: () => router.replace(`/my-ads/${updated.id}` as any),
          },
        ]
      );
    } catch (e) {
      console.log("[edit ad] save exception:", e);
      Alert.alert(
        t("common.errorTitle", { defaultValue: "Error" } as any),
        t("common.unexpected", { defaultValue: "Something went wrong." } as any)
      );
    } finally {
      setSaving(false);
    }
  }, [
    app, saving, userId, validate, adTitle, fullName, phone, email, age,
    nationalityCode, yearsExp, bio, t, router, removedIds, existingAttachments,
    newAvatar, newCV, newCerts,
  ]);

  // ── لو ما في id ──
  if (!adId) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center", padding: 16 }]}>
        <Text style={[styles.notFoundTitle, dirText]}>
          {t("myAds.edit.notFoundTitle", { defaultValue: "Missing Ad ID" } as any)}
        </Text>
        <Text style={[styles.notFoundMsg, dirText]}>
          {t("myAds.edit.notFoundMsg", { defaultValue: "We couldn't open this ad." } as any)}
        </Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace("/my-ads" as any)}>
          <Text style={styles.primaryBtnText}>
            {t("myAds.edit.backToMyAds", { defaultValue: "Back to My Ads" } as any)}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" animated translucent={Platform.OS === "android"} backgroundColor="transparent" />

      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.headerRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={goBack} activeOpacity={0.8} style={styles.backBtn}>
            <Feather name="arrow-left" size={16} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, dirText]}>
              {t("myAds.edit.headerTitle", { defaultValue: "Edit Ad" } as any)}
            </Text>
            <Text style={[styles.headerSub, dirText]} numberOfLines={2}>
              {t("myAds.edit.headerSubtitle", { defaultValue: "Update your info (no payment)." } as any)}
            </Text>
          </View>

          <TouchableOpacity onPress={fetchAd} activeOpacity={0.8} style={[styles.iconBtn, loading && { opacity: 0.6 }]} disabled={loading}>
            <Feather name="refresh-cw" size={18} color="#333333" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {loading ? (
        <View style={{ padding: 16 }}>
          <View style={styles.card}>
            <ActivityIndicator />
            <Text style={[styles.miniValue, dirText, { marginTop: 10 }]}>
              {t("common.loading", { defaultValue: "Loading..." } as any)}
            </Text>
          </View>
        </View>
      ) : !app ? (
        <View style={{ padding: 16 }}>
          <View style={styles.card}>
            <Text style={[styles.value, dirText]}>
              {t("myAds.edit.notFoundOrNoPermission", { defaultValue: "Not found or no permission." } as any)}
            </Text>
            <TouchableOpacity style={[styles.primaryBtn, { marginTop: 12 }]} onPress={() => router.replace("/my-ads" as any)} activeOpacity={0.9}>
              <Text style={styles.primaryBtnText}>
                {t("myAds.edit.backToMyAds", { defaultValue: "Back to My Ads" } as any)}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 0 }}
            keyboardShouldPersistTaps="handled"
          >

            {/* ── Basic info ── */}
            <View style={styles.card}>
              <Text style={[styles.sectionTitle, dirText]}>
                {t("myAds.edit.sections.basic", { defaultValue: "Basic" } as any)}
              </Text>

              {/* Profession (read-only) */}
              <Text style={[styles.label, dirText]}>
                {t("myAds.details.fields.jobTitleLabel", { defaultValue: "Job Title" } as any)}
              </Text>
              <View style={[styles.readonlyBox, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                <Feather name="briefcase" size={16} color="#6B7280" />
                <Text style={[styles.readonlyText, dirText]}>
                  {app.profession?.name_key ? t(app.profession.name_key) : "-"}
                </Text>
              </View>

              <View style={{ height: 12 }} />

              {/* Ad title */}
              <Text style={[styles.label, dirText]}>
                {t("myAds.details.fields.adTitleLabel", { defaultValue: "Ad Title" } as any)}
              </Text>
              <TextInput
                value={adTitle}
                onChangeText={setAdTitle}
                style={[styles.input, dirText]}
                placeholder={t("myAds.edit.placeholders.adTitle", { defaultValue: "Optional" } as any)}
                placeholderTextColor="#9CA3AF"
              />
            </View>

            {/* ── Personal ── */}
            <View style={styles.card}>
              <Text style={[styles.sectionTitle, dirText]}>
                {t("jobs.application.sections.personal", { defaultValue: "Personal" } as any)}
              </Text>

              <Text style={[styles.label, dirText]}>{t("jobs.application.fields.fullName")}</Text>
              <TextInput value={fullName} onChangeText={setFullName} style={[styles.input, dirText]} placeholder={t("jobs.application.fields.fullName", { defaultValue: "Full name" } as any)} placeholderTextColor="#9CA3AF" />

              <Text style={[styles.label, dirText]}>{t("jobs.application.fields.phone")}</Text>
              <TextInput value={phone} onChangeText={setPhone} style={[styles.input, dirText]} placeholder={t("jobs.application.fields.phone", { defaultValue: "Phone" } as any)} placeholderTextColor="#9CA3AF" keyboardType="phone-pad" />

              <Text style={[styles.label, dirText]}>{t("jobs.application.fields.email")}</Text>
              <TextInput value={email} onChangeText={setEmail} style={[styles.input, dirText]} placeholder={t("jobs.application.fields.email", { defaultValue: "Email (optional)" } as any)} placeholderTextColor="#9CA3AF" keyboardType="email-address" autoCapitalize="none" />

              <View style={[styles.row2, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, dirText]}>{t("jobs.application.fields.age")}</Text>
                  <TextInput value={age} onChangeText={setAge} style={[styles.input, dirText]} placeholder="18" placeholderTextColor="#9CA3AF" keyboardType="number-pad" />
                </View>
                <View style={{ width: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, dirText]}>
                    {t("jobs.application.fields.nationality", { defaultValue: "Nationality" } as any)}
                  </Text>
                  <View style={[styles.nationalityCombo, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                    <TextInput
                      value={nationalityText}
                      onChangeText={(txt) => {
                        setNationalityText(txt);
                        if (nationalityCode) {
                          const translated = countryName(nationalityCode);
                          if (txt !== translated) setNationalityCode("");
                        }
                      }}
                      style={[styles.input, dirText, { flex: 1 }]}
                      placeholder={t("jobs.application.fields.nationalityPlaceholder", { defaultValue: "اختر أو اكتب" } as any)}
                      placeholderTextColor="#9CA3AF"
                    />
                    <TouchableOpacity onPress={() => setNationalityModalVisible(true)} style={styles.nationalityListBtn} activeOpacity={0.8}>
                      <Feather name="chevron-down" size={18} color={ORANGE} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <Text style={[styles.label, dirText]}>{t("jobs.application.fields.yearsExp")}</Text>
              <TextInput value={yearsExp} onChangeText={setYearsExp} style={[styles.input, dirText]} placeholder="0" placeholderTextColor="#9CA3AF" keyboardType="number-pad" />
            </View>

            {/* ── Bio ── */}
            <View style={styles.card}>
              <Text style={[styles.sectionTitle, dirText]}>
                {t("jobs.application.sections.experience", { defaultValue: "Experience" } as any)}
              </Text>
              <Text style={[styles.label, dirText]}>
                {t("jobs.application.fields.bio", { defaultValue: "Bio" } as any)}
              </Text>
              <TextInput value={bio} onChangeText={setBio} style={[styles.textarea, dirText]} placeholder={t("myAds.edit.placeholders.bio", { defaultValue: "Write a short bio..." } as any)} placeholderTextColor="#9CA3AF" multiline />
            </View>

            {/* ══════════════ Attachments ══════════════ */}
            <View style={styles.card}>
              <Text style={[styles.sectionTitle, dirText]}>
                {t("jobs.application.sections.attachments", { defaultValue: "المرفقات" } as any)}
              </Text>

              {/* ─── Photo ─── */}
              <Text style={[styles.label, dirText]}>
                {t("jobs.application.attachments.avatarLabel", { defaultValue: "الصورة الشخصية" } as any)}
              </Text>

              {newAvatar ? (
                <View style={[styles.attachRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                  <Image source={{ uri: newAvatar.uri }} style={styles.avatarPreview} />
                  <Text style={[styles.attachName, dirText, { flex: 1 }]} numberOfLines={1}>{newAvatar.name}</Text>
                  <TouchableOpacity onPress={() => setNewAvatar(null)} hitSlop={8}>
                    <Feather name="x-circle" size={20} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ) : existingByKind.photo ? (
                <View style={[styles.attachRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                  <Image source={{ uri: getPublicUrl(existingByKind.photo.storage_bucket, existingByKind.photo.storage_path) }} style={styles.avatarPreview} />
                  <Text style={[styles.attachName, dirText, { flex: 1 }]} numberOfLines={1}>{existingByKind.photo.original_name || "photo"}</Text>
                  <TouchableOpacity onPress={() => removeExisting(existingByKind.photo!.id)} hitSlop={8}>
                    <Feather name="x-circle" size={20} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ) : null}

              <TouchableOpacity style={[styles.pickBtn, { flexDirection: isRTL ? "row-reverse" : "row" }]} onPress={pickAvatar}>
                <Feather name="camera" size={16} color={ORANGE} />
                <Text style={styles.pickBtnText}>
                  {(newAvatar || existingByKind.photo)
                    ? t("jobs.application.attachments.changeAvatar", { defaultValue: "تغيير الصورة" } as any)
                    : t("jobs.application.attachments.chooseAvatar", { defaultValue: "اختيار صورة" } as any)}
                </Text>
              </TouchableOpacity>

              {/* ─── CV ─── */}
              <Text style={[styles.label, dirText, { marginTop: 16 }]}>
                {t("jobs.application.attachments.cvLabel", { defaultValue: "السيرة الذاتية (PDF/Word)" } as any)}
              </Text>

              {newCV ? (
                <View style={[styles.attachRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                  <Feather name="file-text" size={20} color={ORANGE} />
                  <Text style={[styles.attachName, dirText, { flex: 1 }]} numberOfLines={1}>{newCV.name}</Text>
                  <TouchableOpacity onPress={() => setNewCV(null)} hitSlop={8}>
                    <Feather name="x-circle" size={20} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ) : existingByKind.cv ? (
                <View style={[styles.attachRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                  <Feather name="file-text" size={20} color={ORANGE} />
                  <Text style={[styles.attachName, dirText, { flex: 1 }]} numberOfLines={1}>{existingByKind.cv.original_name || "cv"}</Text>
                  <TouchableOpacity onPress={() => removeExisting(existingByKind.cv!.id)} hitSlop={8}>
                    <Feather name="x-circle" size={20} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ) : null}

              <TouchableOpacity style={[styles.pickBtn, { flexDirection: isRTL ? "row-reverse" : "row" }]} onPress={pickCV}>
                <Feather name="paperclip" size={16} color={ORANGE} />
                <Text style={styles.pickBtnText}>
                  {(newCV || existingByKind.cv)
                    ? t("jobs.application.attachments.changeCV", { defaultValue: "تغيير السيرة الذاتية" } as any)
                    : t("jobs.application.attachments.attachCV", { defaultValue: "إرفاق السيرة الذاتية" } as any)}
                </Text>
              </TouchableOpacity>

              {/* ─── Certificates ─── */}
              <Text style={[styles.label, dirText, { marginTop: 16 }]}>
                {t("jobs.application.attachments.certsLabel", { defaultValue: "الشهادات" } as any)}
              </Text>

              {/* existing certs */}
              {existingByKind.certs.map((c) => (
                <View key={c.id} style={[styles.attachRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                  <Feather name="award" size={18} color={ORANGE} />
                  <Text style={[styles.attachName, dirText, { flex: 1 }]} numberOfLines={1}>{c.original_name || "certificate"}</Text>
                  <TouchableOpacity onPress={() => removeExisting(c.id)} hitSlop={8}>
                    <Feather name="x-circle" size={20} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ))}

              {/* new certs */}
              {newCerts.map((c, i) => (
                <View key={`new-cert-${i}`} style={[styles.attachRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                  <Feather name="award" size={18} color="#22c55e" />
                  <Text style={[styles.attachName, dirText, { flex: 1 }]} numberOfLines={1}>{c.name}</Text>
                  <TouchableOpacity onPress={() => setNewCerts((prev) => prev.filter((_, j) => j !== i))} hitSlop={8}>
                    <Feather name="x-circle" size={20} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ))}

              <TouchableOpacity style={[styles.pickBtn, { flexDirection: isRTL ? "row-reverse" : "row" }]} onPress={pickCerts}>
                <Feather name="plus" size={16} color={ORANGE} />
                <Text style={styles.pickBtnText}>
                  {t("jobs.application.attachments.addCerts", { defaultValue: "إضافة شهادات" } as any)}
                </Text>
              </TouchableOpacity>
            </View>

            {/* ── Actions ── */}
            <View style={{ gap: 10 }}>
              <TouchableOpacity
                style={[styles.primaryBtn, saving && { opacity: 0.8 }]}
                activeOpacity={0.9}
                onPress={onSave}
                disabled={saving}
              >
                {saving ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <ActivityIndicator color="#fff" size="small" />
                    <Text style={styles.primaryBtnText}>
                      {t("myAds.details.actions.saving", { defaultValue: "جارٍ الحفظ..." } as any)}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {t("myAds.edit.actions.save", { defaultValue: "حفظ" } as any)}
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.secondaryBtn} activeOpacity={0.9} onPress={goBack}>
                <Text style={styles.secondaryBtnText}>
                  {t("myAds.edit.actions.cancel", { defaultValue: "إلغاء" } as any)}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      )}

      {/* ✅ Nationality picker modal */}
      <Modal visible={nationalityModalVisible} transparent animationType="fade" onRequestClose={() => setNationalityModalVisible(false)}>
        <View style={styles.natModalOverlay}>
          <View style={styles.natModalCard}>
            <Text style={styles.natModalTitle}>
              {t("jobs.application.modals.selectNationality", { defaultValue: "اختر الجنسية" } as any)}
            </Text>

            <TextInput
              value={nationalitySearch}
              onChangeText={setNationalitySearch}
              placeholder={t("jobs.application.modals.nationalitySearch", { defaultValue: "بحث..." } as any)}
              placeholderTextColor="#9ca3af"
              style={[styles.natModalSearch, dirText]}
            />

            <FlatList
              data={filteredNationalities}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.natRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                  onPress={() => chooseNationality(item.code)}
                >
                  <Text style={[styles.natRowText, dirText, { flex: 1 }]}>{isRTL ? item.name_ar : item.name_en}</Text>
                  {nationalityCode === item.code && <Feather name="check" size={18} color={ORANGE} />}
                </TouchableOpacity>
              )}
              ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: "#E5E7EB", opacity: 0.4 }} />}
              ListEmptyComponent={
                <View style={{ padding: 24, alignItems: "center" }}>
                  <Feather name="search" size={24} color="#9CA3AF" style={{ marginBottom: 8 }} />
                  <Text style={[styles.natRowText, dirText, { textAlign: "center", color: "#6B7280" }]}>
                    {isRTL ? "لا توجد نتائج" : "No data found"}
                  </Text>
                </View>
              }
            />

            <TouchableOpacity style={styles.natCloseBtn} onPress={() => setNationalityModalVisible(false)}>
              <Text style={styles.natCloseBtnText}>
                {t("common.actions.close", { defaultValue: "إغلاق" } as any)}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ✅ Image checking overlay */}
      <Modal visible={isCheckingImage} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <ActivityIndicator size="large" color={ORANGE} />
            <Text style={{ marginTop: 10, fontWeight: "800", color: "#0f172a", textAlign: "center" }}>
              {checkingLabel || t("jobs.application.alerts.checkingImage", { defaultValue: "جار فحص الصورة…" } as any)}
            </Text>
            <Text style={{ marginTop: 6, color: "#64748b", textAlign: "center", fontSize: 12.5 }}>
              {t("jobs.application.alerts.checkingImageSub", { defaultValue: "يتم التحقق تلقائياً من المحتوى قبل قبول الصورة" } as any)}
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ========================= STYLES ========================= */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F7F7" },

  headerContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    paddingBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  headerRow: { paddingHorizontal: 16, paddingTop: 10, alignItems: "center", gap: 10 },
  backBtn: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: "#F5F5F5",
    alignItems: "center", justifyContent: "center",
  },
  iconBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: "#F5F5F5",
    alignItems: "center", justifyContent: "center",
  },
  headerTitle: { fontSize: 20, fontFamily: "Cairo-Bold", color: "#111111" },
  headerSub: { marginTop: 2, fontSize: 12, fontFamily: "Cairo-Regular", color: "#6F747A" },

  card: {
    backgroundColor: "#fff", borderRadius: 18, padding: 14,
    borderWidth: 1, borderColor: "rgba(245,124,0,0.18)",
    elevation: 3, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 14, fontWeight: "900", color: "#111827", marginBottom: 10 },
  label: { fontSize: 12, fontWeight: "900", color: "#6B7280", marginTop: 10 },
  input: {
    marginTop: 6, backgroundColor: "#fff",
    borderWidth: 1, borderColor: "rgba(17,24,39,0.10)", borderRadius: 14,
    paddingHorizontal: 12, paddingVertical: Platform.OS === "ios" ? 12 : 10,
    fontSize: 14, fontWeight: "800", color: "#111827",
  },
  textarea: {
    marginTop: 6, backgroundColor: "#fff",
    borderWidth: 1, borderColor: "rgba(17,24,39,0.10)", borderRadius: 14,
    paddingHorizontal: 12, paddingVertical: 12, minHeight: 120,
    fontSize: 14, fontWeight: "800", color: "#111827", textAlignVertical: "top",
  },
  row2: { alignItems: "flex-start", marginTop: 4 },

  readonlyBox: {
    marginTop: 6, gap: 10, alignItems: "center",
    backgroundColor: "rgba(17,24,39,0.04)",
    borderWidth: 1, borderColor: "rgba(17,24,39,0.10)", borderRadius: 14,
    paddingHorizontal: 12, paddingVertical: 12,
  },
  readonlyText: { fontSize: 13, fontWeight: "900", color: "#111827", flex: 1 },

  value: { marginTop: 6, fontSize: 15, fontWeight: "900", color: "#111827" },
  miniValue: { marginTop: 4, fontSize: 12, fontWeight: "900", color: "#111827" },

  // ── Attachment styles ──
  attachRow: {
    alignItems: "center", gap: 10, marginTop: 8,
    backgroundColor: "rgba(245,124,0,0.06)", borderRadius: 12, padding: 10,
    borderWidth: 1, borderColor: "rgba(245,124,0,0.15)",
  },
  attachName: { fontSize: 12, fontWeight: "700", color: "#374151" },
  avatarPreview: {
    width: 48, height: 48, borderRadius: 10,
    borderWidth: 1, borderColor: "#ffcc80",
  },
  pickBtn: {
    alignItems: "center", gap: 8, marginTop: 8,
    paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12,
    borderWidth: 1, borderColor: "rgba(245,124,0,0.35)",
    backgroundColor: "rgba(245,124,0,0.08)", alignSelf: "flex-start",
  },
  pickBtnText: { fontSize: 13, fontWeight: "800", color: ORANGE },

  // ── Nationality combo ──
  nationalityCombo: {
    marginTop: 6, backgroundColor: "#fff", borderRadius: 14,
    borderWidth: 1, borderColor: "rgba(17,24,39,0.10)",
    height: Platform.OS === "ios" ? 46 : 44,
    alignItems: "center", overflow: "hidden",
  },
  nationalityListBtn: {
    width: 40, height: "100%",
    alignItems: "center", justifyContent: "center",
    backgroundColor: "rgba(245,124,0,0.08)",
    borderLeftWidth: 1, borderLeftColor: "rgba(245,124,0,0.25)",
  },

  // ── Nationality modal (matches jobs/[id].tsx) ──
  natModalOverlay: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center", paddingHorizontal: 24,
  },
  natModalCard: {
    backgroundColor: "#fff", borderRadius: 16, padding: 14,
    maxHeight: "75%",
    borderWidth: 1.4, borderColor: "#ffcc80",
  },
  natModalTitle: {
    fontSize: 17, fontWeight: "800", color: ORANGE,
    textAlign: "center", marginBottom: 8,
  },
  natModalSearch: {
    borderWidth: 1.2, borderColor: ORANGE, borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 6, marginBottom: 8,
    fontSize: 13, color: "#111827",
  },
  natRow: {
    alignItems: "center", gap: 10,
    paddingVertical: 8, paddingHorizontal: 4,
  },
  natRowText: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
  natCloseBtn: {
    marginTop: 10, backgroundColor: ORANGE,
    paddingVertical: 10, borderRadius: 10, alignItems: "center",
  },
  natCloseBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },

  // ── Buttons ──
  primaryBtn: { backgroundColor: ORANGE, paddingVertical: 12, borderRadius: 14, alignItems: "center" },
  primaryBtnText: { color: "#fff", fontSize: 14, fontWeight: "900" },
  secondaryBtn: {
    backgroundColor: "rgba(245,124,0,0.10)",
    borderWidth: 1, borderColor: "rgba(245,124,0,0.35)",
    paddingVertical: 12, borderRadius: 14, alignItems: "center",
  },
  secondaryBtnText: { color: ORANGE, fontSize: 14, fontWeight: "900" },

  notFoundTitle: { fontSize: 18, fontWeight: "900", color: "#111827", marginBottom: 6 },
  notFoundMsg: { fontSize: 13, fontWeight: "700", color: "#6B7280", marginBottom: 16 },

  // ── Modal ──
  modalOverlay: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center", alignItems: "center", padding: 24,
  },
  modalCard: {
    backgroundColor: "#fff", borderRadius: 20, padding: 24,
    width: "100%", maxWidth: 340, alignItems: "center",
    elevation: 8, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
  },
});

export {};