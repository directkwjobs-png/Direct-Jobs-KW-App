// app/jobs/[id].tsx
// ✅ Fast UI publish: UI فوري + التنفيذ بالخلفية عبر Queue
// ✅ يحصل على applicationId بالخلفية ثم يروح للدفع مباشرة عند الجاهزية

import React, { useRef, useCallback, useMemo, useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Alert,
  ScrollView,
  TextInput,
  Image,
  Modal,
  FlatList,
  StatusBar,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

// ✅ IMPORTANT: legacy API فقط (حل deprecated)
import * as FileSystem from "expo-file-system/legacy";
import { Buffer } from "buffer";

// ✅ NEW: fast resize+base64 for moderation
import * as ImageManipulator from "expo-image-manipulator";

import { useAuth } from "@/contexts/AuthContext";
import { useMarket } from "@/contexts/MarketContext";
import { useI18n, useT, getLocalizedProfessionName } from "@/i18n/I18nProvider";
import { GLOBAL_DIAL_CODES, getDialCodeForMarket } from "@/src/constants/middleEastDialCodes";
import { supabase } from "@/src/lib/supabase";
import {
  invalidFieldMessage,
  missingFieldsMessage,
  requiredFieldMessage,
} from "@/src/lib/errors/fieldMessages";
import { checkInsideMarketEligibility, showInsideMarketRestrictedAlert } from "@/src/utils/marketEligibility";

/* ========================= EDGE FUNCTIONS NAMES ========================= */
const FN_CREATE_DIRECT_AD = "create_direct_ad";
const FN_FINALIZE_APPLICATION_ATTACHMENTS = "finalize_application_attachments";
const FN_MODERATE_IMAGE = "moderate_image";

/* ========================= LEGACY MAP (اختياري) ========================= */
const LEGACY_JOB_KEY_BY_ID: Record<string, string> = {
  "med-1": "sectors.medical.professions.internal_medicine_doctor",
  "med-2": "sectors.medical.professions.dentist",
  "med-3": "sectors.medical.professions.pharmacist",
  "med-4": "sectors.medical.professions.general_nurse",
  "med-5": "sectors.medical.professions.lab_technician",
  "con-1": "sectors.engineering.professions.civil_structural_engineer",
  "con-2": "sectors.engineering.professions.architect",
  "con-3": "sectors.construction.professions.foundations_worker",
  "con-4": "sectors.other.professions.plumber",
  "con-5": "sectors.construction.professions.rebar_columns_slabs",
  "beauty-1": "sectors.beauty.professions.womens_hairdresser",
  "beauty-2": "sectors.beauty.professions.hairstylist",
  "beauty-3": "sectors.beauty.professions.makeup_artist",
  "admin-1": "sectors.other.professions.receptionist",
  "admin-2": "sectors.other.professions.secretary",
  "admin-3": "sectors.other.professions.admin_assistant",
  "tech-1": "sectors.engineering.professions.software_engineer",
  "tech-2": "sectors.engineering.professions.software_engineer",
  "tech-3": "sectors.social_media.professions.graphic_designer",
  "edu-1": "sectors.education.professions.primary_teacher",
  "edu-2": "sectors.education.professions.private_tutor",
};

type PickedFile = { name: string; uri: string; mime?: string; size?: number };
type Mode = "inside_kw" | "outside_kw" | "part_time_kw" | "gcc" | "no_nationality" | "saudi" | undefined;

type CountryDial = { code: string; dial: string; flag: string; name_ar: string; name_en: string };

const FALLBACK_COUNTRIES: CountryDial[] = GLOBAL_DIAL_CODES.map((c) => ({
  code: c.iso2,
  dial: c.dialCode,
  flag: c.flag,
  name_ar: c.nameAr,
  name_en: c.nameEn,
}));

/* ========================= Phone helpers (FIX buildPhone) ========================= */
function toEnglishDigits(input: string) {
  const map: Record<string, string> = {
    "٠": "0","١": "1","٢": "2","٣": "3","٤": "4","٥": "5","٦": "6","٧": "7","٨": "8","٩": "9",
    "۰": "0","۱": "1","۲": "2","۳": "3","۴": "4","۵": "5","۶": "6","۷": "7","۸": "8","۹": "9",
  };
  return (input || "").replace(/[٠-٩۰-۹]/g, (d) => map[d] ?? d);
}

function buildPhone(country: { dial: string }, phoneLocal: string): string | null {
  const local = toEnglishDigits(phoneLocal).replace(/[^\d]/g, "");
  if (!local) return null;

  const dialDigits = toEnglishDigits(country?.dial || "").replace(/[^\d]/g, "");
  if (!dialDigits) return null;

  const normalizedLocal = local.replace(/^0+/, "");
  const fullDigits = `${dialDigits}${normalizedLocal}`;

  if (fullDigits.length < 8 || fullDigits.length > 15) return null;
  return `+${fullDigits}`;
}

function normalizeForSearch(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\u0623\u0625\u0622]/g, "\u0627")
    .replace(/[\u064B-\u0652]/g, "")
    .replace(/\s+/g, " ");
}

function useSinglePress(delay = 700) {
  const lock = useRef(false);
  return useCallback(
    (fn: () => void) => {
      if (lock.current) return;
      lock.current = true;
      try {
        fn();
      } finally {
        setTimeout(() => (lock.current = false), delay);
      }
    },
    [delay]
  );
}

/* ========================= PERF HELPERS ========================= */
function perfStart(label: string) {
  const t0 = Date.now();
  console.log(` LOG  [PERF] ${label} start = 0ms`);
  return () => {
    const dt = Date.now() - t0;
    console.log(` LOG  [PERF] ${label} end = ${dt}ms`);
    return dt;
  };
}

/* ========================= DB TYPES ========================= */
type DbProfessionRow = {
  id: number;
  sector_code: string;
  profession_code: string;
  name_key: string;
  name_ar?: string | null;
  name_en?: string | null;
  name_hi?: string | null;
  name_ur?: string | null;
  name_bn?: string | null;
  name_tl?: string | null;
  name_in?: string | null;
  name_ml?: string | null;
  name_te?: string | null;
  name_ta?: string | null;
  is_active: boolean;
};

type DbGroupLinkRow = {
  group_id: number;
  sort_order: number;
};

function safeFileName(name: string) {
  return name
    .replace(/[^\w.-]+/g, "")
    .replace(/\+/g, "_")
    .slice(0, 120);
}

/* ========================= Helper: رفع متوازي محدود ========================= */
async function promisePool<T>(items: T[], concurrency: number, worker: (item: T) => Promise<any>) {
  const queue = [...items];
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (queue.length) {
      const item = queue.shift()!;
      await worker(item);
    }
  });
  await Promise.all(runners);
}

/* ========================= FIX: Persist picked files to avoid ENOENT ========================= */
async function ensureUploadsDir() {
  const base = FileSystem.documentDirectory;
  if (!base) throw { code: "NO_STORAGE_DIR", message: "No storage directory" };

  const dir = `${base}uploads/`;
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  return dir;
}

async function persistPickedAsset(asset: any, fallbackName: string) {
  const from = asset?.fileCopyUri || asset?.uri;
  const name = safeFileName(asset?.name || fallbackName);
  if (!from) throw { code: "NO_URI", message: "No file uri returned from picker" };
  if (Platform.OS === "web") return from;

  const dir = await ensureUploadsDir();
  const to = `${dir}${Date.now()}_${name}`;

  try {
    await FileSystem.copyAsync({ from, to });
    return to;
  } catch (e) {
    const base64 = await FileSystem.readAsStringAsync(from, { encoding: "base64" as any });
    await FileSystem.writeAsStringAsync(to, base64, { encoding: "base64" as any });
    return to;
  }
}

/* ========================= FILE -> Uint8Array (Fast + fallback) ========================= */
async function fileUriToUint8Array(uri: string) {
  try {
    const res = await fetch(uri);
    if (res.ok) {
      const ab = await res.arrayBuffer();
      return new Uint8Array(ab);
    }
  } catch {}

  const info = await FileSystem.getInfoAsync(uri);
  if (!info.exists) throw { code: "ENOENT", message: `File not found: ${uri}` };

  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: "base64" as any });
  const buf = Buffer.from(base64, "base64");
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

/* ========================= NEW: image -> dataURL (FAST) for moderation ========================= */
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

/* ========================= APPLY_CASE MAPPING ========================= */
function mapApplyCase(appMode?: Mode): "inside" | "outside" | "extra" | "saudi" {
  if (appMode === "saudi") return "saudi";
  if (appMode === "inside_kw" || appMode === "gcc" || appMode === "no_nationality") return "inside";
  if (appMode === "part_time_kw") return "extra";
  return "outside";
}

/* ========================= Role helpers (UI gate) ========================= */
function getUserRole(u: any): string | null {
  if (!u) return null;
  const r = u.role || u.app_role || u.user_role || u?.user_metadata?.role || u?.user_metadata?.app_role || null;
  if (r === "employer") return "company";
  return r;
}

/* ========================= HEADER ========================= */
function OrangeHeader({
  title,
  modeSubtitle,
  subtitle,
  align,
  rowDir,
  isRTL,
  onBack,
}: {
  title: string;
  modeSubtitle: string;
  subtitle: string;
  align: "left" | "right";
  rowDir: "row" | "row-reverse";
  isRTL: boolean;
  onBack: () => void;
}) {
  return (
    <SafeAreaView edges={["top"]} style={styles.headerContainer}>
      <View style={[styles.headerTopRow, { flexDirection: rowDir }]}>
        <TouchableOpacity onPress={onBack} activeOpacity={0.85} style={styles.backBtn}>
          <Feather name="arrow-left" size={16} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
        </TouchableOpacity>

        <View style={{ flex: 1 }} />
        <View style={{ width: 28, height: 28 }} />
      </View>

      <View style={[styles.header, { alignItems: align === "right" ? "flex-end" : "flex-start" }]}>
        <Text style={[styles.headerTitle, { textAlign: align }]}>{title}</Text>
        <Text style={[styles.headerSubtitleMode, { textAlign: align }]}>{modeSubtitle}</Text>
        <Text style={[styles.headerSubtitle, { textAlign: align }]}>{subtitle}</Text>
      </View>
    </SafeAreaView>
  );
}

