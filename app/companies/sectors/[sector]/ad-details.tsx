// app/companies/sectors/[sector]/ad-details.tsx

import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  Platform,
  ScrollView,
  Dimensions,
  StatusBar,
  TouchableOpacity,
  Linking,
  Alert,
  ActivityIndicator,
  Modal,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

import { useI18n } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { openApplicationWhatsApp, fetchEmployerCompanyName } from "@/src/utils/whatsapp";

const { width } = Dimensions.get("window");
const IMG_H = 260;
const ORANGE = "#f57c00";

const WHATSAPP_ICON_URL = "https://img.icons8.com/color/96/whatsapp--v1.png";

// ✅ نخزن مجلد التحميل (Android) مرة واحدة
const DOWNLOAD_DIR_KEY = "@download_dir_uri_v1";

// ✅ PDF renderer (اختياري). إذا ما كان مركّب ما بيخرب شيء وبيعمل fallback لـ WebView
let PdfViewer: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  PdfViewer = require("react-native-pdf").default;
} catch {}

/* ===================== View Logging (Non-blocking) ===================== */
// مرّة واحدة / 24 ساعة لكل مستخدم/جهاز
const VIEW_TTL_MS = 1000 * 60 * 60 * 24;
const viewedKey = (uid: string, appId: string) => `@viewed_details:${uid}:${appId}`;

// نمنع تكرار النداء داخل نفس الجلسة/الرندر
function useOncePerId() {
  const seen = useRef(new Set<string>());
  return useCallback((id: string, fn: () => void) => {
    if (!id) return;
    if (seen.current.has(id)) return;
    seen.current.add(id);
    fn();
  }, []);
}

async function bumpViewOnceNonBlocking(applicationId: string) {
  try {
    const { data } = await supabase.auth.getSession();
    const session = data.session;

    // ✅ إذا ما في تسجيل دخول (anon) ما منعدّ view (لأن جدول views بدو viewer_user_id حقيقي)
    const uid = session?.user?.id;
    if (!uid) return;

    // TTL محلي (مرة/24 ساعة)
    try {
      const raw = await AsyncStorage.getItem(viewedKey(uid, applicationId));
      if (raw) {
        const parsed = JSON.parse(raw) as { exp: number };
        if (parsed?.exp && Date.now() < parsed.exp) return;
      }
    } catch {}

    // ✅ بدل rpc: ننادي Edge Function
    const { error } = await supabase.functions.invoke("track_application_view", {
      body: {
        application_id: applicationId,
        viewer_role: "company", // اختياري
        // viewer_company_id: "...", // اختياري إذا عندك companyId جاهز
      },
    });

    if (error) {
      console.log("[views] function error:", error);
      return;
    }

    try {
      await AsyncStorage.setItem(
        viewedKey(uid, applicationId),
        JSON.stringify({ exp: Date.now() + VIEW_TTL_MS })
      );
    } catch {}
  } catch (e) {
    console.log("[views] bump error:", e);
  }
}

/* ===================== Helpers ===================== */

function openUrl(url?: string) {
  if (!url) return;
  Linking.openURL(url).catch(() => {});
}

function openPhone(phone?: string) {
  if (!phone) return;
  const cleaned = phone.replace(/\s+/g, "");
  Linking.openURL(`tel:${cleaned}`).catch(() => {});
}

function openWhatsApp(phone?: string) {
  if (!phone) return;
  const digits = phone.replace(/[^\d+]/g, "");
  const normalized = digits.startsWith("+") ? digits : `+965${digits}`;
  Linking.openURL(`https://wa.me/${normalized.replace("+", "")}`).catch(() => {});
}

function getSafeFileName(name: string | undefined | null, fallback: string) {
  if (!name) return fallback;
  const cleaned = name.trim().replace(/[^\w.\-]+/g, "_");
  return cleaned || fallback;
}

function guessMimeType(fileName: string, fallback?: string | null) {
  if (fallback) return fallback;
  const lower = (fileName || "").toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".doc")) return "application/msword";
  if (lower.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return "application/octet-stream";
}

async function ensureAndroidDownloadDirectory(): Promise<string | null> {
  try {
    const saved = await AsyncStorage.getItem(DOWNLOAD_DIR_KEY);
    if (saved) return saved;

    const SAF = (FileSystem as any).StorageAccessFramework;
    if (!SAF) return null;

    const perm = await SAF.requestDirectoryPermissionsAsync();
    if (!perm?.granted || !perm?.directoryUri) return null;

    await AsyncStorage.setItem(DOWNLOAD_DIR_KEY, perm.directoryUri);
    return perm.directoryUri;
  } catch {
    return null;
  }
}

// ✅ reset saved directory (لو الـ URI القديم صار invalid)
async function resetAndroidDownloadDirectory() {
  try {
    await AsyncStorage.removeItem(DOWNLOAD_DIR_KEY);
  } catch {}
}

