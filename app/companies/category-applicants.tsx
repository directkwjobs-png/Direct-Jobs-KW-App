// app/companies/category-applicants.tsx

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Platform,
  Dimensions,
  TouchableOpacity,
  FlatList,
  Image,
  StatusBar,
  TextInput,
  ActivityIndicator,
  Modal,
  Linking,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useI18n, useT } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";
import { isOtherProfession } from "@/constants/types";
import PinBadge from "@/src/components/PinBadge";
import { useBannersQuery } from "@/src/lib/banners";
import ImageBannerCarousel from "@/src/components/ImageBannerCarousel";
import { useAuth } from "@/contexts/AuthContext";
import { useMarket } from "@/contexts/MarketContext";

const { width } = Dimensions.get("window");
const GAP = 8;
const H_PADDING = 12;
const CARD_W = Math.floor((width - H_PADDING * 2 - GAP * 2) / 3);
const CARD_IMAGE_H = Math.round(CARD_W * 0.63);
const ORANGE = "#FF5B00";
const GRAD_HEADER_T = "#FF8C00";
const GRAD_HEADER_B = "#FFE0D3";

type AdItem = {
  id: string;
  applicantUserId?: string | null;
  fullName: string;
  adTitle: string;
  role: string;
  phone?: string | null;
  nationalityCode: string;
  nationalityLabel: string;
  experienceYearsRaw: string;
  img?: string | null;
  applyCase: string;
  createdAt: string;
  viewsCount: number;
  pinStatus: string | null;
  pinExpiresAt: string | null;
  pinnedAt: string | null;
  governorateId?: number | null;
};

type DbProfessionRow = {
  id: number;
  sector_code: string;
  profession_code: string;
  name_key: string;
  name_ar?: string | null;
  name_en?: string | null;
};

function openPhone(phone?: string | null) {
  if (!phone) return;
  const cleaned = phone.replace(/\s+/g, "");
  Linking.openURL(`tel:${cleaned}`).catch(() => {});
}

function openWhatsApp(phone?: string | null) {
  if (!phone) return;
  const digits = phone.replace(/[^\d+]/g, "");
  const normalized = digits.startsWith("+") ? digits : `+965${digits}`;
  Linking.openURL(`https://wa.me/${normalized.replace("+", "")}`).catch(() => {});
}