/* ========================= Upload via Signed URL PUT ========================= */
async function uploadViaSignedUrlPut(opts: {
  signedUrl: string | null | undefined;
  token: string | null | undefined;
  bucket: string;
  path: string;
  bytes: Uint8Array;
  contentType: string;
}) {
  if (opts.signedUrl) {
    try {
      const t0 = Date.now();
      const res = await fetch(opts.signedUrl, {
        method: "PUT",
        headers: { "Content-Type": opts.contentType },
        body: opts.bytes as any,
      });
      if (res.ok) {
        console.log(` LOG  [PERF][PUT] ok ${opts.path} in ${Date.now() - t0}ms`);
        return;
      }
      console.log("PUT upload failed status:", res.status);
    } catch (e) {
      console.log("PUT upload error:", e);
    }
  }

  if (!opts.token) {
    throw { code: "NO_TOKEN", message: "Signed upload token is missing and PUT failed/missing signedUrl." };
  }
  const up2 = await supabase.storage.from(opts.bucket).uploadToSignedUrl(opts.path, opts.token, opts.bytes as any, {
    contentType: opts.contentType,
    upsert: true,
  });
  if (up2.error) throw up2.error;
}

/* ========================= Edge invoke helpers ========================= */
async function invokeEdge<T>(fn: string, body: any) {
  const { data, error } = await supabase.functions.invoke(fn, { body });

  if (error) {
    const anyErr: any = error;
    console.log(`[${fn}] invoke error:`, anyErr);
    console.log(`[${fn}] status:`, anyErr?.context?.status);
    console.log(`[${fn}] body:`, anyErr?.context?.body);
    throw error;
  }

  return data as T;
}

/* ========================= Edge Types ========================= */
type CreateDirectAdReq = {
  mode: "inside_kw" | "outside_kw" | "part_time_kw" | "gcc" | "no_nationality" | "saudi" | "direct_ad";
  apply_case: "inside" | "outside" | "extra" | "saudi";
  part_time_type: "morning" | "evening" | null;
  sector_code: string | null;
  group_id: number | null;
  profession_id: number | null;
  ad_title: string;
  profession_other_title: string | null;
  ad_duration: string; // ✅ allow DB plans mapping
  full_name: string;
  phone: string;
  email: string;
  age: string;
  nationality_code: string | null;
  experience_years: string;
  bio: string;
  payment_amount: number;
  currency: string;
  market_code?: string;
  governorate_id?: number | null;
  attachments: Array<{
    kind: "photo" | "cv" | "certificate";
    original_name: string;
    mime_type: string | null;
    size_bytes: number | null;
  }>;
};

type CreateDirectAdRes = {
  applicationId: string;
  uploads: Array<{
    kind: "photo" | "cv" | "certificate";
    storage_bucket: string;
    storage_path: string;
    signedUrl: string;
    token: string;
    original_name: string;
    mime_type: string | null;
    size_bytes: number | null;
  }>;
};

type FinalizeApplicationAttachmentsReq = {
  applicationId: string;
  attachments: Array<{
    kind: "photo" | "cv" | "certificate";
    storage_bucket: string;
    storage_path: string;
    original_name: string;
    mime_type: string | null;
    size_bytes: number | null;
  }>;
};

type FinalizeApplicationAttachmentsRes = { ok: true; inserted?: number };

type ModerateImageRes = {
  ok: boolean;
  flagged?: boolean;
  categories?: Record<string, boolean>;
  reason?: string;
};

/* ========================= Background upload+finalize ========================= */
async function uploadAndFinalizeInBackground(opts: {
  created: CreateDirectAdRes;
  avatar: PickedFile | null;
  cv: PickedFile | null;
  certs: PickedFile[];
}) {
  const { created, avatar, cv } = opts;
  const certsQ = [...(opts.certs || [])];
  const uploads = created.uploads || [];
  const applicationId = created.applicationId;

  console.log(` LOG  [PERF][BG] uploadAndFinalize start`);
  const bgTotalEnd = perfStart("BG upload+finalize TOTAL");

  async function getFileByKind(kind: "photo" | "cv" | "certificate") {
    if (kind === "photo") return avatar;
    if (kind === "cv") return cv;
    if (kind === "certificate") return certsQ.shift() || null;
    return null;
  }

  const rowsForDb: FinalizeApplicationAttachmentsReq["attachments"] = [];

  await promisePool(uploads, 3, async (u) => {
    const file = await getFileByKind(u.kind);
    if (!file) return;

    console.log(` LOG  [PERF][BG] uploading kind=${u.kind} name=${file.name}`);
    const t0 = Date.now();

    const bytes = await fileUriToUint8Array(file.uri);
    const contentType = u.mime_type || file.mime || "application/octet-stream";

    await uploadViaSignedUrlPut({
      signedUrl: u.signedUrl,
      token: u.token,
      bucket: u.storage_bucket,
      path: u.storage_path,
      bytes,
      contentType,
    });

    console.log(` LOG  [PERF][BG] uploaded kind=${u.kind} in ${Date.now() - t0}ms`);

    rowsForDb.push({
      kind: u.kind,
      storage_bucket: u.storage_bucket,
      storage_path: u.storage_path,
      original_name: u.original_name || file.name,
      mime_type: contentType,
      size_bytes: file.size || u.size_bytes || null,
    });

    if (u.kind === "photo") {
      try {
        let photoUrl: string | null = null;
        const { data: signed } = await supabase.storage.from(u.storage_bucket).createSignedUrl(u.storage_path, 86400 * 30);
        if (signed?.signedUrl) {
          photoUrl = signed.signedUrl;
        } else {
          const { data: pub } = supabase.storage.from(u.storage_bucket).getPublicUrl(u.storage_path);
          photoUrl = pub?.publicUrl || null;
        }
        if (photoUrl) {
          await supabase.auth.updateUser({
            data: {
              avatar_url: photoUrl,
              avatar: photoUrl,
            },
          });
        }
      } catch (authErr) {
        console.log("[BG] sync photo to user metadata error:", authErr);
      }
    }
  });

  if (rowsForDb.length) {
    console.log(` LOG  [PERF][BG] finalize start rows=${rowsForDb.length}`);
    const finT0 = Date.now();

    const fin = await invokeEdge<FinalizeApplicationAttachmentsRes>(FN_FINALIZE_APPLICATION_ATTACHMENTS, {
      applicationId,
      attachments: rowsForDb,
    } satisfies FinalizeApplicationAttachmentsReq);

    console.log(` LOG  [PERF][BG] finalize done in ${Date.now() - finT0}ms result= ${JSON.stringify(fin)}`);

    if (!fin?.ok) throw new Error("Finalize did not return ok");
  }

  bgTotalEnd();
  console.log(` LOG  [PERF][BG] uploadAndFinalize success`);
}

/* ========================= QUEUE: make UI instant ========================= */
type PendingSubmitStatus = "PENDING" | "RUNNING" | "READY" | "DONE" | "FAILED";

type PendingSubmitItem = {
  id: string;
  createdAt: number;
  status: PendingSubmitStatus;
  tries: number;
  lastError?: string;

  applicationId?: string; // ✅ store when created

  payload: CreateDirectAdReq;
  avatar: PickedFile | null;
  cv: PickedFile | null;
  certs: PickedFile[];
};

const PENDING_QUEUE_KEY = "@pending_direct_ads_v1";

async function queueLoad(): Promise<PendingSubmitItem[]> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as PendingSubmitItem[]) : [];
  } catch {
    return [];
  }
}

async function queueSave(items: PendingSubmitItem[]) {
  try {
    await AsyncStorage.setItem(PENDING_QUEUE_KEY, JSON.stringify(items));
  } catch {}
}

async function queueAdd(item: PendingSubmitItem) {
  const q = await queueLoad();
  q.unshift(item);
  await queueSave(q);
}

async function queueUpdate(id: string, patch: Partial<PendingSubmitItem>) {
  const q = await queueLoad();
  const idx = q.findIndex((x) => x.id === id);
  if (idx === -1) return;
  q[idx] = { ...q[idx], ...patch };
  await queueSave(q);
}

function toShortErr(err: any) {
  const msg = String(err?.message || err || "Unknown error");
  const code = err?.code ? ` (${err.code})` : "";
  return `${msg}${code}`.slice(0, 400);
}