async function saveToAndroidDirectory(params: { localUri: string; fileName: string; mimeType: string }) {
  const SAF = (FileSystem as any).StorageAccessFramework;
  if (!SAF) throw new Error("StorageAccessFramework not available");

  const dirUri = await ensureAndroidDownloadDirectory();
  if (!dirUri) throw new Error("No directory selected");

  const base64 = await FileSystem.readAsStringAsync(params.localUri, { encoding: "base64" as any });

  const destUri = await SAF.createFileAsync(dirUri, params.fileName, params.mimeType);
  await SAF.writeAsStringAsync(destUri, base64, { encoding: "base64" as any });

  return destUri;
}

async function downloadAndSaveToDevice(opts: {
  url: string;
  fileName: string;
  mimeType?: string | null;
  successTitle: string;
  successMessage: string;
  errorTitle: string;
  errorMessage: string;
}) {
  const safeName = getSafeFileName(opts.fileName, "file.pdf");
  const mimeType = guessMimeType(safeName, opts.mimeType);

  // ✅ Web: افتح الرابط بالمتصفح
  if ((Platform.OS as any) === "web") {
    openUrl(opts.url);
    Alert.alert(opts.successTitle, "تم فتح الملف في المتصفح. للتنزيل استخدم Download من المتصفح.");
    return;
  }

  // ✅ FIX TS: استخدم any لأن types عندك ما فيها cacheDirectory/documentDirectory
  const baseDir = (FileSystem as any).cacheDirectory || (FileSystem as any).documentDirectory || "";
  if (!baseDir) throw new Error("No storage directory");

  const localUri = `${baseDir}dl_${Date.now()}_${safeName}`;
  const downloadRes = await FileSystem.downloadAsync(opts.url, localUri);

  if (Platform.OS === "android") {
    try {
      await saveToAndroidDirectory({ localUri: downloadRes.uri, fileName: safeName, mimeType });
      Alert.alert(opts.successTitle, opts.successMessage);
      return;
    } catch (e: any) {
      console.log("[download][android] save error:", e?.message ?? e);

      // retry: امسح المفتاح واطلب اختيار مجلد من جديد
      await resetAndroidDownloadDirectory();

      await saveToAndroidDirectory({ localUri: downloadRes.uri, fileName: safeName, mimeType });
      Alert.alert(opts.successTitle, opts.successMessage);
      return;
    }
  }

  if ((Platform.OS as any) !== "web" && (await Sharing.isAvailableAsync())) {
    await Sharing.shareAsync(downloadRes.uri, { mimeType, dialogTitle: safeName });
    Alert.alert(opts.successTitle, opts.successMessage);
    return;
  }

  Alert.alert(opts.successTitle, opts.successMessage);
}

/* ===================== In-app preview helpers ===================== */

function buildDriveViewerUrl(url: string) {
  const encoded = encodeURIComponent(url);
  return `https://drive.google.com/viewerng/viewer?embedded=true&url=${encoded}`;
}

function buildDocsViewerUrl(url: string) {
  const encoded = encodeURIComponent(url);
  return `https://docs.google.com/gview?embedded=1&url=${encoded}`;
}

function isLikelyPdf(mimeType?: string | null, url?: string) {
  const mt = String(mimeType || "").toLowerCase();
  if (mt.includes("pdf")) return true;
  const u = String(url || "").toLowerCase();
  return u.includes(".pdf");
}

/* ===================== Types ===================== */

type ApplicationRow = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  age: string | null;
  nationality_code: string | null;
  experience_years: string | null;
  bio: string | null;
  applicant_user_id: string | null;  // ✅ needed for chat

  apply_case?: string | null;
  part_time_type?: string | null;
  ad_title?: string | null;

  job?: { title: string | null } | null;
  profession?: { name_key: string | null; name_ar?: string | null; name_en?: string | null } | null;
};

type AttachmentRow = {
  id: string;
  application_id: string;
  kind: any;
  storage_bucket: string;
  storage_path: string;
  original_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
};

type AttachmentVM = {
  id: string;
  kind: string;
  name: string;
  mimeType?: string;
  sizeBytes?: number;
  url?: string;
};

/* ===================== Part-time label helper ===================== */

function normalizePartTimeTypeLabel(v: string | null | undefined, isRTL: boolean) {
  const raw = (v || "").toString().trim();
  if (!raw) return isRTL ? "غير محدد" : "Unknown";

  const low = raw.toLowerCase();
  const isMorning = low.includes("morning") || low.includes("am") || low.includes("صباح");
  const isEvening = low.includes("evening") || low.includes("pm") || low.includes("مساء") || low.includes("مسائي");

  if (isMorning) return isRTL ? "صباحي" : "Morning";
  if (isEvening) return isRTL ? "مسائي" : "Evening";

  return raw;
}

/* ===================== Component ===================== */

