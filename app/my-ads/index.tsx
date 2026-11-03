// app/my-ads/index.tsx

import React, { useMemo, useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  StatusBar,
  Platform,
  RefreshControl,
  Image,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { useRouter, useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { useAuth } from "@/contexts/AuthContext";
import { useT, useI18n, getLocalizedProfessionName, getLocalizedSectorName } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";
import DaysLeftBadge from "@/src/components/DaysLeftBadge";
import { deriveAdStatus } from "@/src/lib/adLifecycle";
import PinBadge from "@/src/components/PinBadge";

const ORANGE = "#f57c00";

/* ========================= helpers ========================= */

function formatDate(iso?: string | null) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function toMs(iso?: string | null) {
  if (!iso) return 0;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

/* ========================= ✅ PENDING (instant UI) ========================= */
const PENDING_VERSION = 1;
const pendingKey = (userId: string) => `@pending_direct_ads_v${PENDING_VERSION}:${userId}`;

type PendingAd = {
  id: string;
  title: string;
  sectorLabel?: string;
  professionLabel?: string;
  createdAt: string;
  expiresAt?: string | null;
  adDuration?: string | null;
  paymentAmount?: number | null;
  currency?: string | null;
  pending: true;
  _localTs: number;
};

async function readPending(userId: string): Promise<PendingAd[]> {
  try {
    const raw = await AsyncStorage.getItem(pendingKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { ts: number; items: PendingAd[] };
    if (!parsed?.items?.length) return [];
    return parsed.items;
  } catch {
    return [];
  }
}

async function writePending(userId: string, items: PendingAd[]) {
  try {
    await AsyncStorage.setItem(pendingKey(userId), JSON.stringify({ ts: Date.now(), items }));
  } catch {}
}

async function removePendingByIds(userId: string, ids: string[]) {
  if (!ids.length) return;
  const cur = await readPending(userId);
  if (!cur.length) return;
  const next = cur.filter((x) => !ids.includes(x.id));
  await writePending(userId, next);
}

type DbApp = {
  id: string;
  applicant_user_id?: string | null;
  mode: string | null;
  status: string | null;
  ad_title: string | null;
  created_at: string | null;
  expires_at: string | null;
  payment_amount: number | null;
  currency: string | null;
  ad_duration: string | null;
  sector_code: string | null;
  profession_id: number | null;
  payment_status: string | null;
  pin_status: string | null;
  pinned_at: string | null;
  pin_expires_at: string | null;
  views_count?: number | null;

  sector?: {
    code: string;
    jobseeker_name_key: string | null;
    company_name_key: string | null;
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
  } | null;

  profession?: {
    id: number;
    name_key: string | null;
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
  } | null;
};

type DbAttachment = {
  id: string;
  application_id: string;
  kind: string | null;
  storage_bucket: string | null;
  storage_path: string | null;
  original_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
};

type UiItem = {
  id: string;

  title: string;
  sectorLabel: string;
  professionLabel: string;

  createdAt: string | null;
  expiresAt: string | null;

  adDuration: string | null;
  paymentAmount: number | null;
  currency: string | null;

  _status: "active" | "expired" | "pending";
  _expiresMs: number;
  _sortMs: number;
  _pinSortMs: number;
  pinStatus: string | null;
  pinExpiresAt: string | null;

  viewsCount: number;

  attachmentsCount: number;
  photosCount: number;
  cvCount: number;
  certsCount: number;

  thumbUrl: string | null;
  _isPending?: boolean;
};

function deriveStatus(expiresAt?: string | null, paymentStatus?: string | null): { st: "active" | "expired" | "pending"; expMs: number } {
  const { status, expiresMs } = deriveAdStatus({ expiresAt, paymentStatus });
  return { st: status, expMs: expiresMs };
}

function normalizeItem(it: UiItem): UiItem {
  if (it._status === "pending") {
    const createdMs = toMs(it.createdAt);
    return { ...it, _expiresMs: 0, _sortMs: createdMs || Date.now() };
  }
  const { st, expMs } = deriveStatus(it.expiresAt, null);
  const createdMs = toMs(it.createdAt);
  const sortMs = expMs > 0 ? expMs : createdMs;
  return { ...it, _status: st, _expiresMs: expMs, _sortMs: sortMs };
}

function isImageMime(mime?: string | null) {
  return !!mime && mime.toLowerCase().startsWith("image/");
}

function isPdfOrDoc(mime?: string | null) {
  const m = (mime || "").toLowerCase();
  return m.includes("pdf") || m.includes("word") || m.includes("doc");
}

async function getSignedUrl(bucket: string, path: string, seconds = 6 * 60 * 60) {
  try {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, seconds);
    if (error) return null;
    return data?.signedUrl || null;
  } catch {
    return null;
  }
}

/* ========================= ✅ small concurrency queue for signed urls ========================= */
async function runQueue<T>(items: T[], worker: (item: T) => Promise<void>, concurrency = 6) {
  let idx = 0;
  const runners = new Array(concurrency).fill(0).map(async () => {
    while (idx < items.length) {
      const current = items[idx++];
      await worker(current);
    }
  });
  await Promise.all(runners);
}

/* ========================= screen ========================= */

type FilterKey = "all" | "active" | "expired" | "pending";

const PAGE_SIZE = 80;

const AdCard = React.memo(function AdCard({
  item,
  dirRow,
  dirText,
  isRTL,
  t,
  onOpen,
}: any) {
  const onPress = React.useCallback(() => onOpen(item.id), [onOpen, item.id]);

  return (
    <TouchableOpacity activeOpacity={0.9} onPress={onPress} style={styles.cardWrap}>
      <View style={styles.card}>
        <PinBadge
          isPinned={
            item._status === "active" &&
            item.pinStatus === "active" &&
            !!item.pinExpiresAt &&
            new Date(item.pinExpiresAt).getTime() > Date.now()
          }
          isRTL={isRTL}
          compact
          overlay
        />
        <View style={[styles.topRow, dirRow]}>
          <View style={styles.thumbBox}>
            {item.thumbUrl ? (
              <Image source={{ uri: item.thumbUrl }} style={styles.thumbImg} />
            ) : (
              <View style={styles.thumbPlaceholder}>
                <Feather name="image" size={18} color="#6B7280" />
              </View>
            )}
          </View>

          <View style={{ flex: 1 }}>
            <View style={[styles.cardTopRow, dirRow]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, dirText]} numberOfLines={1}>
                  {item.title}
                </Text>

                <Text style={[styles.sub, dirText]} numberOfLines={1}>
                  {(item.sectorLabel || "-") + " • " + (item.professionLabel || "-")}
                </Text>

                {item._status === "pending" ? (
                  <Text style={[styles.pendingHint, dirText]} numberOfLines={1}>
                    {t("myAds.pending.hint", { defaultValue: "Publishing… (files may still be uploading)" } as any)}
                  </Text>
                ) : null}
              </View>

              <View
                style={[
                  styles.badge,
                  item._status === "pending"
                    ? styles.badgePending
                    : item._status === "expired"
                    ? styles.badgeExpired
                    : styles.badgeActive,
                ]}
              >
                <Text style={styles.badgeText}>
                  {item._status === "pending"
                    ? t("myAds.details.status.pending", { defaultValue: "Pending" } as any)
                    : item._status === "expired"
                    ? t("myAds.details.status.expired", { defaultValue: "Expired" } as any)
                    : t("myAds.details.status.active", { defaultValue: "Active" } as any)}
                </Text>
              </View>
            </View>

            <View style={[styles.metaRow, dirRow]}>
              <Text style={[styles.meta, dirText]}>
                {t("myAds.details.fields.appliedAtLabel", { defaultValue: "Applied:" } as any)} {formatDate(item.createdAt)}
              </Text>
              <Text style={[styles.meta, dirText]}>
                {t("myAds.details.fields.expiresAtLabel", { defaultValue: "Expires:" } as any)} {formatDate(item.expiresAt)}
              </Text>
            </View>
            {item._status === "active" && <DaysLeftBadge expiresAt={item.expiresAt} isRTL={isRTL} compact />}

            <View style={[styles.chipsRow, dirRow]}>
              <View style={[styles.chip, dirRow]}>
                <Feather name="image" size={14} color="#111827" />
                <Text style={styles.chipText}>{item.photosCount}</Text>
              </View>
              <View style={[styles.chip, dirRow]}>
                <Feather name="file-text" size={14} color="#111827" />
                <Text style={styles.chipText}>{item.cvCount}</Text>
              </View>
              <View style={[styles.chip, dirRow]}>
                <Feather name="award" size={14} color="#111827" />
                <Text style={styles.chipText}>{item.certsCount}</Text>
              </View>
              <View style={[styles.chip, dirRow]}>
                <Feather name="paperclip" size={14} color="#111827" />
                <Text style={styles.chipText}>{item.attachmentsCount}</Text>
              </View>
            </View>

            <View style={[styles.footerRow, dirRow]}>
              <View style={[styles.viewsContainer, dirRow]}>
                <Feather name="eye" size={14} color="#4B5563" />
                <Text style={[styles.viewsText, dirText]}>
                  {item.viewsCount} {isRTL ? "مشاهدة" : "views"}
                </Text>
              </View>

              <View style={[styles.openRow, dirRow]}>
                <Text style={styles.openText}>
                  {t("myAds.details.actions.view", { defaultValue: "View" } as any)}
                </Text>
                <Feather name="chevron-right" size={20} color="#111827" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
              </View>
            </View>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}, (p, n) => {
  const a = p.item, b = n.item;
  return (
    a.id === b.id &&
    a.thumbUrl === b.thumbUrl &&
    a._status === b._status &&
    a._pinSortMs === b._pinSortMs &&
    a.attachmentsCount === b.attachmentsCount &&
    a.photosCount === b.photosCount &&
    a.cvCount === b.cvCount &&
    a.certsCount === b.certsCount &&
    a.viewsCount === b.viewsCount &&
    a.title === b.title &&
    a._sortMs === b._sortMs
  );
});

export default function MyAdsListScreen() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const t = useT();
  const { dir, lang } = useI18n();
  const isRTL = dir === "rtl";

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      } as const),
    [isRTL]
  );

  const dirRow = useMemo(() => ({ flexDirection: isRTL ? "row-reverse" : "row" } as const), [isRTL]);

  const [allItems, setAllItems] = useState<UiItem[]>([]);
  const [filter, setFilter] = useState<FilterKey>("all");

  const [refreshing, setRefreshing] = useState(false);
  const [fetchingMore, setFetchingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const inFlightRef = useRef(false);
  const offsetRef = useRef(0);

  // لمنع onEndReached يضرب مرتين بسرعة
  const onMomentumRef = useRef(false);

  const goBack = useCallback(() => router.back(), [router]);

  const openAd = useCallback((id: string) => {
    router.push(`/my-ads/${id}` as any);
  }, [router]);

  const visibleItems = useMemo(() => {
    const nowMs = Date.now();
    const sorted = [...allItems].sort((a, b) => {
      const aPinned = a._status === "active" && a.pinStatus === "active" && !!a.pinExpiresAt && new Date(a.pinExpiresAt).getTime() > nowMs;
      const bPinned = b._status === "active" && b.pinStatus === "active" && !!b.pinExpiresAt && new Date(b.pinExpiresAt).getTime() > nowMs;
      if (aPinned !== bPinned) return aPinned ? -1 : 1;
      if (aPinned && bPinned) return (b._pinSortMs || 0) - (a._pinSortMs || 0);
      return (b._sortMs || 0) - (a._sortMs || 0);
    });
    if (filter === "all") return sorted;
    return sorted.filter((x) => x._status === filter);
  }, [allItems, filter]);

  const mergePendingIntoList = useCallback(
    async (serverItems: UiItem[]) => {
      if (!user?.id) return serverItems;

      const pending = await readPending(user.id);
      if (!pending.length) return serverItems;

      const serverIds = new Set(serverItems.map((x) => x.id));
      const existIds = pending.map((p) => p.id).filter((id) => serverIds.has(id));
      if (existIds.length) await removePendingByIds(user.id, existIds);

      const remaining = pending.filter((p) => !serverIds.has(p.id));
      if (!remaining.length) return serverItems;

      const pendingUi: UiItem[] = remaining.map((p) => ({
        id: p.id,
        title: p.title,
        sectorLabel: p.sectorLabel || "-",
        professionLabel: p.professionLabel || "-",
        createdAt: p.createdAt,
        expiresAt: p.expiresAt ?? null,
        adDuration: p.adDuration ?? null,
        paymentAmount: typeof p.paymentAmount === "number" ? p.paymentAmount : null,
        currency: p.currency || "KWD",

        _status: "pending",
        _expiresMs: 0,
        _sortMs: toMs(p.createdAt) || p._localTs || Date.now(),
        _pinSortMs: 0,
        pinStatus: "none",
        pinExpiresAt: null,

        viewsCount: 0,
        attachmentsCount: 0,
        photosCount: 0,
        cvCount: 0,
        certsCount: 0,
        thumbUrl: null,
        _isPending: true,
      }));

      return [...pendingUi, ...serverItems];
    },
    [user?.id]
  );

  // ✅ Use ref for hasMore to avoid re-creating fetchPage on every change
  const hasMoreRef = useRef(true);
  const setHasMoreStable = useCallback((v: boolean) => {
    hasMoreRef.current = v;
    setHasMore(v);
  }, []);

  const fetchPage = useCallback(async (opts?: { reset?: boolean; topRefresh?: boolean }) => {
    if (!user?.id) return;
    if (inFlightRef.current) return;

    const reset = !!opts?.reset || !!opts?.topRefresh;

    if (reset) {
      offsetRef.current = 0;
      hasMoreRef.current = true;
    } else {
      if (!hasMoreRef.current) return;
    }

    inFlightRef.current = true;

    try {
      if (reset) setRefreshing(true);
      else setFetchingMore(true);

      const offset = offsetRef.current;
      const from = offset;
      const to = offset + PAGE_SIZE - 1;

      console.log("[my-ads] fetchPage start", { offset, reset, uid: user.id });

      const res = await supabase
        .from("app_applications")
        .select(
          `
          id,
          applicant_user_id,
          mode,
          status,
          ad_title,
          created_at,
          expires_at,
          payment_amount,
          currency,
          ad_duration,
          sector_code,
          profession_id,
          payment_status,
          pin_status,
          pinned_at,
          pin_expires_at,
          views_count,
          sector:app_sectors(code,jobseeker_name_key,company_name_key,name_ar,name_en,name_hi,name_ur,name_bn,name_tl,name_in,name_ml,name_te,name_ta),
          profession:app_professions(id,name_key,name_ar,name_en,name_hi,name_ur,name_bn,name_tl,name_in,name_ml,name_te,name_ta)
        `
        )
        .eq("applicant_user_id", user.id)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (res.error) throw res.error;

      const rows = (res.data as unknown as DbApp[]) || [];
      console.log("[my-ads] page rows:", rows.length);

      setHasMoreStable(rows.length === PAGE_SIZE);
      offsetRef.current = offset + rows.length;

      const ids = rows.map((r) => r.id).filter(Boolean);

      // ✅ Fetch attachments in parallel (don't block for signed URLs)
      let attByApp: Record<string, DbAttachment[]> = {};
      if (ids.length) {
        const attRes = await supabase
          .from("app_application_attachments")
          .select("id,application_id,kind,storage_bucket,storage_path,original_name,mime_type,size_bytes")
          .in("application_id", ids);

        if (!attRes.error && attRes.data) {
          for (const a of attRes.data as any as DbAttachment[]) {
            const k = String(a.application_id || "");
            if (!k) continue;
            if (!attByApp[k]) attByApp[k] = [];
            attByApp[k].push(a);
          }
        }
      }

      // ✅ Collect thumb info for background loading
      const thumbInfo: { id: string; bucket: string; path: string }[] = [];

      const mappedItems: UiItem[] = rows.map((r) => {
        const { st, expMs } = deriveStatus(r.expires_at, r.payment_status);

        const sectorKey = r.sector?.jobseeker_name_key || r.sector?.company_name_key || "";
        const professionKey = r.profession?.name_key || "";
        const profName = getLocalizedProfessionName(r.profession, lang);
        const secName = getLocalizedSectorName(r.sector, lang);

        const sectorLabel = secName || (sectorKey ? t(sectorKey) : r.sector_code || "-");
        const professionLabel = profName || (professionKey ? t(professionKey) : "-");

        const title =
          r.ad_title ||
          profName ||
          (professionKey ? t(professionKey) : "") ||
          t("myAds.details.fields.jobTitleLabel", { defaultValue: "Job Title" } as any);

        const atts = attByApp[r.id] || [];

        const photos = atts.filter((x) => isImageMime(x.mime_type)).length;
        const cvs = atts.filter((x) => isPdfOrDoc(x.mime_type) || (x.kind || "") === "cv").length;
        const certs = atts.filter((x) => (x.kind || "").toLowerCase().includes("cert")).length;
        const attachmentsCount = atts.length;

        const firstImg = atts.find((x) => isImageMime(x.mime_type) && x.storage_bucket && x.storage_path);
        if (firstImg?.storage_bucket && firstImg?.storage_path) {
          thumbInfo.push({ id: r.id, bucket: firstImg.storage_bucket, path: firstImg.storage_path });
        }

        const createdMs = toMs(r.created_at);
        const sortMs = expMs > 0 ? expMs : createdMs;

        return {
          id: r.id,
          title,
          sectorLabel,
          professionLabel,
          createdAt: r.created_at || null,
          expiresAt: r.expires_at || null,
          adDuration: r.ad_duration || null,
          paymentAmount: typeof r.payment_amount === "number" ? r.payment_amount : null,
          currency: r.currency || "KWD",

          _status: st,
          _expiresMs: expMs,
          _sortMs: sortMs,
          _pinSortMs: toMs(r.pinned_at),
          pinStatus: r.pin_status || "none",
          pinExpiresAt: r.pin_expires_at || null,

          viewsCount: Number(r.views_count || 0),
          attachmentsCount,
          photosCount: photos,
          cvCount: cvs,
          certsCount: certs,

          thumbUrl: null,
        };
      });

      // ✅ SHOW ITEMS IMMEDIATELY (without waiting for signed URLs)
      const normalizedServer = mappedItems.map(normalizeItem);
      const merged = await mergePendingIntoList(normalizedServer);
      const normalized = merged.map(normalizeItem);

      setAllItems((prev) => {
        if (reset) return normalized;
        const seen = new Set(prev.map((x) => x.id));
        const out = [...prev];
        for (const it of normalized) {
          if (!seen.has(it.id)) out.push(it);
        }
        return out;
      });

      // ✅ LOAD THUMBNAILS IN BACKGROUND (non-blocking)
      if (thumbInfo.length) {
        (async () => {
          const signedMap = new Map<string, string>();
          await runQueue(thumbInfo, async (it) => {
            const url = await getSignedUrl(it.bucket, it.path, 6 * 60 * 60);
            if (url) signedMap.set(it.id, url);
          }, 6);

          if (signedMap.size > 0) {
            setAllItems((prev) =>
              prev.map((item) => {
                const url = signedMap.get(item.id);
                return url ? { ...item, thumbUrl: url } : item;
              })
            );
          }
        })();
      }
    } catch (e) {
      console.log("[my-ads] fetchPage error:", e);
    } finally {
      if (reset) setRefreshing(false);
      setFetchingMore(false);
      inFlightRef.current = false;
    }
  }, [mergePendingIntoList, setHasMoreStable, t, user?.id, lang]);

  // ✅ pending + initial fetch
  const hasMountedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    if (!user?.id) return;

    (async () => {
      const pending = await readPending(user.id);
      if (!cancelled && pending.length) {
        const pendingUi: UiItem[] = pending.map((p) => ({
          id: p.id,
          title: p.title,
          sectorLabel: p.sectorLabel || "-",
          professionLabel: p.professionLabel || "-",
          createdAt: p.createdAt,
          expiresAt: p.expiresAt ?? null,
          adDuration: p.adDuration ?? null,
          paymentAmount: typeof p.paymentAmount === "number" ? p.paymentAmount : null,
          currency: p.currency || "KWD",

          _status: "pending",
          _expiresMs: 0,
          _sortMs: toMs(p.createdAt) || p._localTs || Date.now(),
        _pinSortMs: 0,
        pinStatus: "none",
        pinExpiresAt: null,

        viewsCount: 0,
        attachmentsCount: 0,
          photosCount: 0,
          cvCount: 0,
          certsCount: 0,
          thumbUrl: null,
          _isPending: true,
        }));

        setAllItems((prev) => {
          const prevIds = new Set(prev.map((x) => x.id));
          const add = pendingUi.filter((x) => !prevIds.has(x.id));
          return [...add, ...prev].map(normalizeItem);
        });
      }

      // ✅ Initial fetch
      fetchPage({ reset: true });
      hasMountedRef.current = true;
    })();

    return () => {
      cancelled = true;
    };
  }, [fetchPage, user?.id]);

  useFocusEffect(
    useCallback(() => {
      if (!user?.id) return;
      // ✅ Skip the first focus (useEffect already fetched)
      if (!hasMountedRef.current) return;
      fetchPage({ topRefresh: true });
    }, [fetchPage, user?.id])
  );

  const renderItem = useCallback(
    ({ item }: { item: UiItem }) => (
      <AdCard item={item} dirRow={dirRow} dirText={dirText} isRTL={isRTL} t={t} onOpen={openAd} />
    ),
    [dirRow, dirText, isRTL, t, openAd]
  );

  const FilterBar = useMemo(() => {
    const btn = (key: FilterKey, label: string, icon: any) => {
      const active = filter === key;
      return (
        <TouchableOpacity
          key={key}
          activeOpacity={0.9}
          onPress={() => setFilter(key)}
          style={[styles.filterBtn, active ? styles.filterBtnActive : styles.filterBtnIdle, dirRow]}
        >
          <Feather name={icon} size={14} color={active ? "#fff" : "#111827"} />
          <Text style={[styles.filterText, { color: active ? "#fff" : "#111827" }]}>{label}</Text>
        </TouchableOpacity>
      );
    };

    return (
      <View style={[styles.filterRow, dirRow]}>
        {btn("all", t("myAds.filters.all", { defaultValue: "All" } as any), "layers")}
        {btn("active", t("myAds.filters.active", { defaultValue: "Active" } as any), "check-circle")}
        {btn("pending", t("myAds.filters.pending", { defaultValue: "Pending" } as any), "clock")}
        {btn("expired", t("myAds.filters.expired", { defaultValue: "Expired" } as any), "x-circle")}
      </View>
    );
  }, [dirRow, filter, t]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" animated translucent={Platform.OS === "android"} backgroundColor="transparent" />

      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.headerRow, dirRow]}>
          <TouchableOpacity onPress={goBack} activeOpacity={0.8} style={styles.backBtn}>
            <Feather name="arrow-left" size={16} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, dirText]}>
              {t("profile.menu.myAds") || t("profile.applications.viewMyAds", { defaultValue: "Watch my Ads" } as any)}
            </Text>
            <Text style={[styles.headerSub, dirText]}>
              {t("myAds.details.headerSubtitle", { defaultValue: "Your ads history" } as any)}
            </Text>
          </View>
        </View>
      </SafeAreaView>

      {!isAuthenticated ? (
        <View style={{ padding: 16 }}>
          <View style={styles.card}>
            <Text style={[styles.title, dirText]}>
              {t("jobs.application.auth.loginToContinue", { defaultValue: "Login to continue" } as any)}
            </Text>
            <TouchableOpacity style={[styles.primaryBtn, { marginTop: 12 }]} onPress={() => router.push("/auth/login" as any)}>
              <Text style={styles.primaryBtnText}>{t("jobs.application.auth.loginBtn", { defaultValue: "Login" } as any)}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <FlatList
          data={visibleItems}
          keyExtractor={(x) => x.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 0 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchPage({ topRefresh: true })} />}

          ListHeaderComponent={<View style={{ marginBottom: 12 }}>{FilterBar}</View>}

          onMomentumScrollBegin={() => { onMomentumRef.current = true; }}
          onEndReachedThreshold={0.35}
          onEndReached={() => {
            if (!onMomentumRef.current) return;
            onMomentumRef.current = false;
            if (!fetchingMore && hasMoreRef.current) fetchPage({ reset: false });
          }}

          ListFooterComponent={
            <View style={{ paddingVertical: 14 }}>
              {fetchingMore ? (
                <View style={{ alignItems: "center", gap: 10 }}>
                  <ActivityIndicator />
                  <Text style={{ fontWeight: "800", color: "#6B7280" }}>{isRTL ? "جار التحميل..." : "Loading..."}</Text>
                </View>
              ) : !hasMore ? (
                <Text style={{ textAlign: "center", fontWeight: "800", color: "#6B7280" }}>
                  {isRTL ? "انتهت النتائج" : "No more results"}
                </Text>
              ) : null}
            </View>
          }

          initialNumToRender={10}
          maxToRenderPerBatch={10}
          updateCellsBatchingPeriod={50}
          windowSize={7}
          removeClippedSubviews={true}

          showsVerticalScrollIndicator={false}

          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={[styles.emptyTitle, dirText]}>
                {t("profile.applications.none", { defaultValue: "No ads yet." } as any)}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

/* ========================= styles ========================= */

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
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 20, fontFamily: "Cairo-Bold", color: "#111111" },
  headerSub: { marginTop: 2, fontSize: 12, fontFamily: "Cairo-Regular", color: "#6F747A" },

  filterBar: { flex: 1 },
  filterRow: { gap: 10, alignItems: "center", justifyContent: "space-between" },
  filterBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
  },
  filterBtnIdle: { backgroundColor: "#fff", borderColor: "rgba(17,24,39,0.10)" },
  filterBtnActive: { backgroundColor: ORANGE, borderColor: "rgba(245,124,0,0.35)" },
  filterText: { fontSize: 12, fontFamily: "Cairo-Bold" },

  cardWrap: { marginBottom: 12 },
  card: {
    backgroundColor: "#fff",
    position: "relative",
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(245,124,0,0.25)",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },

  topRow: { gap: 12, alignItems: "flex-start" },

  thumbBox: {
    width: 56,
    height: 56,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(17,24,39,0.12)",
    backgroundColor: "rgba(17,24,39,0.04)",
  },
  thumbImg: { width: "100%", height: "100%" },
  thumbPlaceholder: { flex: 1, alignItems: "center", justifyContent: "center" },

  cardTopRow: { alignItems: "center", gap: 10 },
  title: { fontSize: 16, fontFamily: "Cairo-Bold", color: "#111827" },
  sub: { marginTop: 4, fontSize: 12, fontFamily: "Cairo-Regular", color: "#6B7280" },

  pendingHint: { marginTop: 6, fontSize: 11, fontFamily: "Cairo-Bold", color: "#92400e" },

  badge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  badgeActive: {
    backgroundColor: "rgba(16,185,129,0.14)",
    borderWidth: 1,
    borderColor: "rgba(16,185,129,0.35)",
  },
  badgeExpired: {
    backgroundColor: "rgba(239,68,68,0.14)",
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.35)",
  },
  badgePending: {
    backgroundColor: "rgba(245,124,0,0.14)",
    borderWidth: 1,
    borderColor: "rgba(245,124,0,0.35)",
  },
  badgeText: { fontSize: 12, fontFamily: "Cairo-Bold", color: "#111827" },

  metaRow: { marginTop: 10, justifyContent: "space-between" },
  meta: { fontSize: 12, fontFamily: "Cairo-Regular", color: "#111827" },

  chipsRow: { marginTop: 10, gap: 8, flexWrap: "wrap" as any },
  chip: {
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(17,24,39,0.06)",
  },
  chipText: { fontSize: 12, fontFamily: "Cairo-Regular", color: "#111827" },

  footerRow: { marginTop: 12, justifyContent: "space-between", alignItems: "center" },
  viewsContainer: {
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(17,24,39,0.05)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  viewsText: { fontSize: 12, fontFamily: "Cairo-Medium", color: "#4B5563" },
  openRow: { alignItems: "center", gap: 6 },
  openText: { fontSize: 12, fontFamily: "Cairo-Bold", color: "#111827" },

  emptyBox: { paddingTop: 40, alignItems: "center" },
  emptyTitle: { fontSize: 14, fontFamily: "Cairo-Regular", color: "#6B7280", textAlign: "center" },

  primaryBtn: {
    backgroundColor: ORANGE,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  primaryBtnText: { color: "#fff", fontSize: 14, fontFamily: "Cairo-Bold" },
});

export {};