async function runPendingItem(item: PendingSubmitItem) {
  const totalT0 = Date.now();
  console.log(` LOG  [PERF][QUEUE] run start id=${item.id}`);
  await queueUpdate(item.id, { status: "RUNNING", tries: item.tries + 1 });

  try {
    const endCreate = perfStart("edge_create_direct_ad");
    let created: CreateDirectAdRes | null = null;

    try {
      created = await invokeEdge<CreateDirectAdRes>(FN_CREATE_DIRECT_AD, item.payload);
      console.log("[create_direct_ad] res =", JSON.stringify(created, null, 2));
    } catch (edgeErr) {
      console.warn("[create_direct_ad] edge invoke failed, attempting direct DB insert fallback...", edgeErr);
      const isFree = item.payload.payment_amount === 0;
      const durationDays = 30;
      const status = isFree ? "active" : "pending";
      const paymentStatus = isFree ? "paid" : "pending";
      const expiresAt = isFree ? new Date(Date.now() + durationDays * 86400 * 1000).toISOString() : null;

      const dbInsert = await supabase
        .from("app_applications")
        .insert({
          market_code: item.payload.market_code || "KW",
          mode: "direct_ad",
          status,
          applicant_user_id: (await supabase.auth.getUser()).data.user?.id,
          sector_code: item.payload.sector_code || "other",
          group_id: item.payload.group_id ?? null,
          profession_id: item.payload.profession_id ?? null,
          governorate_id: item.payload.governorate_id ?? null,
          profession_other_title: item.payload.profession_other_title || null,
          apply_case: item.payload.mode === "saudi" ? "saudi" : item.payload.apply_case,
          applicant_category:
            item.payload.mode === "saudi"
              ? "saudi_citizen"
              : item.payload.mode === "gcc"
              ? "gcc_citizen"
              : item.payload.mode === "no_nationality"
              ? "no_nationality"
              : "standard",
          ad_title: item.payload.ad_title,
          ad_duration: item.payload.ad_duration,
          expires_at: expiresAt,
          full_name: item.payload.full_name,
          phone: item.payload.phone,
          email: item.payload.email || null,
          age: item.payload.age || null,
          nationality_code: item.payload.nationality_code || null,
          experience_years: item.payload.experience_years || null,
          bio: item.payload.bio || null,
          payment_status: paymentStatus,
          payment_amount: item.payload.payment_amount,
          currency: item.payload.currency || "KWD",
        })
        .select("id")
        .single();

      if (dbInsert.error || !dbInsert.data?.id) {
        throw dbInsert.error || new Error("Direct DB insert fallback failed");
      }

      created = {
        applicationId: dbInsert.data.id,
        uploads: [],
      };
    }

    const dt = endCreate();
    console.log(` LOG  [PERF] Application created applicationId=${created?.applicationId} in ${dt}ms`);

    // ✅ READY for payment immediately
    await queueUpdate(item.id, { status: "READY", applicationId: created.applicationId, lastError: undefined });

    // ✅ continue attachments upload in background (doesn't block payment)
    if (created.uploads && created.uploads.length > 0) {
      try {
        await uploadAndFinalizeInBackground({
          created,
          avatar: item.avatar,
          cv: item.cv,
          certs: item.certs,
        });
        await queueUpdate(item.id, { status: "DONE" });
      } catch (e: any) {
        const errText = toShortErr(e);
        await queueUpdate(item.id, { status: "READY", lastError: `UPLOAD_WARNING: ${errText}` });
      }
    } else {
      await queueUpdate(item.id, { status: "DONE" });
    }

    console.log(` LOG  [PERF][QUEUE] READY/DONE id=${item.id} total=${Date.now() - totalT0}ms`);
  } catch (e: any) {
    const errText = toShortErr(e);
    await queueUpdate(item.id, { status: "FAILED", lastError: errText });
    console.log(` LOG  [PERF][QUEUE] FAILED id=${item.id} total=${Date.now() - totalT0}ms err=${errText}`, e);
  }
}

/* ========================= Helpers ========================= */

function planDaysToAdDuration(days: number | null | undefined): string {
  const d = Number(days || 14);
  // Postgres enum only contains: '2w', '1m', '3m', '6m', '1y'
  if (d === 7) return "2w"; // fallback to 2w since 1w is missing
  if (d === 14) return "2w";
  if (d === 30) return "1m";
  if (d === 60) return "3m"; // fallback to 3m since 2m is missing
  if (d === 90) return "3m";
  return "1m";
}