export default function AdDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { t, dir } = useI18n();
  const isRTL = dir === "rtl";
  const { user } = useAuth();

  // ✅ Chat state
  const [chatLoading, setChatLoading] = useState(false);

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      } as const),
    [isRTL]
  );

  const dirRow = useMemo(() => ({ flexDirection: isRTL ? "row-reverse" : "row" } as const), [isRTL]);

  // ✅ Employer company name for WhatsApp pre-filled message
  const [employerCompanyName, setEmployerCompanyName] = useState<string>("Direct Jobs");

  useEffect(() => {
    fetchEmployerCompanyName(supabase).then((name) => {
      if (name) setEmployerCompanyName(name);
    });
  }, []);

  // ✅ FIX TS: أضف sector للنوع (حتى لو ما كان دايمًا موجود)
  const params = useLocalSearchParams<{ applicationId?: string; sector?: string }>();
  const applicationId = typeof params.applicationId === "string" ? params.applicationId : undefined;
  const sectorParam = typeof params.sector === "string" ? params.sector : undefined;

  const handleBack = useCallback(() => {
    try {
      // @ts-ignore
      if (typeof router.canGoBack === "function" && router.canGoBack()) {
        router.back();
        return;
      }
    } catch {}

    // fallback إذا ما في back
    if (sectorParam) router.replace(`/companies/sectors/${sectorParam}` as any);
    else router.replace("/companies/sectors/construction" as any);
  }, [router, sectorParam]);

  // ✅ view (مرة/24h)
  const oncePerId = useOncePerId();
  useEffect(() => {
    if (!applicationId) return;
    oncePerId(applicationId, () => {
      setTimeout(() => bumpViewOnceNonBlocking(applicationId), 120);
    });
  }, [applicationId, oncePerId]);

  // ========= personal data =========
  const [appRow, setAppRow] = useState<ApplicationRow | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const fetchPersonalData = useCallback(async () => {
    if (!applicationId) {
      setAppRow(null);
      return;
    }

    try {
      setProfileLoading(true);

      const { data, error } = await supabase
        .from("app_applications")
        .select(
          `
          id,
          full_name,
          phone,
          email,
          age,
          nationality_code,
          experience_years,
          bio,
          applicant_user_id,
          apply_case,
          part_time_type,
          ad_title,
          job:app_jobs(title),
          profession:app_professions!app_applications_profession_id_fkey(name_key, name_ar, name_en)
        `
        )
        .eq("id", applicationId)
        .single();

      if (error) throw error;
      setAppRow(data as any);
    } catch (e) {
      console.log("fetchPersonalData error:", e);
      setAppRow(null);
    } finally {
      setProfileLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    fetchPersonalData();
  }, [fetchPersonalData]);

  // ✅ Resolve job title for WhatsApp message
  const resolvedJobTitle = useMemo(() => {
    if (!appRow) return "Job Position";
    return (
      appRow.job?.title ||
      appRow.ad_title ||
      (isRTL ? appRow.profession?.name_ar : appRow.profession?.name_en) ||
      appRow.profession?.name_key ||
      appRow.apply_case ||
      "Job Position"
    );
  }, [appRow, isRTL]);

  // ========= Avatar from Storage =========
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarLoading, setAvatarLoading] = useState(false);

  const fetchAvatar = useCallback(async () => {
    if (!applicationId) {
      setAvatarUrl(null);
      return;
    }

    try {
      setAvatarLoading(true);

      const { data, error } = await supabase
        .from("app_application_attachments")
        .select("storage_bucket, storage_path, mime_type, kind, created_at")
        .eq("application_id", applicationId)
        .order("created_at", { ascending: false })
        .limit(25);

      if (error) throw error;

      const rows = Array.isArray(data) ? (data as any[]) : [];
      const pick = rows.find((r) => {
        const kind = String(r?.kind ?? "").toLowerCase();
        const path = String(r?.storage_path ?? "").toLowerCase();
        const mime = String(r?.mime_type ?? "").toLowerCase();
        return kind.includes("photo") || kind.includes("avatar") || path.includes("/photo/") || mime.startsWith("image/");
      });

      if (!pick?.storage_bucket || !pick?.storage_path) {
        setAvatarUrl(null);
        return;
      }

      const { data: signed, error: signErr } = await supabase.storage
        .from(pick.storage_bucket)
        .createSignedUrl(pick.storage_path, 60 * 60);

      if (signErr) throw signErr;

      setAvatarUrl(signed?.signedUrl ?? null);
    } catch (e) {
      console.log("fetchAvatar error:", e);
      setAvatarUrl(null);
    } finally {
      setAvatarLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    fetchAvatar();
  }, [fetchAvatar]);

  const personName = appRow?.full_name?.trim() || t("adDetails.fallbackName");
  const phoneNumber = appRow?.phone?.trim() || "";
  const emailAddr = appRow?.email?.trim() || "";

  const age = appRow?.age?.trim() || t("adDetails.defaultAge");
  const nationalityRaw = appRow?.nationality_code?.trim() || "";
  const [nationalityLabel, setNationalityLabel] = useState("");

  useEffect(() => {
    if (!nationalityRaw) {
      setNationalityLabel(t("adDetails.defaultNationality"));
      return;
    }
    // إذا الكود ISO (حرفين)، نجلب الاسم من DB
    if (/^[A-Z]{2}$/i.test(nationalityRaw)) {
      (async () => {
        try {
          const { data } = await supabase
            .from("app_countries")
            .select("name_ar, name_en")
            .eq("code", nationalityRaw.toUpperCase())
            .maybeSingle();
          if (data) {
            setNationalityLabel(isRTL ? data.name_ar : data.name_en);
          } else {
            setNationalityLabel(nationalityRaw);
          }
        } catch {
          setNationalityLabel(nationalityRaw);
        }
      })();
    } else {
      // المستخدم كتب الجنسية يدوي
      setNationalityLabel(nationalityRaw);
    }
  }, [nationalityRaw, isRTL, t]);

  const nationality = nationalityLabel || nationalityRaw || t("adDetails.defaultNationality");
  const yearsExp = appRow?.experience_years?.trim() || t("adDetails.defaultYearsExp");
  const shortCvText = appRow?.bio?.trim() || t("adDetails.defaultShortCv");

  const jobRole = appRow?.profession?.name_key ? t(appRow.profession.name_key) : t("adDetails.defaultJobRole");

  const applyCase = (appRow?.apply_case || "").toString().toLowerCase();
  const isExtra = applyCase.includes("extra") || applyCase.includes("part");
  const partTimeLabel = normalizePartTimeTypeLabel(appRow?.part_time_type, isRTL);

  // ========= Attachments =========
  const [attachments, setAttachments] = useState<AttachmentVM[]>([]);
  const [attLoading, setAttLoading] = useState(false);

  // ✅ معاينة داخل Modal (حتى السكروول يكون داخل الملف فقط)
  const [preview, setPreview] = useState<{
    url: string;
    mimeType?: string;
    isImage: boolean;
  } | null>(null);

  // ✅ حلول للـ "صفحة بيضا": نبدّل بين Drive Viewer و Docs Viewer + PDF native fallback
  const [webFallback, setWebFallback] = useState(false);
  const [forceWebForPdf, setForceWebForPdf] = useState(false);

  useEffect(() => {
    // كل ما تغيّر الملف، رجّع الوضع الافتراضي
    setWebFallback(false);
    setForceWebForPdf(false);
  }, [preview?.url]);

  const fetchAttachments = useCallback(async () => {
    if (!applicationId) {
      setAttachments([]);
      return;
    }

    try {
      setAttLoading(true);

      const { data, error } = await supabase
        .from("app_application_attachments")
        .select("id, application_id, kind, storage_bucket, storage_path, original_name, mime_type, size_bytes, created_at")
        .eq("application_id", applicationId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      const rows: AttachmentRow[] = Array.isArray(data) ? (data as any) : [];

      const vms: AttachmentVM[] = [];
      for (const r of rows) {
        const name = r.original_name || getSafeFileName(r.storage_path?.split("/").pop(), "file.pdf");

        let signedUrl: string | undefined;

        const { data: signed, error: signErr } = await supabase.storage
          .from(r.storage_bucket)
          .createSignedUrl(r.storage_path, 60 * 60);

        if (!signErr && signed?.signedUrl) signedUrl = signed.signedUrl;

        vms.push({
          id: r.id,
          kind: String(r.kind ?? ""),
          name,
          mimeType: r.mime_type || undefined,
          sizeBytes: r.size_bytes || undefined,
          url: signedUrl,
        });
      }

      setAttachments(vms);
    } catch (e) {
      console.log("fetchAttachments error:", e);
      setAttachments([]);
    } finally {
      setAttLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    fetchAttachments();
  }, [fetchAttachments]);

  const { cvAttachment, certificates } = useMemo(() => {
    const lower = (s: string) => (s || "").toLowerCase();

    const cv =
      attachments.find((a) => lower(a.kind).includes("cv") || lower(a.kind).includes("resume")) ||
      attachments.find((a) => lower(a.name).includes("cv") || lower(a.name).includes("resume")) ||
      null;

    const certs = attachments
      .filter((a) => a.id !== (cv?.id ?? ""))
      .map((a) => ({
        ...a,
        display: a.name || t("adDetails.certAttached"),
      }));

    return { cvAttachment: cv, certificates: certs as any[] };
  }, [attachments, t]);

  // ✅ عرض صور/مستندات في نص الصفحة بدون إظهار اسم الملف
  const midPreviewItems = useMemo(() => {
    return attachments.filter((a) => !!a.url);
  }, [attachments]);

  const handlePreview = (url?: string, mimeType?: string | null) => {
    if (!url) return;
    const mt = String(mimeType || "").toLowerCase();
    const isImage = mt.startsWith("image/");
    setPreview({ url, mimeType: mimeType || undefined, isImage });
  };

  const closePreview = () => setPreview(null);

  const avatarSource = avatarUrl;

  const previewIsPdf = useMemo(() => isLikelyPdf(preview?.mimeType, preview?.url), [preview?.mimeType, preview?.url]);

  const previewWebUrl = useMemo(() => {
    if (!preview?.url) return "";
    // الأساسي: Drive viewer (أوثق عادة)
    if (!webFallback) return buildDriveViewerUrl(preview.url);
    // fallback: Docs gview
    return buildDocsViewerUrl(preview.url);
  }, [preview?.url, webFallback]);

  // UserAgent يساعد أحياناً ضد صفحة بيضاء في بعض أجهزة أندرويد
  const WEB_UA =
    "Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";

  // ✅ Chat handler: find/create room and navigate to it
  const handleOpenChat = useCallback(async () => {
    if (!user?.id) {
      Alert.alert("", t("chat.loginRequired"));
      return;
    }

    const applicantUserId = (appRow as any)?.applicant_user_id;
    if (!applicantUserId) {
      Alert.alert("", t("chat.cannotStart"));
      return;
    }

    setChatLoading(true);
    try {
      // ── Path 1: Look up company via app_company_members (standard path) ──
      let companyId: string | null = null;

      const { data: memberRow, error: memberErr } = await supabase
        .from("app_company_members")
        .select("company_id")
        .eq("user_id", user.id)
        .limit(1)
        .maybeSingle();

      if (!memberErr && memberRow?.company_id) {
        companyId = memberRow.company_id;
      }

      // ── Path 2: Fallback – look up via app_companies.owner_user_id ──
      // Handles employers who registered before the auto-member trigger existed
      if (!companyId) {
        const { data: ownedCompany, error: ownedErr } = await supabase
          .from("app_companies")
          .select("id")
          .eq("owner_user_id", user.id)
          .limit(1)
          .maybeSingle();

        if (!ownedErr && ownedCompany?.id) {
          companyId = ownedCompany.id;

          // Opportunistically create the missing member row so future queries work
          await supabase
            .from("app_company_members")
            .upsert(
              { company_id: companyId, user_id: user.id, role: "owner" },
              { onConflict: "company_id,user_id", ignoreDuplicates: true }
            );
        }
      }

      if (!companyId) {
        Alert.alert("", t("chat.noCompany"));
        return;
      }

      // ── Upsert the chat room ──
      const { data: upserted, error: upsertErr } = await supabase
        .from("app_chat_rooms")
        .upsert(
          { company_id: companyId, applicant_user_id: applicantUserId },
          { onConflict: "company_id,applicant_user_id", ignoreDuplicates: false }
        )
        .select("id")
        .single();

      if (upsertErr || !upserted?.id) {
        throw new Error(upsertErr?.message || "upsert failed");
      }

      router.push(`/chats/${upserted.id}` as any);
    } catch (e: any) {
      console.warn("[ad-details] handleOpenChat error:", e?.message || e);
      Alert.alert("", t("chat.roomError"));
    } finally {
      setChatLoading(false);
    }
  }, [user, appRow, router, t]);

  return (
    <View style={styles.wrap}>
      <StatusBar barStyle="light-content" animated translucent={Platform.OS === "android"} backgroundColor="transparent" />

      {/* ✅ Modal للمعاينة: السكروول جوات الملف فقط */}
      <Modal visible={!!preview} animationType="slide" presentationStyle="fullScreen" onRequestClose={closePreview}>
        <View style={styles.modalWrap}>
          <View style={[styles.modalHeader, { paddingTop: (insets.top || 0) + 10 }, dirRow]}>
            <TouchableOpacity onPress={closePreview} activeOpacity={0.85} style={styles.modalCloseBtn}>
              <Feather name="x" size={20} color="#111827" />
            </TouchableOpacity>
            <Text style={[styles.modalTitle, dirText]} numberOfLines={1}>
              {t("adDetails.preview")}
            </Text>
            <View style={{ width: 40 }} />
          </View>

          {preview?.isImage ? (
            <View style={styles.modalBody}>
              <Image source={{ uri: preview.url }} style={styles.modalImage} resizeMode="contain" />
            </View>
          ) : (
            <View style={styles.modalBody}>
              {/* ✅ أهم تعديل: PDF على أندرويد غالباً يطلع صفحة بيضا داخل WebView
                  - إذا مكتبة react-native-pdf موجودة => نعرضه Native (بدون صفحة بيضاء)
                  - إذا ما موجودة أو صار خطأ => نعمل fallback لـ WebView viewer */}
              {previewIsPdf && PdfViewer && !forceWebForPdf ? (
                <PdfViewer
                  source={{ uri: preview?.url, cache: true }}
                  style={styles.modalPdf}
                  onError={(e: any) => {
                    console.log("[pdf] error -> fallback to web", e);
                    setForceWebForPdf(true);
                  }}
                  onLoadComplete={() => {}}
                />
              ) : (
                <WebView
                  source={{ uri: previewWebUrl }}
                  style={styles.modalWeb}
                  startInLoadingState
                  javaScriptEnabled
                  domStorageEnabled
                  setSupportMultipleWindows={false}
                  nestedScrollEnabled
                  bounces={false}
                  originWhitelist={["*"]}
                  mixedContentMode="always"
                  userAgent={WEB_UA}
                  onError={() => {
                    // جرّب viewer تاني بدل الصفحة البيضا
                    if (!webFallback) setWebFallback(true);
                  }}
                  onHttpError={() => {
                    if (!webFallback) setWebFallback(true);
                  }}
                  renderLoading={() => (
                    <View style={styles.modalLoading}>
                      <ActivityIndicator color={ORANGE} />
                    </View>
                  )}
                />
              )}
            </View>
          )}
        </View>
      </Modal>

      <View style={styles.headerWrapper}>
        {avatarSource ? (
          <Image source={{ uri: avatarSource }} style={styles.bigImage} resizeMode="cover" />
        ) : (
          <View style={[styles.bigImage, styles.avatarFallback]}>
            {avatarLoading || profileLoading ? <ActivityIndicator color="#fff" /> : <Feather name="user" size={44} color="#fff" />}
          </View>
        )}

        {/* ✅ زر الرجوع فوق الصورة */}
        <View
          style={[
            styles.backBtnWrap,
            {
              top: insets.top + 10,
              left: isRTL ? undefined : 14,
              right: isRTL ? 14 : undefined,
            },
          ]}
        >
          <TouchableOpacity onPress={handleBack} activeOpacity={0.85} style={styles.backBtn}>
            <Feather name="arrow-left" size={20} color="#fff" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
        </View>

        <View style={styles.orangeBar} />
      </View>

      <View style={styles.mainInfoCard}>
        <View style={[{ alignItems: "center", justifyContent: "space-between" }, dirRow]}>
          <Text style={[styles.personName, dirText]} numberOfLines={1}>
            {personName}
          </Text>
          {profileLoading ? <ActivityIndicator color={ORANGE} /> : null}
        </View>

        <View style={[styles.roleRow, dirRow]}>
          <Feather name="briefcase" size={16} color={ORANGE} />
          <Text style={[styles.roleText, dirText]} numberOfLines={2}>
            {jobRole}
          </Text>
        </View>

        {isExtra ? (
          <View style={[styles.roleRow, { marginTop: 6 }, dirRow]}>
            <Feather name="clock" size={16} color={ORANGE} />
            <Text style={[styles.roleText, dirText]} numberOfLines={1}>
              {isRTL ? `نوع الدوام: ${partTimeLabel}` : `Shift: ${partTimeLabel}`}
            </Text>
          </View>
        ) : null}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 0 }}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
      >
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeader, dirText]}>{t("adDetails.basicInfoTitle")}</Text>

          <View style={[styles.infoGrid, dirRow]}>
            <InfoItem label={t("adDetails.fullNameLabel")} value={personName} dirText={dirText} />
            <InfoItem label={t("adDetails.phoneLabel")} value={phoneNumber || "-"} dirText={dirText} />
            <InfoItem label={t("adDetails.emailLabel")} value={emailAddr || "-"} dirText={dirText} />
            <InfoItem label={t("adDetails.ageLabel")} value={age} dirText={dirText} />
            <InfoItem label={t("adDetails.nationalityLabel")} value={nationality} dirText={dirText} />
            <InfoItem label={t("adDetails.yearsExpLabel")} value={yearsExp} dirText={dirText} />
            <InfoItem label={t("adDetails.jobTitleLabel")} value={jobRole} dirText={dirText} />
            {isExtra ? <InfoItem label={isRTL ? "نوع الدوام" : "Shift type"} value={partTimeLabel} dirText={dirText} /> : null}
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeader, dirText]}>{t("adDetails.shortCvTitle")}</Text>
          <View style={styles.textGroup}>
            <Text
              style={[
                styles.descText,
                (shortCvText === t("adDetails.defaultShortCv") || shortCvText === "-" || !shortCvText) && styles.emptyValue,
                dirText
              ]}
            >
              {shortCvText}
            </Text>
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionHeader, dirText]}>{t("adDetails.attachmentsTitle")}</Text>

          {attLoading ? (
            <View style={{ paddingVertical: 10 }}>
              <ActivityIndicator color={ORANGE} />
            </View>
          ) : null}

          {/* ✅ شريط صور/مستندات بمنتصف الصفحة (بدون اسم الملف) */}
          {midPreviewItems.length > 0 ? (
            <View style={styles.midPreviewWrap}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.midPreviewRow, dirRow]}>
                {midPreviewItems.map((a) => {
                  const isImg = String(a.mimeType || "").toLowerCase().startsWith("image/");
                  return (
                    <TouchableOpacity
                      key={a.id}
                      activeOpacity={0.9}
                      onPress={() => handlePreview(a.url, a.mimeType)}
                      style={isImg ? styles.midPreviewTile : styles.midDocTile}
                    >
                      {isImg ? (
                        <Image source={{ uri: a.url }} style={styles.midPreviewImage} resizeMode="cover" />
                      ) : (
                        <View style={styles.midDocInner}>
                          <Feather name="file-text" size={30} color={ORANGE} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <View style={styles.attachCard}>
            <View style={[styles.attachHeaderRow, dirRow]}>
              <View style={[styles.attachHeaderLeft, dirRow]}>
                <View style={styles.attachIconWrap}>
                  <Feather name="file-text" size={18} color={ORANGE} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.attachTitle, dirText]}>{t("adDetails.cvTitle")}</Text>

                  {/* ✅ اخفاء اسم الملف */}
                  <Text style={[styles.attachFileName, dirText, cvAttachment ? styles.hiddenFileName : null]} numberOfLines={1}>
                    {cvAttachment?.name ?? t("adDetails.noAttachments")}
                  </Text>

                  {!cvAttachment ? <Text style={[styles.noAttText, dirText]}>{t("adDetails.noAttachments")}</Text> : null}
                </View>
              </View>

              {cvAttachment?.url ? (
                <View style={[styles.attachActions, dirRow]}>
                  {/* ✅ فقط زر عرض (بدون تنزيل) */}
                  <TouchableOpacity
                    style={[styles.actionMiniBtn, styles.previewBtn]}
                    onPress={() => handlePreview(cvAttachment.url, cvAttachment.mimeType)}
                    activeOpacity={0.85}
                  >
                    <Feather name="eye" size={16} color={ORANGE} />
                    <Text style={[styles.actionMiniText, { color: ORANGE }]}>{t("adDetails.preview")}</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>

            {cvAttachment?.url && cvAttachment.mimeType?.startsWith("image/") ? (
              <TouchableOpacity activeOpacity={0.9} onPress={() => handlePreview(cvAttachment.url, cvAttachment.mimeType)} style={styles.previewBox}>
                <Image source={{ uri: cvAttachment.url }} style={styles.previewImage} resizeMode="cover" />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={{ marginTop: 14 }}>
            <Text style={[styles.certHeader, dirText]}>{t("adDetails.certificatesTitle")}</Text>

            {certificates.length === 0 ? (
              <Text style={[styles.noAttText, dirText]}>{t("adDetails.noAttachments")}</Text>
            ) : (
              certificates.map((c: any, idx: number) => (
                <View key={c.id} style={styles.certRow}>
                  <View style={[styles.certMainTap, dirRow]}>
                    <View style={styles.certIconWrap}>
                      <Feather name="award" size={16} color={ORANGE} />
                    </View>

                    <View style={{ flex: 1 }}>
                      {/* ✅ اخفاء اسم الملف */}
                      <Text style={[styles.certText, dirText, styles.hiddenFileName]} numberOfLines={1}>
                        {c.display || c.name || `${t("adDetails.certAttached")} ${idx + 1}`}
                      </Text>

                      {!!c.sizeBytes ? <Text style={[styles.certMeta, dirText]}>{Math.ceil(c.sizeBytes / 1024)} KB</Text> : null}
                    </View>

                    {c.url ? (
                      <View style={[styles.attachActions, dirRow]}>
                        {/* ✅ فقط زر عرض (بدون تنزيل) */}
                        <TouchableOpacity style={[styles.actionMiniBtn, styles.previewBtn]} onPress={() => handlePreview(c.url, c.mimeType)} activeOpacity={0.85}>
                          <Feather name="eye" size={16} color={ORANGE} />
                          <Text style={[styles.actionMiniText, { color: ORANGE }]}>{t("adDetails.preview")}</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </View>

                  {c.url && c.mimeType?.startsWith("image/") ? (
                    <TouchableOpacity activeOpacity={0.9} onPress={() => handlePreview(c.url, c.mimeType)} style={styles.previewBox}>
                      <Image source={{ uri: c.url }} style={styles.previewImage} resizeMode="cover" />
                    </TouchableOpacity>
                  ) : null}
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {/* ✅ Bottom Bar ثابت في الأسفل - لا يتحرك */}
      <View style={[styles.bottomBar, dirRow, { paddingBottom: insets.bottom || 12 }]}>
        <TouchableOpacity style={[styles.actionBtn, styles.phoneBtn]} activeOpacity={0.9} onPress={() => openPhone(phoneNumber)} disabled={!phoneNumber}>
          <Feather name="phone" size={26} color="#ffffff" />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, styles.whatsappBtn]}
          activeOpacity={0.9}
          onPress={() =>
            openApplicationWhatsApp({
              phone: phoneNumber,
              applicantName: appRow?.full_name,
              jobTitle: resolvedJobTitle,
              companyName: employerCompanyName,
            })
          }
          disabled={!phoneNumber}
        >
          <Image source={{ uri: WHATSAPP_ICON_URL }} style={styles.whatsappIcon} resizeMode="contain" />
        </TouchableOpacity>

        {/* ✅ Chat button — only visible if logged in */}
        {user && (
          <TouchableOpacity
            style={[styles.actionBtn, styles.chatBtn]}
            activeOpacity={0.9}
            onPress={handleOpenChat}
            disabled={chatLoading}
          >
            {chatLoading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Feather name="message-circle" size={26} color="#ffffff" />
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function InfoItem({ label, value, dirText }: { label: string; value: string; dirText: any }) {
  const isDefault = !value ||
                    value.trim() === "-" ||
                    value === "Unknown" ||
                    value === "غير محدد" ||
                    value === "No bio provided." ||
                    value === "لا توجد نبذة.";

  return (
    <View style={styles.infoItem}>
      <Text style={[styles.infoLabel, dirText]}>{label}</Text>
      <Text style={[styles.infoValue, isDefault && styles.emptyValue, dirText]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#ffffff" },

  headerWrapper: { backgroundColor: "#000" },
  bigImage: { width, height: IMG_H, backgroundColor: "#111827" },
  avatarFallback: { alignItems: "center", justifyContent: "center" },
  orangeBar: { width: "100%", height: 6, backgroundColor: ORANGE },

  backBtnWrap: { position: "absolute", zIndex: 5 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.55)",
    backgroundColor: "rgba(0,0,0,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },

  mainInfoCard: {
    marginTop: -4,
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  personName: { fontSize: 18, fontWeight: "900", color: "#0f172a", flex: 1 },
  roleRow: { marginTop: 4, alignItems: "center", gap: 6 },
  roleText: { fontSize: 14, fontWeight: "700", color: "#6b7280" },

  scroll: { flex: 1, backgroundColor: "#ffffff" },

  sectionBlock: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
  },
  sectionHeader: { fontSize: 15, fontWeight: "800", color: "#111827", marginBottom: 14 },

  infoGrid: { flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  infoItem: {
    width: (width - 16 * 2 - 10) / 2,
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  infoLabel: { fontSize: 11, fontWeight: "700", color: "#9CA3AF", marginBottom: 3 },
  infoValue: { fontSize: 13.5, fontWeight: "800", color: "#111827" },

  textGroup: {
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingVertical: 10,
    paddingHorizontal: 10,
  },
  descText: { fontSize: 13.5, fontWeight: "600", color: "#4B5563", lineHeight: 20 },
  emptyValue: {
    color: "#9CA3AF",
    fontWeight: "400",
    fontStyle: "italic",
  },

  attachCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#F97316",
    backgroundColor: "#FFFBEB",
    padding: 12,
  },
  attachHeaderRow: { alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" },
  attachHeaderLeft: { alignItems: "center", gap: 10, flex: 1 },
  attachIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#FFF7ED",
    alignItems: "center",
    justifyContent: "center",
  },
  attachTitle: { fontSize: 12, fontWeight: "800", color: "#9CA3AF" },
  attachFileName: { fontSize: 13, fontWeight: "900", color: "#111827", marginTop: 2 },

  attachActions: { alignItems: "center", gap: 8, flexWrap: "wrap" },
  actionMiniBtn: {
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    flexDirection: "row",
  },
  actionMiniText: { fontSize: 12, fontWeight: "900" },
  previewBtn: { backgroundColor: "#ffffff", borderWidth: 1, borderColor: "#FDBA74" },

  previewBox: {
    marginTop: 10,
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#fff",
  },
  previewImage: { width: "100%", height: 160 },

  certHeader: { fontSize: 13, fontWeight: "900", color: "#111827", marginBottom: 8 },
  noAttText: { fontSize: 12.5, fontWeight: "700", color: "#6b7280" },

  certRow: {
    marginTop: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
    padding: 10,
  },
  certMainTap: { alignItems: "center", gap: 10 },
  certIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: "#FFF7ED",
    alignItems: "center",
    justifyContent: "center",
  },
  certText: { fontSize: 13, fontWeight: "900", color: "#111827" },
  certMeta: { fontSize: 11, fontWeight: "700", color: "#9CA3AF", marginTop: 2 },

  // ✅ عرض الصور/المستندات (منتصف الصفحة) بدون أسماء
  midPreviewWrap: { marginTop: 6, marginBottom: 12 },
  midPreviewRow: { gap: 10, paddingVertical: 4 },
  midPreviewTile: {
    width: 122,
    height: 92,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#fff",
  },
  midPreviewImage: { width: "100%", height: "100%" },
  midDocTile: {
    width: 122,
    height: 92,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
    alignItems: "center",
    justifyContent: "center",
  },
  midDocInner: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },

  hiddenFileName: { display: "none" as any },

  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.08)",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
  actionBtn: {
    flex: 1,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  phoneBtn: { backgroundColor: ORANGE },
  whatsappBtn: { backgroundColor: "#ffffff", borderWidth: 2, borderColor: ORANGE },
  whatsappIcon: { width: 30, height: 30 },
  chatBtn: { backgroundColor: "#0284c7" }, // Blue chat button


  // ✅ Modal preview styles
  modalWrap: { flex: 1, backgroundColor: "#ffffff" },
  modalHeader: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.08)",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  modalCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    backgroundColor: "#F9FAFB",
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: { flex: 1, fontSize: 14, fontWeight: "900", color: "#111827" },
  modalBody: { flex: 1, backgroundColor: "#fff" },
  modalImage: { flex: 1, width: "100%", backgroundColor: "#fff" },
  modalWeb: { flex: 1, backgroundColor: "#fff" },
  modalPdf: { flex: 1, width: "100%", backgroundColor: "#fff" },
  modalLoading: { flex: 1, alignItems: "center", justifyContent: "center" },
});