function getPublicUrl(bucket: string, path: string): string | null {
  try {
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

async function fetchAvatarsForApplications(appIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!appIds.length) return map;

  const { data, error } = await supabase
    .from("app_application_attachments")
    .select("application_id,kind,storage_bucket,storage_path,created_at")
    .in("application_id", appIds)
    .order("created_at", { ascending: false });

  if (error) {
    console.log("[category-avatars] fetch error:", error);
    return map;
  }

  const rows = (data || []) as any[];
  const best = new Map<string, { bucket: string; path: string }>();

  for (const r of rows) {
    const appId = r.application_id as string;
    const bucket = (r.storage_bucket as string) || "applications";
    const path = r.storage_path as string | null;
    if (!appId || !path) continue;

    const kind = ((r.kind as string) || "").toLowerCase();
    const isPreferred =
      kind.includes("avatar") || kind.includes("profile") || kind.includes("image") || kind.includes("photo");

    if (!best.has(appId)) best.set(appId, { bucket, path });
    else if (isPreferred) best.set(appId, { bucket, path });
  }

  for (const [appId, { bucket, path }] of best.entries()) {
    const url = getPublicUrl(bucket, path);
    if (url) map.set(appId, url);
  }

  return map;
}

export default function CategoryApplicantsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string }>();
  const category = params.category || "gcc";
  const isGcc = category === "gcc" || category === "gcc_citizen";

  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { activeCountry } = useMarket();
  const { data: banners = [] } = useBannersQuery("companies", activeCountry?.market_code);

  // Filter & Search State
  const [searchText, setSearchText] = useState("");
  const [items, setItems] = useState<AdItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // All Professions Search Filter State
  const [professionsList, setProfessionsList] = useState<DbProfessionRow[]>([]);
  const [selectedProfFilter, setSelectedProfFilter] = useState<DbProfessionRow | null>(null);
  const [selectedProfKeyword, setSelectedProfKeyword] = useState<string>("");
  const [showProfModal, setShowProfModal] = useState(false);
  const [profSearch, setProfSearch] = useState("");

  // Governorate Filter State
  type DbGovernorateRow = { id: number; name_en: string; name_ar: string };
  const [governoratesList, setGovernoratesList] = useState<DbGovernorateRow[]>([]);
  const [governorateFilter, setGovernorateFilter] = useState<number | "all">("all");
  const [showGovernorateModal, setShowGovernorateModal] = useState(false);

  // Fetch Governorates
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!activeCountry?.market_code) return;
      try {
        const { data, error } = await supabase
          .from("app_governorates")
          .select("id, name_en, name_ar")
          .eq("market_code", activeCountry.market_code)
          .order("sort_order", { ascending: true });
        if (mounted && !error && data) {
          setGovernoratesList(data);
        }
      } catch (err) {
        console.log("Error fetching governorates:", err);
      }
    })();
    return () => { mounted = false; };
  }, [activeCountry?.market_code]);

  // Fetch ALL Professions for Top Filter Dropdown
  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from("app_professions")
          .select("id, sector_code, profession_code, name_key, name_ar, name_en, is_active")
          .eq("is_active", true)
          .order("name_ar", { ascending: true });
        if (data) setProfessionsList(data as DbProfessionRow[]);
      } catch (e) {
        console.log("Error fetching professions filter:", e);
      }
    })();
  }, []);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("app_applications")
        .select(`
          id,
          applicant_user_id,
          full_name,
          ad_title,
          phone,
          nationality_code,
          experience_years,
          apply_case,
          applicant_category,
          profession_other_title,
          created_at,
          views_count,
          pin_status,
          pin_expires_at,
          pinned_at,
          profession_id,
          governorate_id,
          profession:app_professions(id, name_ar, name_en)
        `)
        .in("status", ["pending", "active", "reviewed", "accepted"])
        .order("created_at", { ascending: false });

      if (activeCountry?.market_code) {
        query = query.eq("market_code", activeCountry.market_code);
      }

      if (isGcc) {
        query = query.eq("applicant_category", "gcc_citizen");
      } else {
        query = query.eq("applicant_category", "no_nationality");
      }

      const { data, error } = await query;

      if (error) throw error;

      const rows = (data || []) as any[];
      const ids = rows.map((r) => r.id);
      const avatarMap = await fetchAvatarsForApplications(ids);

      const mapped: AdItem[] = rows.map((r) => {
        const profName = isRTL
          ? r.profession?.name_ar || r.profession_other_title || r.ad_title || "غير محدد"
          : r.profession?.name_en || r.profession_other_title || r.ad_title || "Unspecified";

        return {
          id: r.id,
          applicantUserId: r.applicant_user_id,
          fullName: r.full_name || (isRTL ? "متقدم" : "Applicant"),
          adTitle: r.ad_title || profName,
          role: profName,
          phone: r.phone,
          nationalityCode: r.nationality_code || "",
          nationalityLabel: isGcc
            ? (isRTL ? "مواطن خليجي" : "GCC Citizen")
            : (isRTL ? "غير محددي الجنسية" : "No Nationality"),
          experienceYearsRaw: r.experience_years ? String(r.experience_years) : "",
          img: avatarMap.get(r.id) || null,
          applyCase: r.apply_case,
          createdAt: r.created_at,
          viewsCount: Number(r.views_count || 0),
          pinStatus: r.pin_status,
          pinExpiresAt: r.pin_expires_at,
          pinnedAt: r.pinned_at,
          governorateId: r.governorate_id,
        };
      });

      setItems(mapped);
    } catch (e) {
      console.log("[CategoryApplicants] fetch error:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isGcc, isRTL, activeCountry?.market_code]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchApplications();
  };

  const handleStartChat = async (item: AdItem) => {
    if (!user) {
      router.push("/auth/login" as any);
      return;
    }
    if (!item.applicantUserId) {
      router.push("/chats" as any);
      return;
    }

    try {
      // Find or create chat room between authenticated company & job seeker
      const { data: existingRoom } = await supabase
        .from("app_chat_rooms")
        .select("id")
        .or(`and(user1_id.eq.${user.id},user2_id.eq.${item.applicantUserId}),and(user1_id.eq.${item.applicantUserId},user2_id.eq.${user.id})`)
        .single();

      if (existingRoom?.id) {
        router.push(`/chats/${existingRoom.id}` as any);
        return;
      }

      const { data: newRoom, error: roomErr } = await supabase
        .from("app_chat_rooms")
        .insert({
          user1_id: user.id,
          user2_id: item.applicantUserId,
          application_id: item.id,
        })
        .select("id")
        .single();

      if (!roomErr && newRoom?.id) {
        router.push(`/chats/${newRoom.id}` as any);
      } else {
        router.push("/chats" as any);
      }
    } catch (err) {
      console.log("Error opening chat:", err);
      router.push("/chats" as any);
    }
  };

  const filteredItems = useMemo(() => {
    let result = items;
    if (selectedProfFilter) {
      const profNameAr = (selectedProfFilter.name_ar || "").toLowerCase();
      const profNameEn = (selectedProfFilter.name_en || "").toLowerCase();
      result = result.filter(
        (i) => i.role.toLowerCase().includes(profNameAr) || i.role.toLowerCase().includes(profNameEn)
      );
    }
    if (selectedProfKeyword.trim()) {
      const kw = selectedProfKeyword.trim().toLowerCase();
      result = result.filter(
        (i) => i.role.toLowerCase().includes(kw) || i.adTitle.toLowerCase().includes(kw)
      );
    }
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      result = result.filter(
        (i) =>
          i.fullName.toLowerCase().includes(q) ||
          i.role.toLowerCase().includes(q) ||
          i.adTitle.toLowerCase().includes(q)
      );
    }
    if (governorateFilter !== "all") {
      result = result.filter((i) => i.governorateId === governorateFilter);
    }
    return result;
  }, [items, selectedProfFilter, selectedProfKeyword, searchText, governorateFilter]);

  const headerTitle = isGcc
    ? isRTL ? "طلبات مواطني دول مجلس التعاون" : "GCC Citizens Applications"
    : isRTL ? "طلبات غير محددي الجنسية" : "No Nationality Applications";

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      {/* Header */}
      <LinearGradient colors={[GRAD_HEADER_T, GRAD_HEADER_B]} style={[styles.header, { paddingTop: insets.top + 2 }]}>
        <View style={[styles.headerRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
            activeOpacity={0.8}
          >
            <Feather name="arrow-left" size={16} color="#FFFFFF" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
        </View>

        <View style={styles.headerTextStackWrap}>
          <Text style={styles.headerTitleText} numberOfLines={1}>
            {headerTitle}
          </Text>
        </View>
      </LinearGradient>

      {banners.length > 0 && (
        <View style={styles.bannerWrap}>
          <ImageBannerCarousel banners={banners} aspectRatio={2.5} />
        </View>
      )}

      {/* Top Filter & Search Bar */}
      <View style={styles.filterContainer}>
        <View style={[styles.searchBox, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <Feather name="search" size={14} color="#9ca3af" />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder={isRTL ? "ابحث باسم المتقدم أو المهنة..." : "Search by applicant name or job..."}
            placeholderTextColor="#9ca3af"
            style={[styles.searchInput, { textAlign: isRTL ? "right" : "left" }]}
          />
        </View>

        <TouchableOpacity
          style={[styles.profFilterBtn, { flexDirection: isRTL ? "row-reverse" : "row" }]}
          onPress={() => setShowProfModal(true)}
          activeOpacity={0.8}
        >
          <Feather name="filter" size={14} color={ORANGE} />
          <Text style={styles.profFilterBtnTxt} numberOfLines={1}>
            {selectedProfFilter
              ? (isRTL ? selectedProfFilter.name_ar || selectedProfFilter.name_en : selectedProfFilter.name_en || selectedProfFilter.name_ar)
              : selectedProfKeyword
              ? (isRTL ? `مهنة: ${selectedProfKeyword}` : `Job: ${selectedProfKeyword}`)
              : (isRTL ? "جميع المهن (بحث بالكلمة)" : "All Professions (Keyword Search)")}
          </Text>
          {(selectedProfFilter || selectedProfKeyword) ? (
            <TouchableOpacity onPress={() => { setSelectedProfFilter(null); setSelectedProfKeyword(""); }}>
              <Feather name="x-circle" size={14} color="#ef4444" />
            </TouchableOpacity>
          ) : (
            <Feather name="chevron-down" size={14} color="#6b7280" />
          )}
        </TouchableOpacity>
        
        {governoratesList.length > 0 && (
          <TouchableOpacity
            style={[styles.profFilterBtn, { flexDirection: isRTL ? "row-reverse" : "row", marginTop: 8 }]}
            onPress={() => setShowGovernorateModal(true)}
            activeOpacity={0.8}
          >
            <Feather name="map-pin" size={14} color={ORANGE} />
            <Text style={styles.profFilterBtnTxt} numberOfLines={1}>
              {governorateFilter === "all"
                ? (isRTL ? (activeCountry?.market_code === 'AE' ? "كل الإمارات" : "كل المحافظات") : (activeCountry?.market_code === 'AE' ? "All Emirates" : "All Governorates"))
                : (isRTL ? governoratesList.find(g => g.id === governorateFilter)?.name_ar : governoratesList.find(g => g.id === governorateFilter)?.name_en) || ""}
            </Text>
            {governorateFilter !== "all" ? (
              <TouchableOpacity onPress={() => setGovernorateFilter("all")}>
                <Feather name="x-circle" size={14} color="#ef4444" />
              </TouchableOpacity>
            ) : (
              <Feather name="chevron-down" size={14} color="#6b7280" />
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Applicant Cards List */}
      {loading ? (
        <View style={styles.centerWrap}>
          <ActivityIndicator size="large" color={ORANGE} />
          <Text style={{ marginTop: 10, color: "#6b7280" }}>{isRTL ? "جاري تحميل الطلبات..." : "Loading applications..."}</Text>
        </View>
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id}
          numColumns={3}
          contentContainerStyle={styles.listContent}
          columnWrapperStyle={{ gap: GAP, marginBottom: GAP }}
          refreshing={refreshing}
          onRefresh={onRefresh}
          ListEmptyComponent={
            <View style={styles.centerWrap}>
              <Feather name="inbox" size={48} color="#d1d5db" />
              <Text style={{ marginTop: 12, fontSize: 15, color: "#6b7280", fontWeight: "600" }}>
                {isRTL ? "لا توجد طلبات متاحة حالياً" : "No applications found"}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.card}
              activeOpacity={0.9}
              onPress={() => router.push({
                pathname: "/companies/sectors/[sector]/ad-details",
                params: { applicationId: item.id, fullName: item.fullName, role: item.role, nationality: item.nationalityLabel, caseType: item.applyCase }
              } as any)}
            >
              <PinBadge
                isPinned={item.pinStatus === "active" && !!item.pinExpiresAt && new Date(item.pinExpiresAt).getTime() > Date.now()}
                isRTL={isRTL}
                compact
                overlay
              />

              <View style={styles.avatarWrap}>
                <Image
                  source={{ uri: item.img || "https://images.unsplash.com/photo-1603415526960-f7e0325d5c3f?fit=crop&w=400&q=80" }}
                  style={styles.avatar}
                  resizeMode="cover"
                />
              </View>

              <View style={styles.cardContent}>
                <Text style={[styles.roleTxt, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
                  {item.role}
                </Text>

                <Text style={[styles.nameTxt, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
                  {item.fullName}
                </Text>

                <Text style={[styles.metaTxt, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
                  {item.nationalityLabel}
                </Text>

                <View style={[styles.viewsRow, { justifyContent: isRTL ? "flex-end" : "flex-start" }]}>
                  <Feather name="eye" size={10} color="#6b7280" />
                  <Text style={styles.viewsTxt}>{item.viewsCount}</Text>
                </View>

                {item.experienceYearsRaw ? (
                  <View style={styles.expBadge}>
                    <Text style={styles.expBadgeTxt}>
                      {isRTL ? `${item.experienceYearsRaw} سنوات خبرة` : `${item.experienceYearsRaw} yrs exp.`}
                    </Text>
                  </View>
                ) : null}

                {/* Actions: Phone, WhatsApp, and In-App Chat */}
                <View style={styles.actionsRow}>
                  <TouchableOpacity style={styles.actionIconBtn} onPress={() => openPhone(item.phone)}>
                    <Feather name="phone" size={11} color="#2563EB" />
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.actionIconBtn} onPress={() => openWhatsApp(item.phone)}>
                    <Feather name="message-circle" size={11} color="#16A34A" />
                  </TouchableOpacity>

                  <TouchableOpacity style={[styles.actionIconBtn, styles.chatBtn]} onPress={() => handleStartChat(item)}>
                    <Feather name="message-square" size={11} color={ORANGE} />
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      {/* Professions Filter Modal */}
      <Modal visible={showProfModal} animationType="slide" transparent>
        <SafeAreaView style={styles.modalBg}>
          <View style={styles.modalContent}>
            <View style={[styles.modalHeader, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <Text style={styles.modalTitle}>{isRTL ? "تصفية حسب المهنة" : "Filter by Profession"}</Text>
              <TouchableOpacity onPress={() => setShowProfModal(false)}>
                <Feather name="x" size={22} color="#374151" />
              </TouchableOpacity>
            </View>

            <View style={styles.searchBarWrap}>
              <Feather name="search" size={18} color="#9ca3af" style={{ marginHorizontal: 8 }} />
              <TextInput
                value={profSearch}
                onChangeText={setProfSearch}
                placeholder={isRTL ? "ابحث باسم المهنة أو الكلمة..." : "Search profession or keyword..."}
                placeholderTextColor="#9ca3af"
                style={[styles.modalSearchInput, { textAlign: isRTL ? "right" : "left" }]}
              />
            </View>

            {/* Keyword Search Option Banner */}
            {profSearch.trim().length > 0 && (
              <TouchableOpacity
                style={[
                  styles.profItem,
                  {
                    backgroundColor: "#FFF7ED",
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderRadius: 10,
                    marginBottom: 10,
                    borderColor: "#FFEDC7",
                    borderWidth: 1,
                    flexDirection: isRTL ? "row-reverse" : "row",
                  },
                ]}
                onPress={() => {
                  setSelectedProfKeyword(profSearch.trim());
                  setSelectedProfFilter(null);
                  setShowProfModal(false);
                }}
                activeOpacity={0.8}
              >
                <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 8, flex: 1 }}>
                  <Feather name="search" size={16} color={ORANGE} />
                  <Text style={[styles.profName, { color: ORANGE, fontWeight: "700", flex: 1 }]} numberOfLines={1}>
                    {isRTL ? `البحث بالكلمة المفتاحية: "${profSearch.trim()}"` : `Search by keyword: "${profSearch.trim()}"`}
                  </Text>
                </View>
                {selectedProfKeyword === profSearch.trim() && <Feather name="check" size={18} color={ORANGE} />}
              </TouchableOpacity>
            )}

            <FlatList
              data={professionsList.filter(p => {
                if (isOtherProfession(p)) return false;
                if (!profSearch.trim()) return true;
                const q = profSearch.trim().toLowerCase();
                return (p.name_ar || "").toLowerCase().includes(q) || (p.name_en || "").toLowerCase().includes(q);
              })}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.profItem, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                  onPress={() => {
                    setSelectedProfFilter(item);
                    setSelectedProfKeyword("");
                    setShowProfModal(false);
                  }}
                >
                  <Text style={styles.profName}>
                    {isRTL ? item.name_ar || item.name_en : item.name_en || item.name_ar}
                  </Text>
                  {selectedProfFilter?.id === item.id && <Feather name="check" size={18} color={ORANGE} />}
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={{ padding: 24, alignItems: "center" }}>
                  <Feather name="search" size={24} color="#9CA3AF" style={{ marginBottom: 8 }} />
                  <Text style={{ color: "#6B7280", fontSize: 14, fontWeight: "600", textAlign: "center", marginBottom: 12 }}>
                    {isRTL ? "لم تظهر مهنة مطابقة بالقائمة" : "No exact matching profession found"}
                  </Text>
                  {profSearch.trim() ? (
                    <TouchableOpacity
                      style={{ backgroundColor: ORANGE, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 }}
                      onPress={() => {
                        setSelectedProfKeyword(profSearch.trim());
                        setSelectedProfFilter(null);
                        setShowProfModal(false);
                      }}
                    >
                      <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 14 }}>
                        {isRTL ? `فلترة الطلبات بالكلمة "${profSearch.trim()}"` : `Filter by keyword "${profSearch.trim()}"`}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              }
            />
          </View>
        </SafeAreaView>
      </Modal>

      {/* Governorate Filter Modal */}
      <Modal visible={showGovernorateModal} animationType="slide" transparent>
        <SafeAreaView style={styles.modalBg}>
          <View style={styles.modalContent}>
            <View style={[styles.modalHeader, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <Text style={styles.modalTitle}>
                {isRTL 
                  ? (activeCountry?.market_code === 'AE' ? "تصفية حسب الإمارة" : "تصفية حسب المحافظة") 
                  : (activeCountry?.market_code === 'AE' ? "Filter by Emirate" : "Filter by Governorate")}
              </Text>
              <TouchableOpacity onPress={() => setShowGovernorateModal(false)}>
                <Feather name="x" size={22} color="#374151" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={[{ id: "all" as any, name_ar: (activeCountry?.market_code === 'AE' ? "كل الإمارات" : "كل المحافظات"), name_en: (activeCountry?.market_code === 'AE' ? "All Emirates" : "All Governorates") }, ...governoratesList]}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.profItem, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                  onPress={() => {
                    setGovernorateFilter(item.id);
                    setShowGovernorateModal(false);
                  }}
                >
                  <Text style={[styles.profName, { textAlign: isRTL ? "right" : "left", color: governorateFilter === item.id ? ORANGE : "#374151" }]}>
                    {isRTL ? item.name_ar : item.name_en}
                  </Text>
                  {governorateFilter === item.id && <Feather name="check" size={18} color={ORANGE} />}
                </TouchableOpacity>
              )}
            />
          </View>
        </SafeAreaView>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  header: { paddingHorizontal: 14, paddingBottom: 4 },
  headerRow: { alignItems: "center", marginBottom: 1 },
  backBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.25)", alignItems: "center", justifyContent: "center" },
  headerTextStackWrap: { alignItems: "center", justifyContent: "center", marginTop: 1 },
  headerTitleText: { fontSize: 12.5, fontWeight: "800", color: "#FFFFFF", textAlign: "center" },
  bannerWrap: { marginHorizontal: 0, marginTop: 0, marginBottom: 8 },
  filterContainer: { paddingHorizontal: 12, marginVertical: 8, gap: 6 },
  searchBox: { backgroundColor: "#FFFFFF", borderWidth: 1.2, borderColor: ORANGE, borderRadius: 10, paddingHorizontal: 10, height: 40, alignItems: "center" },
  searchInput: { flex: 1, fontSize: 13, color: "#1F2937", marginHorizontal: 6 },
  profFilterBtn: { backgroundColor: "#FFFFFF", borderWidth: 1.2, borderColor: ORANGE, borderRadius: 10, paddingHorizontal: 10, height: 40, alignItems: "center", justifyContent: "space-between" },
  profFilterBtnTxt: { fontSize: 13, fontWeight: "700", color: "#374151", flex: 1, marginHorizontal: 6 },
  listContent: { paddingHorizontal: H_PADDING, paddingBottom: 30 },
  centerWrap: { flex: 1, justifyContent: "center", alignItems: "center", paddingVertical: 60 },
  card: { width: CARD_W, backgroundColor: "#FFFFFF", borderRadius: 10, borderWidth: 1, borderColor: "#F1F1F2", overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  avatarWrap: { height: CARD_IMAGE_H, width: "100%", backgroundColor: "#F3F4F6" },
  avatar: { width: "100%", height: "100%", resizeMode: "cover" },
  cardContent: { padding: 6 },
  roleTxt: { fontSize: 11, fontWeight: "800", color: "#1F2937", lineHeight: 14 },
  nameTxt: { fontSize: 10, fontWeight: "600", color: "#4B5563", marginTop: 2, lineHeight: 13 },
  metaTxt: { fontSize: 9, color: "#6B7280", marginTop: 1 },
  viewsRow: { flexDirection: "row", alignItems: "center", gap: 3, marginTop: 3 },
  viewsTxt: { fontSize: 9, color: "#6B7280" },
  expBadge: { backgroundColor: "#FFF4E6", borderRadius: 4, paddingHorizontal: 4, paddingVertical: 2, marginTop: 4, alignSelf: "flex-start" },
  expBadgeTxt: { fontSize: 8.5, fontWeight: "700", color: ORANGE },
  actionsRow: { flexDirection: "row", justifyContent: "space-around", marginTop: 6, paddingTop: 4, borderTopWidth: 1, borderTopColor: "#F3F4F6" },
  actionIconBtn: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#F3F4F6", alignItems: "center", justifyContent: "center" },
  chatBtn: { backgroundColor: "#FFF4E6" },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "80%", padding: 16 },
  modalHeader: { justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  modalTitle: { fontSize: 16, fontWeight: "800", color: "#1F2937" },
  searchBarWrap: { flexDirection: "row", alignItems: "center", backgroundColor: "#F3F4F6", borderRadius: 10, paddingHorizontal: 8, marginVertical: 8 },
  modalSearchInput: { flex: 1, paddingVertical: 10, fontSize: 14, color: "#1F2937" },
  profItem: { justifyContent: "space-between", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  profName: { fontSize: 15, fontWeight: "600", color: "#374151" },
});