/* ========================= Screen ========================= */
export default function JobApplicationScreen() {
  const router = useRouter();
  const single = useSinglePress();
  const t = useT();
  const { dir, lang } = useI18n();
  const isRTL = dir === "rtl";
  const rowDir = isRTL ? "row-reverse" : "row";
  const align = isRTL ? "right" : "left";

  const { id, mode, jobName, sector, otherTitle } = useLocalSearchParams<{
    id?: string | string[];
    mode?: string | string[];
    jobName?: string | string[];
    sector?: string | string[];
    otherTitle?: string | string[];
  }>();

  const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

  const idParam = first(id);
  const modeParam = first(mode);
  const jobNameParam = first(jobName);
  const sectorParam = first(sector);
  const otherTitleParam = first(otherTitle);

  const { isAuthenticated, user } = useAuth();
  const { activeCountry } = useMarket();
  const appMode: Mode = (modeParam as Mode) || "outside_kw";

  const jobKeyParam =
    typeof jobNameParam === "string" && jobNameParam.includes(".") ? jobNameParam : undefined;

  const legacyKey = idParam ? LEGACY_JOB_KEY_BY_ID[idParam] : undefined;

  const [dbProfession, setDbProfession] = useState<DbProfessionRow | null>(null);
  const [dbGroupId, setDbGroupId] = useState<number | null>(null);

  // ✅ قراءة الخطة من app_plans
  const [activePlan, setActivePlan] = useState<{
    id: string;
    name_ar: string;
    name_en: string | null;
    duration_days: number;
    price: number;
  } | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(true);

  // ✅ جلب الدول من app_countries
  const [countries, setCountries] = useState<CountryDial[]>(FALLBACK_COUNTRIES);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("app_countries")
          .select("code, name_ar, name_en, dial_code, flag, sort_order")
          .eq("is_active", true)
          .order("sort_order", { ascending: true });

        if (error) throw error;
        if (!cancelled && data?.length) {
          setCountries(
            data.map((r: any) => ({
              code: r.code,
              dial: r.dial_code,
              flag: r.flag || "",
              name_ar: r.name_ar,
              name_en: r.name_en,
            }))
          );
        }
      } catch (e) {
        console.log("[jobs/[id]] fetch countries error:", e);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // ✅ helper: اسم الدولة حسب اللغة
  const countryName = useCallback((code: string) => {
    const c = countries.find((x) => x.code === code);
    if (!c) return code;
    return dir === "rtl" ? c.name_ar : c.name_en;
  }, [countries, dir]);

  const isOtherJob =
    idParam === "other" ||
    jobNameParam === "common.otherProfession" ||
    jobKeyParam === "common.otherProfession" ||
    dbProfession?.name_key === "common.otherProfession";

  const [customJobTitle, setCustomJobTitle] = useState(otherTitleParam || "");

  useEffect(() => {
    if (otherTitleParam) setCustomJobTitle(otherTitleParam);
  }, [otherTitleParam]);

  const baseTitleFast = useMemo(() => {
    // ✅ محاولة ترجمة - إذا ما لقى يرجع آخر جزء من المفتاح بدل المفتاح الكامل
    const tryTranslate = (key: string) => {
      const translated = t(key);
      // إذا الترجمة = المفتاح نفسه، يعني ما لقى ترجمة
      if (translated === key || translated.includes(".professions.") || translated.includes(".sectors.")) {
        // نرجع آخر جزء بدون dots ونبدله _ بمسافات
        const last = key.split(".").pop() || key;
        return last.replace(/_/g, " ");
      }
      return translated;
    };

    if (jobKeyParam) return tryTranslate(jobKeyParam);
    if (legacyKey) return tryTranslate(legacyKey);
    if (typeof jobNameParam === "string" && jobNameParam && !jobNameParam.includes(".")) return jobNameParam;
    return t("jobs.application.selectedJobFallback");
  }, [jobKeyParam, legacyKey, jobNameParam, t]);

  const baseJobTitle = useMemo(() => {
    if (dbProfession) {
      // ✅ أولوية: الاسم المترجم من DB مباشرة
      const dbName = getLocalizedProfessionName(dbProfession, lang);
      if (dbName) return dbName;
    }
    return baseTitleFast;
  }, [dbProfession, baseTitleFast, lang]);

  const effectiveJobTitle = isOtherJob && customJobTitle.trim() ? customJobTitle.trim() : baseJobTitle;

  const [fullName, setFullName] = useState((user as any)?.name || "");
  const [selectedCountry, setSelectedCountry] = useState<CountryDial>(() => {
    const marketDial = getDialCodeForMarket(activeCountry?.market_code);
    return {
      code: marketDial.iso2,
      dial: marketDial.dialCode,
      flag: marketDial.flag,
      name_ar: marketDial.nameAr,
      name_en: marketDial.nameEn,
    };
  });

  useEffect(() => {
    if (activeCountry?.market_code) {
      const marketDial = getDialCodeForMarket(activeCountry.market_code);
      setSelectedCountry({
        code: marketDial.iso2,
        dial: marketDial.dialCode,
        flag: marketDial.flag,
        name_ar: marketDial.nameAr,
        name_en: marketDial.nameEn,
      });
    }
  }, [activeCountry?.market_code]);
  const [phoneLocal, setPhoneLocal] = useState("");
  const [email, setEmail] = useState((user as any)?.email || "");
  const [nationalityCode, setNationalityCode] = useState<string>("");
  const [nationalityText, setNationalityText] = useState<string>("");
  const [age, setAge] = useState("");
  const [yearsExp, setYearsExp] = useState("");
  const [bio, setBio] = useState("");
  const [partTimeType, setPartTimeType] = useState<"morning" | "evening" | null>(null);

  // Governorate State
  type DbGovernorateRow = { id: number; name_en: string; name_ar: string };
  const [governoratesList, setGovernoratesList] = useState<DbGovernorateRow[]>([]);
  const [selectedGovernorate, setSelectedGovernorate] = useState<DbGovernorateRow | null>(null);
  const [showGovernorateModal, setShowGovernorateModal] = useState(false);
  const [loadingGovernorates, setLoadingGovernorates] = useState(false);

  // Fetch Governorates based on active market
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!activeCountry?.market_code) return;
      try {
        setLoadingGovernorates(true);
        const { data, error } = await supabase
          .from("app_governorates")
          .select("id, name_en, name_ar")
          .eq("market_code", activeCountry.market_code)
          .order("sort_order", { ascending: true });

        if (mounted && !error && data) {
          setGovernoratesList(data);
          setSelectedGovernorate((prev) => {
            if (!prev) return null;
            return data.find((g) => g.id === prev.id) || null;
          });
        }
      } catch (err) {
        console.log("[Jobs] Error fetching governorates:", err);
      } finally {
        if (mounted) setLoadingGovernorates(false);
      }
    })();
    return () => { mounted = false; };
  }, [activeCountry?.market_code]);

  const [avatar, setAvatar] = useState<PickedFile | null>(null);
  const [cv, setCV] = useState<PickedFile | null>(null);
  const [certs, setCerts] = useState<PickedFile[]>([]);

  const [countryModalVisible, setCountryModalVisible] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");

  const [nationalityModalVisible, setNationalityModalVisible] = useState(false);
  const [nationalitySearch, setNationalitySearch] = useState("");

  // ✅ NEW: UI overlay while moderating image
  const [isCheckingImage, setIsCheckingImage] = useState(false);
  const [checkingLabel, setCheckingLabel] = useState("");

  // ✅ NEW: pending payment modal (Queue)
  const [pendingPayVisible, setPendingPayVisible] = useState(false);
  const [pendingPayId, setPendingPayId] = useState<string | null>(null);
  const [pendingStatus, setPendingStatus] = useState<PendingSubmitStatus>("PENDING");
  const [pendingErr, setPendingErr] = useState<string | null>(null);
  const didNavigateRef = useRef(false);



  const [isFirstAd, setIsFirstAd] = useState(false);

  // ✅ جلب الخطة النشطة من app_plans dynamically based on user ad history
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let firstAdEligible = false;
        if (user?.id) {
          const { count } = await supabase
            .from("app_applications")
            .select("id", { count: "exact", head: true })
            .eq("applicant_user_id", user.id);
          const isPartTime = appMode === "part_time_kw" || mapApplyCase(appMode) === "extra";
          const isInside = mapApplyCase(appMode) === "inside";
          const isSaudi = appMode === "saudi" || mapApplyCase(appMode) === "saudi";
          firstAdEligible = (count ?? 0) === 0 && (isInside || isPartTime || isSaudi);
        }
        let planData = null;

        const isOutside = appMode?.startsWith("outside_");

        if (isOutside) {
          const { data: outsidePlan } = await supabase
            .from("app_plans")
            .select("id, name_ar, name_en, duration_days, price, plan_key")
            .eq("is_active", true)
            .eq("plan_key", "outside_application")
            .limit(1)
            .maybeSingle();
          planData = outsidePlan;
        } else if (firstAdEligible) {
          const { data: firstAdPlan } = await supabase
            .from("app_plans")
            .select("id, name_ar, name_en, duration_days, price, plan_key")
            .eq("is_active", true)
            .or("plan_key.eq.first_ad,name_en.ilike.First Ad,name_ar.ilike.%الأول%,price.eq.0")
            .order("sort_order", { ascending: true })
            .limit(1)
            .maybeSingle();
          planData = firstAdPlan;
        }

        // Fallback: If free plan or outside plan was not found in app_plans, fall back to dynamic active plan
        if (!planData) {
          const { data: publishPlan } = await supabase
            .from("app_plans")
            .select("id, name_ar, name_en, duration_days, price, plan_key")
            .eq("is_active", true)
            .or("plan_key.eq.direct_ad_publish,name_en.ilike.Publish,name_ar.ilike.%نشر%")
            .order("sort_order", { ascending: true })
            .limit(1)
            .maybeSingle();
          planData = publishPlan;

          if (!planData) {
            const { data: fallbackPlan } = await supabase
              .from("app_plans")
              .select("id, name_ar, name_en, duration_days, price, plan_key")
              .eq("is_active", true)
              .order("sort_order", { ascending: true })
              .limit(1)
              .maybeSingle();
            planData = fallbackPlan;
          }
        }

        // Truly free ONLY if user was eligible AND the resolved plan is actually free
        const isFree = Boolean(firstAdEligible && planData && (Number(planData.price) === 0 || planData.name_en === "First Ad" || (planData as any).plan_key === "first_ad" || (planData.name_ar && planData.name_ar.includes("الأول"))));
        if (!cancelled) {
          setIsFirstAd(isFree);
          setActivePlan(planData as any);
        }
      } catch (e) {
        console.log("[jobs/[id]] fetch plan error:", e);
        if (!cancelled) {
          setActivePlan(null);
          setIsFirstAd(false);
        }
      } finally {
        if (!cancelled) setLoadingPlan(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);


  const goBack = useCallback(() => {
    single(() => {
      try {
        // @ts-ignore
        if (typeof router.canGoBack === "function" && router.canGoBack()) {
          router.back();
          return;
        }
      } catch {}
      router.replace("/sectors/select" as any);
    });
  }, [router, single]);

  const userRole = useMemo(() => getUserRole(user as any), [user]);
  const isCompany = userRole === "company";
  const isAdvertiser = userRole === "advertiser";

  const isSaudiMode = appMode === "saudi" || modeParam === "saudi";

  useEffect(() => {
    if (isSaudiMode) {
      setNationalityCode("SAU");
      setNationalityText(isRTL ? "المملكة العربية السعودية" : "Saudi Arabia");
      const saCountry = countries.find((c) => c.code === "SA" || c.code === "SAU");
      if (saCountry) {
        setSelectedCountry(saCountry);
      } else {
        setSelectedCountry({
          code: "SA",
          dial: "+966",
          flag: "🇸🇦",
          name_ar: "السعودية",
          name_en: "Saudi Arabia",
        });
      }
    }
  }, [isSaudiMode, countries, isRTL]);

  const modeSubtitle = useMemo(() => {
    if (appMode === "saudi") return isRTL ? "مواطنو المملكة العربية السعودية" : "Saudi Citizens";
    if (appMode === "inside_kw") return t("jobs.application.mode.inside");
    if (appMode === "part_time_kw") return t("jobs.application.mode.partTime");
    return t("jobs.application.mode.outside");
  }, [appMode, t, isRTL]);

  const checkImageWithOpenAI = useCallback(
    async (uri: string, label: string) => {
      setIsCheckingImage(true);
      setCheckingLabel(label);

      try {
        console.log("[moderate_image] start", { uri });

        const dataUrlOrUrl = await imageUriToModerationDataUrl(uri);

        console.log("[moderate_image] payload info", {
          kind: dataUrlOrUrl.startsWith("data:") ? "dataUrl" : dataUrlOrUrl.startsWith("http") ? "http" : "other",
          length: dataUrlOrUrl.length,
          head: dataUrlOrUrl.slice(0, 40),
        });

        const res = await invokeEdge<ModerateImageRes>(FN_MODERATE_IMAGE, { image: dataUrlOrUrl });

        console.log("[moderate_image] response", res);

        if (res?.flagged) {
          Alert.alert(t("jobs.application.alerts.imageRejectedTitle"), t("jobs.application.alerts.imageRejectedBody"));
          return false;
        }
        if (res?.ok === false && !res?.flagged) {
          Alert.alert(t("jobs.application.alerts.titleError"), t("jobs.application.alerts.imageCheckFailed"));
          return false;
        }
        return true;
      } catch (e: any) {
        console.log("[moderate_image] invoke error:", e);
        Alert.alert(
          t("jobs.application.alerts.titleError"),
          t("jobs.application.alerts.imageCheckFailed")
        );
        return false;
      } finally {
        setIsCheckingImage(false);
        setCheckingLabel("");
      }
    },
    [t]
  );

  // ✅ السعر والعملة ديناميكياً حسب سوق الدولة النشط
  const currencySymbol = isRTL
    ? (activeCountry?.currency_symbol || "د.ك")
    : (activeCountry?.currency_code || "KWD");
  const currency = activeCountry?.currency_code || "KWD";
  const basePlanPrice = activePlan?.price ?? 0;
  const payAmount = isFirstAd
    ? 0
    : Math.round(basePlanPrice * (activeCountry?.exchange_rate ?? 1) * 1000) / 1000;

  // ✅ Poll queue item & navigate when READY
  useEffect(() => {
    if (!pendingPayId) return;

    let alive = true;
    const iv = setInterval(async () => {
      try {
        const q = await queueLoad();
        const it = q.find((x) => x.id === pendingPayId);
        if (!alive) return;
        if (!it) return;

        setPendingStatus(it.status);
        setPendingErr(it.lastError || null);

        if (!didNavigateRef.current && (it.status === "READY" || it.status === "DONE") && it.applicationId) {
          didNavigateRef.current = true;
          setPendingPayVisible(false);

          if (payAmount === 0 || isFirstAd) {
            Alert.alert(
              t("common.success") || (isRTL ? "تم بنجاح" : "Success"),
              isRTL
                ? "تم نشر الاعلان بنجاح"
                : "Ad published successfully",
              [{ text: isRTL ? "حسناً" : "OK", onPress: () => router.replace("/my-ads" as any) }]
            );
          } else {
            router.replace({
              pathname: "/jobs/payment" as any,
              params: { applicationId: it.applicationId },
            } as any);
          }
        }

        if (it.status === "FAILED" && !didNavigateRef.current) {
          setPendingPayVisible(false);
          Alert.alert(t("common.error"), it.lastError || t("jobs.application.submitFailed"));
        }
      } catch {}
    }, 500);

    return () => {
      alive = false;
      clearInterval(iv);
    };
  }, [pendingPayId, router, t]);



  // ✅ جلب بيانات المهنة من DB
  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!idParam) return;
      if (idParam === "other") return;

      try {
        const pRes = await supabase
          .from("app_professions")
          .select("id, sector_code, profession_code, name_key, name_ar, name_en, name_hi, name_ur, name_bn, name_tl, name_in, name_ml, name_te, name_ta, is_active")
          .eq("profession_code", idParam)
          .eq("is_active", true)
          .maybeSingle();

        if (pRes.error) throw pRes.error;

        const prof = (pRes.data || null) as DbProfessionRow | null;
        if (!prof) return;

        let groupId: number | null = null;
        const linkRes = await supabase
          .from("app_group_professions")
          .select("group_id, sort_order")
          .eq("profession_id", prof.id)
          .order("sort_order", { ascending: true })
          .limit(1);

        if (!linkRes.error && linkRes.data?.length) {
          const link = linkRes.data[0] as unknown as DbGroupLinkRow;
          groupId = link.group_id ?? null;
        }

        if (cancelled) return;

        setDbProfession(prof);
        setDbGroupId(groupId);
      } catch (e) {
        console.log("[jobs/[id]] fetch profession error:", e);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [idParam]);

  const isImageSafe = (file: PickedFile, width?: number, height?: number) => {
    const bad = ["nude", "naked", "sex", "boobs", "xxx"];
    const n = (file.name || "").toLowerCase();
    if (bad.some((w) => n.includes(w))) return false;
    if (width && height && (width < 40 || height < 40)) return false;
    return true;
  };
  const mediaTypes = (ImagePicker as any).MediaType?.Images ?? ImagePicker.MediaTypeOptions.Images;

  const pickAvatar = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
      mediaTypes,
    });

    if (!r.canceled && r.assets?.[0]) {
      const a = r.assets[0];

      const persistedUri = await persistPickedAsset(
        { uri: a.uri, name: (a as any).fileName || "photo.jpg" },
        "photo.jpg"
      );

      const f: PickedFile = {
        uri: persistedUri,
        name: safeFileName((a as any).fileName || "photo.jpg"),
        mime: (a as any).mimeType || "image/jpeg",
        size: (a as any).fileSize,
      };

      if (!isImageSafe(f, (a as any).width, (a as any).height)) {
        Alert.alert(t("jobs.application.alerts.imageRejectedTitle"), t("jobs.application.alerts.imageRejectedBody"));
        return;
      }

      const ok = await checkImageWithOpenAI(f.uri, t("jobs.application.checking.avatarCheck"));
      if (!ok) return;

      setAvatar(f);
    }
  };

  const pickCV = async () => {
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
      const persistedUri = await persistPickedAsset(a, "cv.pdf");
      setCV({
        uri: persistedUri,
        name: safeFileName(a.name || "cv.pdf"),
        mime: a.mimeType || "application/pdf",
        size: a.size,
      });
    }
  };

  const pickCerts = async () => {
    const r = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
      type: ["application/pdf", "image/*"],
    });

    if (!r.canceled && r.assets?.length) {
      const accepted: PickedFile[] = [];

      for (const a of r.assets) {
        const persistedUri = await persistPickedAsset(a, a.name || "certificate");
        const file: PickedFile = {
          uri: persistedUri,
          name: safeFileName(a.name || "certificate"),
          mime: a.mimeType,
          size: a.size,
        };

        const isImg = (file.mime || "").startsWith("image/");
        if (isImg) {
          const ok = await checkImageWithOpenAI(
            file.uri,
            t("jobs.application.checking.certCheck") + ` (${file.name})`
          );
          if (!ok) continue;
        }

        accepted.push(file);
      }

      if (accepted.length) {
        setCerts((prev) => [...prev, ...accepted]);
      }
    }
  };

  const removeCert = (idx: number) => {
    setCerts((prev) => prev.filter((_, i) => i !== idx));
  };

  const filteredCountries = useMemo(() => {
    const q = normalizeForSearch(countrySearch);
    if (!q) return countries;

    return countries.filter((c) => {
      const nameAr = normalizeForSearch(c.name_ar);
      const nameEn = normalizeForSearch(c.name_en);
      const dial = normalizeForSearch(c.dial.replace("+", ""));
      const code = normalizeForSearch(c.code);
      const qq = q.replace("+", "");
      return nameAr.includes(q) || nameEn.includes(q) || dial.includes(qq) || code.includes(q);
    });
  }, [countrySearch, countries]);

  const filteredNationalities = useMemo(() => {
    const q = normalizeForSearch(nationalitySearch);
    if (!q) return countries;
    return countries.filter((c) =>
      normalizeForSearch(c.name_ar).includes(q) || normalizeForSearch(c.name_en).includes(q) || normalizeForSearch(c.code).includes(q)
    );
  }, [nationalitySearch, countries]);

  const selectCountry = (c: CountryDial) => {
    setSelectedCountry(c);
    setCountryModalVisible(false);
  };

  const chooseNationality = (code: string) => {
    setNationalityCode(code);
    setNationalityText(countryName(code));
    setNationalityModalVisible(false);
  };

  const missingRequiredFields = useMemo(() => {
    const missing: string[] = [];
    if (!avatar) {
      missing.push(t("jobs.application.attachments.avatarLabel") || (isRTL ? "الصورة الشخصية" : "Personal Photo"));
    }
    if (!fullName.trim()) missing.push(t("jobs.application.fields.fullName"));
    if (!phoneLocal.trim()) missing.push(t("jobs.application.fields.phone"));
    if (!email.trim()) missing.push(t("jobs.application.fields.email"));
    if (!nationalityCode.trim() && !nationalityText.trim()) {
      missing.push(t("jobs.application.fields.nationality"));
    }
    if (!age.trim()) missing.push(t("jobs.application.fields.age"));
    if (!yearsExp.trim()) missing.push(t("jobs.application.fields.yearsExp"));
    if (appMode === "part_time_kw" && !partTimeType) {
      missing.push(t("jobs.application.fields.partTimeType"));
    }
    if (isOtherJob && !customJobTitle.trim()) {
      missing.push(t("jobs.application.fields.customJobTitleLabel"));
    }
    if (mapApplyCase(appMode) === "inside" && !selectedGovernorate) {
      missing.push(
        activeCountry?.market_code === 'AE' ? t("forms.emirate") : t("forms.governorate")
      );
    }
    return missing;
  }, [avatar, fullName, phoneLocal, email, nationalityCode, nationalityText, age, yearsExp, appMode, partTimeType, isOtherJob, customJobTitle, selectedGovernorate, t, activeCountry?.market_code, isRTL]);

  const handleLogin = () =>
    single(() => {
      const next = encodeURIComponent(
        `/jobs/${idParam || ""}?mode=${modeParam || ""}${
          jobNameParam ? `&jobName=${encodeURIComponent(jobNameParam)}` : ""
        }${
          customJobTitle.trim() ? `&otherTitle=${encodeURIComponent(customJobTitle.trim())}` : ""
        }${sectorParam ? `&sector=${encodeURIComponent(sectorParam)}` : ""}`
      );
      router.push(`/auth/login?next=${next}` as any);
    });

  /* ========================= SUBMIT (Queue + ready->payment) ========================= */
  const submitViaEdge = useCallback(async () => {
    if (!isAuthenticated) {
      Alert.alert(t("common.error"), t("jobs.application.auth.loginToContinue"));
      return;
    }

    if (appMode === "inside_kw" || appMode === "part_time_kw" || mapApplyCase(appMode) === "inside") {
      const eligibility = checkInsideMarketEligibility(user, activeCountry);
      if (!eligibility.eligible) {
        showInsideMarketRestrictedAlert(eligibility, isRTL, router);
        return;
      }
    }

    if (missingRequiredFields.length > 0) {
      Alert.alert(
        t("common.error"),
        missingFieldsMessage(missingRequiredFields, isRTL)
      );
      return;
    }

    if (!sectorParam) {
      Alert.alert(t("common.error"), t("jobs.application.errors.missingJob"));
      return;
    }

    if (isOtherJob && !customJobTitle.trim()) {
      Alert.alert(
        t("common.error"),
        requiredFieldMessage(t("jobs.application.fields.customJobTitleLabel"), isRTL)
      );
      return;
    }

    if (!activePlan) {
      Alert.alert(t("common.error"), t("jobs.application.errors.noPlan"));
      return;
    }

    const phone = buildPhone(selectedCountry, phoneLocal);
    if (!phone) {
      Alert.alert(
        t("common.error"),
        invalidFieldMessage(
          t("jobs.application.fields.phone"),
          isRTL,
          t("jobs.application.errors.invalidPhone")
        )
      );
      return;
    }

    try {
      // attachments meta for create_direct_ad
      const attachments: CreateDirectAdReq["attachments"] = [];

      if (avatar) {
        attachments.push({
          kind: "photo",
          original_name: avatar.name,
          mime_type: avatar.mime || null,
          size_bytes: avatar.size ?? null,
        });
      }
      if (cv) {
        attachments.push({
          kind: "cv",
          original_name: cv.name,
          mime_type: cv.mime || null,
          size_bytes: cv.size ?? null,
        });
      }
      if (certs?.length) {
        for (const c of certs) {
          attachments.push({
            kind: "certificate",
            original_name: c.name,
            mime_type: c.mime || null,
            size_bytes: c.size ?? null,
          });
        }
      }

      const payload: CreateDirectAdReq = {
        mode: (appMode as any) || "inside_kw",
        apply_case: mapApplyCase(appMode),
        part_time_type: appMode === "part_time_kw" ? (partTimeType || null) : null,

        sector_code: sectorParam || null,
        group_id: dbGroupId ?? null,
        profession_id: dbProfession?.id ?? null,

        ad_title: effectiveJobTitle,
        profession_other_title: customJobTitle.trim() || null,
        ad_duration: planDaysToAdDuration(activePlan.duration_days),

        full_name: fullName.trim(),
        phone,
        email: email.trim(),
        age: age.trim(),
        nationality_code: nationalityCode || nationalityText.trim() || null,
        experience_years: yearsExp.trim(),
        bio: bio.trim(),

        payment_amount: payAmount,
        currency: activeCountry?.currency_code || "KWD",
        market_code: activeCountry?.market_code || "KW",
        governorate_id: selectedGovernorate?.id || null,

        attachments,
      };

      const pending: PendingSubmitItem = {
        id: `${Date.now()}_${Math.random().toString(16).slice(2)}`,
        createdAt: Date.now(),
        status: "PENDING",
        tries: 0,
        payload,
        avatar,
        cv,
        certs,
      };

      didNavigateRef.current = false;
      await queueAdd(pending);

      setPendingPayId(pending.id);
      setPendingStatus("PENDING");
      setPendingErr(null);
      setPendingPayVisible(true);

      // ✅ run in background (do not await)
      void runPendingItem(pending);
    } catch (e: any) {
      console.log("[submitViaEdge] error:", e);
      Alert.alert(t("common.error"), t("jobs.application.submitFailed"));
    }
  }, [
    isAuthenticated,
    missingRequiredFields,
    sectorParam,
    isOtherJob,
    customJobTitle,
    activePlan,
    selectedCountry,
    phoneLocal,
    appMode,
    partTimeType,
    dbGroupId,
    dbProfession?.id,
    effectiveJobTitle,
    fullName,
    email,
    age,
    nationalityCode,
    nationalityText,
    yearsExp,
    bio,
    avatar,
    cv,
    certs,
    t,
    isRTL,
  ]);

  const pay = () => single(() => submitViaEdge());

  if (isAuthenticated && (isCompany || isAdvertiser)) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" animated translucent backgroundColor="transparent" />

        <OrangeHeader
          title={effectiveJobTitle}
          modeSubtitle={t("jobs.application.mode.outside")}
          subtitle={t("jobs.application.alerts.titleNotice")}
          align={align}
          rowDir={rowDir}
          isRTL={isRTL}
          onBack={goBack}
        />

        <View style={styles.body}>
          <View style={{ padding: 16 }}>
            <View style={[styles.notice, { flexDirection: rowDir }]}>
              <Feather name="alert-triangle" size={18} color="#f57c00" />
              <Text style={[styles.noticeText, { textAlign: align }]}>
                {isAdvertiser
                  ? (isRTL ? "حسابات المعلنين غير مصرح لها بالتقديم على الوظائف." : "Advertiser accounts cannot submit job applications.")
                  : t("jobs.application.alerts.companyNotAllowed")}
              </Text>
            </View>

            <TouchableOpacity onPress={goBack} style={styles.payBtn}>
              <Text style={styles.payBtnText}>{t("common.actions.back")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  /* ========================= AUTH GATE ========================= */
  if (!isAuthenticated) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" animated translucent backgroundColor="transparent" />

        <OrangeHeader
          title={effectiveJobTitle}
          modeSubtitle={modeSubtitle}
          subtitle={t("jobs.application.auth.loginToContinue")}
          align={align}
          rowDir={rowDir}
          isRTL={isRTL}
          onBack={goBack}
        />

        <View style={styles.body}>
          {isOtherJob && (
            <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
              <View style={styles.card}>
                <Text style={[styles.label, { textAlign: align }]}>{t("jobs.application.fields.customJobTitleLabel")}</Text>
                <View style={styles.inputWrap}>
                  <TextInput
                    value={customJobTitle}
                    onChangeText={setCustomJobTitle}
                    placeholder={t("jobs.application.fields.customJobTitlePlaceholder")}
                    placeholderTextColor="#9aa0b4"
                    style={[styles.input, { textAlign: align }]}
                  />
                </View>
              </View>
            </View>
          )}

          <View style={{ padding: 16 }}>
            <View style={[styles.notice, { flexDirection: rowDir }]}>
              <Feather name="info" size={18} color="#f57c00" />
              <Text style={[styles.noticeText, { textAlign: align }]}>{t("jobs.application.auth.loginHint")}</Text>
            </View>

            <TouchableOpacity onPress={handleLogin} style={styles.payBtn}>
              <Text style={styles.payBtnText}>{t("jobs.application.auth.loginBtn")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  /* ========================= UI ========================= */
  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" animated translucent backgroundColor="transparent" />

      <OrangeHeader
        title={effectiveJobTitle}
        modeSubtitle={modeSubtitle}
        subtitle={t("jobs.application.header.fillInfo")}
        align={align}
        rowDir={rowDir}
        isRTL={isRTL}
        onBack={goBack}
      />

      <View style={styles.body}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 25 }} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <View style={[styles.rowBetween, { flexDirection: rowDir }]}>
              <Text style={[styles.cardTitle, { textAlign: align }]}>{t("jobs.application.sections.personal")}</Text>
              <Feather name="user" size={20} color="#f57c00" />
            </View>

            {isOtherJob && (
              <View style={{ marginTop: 4 }}>
                <Text style={[styles.label, { textAlign: align }]}>{t("jobs.application.fields.customJobTitleLabel")}</Text>
                <View style={styles.inputWrap}>
                  <TextInput
                    value={customJobTitle}
                    onChangeText={setCustomJobTitle}
                    placeholder={t("jobs.application.fields.customJobTitlePlaceholder")}
                    placeholderTextColor="#9aa0b4"
                    style={[styles.input, { textAlign: align }]}
                  />
                </View>
              </View>
            )}

            <LabeledInput
              dir={dir}
              label={t("jobs.application.fields.fullName")}
              value={fullName}
              onChangeText={setFullName}
              placeholder={t("jobs.application.fields.fullNamePlaceholder")}
            />

            {mapApplyCase(appMode) === "inside" && (
              <View style={{ marginTop: 16 }}>
                <Text style={[styles.label, { textAlign: align }]}>
                  {activeCountry?.market_code === 'AE' ? t("forms.emirate") : t("forms.governorate")} *
                </Text>
                <TouchableOpacity
                  style={[styles.input, { flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }]}
                  onPress={() => setShowGovernorateModal(true)}
                  disabled={loadingGovernorates}
                >
                  {loadingGovernorates ? (
                    <ActivityIndicator size="small" color="#f57c00" />
                  ) : (
                    <Text style={{ color: selectedGovernorate ? (isSaudiMode ? "#334155" : "#1E293B") : "#9aa0b4" }}>
                      {selectedGovernorate
                        ? (isRTL ? selectedGovernorate.name_ar : selectedGovernorate.name_en)
                        : (activeCountry?.market_code === 'AE' ? t("forms.selectEmirate") : t("forms.selectGovernorate"))}
                    </Text>
                  )}
                  <Feather name="chevron-down" size={18} color="#f57c00" />
                </TouchableOpacity>
              </View>
            )}

            <View style={{ marginTop: 10 }}>
              <Text style={[styles.label, { textAlign: align }]}>{t("jobs.application.fields.phone")}</Text>

              <View style={[styles.phoneRow, { flexDirection: rowDir }]}>
                <View style={[styles.inputWrap, { flex: 1 }]}>
                  <TextInput
                    value={phoneLocal}
                    onChangeText={setPhoneLocal}
                    placeholder={t("jobs.application.fields.phonePlaceholder")}
                    placeholderTextColor="#9aa0b4"
                    style={[styles.input, { textAlign: align, paddingLeft: 38 }]}
                    keyboardType="phone-pad"
                  />
                  <View style={styles.inputIcon}>
                    <Feather name="phone" size={16} color="#f57c00" />
                  </View>
                </View>

                <TouchableOpacity style={styles.countrySelect} onPress={() => setCountryModalVisible(true)}>
                  <Text style={styles.countrySelectText}>
                    {selectedCountry.flag} {selectedCountry.dial}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <LabeledInput
              dir={dir}
              label={t("jobs.application.fields.email")}
              value={email}
              onChangeText={setEmail}
              placeholder={t("jobs.application.fields.emailPlaceholder")}
              keyboardType="email-address"
              icon={<Feather name="mail" size={16} color="#f57c00" />}
            />

            <View style={{ flexDirection: rowDir, gap: 10 }}>
              <View style={{ flex: 1 }}>
                <LabeledInput
                  dir={dir}
                  label={t("jobs.application.fields.age")}
                  value={age}
                  onChangeText={setAge}
                  placeholder={t("jobs.application.fields.agePlaceholder")}
                  keyboardType="numeric"
                />
              </View>

              <View style={{ flex: 1, marginTop: 10 }}>
                <Text style={[styles.label, { textAlign: align }]}>{t("jobs.application.fields.nationality")}</Text>

                <TouchableOpacity
                  onPress={() => !isSaudiMode && setNationalityModalVisible(true)}
                  disabled={isSaudiMode}
                  activeOpacity={0.8}
                  style={[
                    styles.nationalityCombo,
                    {
                      flexDirection: rowDir,
                      opacity: isSaudiMode ? 0.9 : 1,
                      backgroundColor: isSaudiMode ? "#F1F5F9" : "#FFFFFF",
                      borderRadius: 12,
                      alignItems: "center",
                      paddingHorizontal: 16,
                      minHeight: 52,
                      justifyContent: "space-between",
                      borderWidth: 1,
                      borderColor: "#E2E8F0"
                    }
                  ]}
                >
                  <Text style={{ fontSize: 14.5, color: nationalityText ? (isSaudiMode ? "#334155" : "#0F172A") : "#9aa0b4", flex: 1, textAlign: align }}>
                    {nationalityText || t("jobs.application.fields.nationalityPlaceholder")}
                  </Text>
                  <Feather name={isSaudiMode ? "lock" : "chevron-down"} size={18} color="#f57c00" />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <View style={[styles.rowBetween, { flexDirection: rowDir }]}>
              <Text style={[styles.cardTitle, { textAlign: align }]}>{t("jobs.application.sections.experience")}</Text>
              <Feather name="briefcase" size={20} color="#f57c00" />
            </View>

            <LabeledInput
              dir={dir}
              label={t("jobs.application.fields.yearsExp")}
              value={yearsExp}
              onChangeText={setYearsExp}
              placeholder={t("jobs.application.fields.yearsExpPlaceholder")}
              keyboardType="numeric"
            />

            <LabeledTextArea
              dir={dir}
              t={t}
              label={t("jobs.application.fields.bio")}
              value={bio}
              onChangeText={setBio}
              placeholder={t("jobs.application.fields.bioPlaceholder")}
            />
          </View>

          {appMode === "part_time_kw" && (
            <>
              <View style={styles.card}>
                <Text style={[styles.cardTitle, { textAlign: align }]}>{t("jobs.application.sections.partTime")}</Text>
                <Text style={[styles.durationHint, { textAlign: align }]}>{t("jobs.application.partTime.hint")}</Text>

                <View style={[styles.partTimeRow, { flexDirection: rowDir }]}>
                  <TouchableOpacity
                    style={[styles.partTimeOption, partTimeType === "evening" && styles.partTimeOptionActive]}
                    onPress={() => setPartTimeType("evening")}
                  >
                    <Text style={[styles.partTimeText, partTimeType === "evening" && styles.partTimeTextActive]}>
                      {t("jobs.application.partTime.evening")}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.partTimeOption, partTimeType === "morning" && styles.partTimeOptionActive]}
                    onPress={() => setPartTimeType("morning")}
                  >
                    <Text style={[styles.partTimeText, partTimeType === "morning" && styles.partTimeTextActive]}>
                      {t("jobs.application.partTime.morning")}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.warningBox}>
                <Text style={[styles.warningTitle, { textAlign: align }]}>{t("jobs.application.partTime.importantTitle")}</Text>
                <Text style={[styles.warningText, { textAlign: align }]}>{t("jobs.application.partTime.importantBody")}</Text>
              </View>
            </>
          )}

          <View style={styles.card}>
            <View style={[styles.rowBetween, { flexDirection: rowDir }]}>
              <Text style={[styles.cardTitle, { textAlign: align }]}>{t("jobs.application.sections.attachments")}</Text>
              <Feather name="upload" size={20} color="#f57c00" />
            </View>

            <Text style={[styles.label, { textAlign: align }]}>
              {t("jobs.application.attachments.avatarLabel")} <Text style={{ color: "#EF4444" }}>*</Text>
            </Text>

            <View style={{ flexDirection: rowDir, alignItems: "center", gap: 12 }}>
              {avatar && <Image source={{ uri: avatar.uri }} style={styles.avatarPreview} />}
              <TouchableOpacity onPress={pickAvatar} style={[styles.pickBtn, !avatar && { borderColor: "#f57c00", borderWidth: 1.5 }]}>
                <Text style={styles.pickBtnText}>
                  {avatar ? t("jobs.application.attachments.changeAvatar") : t("jobs.application.attachments.chooseAvatar")}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.label, { marginTop: 16, textAlign: align }]}>{t("jobs.application.attachments.cvLabel")}</Text>

            <View style={{ flexDirection: rowDir, alignItems: "center", gap: 8 }}>
              {cv && (
                <Text style={[styles.fileName, { textAlign: align }]} numberOfLines={1}>
                  {cv.name}
                </Text>
              )}
              <TouchableOpacity onPress={pickCV} style={styles.pickBtn}>
                <Text style={styles.pickBtnText}>
                  {cv ? t("jobs.application.attachments.changeCV") : t("jobs.application.attachments.attachCV")}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={[styles.label, { marginTop: 16, textAlign: align }]}>{t("jobs.application.attachments.certsLabel")}</Text>

            <View style={{ alignItems: isRTL ? "flex-end" : "flex-start" }}>
              <TouchableOpacity onPress={pickCerts} style={styles.pickBtn}>
                <Text style={styles.pickBtnText}>{t("jobs.application.attachments.addCerts")}</Text>
              </TouchableOpacity>
            </View>

            {certs.length > 0 && (
              <View style={{ marginTop: 10, gap: 8 }}>
                {certs.map((c, idx) => (
                  <View key={`${c.uri}-${idx}`} style={[styles.certRow, { flexDirection: rowDir }]}>
                    <TouchableOpacity onPress={() => removeCert(idx)} style={styles.deleteBtn}>
                      <Feather name="trash-2" size={16} color="#991b1b" />
                    </TouchableOpacity>
                    <Text style={[styles.certName, { textAlign: align }]} numberOfLines={1}>
                      {c.name}
                    </Text>
                    <Feather name="award" size={16} color="#f57c00" />
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* ✅ كارت الخطة - بدون زر اختيار */}
          <View style={styles.card}>
            <View style={[styles.rowBetween, { flexDirection: rowDir }]}>
              <Text style={[styles.cardTitle, { textAlign: align }]}>{t("jobs.application.sections.duration")}</Text>
            </View>

            {loadingPlan ? (
              <View style={{ alignItems: "center", paddingVertical: 16 }}>
                <ActivityIndicator size="small" color="#f57c00" />
                <Text style={{ marginTop: 8, color: "#6b7280", fontSize: 12 }}>{t("jobs.application.plan.loading")}</Text>
              </View>
            ) : activePlan ? (
              <View style={styles.planDisplay}>
                <View style={styles.planInfo}>
                  <Text style={styles.planName}>{dir === "rtl" ? activePlan.name_ar : (activePlan.name_en || activePlan.name_ar)}</Text>
                  <Text style={styles.planDuration}>
                    {activePlan.duration_days === 7 ? t("jobs.application.plan.duration.week") :
                      activePlan.duration_days === 14 ? t("jobs.application.plan.duration.twoWeeks") :
                      activePlan.duration_days === 30 ? t("jobs.application.plan.duration.month") :
                      activePlan.duration_days === 60 ? t("jobs.application.plan.duration.twoMonths") :
                      activePlan.duration_days === 90 ? t("jobs.application.plan.duration.threeMonths") :
                      t("jobs.application.plan.duration.nDays", { n: activePlan.duration_days })}
                  </Text>
                </View>
                <View style={styles.planPriceBox}>
                  <Text style={styles.planPriceText}>
                    {payAmount === 0 ? (isRTL ? "مجاني" : "Free") : payAmount}
                  </Text>
                  {payAmount !== 0 && (
                    <Text style={styles.planCurrencyText}>{currencySymbol}</Text>
                  )}
                </View>
              </View>
            ) : (
              <View style={{ alignItems: "center", paddingVertical: 16 }}>
                <Feather name="alert-circle" size={24} color="#f57c00" />
                <Text style={{ marginTop: 8, color: "#6b7280", fontSize: 12 }}>{t("jobs.application.plan.noPlans")}</Text>
              </View>
            )}
          </View>

          {/* ✅ زر الإرسال */}
          <TouchableOpacity
            onPress={pay}
            style={[styles.payBtn, (loadingPlan || !activePlan) && styles.payBtnDisabled]}
            disabled={loadingPlan || !activePlan}
          >
            <Text style={styles.payBtnText}>
              {loadingPlan
                ? t("jobs.application.submit.loading")
                : !activePlan
                ? t("jobs.application.submit.selectPlan")
                : payAmount > 0
                ? t("jobs.application.submit.confirmWithAmount", { amount: payAmount, currency })
                : t("jobs.application.submit.confirmFree")}
            </Text>
          </TouchableOpacity>

      
        </ScrollView>

        {/* ✅ Checking overlay */}
        <Modal visible={isCheckingImage} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { maxHeight: "60%" }]}>
              <ActivityIndicator size="large" color="#f57c00" />
              <Text style={{ marginTop: 10, fontWeight: "800", color: "#0f172a", textAlign: "center" }}>
                {checkingLabel || t("jobs.application.alerts.checkingImage")}
              </Text>
              <Text style={{ marginTop: 6, color: "#64748b", textAlign: "center", fontSize: 12.5 }}>
                {t("jobs.application.alerts.checkingImageSub")}
              </Text>
            </View>
          </View>
        </Modal>

        {/* ✅ Pending payment overlay (Queue) */}
        <Modal visible={pendingPayVisible} transparent animationType="fade" onRequestClose={() => setPendingPayVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { maxHeight: "70%" }]}>
              <ActivityIndicator size="large" color="#f57c00" />
              <Text style={{ marginTop: 10, fontWeight: "900", color: "#0f172a", textAlign: "center" }}>
                {t("jobs.application.pending.preparingPayment")}
              </Text>
              <Text style={{ marginTop: 6, color: "#64748b", textAlign: "center", fontSize: 12.5 }}>
                {t("jobs.application.pending.status")} {pendingStatus}
              </Text>

              {pendingErr ? (
                <Text style={{ marginTop: 8, color: "#b45309", textAlign: "center", fontSize: 12.5 }}>
                  {pendingErr}
                </Text>
              ) : null}

              <TouchableOpacity
                style={[styles.closeModalBtn, { marginTop: 14, backgroundColor: "#1f2937" }]}
                onPress={() => setPendingPayVisible(false)}
              >
                <Text style={styles.closeModalBtnText}>{t("jobs.application.pending.hide")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Country modal */}
        <Modal visible={countryModalVisible} transparent animationType="fade" onRequestClose={() => setCountryModalVisible(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{t("jobs.application.modals.selectCountry")}</Text>

              <TextInput
                value={countrySearch}
                onChangeText={setCountrySearch}
                placeholder={t("jobs.application.modals.countrySearch")}
                placeholderTextColor="#9ca3af"
                style={[styles.modalSearch, { textAlign: align }]}
              />

              <FlatList
                data={filteredCountries}
                keyExtractor={(item) => item.code}
                renderItem={({ item }) => (
                  <TouchableOpacity style={[styles.countryRow, { flexDirection: rowDir }]} onPress={() => selectCountry(item)}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.countryName, { textAlign: align }]}>{isRTL ? item.name_ar : item.name_en}</Text>
                      <Text style={[styles.countryDial, { textAlign: align }]}>{item.dial}</Text>
                    </View>
                    <Text style={styles.countryFlag}>{item.flag}</Text>
                  </TouchableOpacity>
                )}
                ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: "#E5E7EB", opacity: 0.4 }} />}
                ListEmptyComponent={
                  <View style={{ padding: 24, alignItems: "center" }}>
                    <Feather name="search" size={24} color="#9CA3AF" style={{ marginBottom: 8 }} />
                    <Text style={[styles.countryName, { textAlign: "center", color: "#6B7280" }]}>
                      {isRTL ? "لا توجد نتائج" : "No data found"}
                    </Text>
                  </View>
                }
              />

              <TouchableOpacity style={styles.closeModalBtn} onPress={() => setCountryModalVisible(false)}>
                <Text style={styles.closeModalBtnText}>{t("common.actions.close")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* Nationality modal */}
        <Modal
          visible={nationalityModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setNationalityModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{t("jobs.application.modals.selectNationality")}</Text>

              <TextInput
                value={nationalitySearch}
                onChangeText={setNationalitySearch}
                placeholder={t("jobs.application.modals.nationalitySearch")}
                placeholderTextColor="#9ca3af"
                style={[styles.modalSearch, { textAlign: align }]}
              />

              <FlatList
                data={filteredNationalities}
                keyExtractor={(item) => item.code}
                renderItem={({ item }) => (
                  <TouchableOpacity style={[styles.countryRow, { flexDirection: rowDir }]} onPress={() => chooseNationality(item.code)}>
                    <Text style={[styles.countryName, { textAlign: align, flex: 1 }]}>{isRTL ? item.name_ar : item.name_en}</Text>
                    {nationalityCode === item.code && <Feather name="check" size={18} color="#f57c00" />}
                  </TouchableOpacity>
                )}
                ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: "#E5E7EB", opacity: 0.4 }} />}
                ListEmptyComponent={
                  <View style={{ padding: 24, alignItems: "center" }}>
                    <Feather name="search" size={24} color="#9CA3AF" style={{ marginBottom: 8 }} />
                    <Text style={[styles.countryName, { textAlign: "center", color: "#6B7280" }]}>
                      {isRTL ? "لا توجد نتائج" : "No data found"}
                    </Text>
                  </View>
                }
              />

              <TouchableOpacity style={styles.closeModalBtn} onPress={() => setNationalityModalVisible(false)}>
                <Text style={styles.closeModalBtnText}>{t("common.actions.close")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

      <Modal visible={showGovernorateModal} animationType="slide" transparent>
        <SafeAreaView style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center" }} onTouchStart={() => setShowGovernorateModal(false)}>
          <View style={{ backgroundColor: "#fff", borderRadius: 16, marginHorizontal: 24, padding: 14, maxHeight: "75%", borderWidth: 1.4, borderColor: "#ffcc80" }} onTouchStart={(e) => e.stopPropagation()}>
            <View style={[styles.rowBetween, { flexDirection: rowDir }]}>
              <Text style={styles.modalTitle}>
                {activeCountry?.market_code === 'AE' ? t("forms.selectEmirate") : t("forms.selectGovernorate")}
              </Text>
              <TouchableOpacity onPress={() => setShowGovernorateModal(false)}>
                <Feather name="x" size={24} color="#333" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={governoratesList}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[{ alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 4 }, { flexDirection: rowDir }]}
                  onPress={() => {
                    setSelectedGovernorate(item);
                    setShowGovernorateModal(false);
                  }}
                >
                  <Text style={[{ fontSize: 15, fontWeight: "700", flex: 1 }, { textAlign: align, color: selectedGovernorate?.id === item.id ? "#f57c00" : "#333" }]}>
                    {isRTL ? item.name_ar : item.name_en}
                  </Text>
                  {selectedGovernorate?.id === item.id && <Feather name="check" size={20} color="#f57c00" />}
                </TouchableOpacity>
              )}
            />
          </View>
        </SafeAreaView>
      </Modal>

      </View>
    </View>
  );
}

/* ================== Inputs ================== */
function LabeledInput({
  dir,
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  keyboardType,
}: {
  dir: "rtl" | "ltr";
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  icon?: React.ReactNode;
  keyboardType?: "default" | "numeric" | "email-address" | "phone-pad";
}) {
  const align = dir === "rtl" ? "right" : "left";
  return (
    <View style={{ marginTop: 10 }}>
      <Text style={[styles.label, { textAlign: align }]}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#9aa0b4"
          style={[styles.input, { textAlign: align }, icon ? { paddingLeft: 38 } : null]}
          keyboardType={keyboardType}
        />
        {icon ? <View style={styles.inputIcon}>{icon}</View> : null}
      </View>
    </View>
  );
}

function LabeledTextArea({
  dir,
  t,
  label,
  value,
  onChangeText,
  placeholder,
}: {
  dir: "rtl" | "ltr";
  t: (key: string, vars?: Record<string, string | number>) => string;
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
}) {
  const align = dir === "rtl" ? "right" : "left";
  const max = 200;
  const remaining = max - (value?.length || 0);
  const handleChange = (txt: string) => {
    if (txt.length <= max) onChangeText(txt);
  };
  return (
    <View style={{ marginTop: 10 }}>
      <Text style={[styles.label, { textAlign: align }]}>{label}</Text>
      <View style={styles.textAreaWrap}>
        <TextInput
          value={value}
          onChangeText={handleChange}
          placeholder={placeholder}
          placeholderTextColor="#9aa0b4"
          style={[styles.input, styles.textArea, { textAlign: align }]}
          multiline
          numberOfLines={5}
          maxLength={max}
        />
      </View>

      <Text style={[styles.charCounter, { textAlign: dir === "rtl" ? "left" : "right" }]}>
        {t("jobs.application.fields.charsRemaining", { remaining, max })}
      </Text>
    </View>
  );
}

/* ================== Styles ================== */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F7F7" },
  body: { flex: 1, backgroundColor: "#F7F7F7" },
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
  headerTopRow: {
    paddingHorizontal: 14,
    paddingTop: 10,
    alignItems: "center",
    justifyContent: "space-between",
  },
  backBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  header: { paddingHorizontal: 20, paddingTop: 6 },
  headerTitle: { fontSize: 20, fontFamily: "Cairo-Bold", color: "#111111" },
  headerSubtitleMode: { fontSize: 14, color: "#f57c00", marginTop: 4, fontFamily: "Cairo-Bold" },
  headerSubtitle: { fontSize: 13, color: "#6F747A", marginTop: 2, fontFamily: "Cairo-Regular" },

  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1.4,
    borderColor: "#ffb74d",
    padding: 14,
    marginBottom: 14,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  rowBetween: { alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  cardTitle: { fontSize: 13, fontWeight: "800", color: "#f57c00" },
  label: { color: "#1f2937", fontWeight: "800", marginBottom: 4, fontSize: 13 },
  inputWrap: {
    position: "relative",
    backgroundColor: "#fff",
    borderRadius: 10,
    height: 46,
    borderWidth: 1.4,
    borderColor: "#f57c00",
    justifyContent: "center",
  },
  input: { paddingHorizontal: 10, color: "#0f172a", fontSize: 14.5, height: 46 },
  inputIcon: { position: "absolute", left: 10, top: 0, height: 46, alignItems: "center", justifyContent: "center" },
  selectText: { fontSize: 14.5, color: "#0f172a", paddingHorizontal: 10, lineHeight: 46 },
  nationalityCombo: {
    backgroundColor: "#fff",
    borderRadius: 10,
    height: 46,
    borderWidth: 1.4,
    borderColor: "#f57c00",
    alignItems: "center",
    overflow: "hidden",
  },
  nationalityListBtn: {
    width: 40,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(245,124,0,0.08)",
    borderLeftWidth: 1,
    borderLeftColor: "rgba(245,124,0,0.25)",
  },
  textAreaWrap: {
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1.4,
    borderColor: "#f57c00",
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  textArea: { height: 110, textAlignVertical: "top" },
  charCounter: { marginTop: 4, fontSize: 11, color: "#6b7280" },

  phoneRow: { alignItems: "center", gap: 8 },
  countrySelect: {
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1.4,
    borderColor: "#f57c00",
    paddingHorizontal: 10,
    height: 46,
    justifyContent: "center",
  },
  countrySelectText: { color: "#0f172a", fontWeight: "700", fontSize: 14 },

  pickBtn: {
    backgroundColor: "#f57c00",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignSelf: "flex-end",
  },
  pickBtnText: { color: "#fff", fontWeight: "800", fontSize: 13 },

  payBtn: {
    backgroundColor: "#f57c00",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 4,
    marginBottom: 10,
  },
  payBtnText: { color: "#fff", fontWeight: "800", fontSize: 14, textAlign: "center" },

  avatarPreview: { width: 64, height: 64, borderRadius: 12, borderWidth: 1, borderColor: "#ffcc80" },
  fileName: { flex: 1, color: "#334155", fontSize: 13, fontWeight: "600" },

  certRow: {
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fff7ed",
    borderWidth: 1,
    borderColor: "#ffcc80",
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  certName: { flex: 1, color: "#334155", fontSize: 13, fontWeight: "600" },
  deleteBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: "#fee2e2" },

  partTimeRow: { gap: 8, marginTop: 10 },
  partTimeOption: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.4,
    borderColor: "#ffcc80",
    backgroundColor: "#fff7ed",
    alignItems: "center",
  },
  partTimeOptionActive: { borderColor: "#f57c00", backgroundColor: "#ffe0b2" },
  partTimeText: { fontSize: 13, color: "#92400e", fontWeight: "700" },
  partTimeTextActive: { color: "#1a237e" },

  warningBox: {
    backgroundColor: "#FEF3C7",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#F59E0B",
    padding: 10,
    marginBottom: 14,
  },
  warningTitle: { fontSize: 14, fontWeight: "900", color: "#92400e", marginBottom: 4 },
  warningText: { fontSize: 12.5, color: "#92400e", lineHeight: 18 },

  durationHint: { fontSize: 12.5, color: "#6b7280", marginTop: 4 },

  notice: {
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFF7ED",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "#FFCC80",
    marginBottom: 6,
  },
  noticeText: { color: "#92400e", lineHeight: 18, flex: 1, fontSize: 12.5 },

  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", paddingHorizontal: 24 },
  modalCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    maxHeight: "75%",
    borderWidth: 1.4,
    borderColor: "#ffcc80",
  },
  modalTitle: { fontSize: 17, fontWeight: "800", color: "#f57c00", textAlign: "center", marginBottom: 8 },
  modalSearch: {
    borderWidth: 1.2,
    borderColor: "#f57c00",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
    fontSize: 13,
    color: "#111827",
  },
  countryRow: { alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 4 },
  countryFlag: { fontSize: 22, width: 30, textAlign: "center" },
  countryName: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
  countryDial: { fontSize: 12, color: "#64748b" },

  closeModalBtn: { marginTop: 10, backgroundColor: "#f57c00", paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  closeModalBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },

  // ✅ Plan display styles
  planDisplay: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff7ed",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#f57c00",
    padding: 14,
    marginTop: 10,
  },
  planInfo: { flex: 1 },
  planName: { fontSize: 16, fontWeight: "800", color: "#1f2937" },
  planDuration: { fontSize: 13, color: "#6b7280", marginTop: 4 },
  planPriceBox: { alignItems: "center", paddingLeft: 16 },
  planPriceText: { fontSize: 26, fontWeight: "900", color: "#f57c00" },
  planCurrencyText: { fontSize: 12, color: "#6b7280", fontWeight: "600" },
  payBtnDisabled: { opacity: 0.6 },
});