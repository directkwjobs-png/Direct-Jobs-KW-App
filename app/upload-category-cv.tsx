// app/upload-category-cv.tsx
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
import { Feather } from "@expo/vector-icons";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import * as FileSystem from "expo-file-system/legacy";
import { Buffer } from "buffer";
import * as ImageManipulator from "expo-image-manipulator";

import { useAuth, isGccNationality, isSaudiNationality, isNoNationality, getUserRole } from "@/contexts/AuthContext";
import { useMarket } from "@/contexts/MarketContext";
import { useI18n, useT, getLocalizedProfessionName, getLocalizedGroupName, getLocalizedSectorName } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";
import { isOtherProfession } from "@/constants/types";
import {
  invalidFieldMessage,
  missingFieldsMessage,
  requiredFieldMessage,
} from "@/src/lib/errors/fieldMessages";

const FN_CREATE_DIRECT_AD = "create_direct_ad";
const FN_FINALIZE_ATTACHMENTS = "finalize_application_attachments";

const ORANGE = "#E47F07";
const GRAD_HEADER_T = "#FF9C27";
const GRAD_HEADER_B = "#FFEDC7";

import { DialCode, GLOBAL_DIAL_CODES, getDialCodeForMarket } from "@/src/constants/middleEastDialCodes";

type PickedFile = { name: string; uri: string; mime?: string; size?: number };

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
};

function toEnglishDigits(input: string) {
  const map: Record<string, string> = {
    "٠": "0","١": "1","٢": "2","٣": "3","٤": "4","٥": "5","٦": "6","٧": "7","٨": "8","٩": "9",
    "۰": "0","۱": "1","۲": "2","۳": "3","۴": "4","۵": "5","۶": "6","۷": "7","۸": "8","۹": "9",
  };
  return (input || "").replace(/[٠-٩۰-۹]/g, (d) => map[d] ?? d);
}

function buildPhone(country: { dial?: string; dialCode?: string }, phoneLocal: string): string | null {
  const local = toEnglishDigits(phoneLocal).replace(/[^\d]/g, "");
  if (!local) return null;
  const dialDigits = toEnglishDigits(country?.dialCode || country?.dial || "").replace(/[^\d]/g, "");
  if (!dialDigits) return null;
  const normalizedLocal = local.replace(/^0+/, "");
  const fullDigits = `${dialDigits}${normalizedLocal}`;
  if (fullDigits.length < 8 || fullDigits.length > 15) return null;
  return `+${fullDigits}`;
}

export default function UploadCategoryCvScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string; mode?: string; sector?: string; professionId?: string; groupId?: string }>();
  const category = params.category || params.mode || "gcc";
  const isGcc = category === "gcc" || category === "gcc_citizen";
  const isSaudi = category === "saudi" || category === "saudi_citizen";
  const isNoNationalityCategory = category === "no_nationality";
  const sectorCode = params.sector || "";

  const t = useT();
  const { dir, lang } = useI18n();
  const isRTL = dir === "rtl";
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { activeCountry } = useMarket();

  // If no sector was passed, redirect back to sectors/select
  useEffect(() => {
    if (!sectorCode) {
      router.replace({
        pathname: "/sectors/select",
        params: { mode: category },
      } as any);
    }
  }, [sectorCode, category, router]);

  // Sector info
  type DbSectorDetails = {
    code: string;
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
  };
  const [sectorDetails, setSectorDetails] = useState<DbSectorDetails | null>(null);

  useEffect(() => {
    if (!sectorCode) return;
    (async () => {
      const { data } = await supabase
        .from("app_sectors")
        .select("code, name_ar, name_en, name_hi, name_ur, name_bn, name_tl, name_in, name_ml, name_te, name_ta")
        .eq("code", sectorCode)
        .maybeSingle();
      if (data) setSectorDetails(data);
    })();
  }, [sectorCode]);

  // Form State
  const [fullName, setFullName] = useState(user?.fullName || (user as any)?.user_metadata?.full_name || "");
  const [phoneLocal, setPhoneLocal] = useState("");
  const [selectedCountry, setSelectedCountry] = useState<DialCode>(() =>
    getDialCodeForMarket(activeCountry?.market_code)
  );

  useEffect(() => {
    if (activeCountry?.market_code) {
      setSelectedCountry(getDialCodeForMarket(activeCountry.market_code));
    }
  }, [activeCountry?.market_code]);
  const [age, setAge] = useState("");
  const [experienceYears, setExperienceYears] = useState("");
  const [bio, setBio] = useState("");
  const [photo, setPhoto] = useState<PickedFile | null>(null);
  const [cvFile, setCvFile] = useState<PickedFile | null>(null);
  const [certFile, setCertFile] = useState<PickedFile | null>(null);

  // Group (Sub-sector) state
  type DbGroupRow = {
    id: number;
    sector_code: string;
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
    sort_order?: number;
  };
  const [groupsList, setGroupsList] = useState<DbGroupRow[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<DbGroupRow | null>(null);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [loadingGroups, setLoadingGroups] = useState(false);

  // Maps linking professions and groups
  const [profToGroupMap, setProfToGroupMap] = useState<Map<number, number>>(new Map());
  const [groupToProfsMap, setGroupToProfsMap] = useState<Map<number, Set<number>>>(new Map());

  // Professions Search Dropdown State
  const [professionsList, setProfessionsList] = useState<DbProfessionRow[]>([]);
  const [professionSearch, setProfessionSearch] = useState("");
  const [selectedProfession, setSelectedProfession] = useState<DbProfessionRow | null>(null);
  const [customProfession, setCustomProfession] = useState("");
  const [showProfessionModal, setShowProfessionModal] = useState(false);
  const [loadingProfessions, setLoadingProfessions] = useState(false);

  const OTHER_PROFESSION_ITEM: DbProfessionRow = useMemo(() => ({
    id: -1,
    sector_code: sectorCode || "other",
    profession_code: "other",
    name_key: "other",
    name_ar: isRTL ? "مهنة أخرى (إدخال يدوي)" : "Other profession (Custom Entry)",
    name_en: "Other profession (Custom Entry)",
  }), [isRTL, sectorCode]);

  const isCustomProfession = useMemo(() => {
    if (!selectedProfession) return false;
    return selectedProfession.id === -1 || isOtherProfession(selectedProfession);
  }, [selectedProfession]);

  // General Loading & Country Modal State
  const [showCountryModal, setShowCountryModal] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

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
      setLoadingGovernorates(true);
      try {
        const { data, error } = await supabase
          .from("app_governorates")
          .select("id, name_en, name_ar")
          .eq("market_code", activeCountry.market_code)
          .order("sort_order", { ascending: true });
        if (mounted && !error && data) {
          setGovernoratesList(data);
          // If previously selected governorate is not in the new list, clear it
          setSelectedGovernorate((prev) => {
            if (prev && !data.find((g) => g.id === prev.id)) return null;
            return prev;
          });
        }
      } catch (err) {
        console.log("[UploadCategoryCv] Error fetching governorates:", err);
      } finally {
        if (mounted) setLoadingGovernorates(false);
      }
    })();
    return () => { mounted = false; };
  }, [activeCountry?.market_code]);

  // App Plan State (app_plans table injection)
  type AppPlan = {
    id: string;
    name_ar?: string | null;
    name_en?: string | null;
    duration_days?: number | null;
    price?: number | null;
  };
  const [activePlan, setActivePlan] = useState<AppPlan | null>(null);
  const [isFirstAd, setIsFirstAd] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState(true);

  const userRole = useMemo(() => getUserRole(user as any), [user]);
  const isAdvertiser = userRole === "advertiser";

  // 0. Restriction Guard: Advertiser accounts cannot upload CVs
  useEffect(() => {
    if (isAdvertiser) {
      Alert.alert(
        isRTL ? "تنبيه" : "Access Restricted",
        isRTL
          ? "عذراً، حسابات المعلنين غير مصرح لها برفع السير الذاتية."
          : "Sorry, advertiser accounts cannot upload CVs.",
        [{ text: isRTL ? "حسناً" : "OK", onPress: () => router.replace("/" as any) }]
      );
    }
  }, [isAdvertiser, isRTL, router]);

  // 1. Restriction Guard: GCC section requires logged-in user with GCC nationality, Saudi section requires Saudi, No-Nationality requires BN
  useEffect(() => {
    if (isGcc) {
      const hasGccNat = user && isGccNationality(user.nationality);
      if (!hasGccNat) {
        Alert.alert(
          isRTL ? "تنبيه" : "Access Restricted",
          isRTL
            ? "عذراً، قسم رفع السيرة الذاتية مخصص فقط لمواطني دول مجلس التعاون الخليجي."
            : "Sorry, this CV upload section is reserved for GCC citizens only.",
          [{ text: isRTL ? "حسناً" : "OK", onPress: () => router.replace("/" as any) }]
        );
      }
    } else if (isSaudi) {
      const hasSaudiNat = user && isSaudiNationality(user.nationality);
      if (!hasSaudiNat) {
        Alert.alert(
          isRTL ? "تنبيه" : "Access Restricted",
          isRTL
            ? "عذراً، قسم رفع السيرة الذاتية مخصص فقط للمواطنين السعوديين."
            : "Sorry, this CV upload section is reserved for Saudi citizens only.",
          [{ text: isRTL ? "حسناً" : "OK", onPress: () => router.replace("/" as any) }]
        );
      }
    } else if (isNoNationalityCategory) {
      const hasNoNat = user && isNoNationality(user.nationality);
      if (!hasNoNat) {
        Alert.alert(
          isRTL ? "تنبيه" : "Access Restricted",
          isRTL
            ? "عذراً، قسم رفع السيرة الذاتية مخصص فقط لفئة غير محددي الجنسية."
            : "Sorry, this CV upload section is reserved for No-Nationality applicants only.",
          [{ text: isRTL ? "حسناً" : "OK", onPress: () => router.replace("/" as any) }]
        );
      }
    }
  }, [isGcc, isSaudi, isNoNationalityCategory, user, isRTL, router]);

  // 2. Fetch Active Plan from app_plans table dynamically based on user ad history
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoadingPlan(true);
      try {
        let firstAdEligible = false;
        const isOutside = category.startsWith("outside_");

        if (user?.id) {
          const { count } = await supabase
            .from("app_applications")
            .select("id", { count: "exact", head: true })
            .eq("applicant_user_id", user.id);
          firstAdEligible = (count ?? 0) === 0 && !isOutside;
        }

        let planData: AppPlan | null = null;

        if (isOutside) {
          const { data: outsidePlan } = await supabase
            .from("app_plans")
            .select("id, name_ar, name_en, duration_days, price, plan_key")
            .eq("is_active", true)
            .eq("plan_key", "outside_application")
            .limit(1)
            .maybeSingle();
          planData = outsidePlan as AppPlan;
        } else if (firstAdEligible) {
          const { data: firstAdPlan } = await supabase
            .from("app_plans")
            .select("id, name_ar, name_en, duration_days, price, plan_key")
            .eq("is_active", true)
            .or("plan_key.eq.first_ad,name_en.ilike.First Ad,name_ar.ilike.%الأول%,price.eq.0")
            .order("sort_order", { ascending: true })
            .limit(1)
            .maybeSingle();
          planData = firstAdPlan as AppPlan;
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
          planData = publishPlan as AppPlan;

          if (!planData) {
            const { data: fallbackPlan } = await supabase
              .from("app_plans")
              .select("id, name_ar, name_en, duration_days, price, plan_key")
              .eq("is_active", true)
              .order("sort_order", { ascending: true })
              .limit(1)
              .maybeSingle();
            planData = fallbackPlan as AppPlan;
          }
        }

        // Truly free ONLY if user was eligible AND the resolved plan is actually free
        const isFree = Boolean(firstAdEligible && planData && (Number(planData.price) === 0 || planData.name_en === "First Ad" || (planData as any).plan_key === "first_ad" || (planData.name_ar && planData.name_ar.includes("الأول"))));
        if (mounted) {
          setIsFirstAd(isFree);
          setActivePlan(planData);
        }
      } catch (err) {
        console.log("[UploadCategoryCv] Error fetching active plan:", err);
        if (mounted) {
          setActivePlan(null);
          setIsFirstAd(false);
        }
      } finally {
        if (mounted) setLoadingPlan(false);
      }
    })();
    return () => { mounted = false; };
  }, [user]);

  // Fetch Groups for Sector
  useEffect(() => {
    let mounted = true;
    if (!sectorCode) return;

    (async () => {
      setLoadingGroups(true);
      try {
        const [groupsRes, groupProfsRes] = await Promise.all([
          supabase
            .from("app_sector_groups")
            .select("id, sector_code, name_ar, name_en, name_hi, name_ur, name_bn, name_tl, name_in, name_ml, name_te, name_ta, sort_order")
            .eq("sector_code", sectorCode)
            .eq("is_active", true)
            .order("sort_order", { ascending: true }),
          supabase
            .from("app_group_professions")
            .select("group_id, profession_id, sort_order"),
        ]);

        if (!mounted) return;

        const p2g = new Map<number, number>();
        const g2p = new Map<number, Set<number>>();

        if (groupProfsRes.data) {
          for (const item of groupProfsRes.data) {
            const gId = Number(item.group_id);
            const pId = Number(item.profession_id);
            p2g.set(pId, gId);
            if (!g2p.has(gId)) g2p.set(gId, new Set());
            g2p.get(gId)!.add(pId);
          }
        }
        setProfToGroupMap(p2g);
        setGroupToProfsMap(g2p);

        if (groupsRes.data) {
          setGroupsList(groupsRes.data as DbGroupRow[]);
          if (params.groupId) {
            const g = groupsRes.data.find((x) => String(x.id) === String(params.groupId));
            if (g) setSelectedGroup(g);
          }
        }
      } catch (e) {
        console.log("[UploadCategoryCv] Error fetching groups:", e);
      } finally {
        if (mounted) setLoadingGroups(false);
      }
    })();

    return () => { mounted = false; };
  }, [sectorCode, params.groupId]);

  // Fetch Professions for Sector
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoadingProfessions(true);
      try {
        let query = supabase
          .from("app_professions")
          .select("id, sector_code, profession_code, name_key, name_ar, name_en, name_hi, name_ur, name_bn, name_tl, name_in, name_ml, name_te, name_ta, is_active")
          .eq("is_active", true)
          .order("name_ar", { ascending: true });

        if (sectorCode) {
          query = query.eq("sector_code", sectorCode);
        }

        const { data, error } = await query;

        if (!error && data && mounted) {
          setProfessionsList(data as DbProfessionRow[]);
          if (params.professionId) {
            const p = data.find((x) => String(x.id) === String(params.professionId));
            if (p) {
              setSelectedProfession(p as DbProfessionRow);
              const gid = profToGroupMap.get(p.id);
              if (gid) {
                const g = groupsList.find((item) => item.id === gid);
                if (g) setSelectedGroup(g);
              }
            }
          }
        }
      } catch (err) {
        console.log("[UploadCategoryCv] Error fetching professions:", err);
      } finally {
        if (mounted) setLoadingProfessions(false);
      }
    })();
    return () => { mounted = false; };
  }, [sectorCode, params.professionId, profToGroupMap, groupsList]);

  const filteredProfessions = useMemo(() => {
    let list = professionsList.filter((p) => !isOtherProfession(p));

    if (selectedGroup && groupToProfsMap.has(selectedGroup.id)) {
      const allowedIds = groupToProfsMap.get(selectedGroup.id)!;
      list = list.filter((p) => allowedIds.has(p.id));
    }

    const baseList = [OTHER_PROFESSION_ITEM, ...list];
    if (!professionSearch.trim()) return baseList;
    const q = professionSearch.trim().toLowerCase();
    return baseList.filter((p) => {
      const localized = (getLocalizedProfessionName(p, lang) || "").toLowerCase();
      const ar = (p.name_ar || "").toLowerCase();
      const en = (p.name_en || "").toLowerCase();
      const key = (p.name_key || "").toLowerCase();
      return localized.includes(q) || ar.includes(q) || en.includes(q) || key.includes(q);
    });
  }, [professionsList, selectedGroup, groupToProfsMap, professionSearch, OTHER_PROFESSION_ITEM, lang]);

  const handleSelectProfession = (p: DbProfessionRow) => {
    setSelectedProfession(p);
    setShowProfessionModal(false);
    setProfessionSearch("");
    setFieldErrors((prev) => ({ ...prev, profession: "" }));

    // SMART AUTO-FILL:
    // If profession selected before the group profession, automatically fill group profession directly with parent sub-sector
    if (p.id !== -1) {
      const parentGroupId = profToGroupMap.get(p.id);
      if (parentGroupId) {
        const matchedGroup = groupsList.find((g) => g.id === parentGroupId);
        if (matchedGroup && selectedGroup?.id !== matchedGroup.id) {
          setSelectedGroup(matchedGroup);
        }
      }
    }
  };

  const handleSelectGroup = (g: DbGroupRow | null) => {
    setSelectedGroup(g);
    setShowGroupModal(false);

    // If current profession does not belong to the newly selected group, reset it (unless it's 'other')
    if (g && selectedProfession && selectedProfession.id !== -1) {
      const allowedIds = groupToProfsMap.get(g.id);
      if (allowedIds && !allowedIds.has(selectedProfession.id)) {
        setSelectedProfession(null);
      }
    }
  };

  const pickPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
      });
      if (!res.canceled && res.assets?.[0]) {
        const asset = res.assets[0];
        setPhoto({
          name: asset.fileName || `photo_${Date.now()}.jpg`,
          uri: asset.uri,
          mime: "image/jpeg",
          size: asset.fileSize,
        });
      }
    } catch (e) {
      console.log("pickPhoto error", e);
    }
  };

  const pickCv = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
      });
      if (!res.canceled && res.assets?.[0]) {
        const asset = res.assets[0];
        setCvFile({
          name: asset.name,
          uri: asset.uri,
          mime: asset.mimeType || "application/pdf",
          size: asset.size,
        });
      }
    } catch (e) {
      console.log("pickCv error", e);
    }
  };

  const pickCert = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/*"],
      });
      if (!res.canceled && res.assets?.[0]) {
        const asset = res.assets[0];
        setCertFile({
          name: asset.name,
          uri: asset.uri,
          mime: asset.mimeType || "application/pdf",
          size: asset.size,
        });
      }
    } catch (e) {
      console.log("pickCert error", e);
    }
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!fullName.trim()) errs.fullName = requiredFieldMessage(isRTL ? "الاسم الكامل" : "Full Name", isRTL);
    if (!selectedProfession) {
      errs.profession = requiredFieldMessage(isRTL ? "المسمى الوظيفي / المهنة" : "Job Title / Profession", isRTL);
    } else if (isCustomProfession && !customProfession.trim()) {
      errs.customProfession = requiredFieldMessage(isRTL ? "أدخل مسمى مهنتك الخاصة" : "Enter your custom job title", isRTL);
    }
    const fullPhone = buildPhone(selectedCountry, phoneLocal);
    if (!fullPhone) errs.phone = invalidFieldMessage(isRTL ? "رقم الهاتف" : "Phone Number", isRTL);
    if (!selectedGovernorate) {
      errs.governorate = requiredFieldMessage(
        isRTL 
          ? (activeCountry?.market_code === 'AE' ? t("forms.emirate") : t("forms.governorate"))
          : (activeCountry?.market_code === 'AE' ? t("forms.emirate") : t("forms.governorate")), 
        isRTL
      );
    }
    if (!photo) {
      errs.photo = requiredFieldMessage(isRTL ? "الصورة الشخصية" : "Personal Photo", isRTL);
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) {
      const errList: string[] = [];
      if (!photo) errList.push(isRTL ? "الصورة الشخصية" : "Personal Photo");
      if (!fullName.trim()) errList.push(isRTL ? "الاسم الكامل" : "Full Name");
      if (!selectedProfession) errList.push(isRTL ? "المسمى الوظيفي" : "Job Title");
      const fullPhone = buildPhone(selectedCountry, phoneLocal);
      if (!fullPhone) errList.push(isRTL ? "رقم الهاتف" : "Phone Number");
      if (!selectedGovernorate) errList.push(activeCountry?.market_code === 'AE' ? t("forms.emirate") : t("forms.governorate"));

      Alert.alert(
        isRTL ? "تنبيه" : "Validation Error",
        missingFieldsMessage(errList.length ? errList : [isRTL ? "الصورة الشخصية والاسم والمهنة ورقم الهاتف" : "Photo, name, profession and phone"], isRTL)
      );
      return;
    }

    setSubmitting(true);
    try {
      const fullPhone = buildPhone({ dial: selectedCountry.dialCode }, phoneLocal);
      const attachments = [];
      if (photo) attachments.push({ kind: "photo", original_name: photo.name || "photo.jpg", mime_type: photo.mime || "image/jpeg", size_bytes: photo.size || 0 });
      if (cvFile) attachments.push({ kind: "cv", original_name: cvFile.name || "cv.pdf", mime_type: cvFile.mime || "application/pdf", size_bytes: cvFile.size || 0 });
      if (certFile) attachments.push({ kind: "certificate", original_name: certFile.name || "certificate.pdf", mime_type: certFile.mime || "application/pdf", size_bytes: certFile.size || 0 });

      const customTitleClean = customProfession.trim();
      const defaultTitle = isCustomProfession
        ? customTitleClean
        : (getLocalizedProfessionName(selectedProfession, lang) || (isRTL ? "سيرة ذاتية" : "CV"));

      const finalSectorCode = sectorCode || selectedProfession?.sector_code || "other";
      const finalProfessionId = isCustomProfession || (selectedProfession?.id ?? -1) < 0 ? null : selectedProfession?.id;
      const finalGroupId = selectedGroup?.id || (selectedProfession?.id ? profToGroupMap.get(selectedProfession.id) : null) || null;

      const payload = {
        mode: isGcc ? "gcc" : isSaudi ? "saudi" : "no_nationality",
        apply_case: isGcc ? "gcc" : isSaudi ? "saudi" : "no_nationality",
        applicant_category: isGcc ? "gcc_citizen" : isSaudi ? "saudi_citizen" : "no_nationality",
        sector_code: finalSectorCode,
        group_id: finalGroupId,
        profession_id: finalProfessionId,
        profession_other_title: isCustomProfession ? customTitleClean : null,
        ad_title: defaultTitle,
        ad_duration: planDaysToAdDuration(activePlan?.duration_days),
        full_name: fullName.trim(),
        phone: fullPhone,
        age: age.trim() || null,
        nationality_code: isGcc ? (((selectedCountry as any).iso2 || (selectedCountry as any).code || "GCC").slice(0, 5)) : isSaudi ? "SA" : "BN",
        experience_years: experienceYears ? String(experienceYears) : null,
        bio: bio.trim() || null,
        attachments,
        market_code: activeCountry?.market_code || "KW",
        governorate_id: selectedGovernorate?.id || null,
      };

      let applicationId: string | null = null;
      let uploads: any[] = [];

      const { data, error } = await supabase.functions.invoke(FN_CREATE_DIRECT_AD, { body: payload });

      if (data?.ok && data?.application_id) {
        applicationId = data.application_id || data.applicationId;
        uploads = data.uploads || [];
      } else {
        console.log("[UploadCategoryCv] Edge function unavailable/failed, executing direct DB insert...");
        const cleanPhone = (fullPhone || "").replace(/\D/g, "");
        const finalApplyCase = isSaudi ? "saudi" : (isGcc || isNoNationalityCategory) ? "inside" : "outside";
        const applicantCategory = isGcc ? "gcc_citizen" : isSaudi ? "saudi_citizen" : "no_nationality";

        const isFree = isFirstAd;
        const price = isFree ? 0 : Number(activePlan?.price || 0);
        const durationDays = Number(activePlan?.duration_days || 30);
        const status = isFree ? "active" : "pending";
        const paymentStatus = isFree ? "paid" : "pending";
        const expiresAt = isFree
          ? new Date(Date.now() + durationDays * 86400 * 1000).toISOString()
          : null;

        const dbInsert = await supabase
          .from("app_applications")
          .insert({
            mode: "direct_ad",
            status,
            applicant_user_id: user?.id,
            sector_code: finalSectorCode,
            group_id: finalGroupId,
            profession_id: finalProfessionId,
            profession_other_title: isCustomProfession ? customTitleClean : null,
            apply_case: finalApplyCase,
            applicant_category: applicantCategory,
            ad_title: defaultTitle,
            ad_duration: planDaysToAdDuration(activePlan?.duration_days),
            expires_at: expiresAt,
            full_name: fullName.trim(),
            phone: cleanPhone,
            email: user?.email || null,
            age: age.trim() || null,
            nationality_code: isGcc ? (((selectedCountry as any).iso2 || (selectedCountry as any).code || "GCC").slice(0, 5)) : isSaudi ? "SA" : "BN",
            experience_years: experienceYears ? String(experienceYears) : null,
            bio: bio.trim() || null,
            payment_status: paymentStatus,
            payment_amount: price * (activeCountry?.exchange_rate || 1),
            currency: activeCountry?.currency_code || "KWD",
            market_code: activeCountry?.market_code || "KW",
            governorate_id: selectedGovernorate?.id || null,
          })
          .select("id")
          .single();

        if (dbInsert.error || !dbInsert.data?.id) {
          console.error("[UploadCategoryCv] Direct DB Insert error:", dbInsert.error);
          const errDetail = dbInsert.error
            ? `[DB Error ${dbInsert.error.code || ''}]: ${dbInsert.error.message} ${dbInsert.error.details || dbInsert.error.hint || ''}`
            : "Insert failed";
          throw new Error(errDetail);
        }

        applicationId = dbInsert.data.id;
      }

      // Upload binary files to signed URLs if returned
      for (const u of uploads) {
        let fileToUpload: PickedFile | null = null;
        if (u.kind === "photo") fileToUpload = photo;
        else if (u.kind === "cv") fileToUpload = cvFile;
        else if (u.kind === "certificate") fileToUpload = certFile;

        if (fileToUpload?.uri && u.signedUrl) {
          try {
            const base64 = await FileSystem.readAsStringAsync(fileToUpload.uri, {
              encoding: FileSystem.EncodingType.Base64,
            });
            const buffer = Buffer.from(base64, "base64");
            await fetch(u.signedUrl, {
              method: "PUT",
              headers: { "Content-Type": u.mime_type || "application/octet-stream" },
              body: buffer,
            });

            if (u.kind === "photo" && u.storage_bucket && u.storage_path) {
              try {
                let photoUrl: string | null = null;
                const { data: signed } = await supabase.storage.from(u.storage_bucket).createSignedUrl(u.storage_path, 86400 * 30);
                if (signed?.signedUrl) photoUrl = signed.signedUrl;
                else photoUrl = supabase.storage.from(u.storage_bucket).getPublicUrl(u.storage_path).data?.publicUrl || null;
                if (photoUrl) {
                  await supabase.auth.updateUser({ data: { avatar_url: photoUrl, avatar: photoUrl } });
                }
              } catch (e) {
                console.log("[UploadCategoryCv] update avatar err:", e);
              }
            }
          } catch (upErr) {
            console.log(`Failed to upload ${u.kind} file:`, upErr);
          }
        }
      }

      // If direct DB insert fallback (uploads was empty) and photo was picked:
      if ((!uploads || uploads.length === 0) && photo?.uri && applicationId) {
        try {
          const ext = photo.name.split(".").pop() || "jpg";
          const safeName = `photo_${Date.now()}.${ext}`;
          const storagePath = `applications/${applicationId}/${safeName}`;
          const base64 = await FileSystem.readAsStringAsync(photo.uri, { encoding: FileSystem.EncodingType.Base64 });
          const buffer = Buffer.from(base64, "base64");
          await supabase.storage.from("applications").upload(storagePath, buffer, {
            contentType: photo.mime || "image/jpeg",
            upsert: true,
          });
          const { data: signed } = await supabase.storage.from("applications").createSignedUrl(storagePath, 86400 * 30);
          const photoUrl = signed?.signedUrl || supabase.storage.from("applications").getPublicUrl(storagePath).data?.publicUrl;
          if (photoUrl) {
            await supabase.auth.updateUser({ data: { avatar_url: photoUrl, avatar: photoUrl } });
          }
          await supabase.from("app_application_attachments").insert({
            application_id: applicationId,
            kind: "photo",
            storage_bucket: "applications",
            storage_path: storagePath,
            original_name: photo.name,
            mime_type: photo.mime || "image/jpeg",
            size_bytes: photo.size || null,
          });
        } catch (e) {
          console.log("[UploadCategoryCv] direct photo upload error:", e);
        }
      }

      if (applicationId) {
        await supabase.functions.invoke(FN_FINALIZE_ATTACHMENTS, { body: { application_id: applicationId } });
      }

      const planPrice = Number(activePlan?.price || 0);
      if (applicationId && planPrice > 0 && !data?.is_free) {
        router.replace({
          pathname: "/jobs/payment" as any,
          params: { applicationId },
        } as any);
        return;
      }

      Alert.alert(
        isRTL ? "تم بنجاح" : "Success",
        isFirstAd || data?.is_free
          ? (isRTL ? "تم نشر سيرتك الذاتية مجاناً بنجاح بنظام المتقدمين!" : "Your CV has been published for free successfully!")
          : (isRTL ? "تم رفع سيرتك الذاتية بنجاح بنظام المتقدمين!" : "Your CV has been successfully uploaded!"),
        [{ text: isRTL ? "حسناً" : "OK", onPress: () => router.replace("/" as any) }]
      );
    } catch (err: any) {
      console.log("[UploadCategoryCv] submission error:", err);
      Alert.alert(isRTL ? "خطأ" : "Error", err?.message || (isRTL ? "فشل حفظ البيانات" : "Failed to save application"));
    } finally {
      setSubmitting(false);
    }
  };

  const titleText = isGcc
    ? isRTL ? "ارفع سيرتك الذاتية - مواطني دول مجلس التعاون" : "Upload CV - GCC Citizen"
    : isSaudi
    ? isRTL ? "ارفع سيرتك الذاتية - الكوادر السعودية" : "Upload CV - Saudi Citizen"
    : isRTL ? "ارفع سيرتك الذاتية - غير محددي الجنسية" : "Upload CV - No Nationality";

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      {/* Header */}
      <LinearGradient colors={[GRAD_HEADER_T, GRAD_HEADER_B]} style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={[styles.headerRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.8}>
            <Feather name="arrow-left" size={16} color="#FFFFFF" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
            {titleText}
          </Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Selected Sector Banner Card */}
        {sectorCode ? (
          <View style={[styles.sectorCard, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sectorCardLabel, { textAlign: isRTL ? "right" : "left" }]}>
                {isRTL ? "القطاع المختار" : "Selected Sector"}
              </Text>
              <Text style={[styles.sectorCardTitle, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={1}>
                {getLocalizedSectorName(sectorDetails, lang) || (isRTL ? sectorDetails?.name_ar || sectorCode : sectorDetails?.name_en || sectorCode)}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.changeSectorBtn}
              onPress={() => router.replace({ pathname: "/sectors/select", params: { mode: category } } as any)}
              activeOpacity={0.8}
            >
              <Text style={styles.changeSectorBtnTxt}>
                {isRTL ? "تغيير القطاع" : "Change Sector"}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Full Name Input */}
        <View style={styles.fieldBlock}>
          <Text style={[styles.label, { textAlign: isRTL ? "right" : "left" }]}>
            {isRTL ? "الاسم الكامل *" : "Full Name *"}
          </Text>
          <TextInput
            value={fullName}
            onChangeText={setFullName}
            placeholder={isRTL ? "أدخل اسمك كما في الهوية" : "Enter your full name"}
            placeholderTextColor="#9ca3af"
            style={[styles.input, { textAlign: isRTL ? "right" : "left" }, fieldErrors.fullName && styles.inputError]}
          />
          {fieldErrors.fullName ? <Text style={styles.errTxt}>{fieldErrors.fullName}</Text> : null}
        </View>

        {/* Governorate / Emirate Picker */}
        <View style={styles.fieldBlock}>
          <Text style={[styles.label, { textAlign: isRTL ? "right" : "left" }]}>
            {isRTL 
               ? (activeCountry?.market_code === 'AE' ? t("forms.emirate") : t("forms.governorate")) + " *"
               : (activeCountry?.market_code === 'AE' ? t("forms.emirate") : t("forms.governorate")) + " *"}
          </Text>
          <TouchableOpacity
            style={[styles.input, styles.pickerTrigger, { flexDirection: isRTL ? "row-reverse" : "row" }, fieldErrors.governorate && styles.inputError]}
            onPress={() => setShowGovernorateModal(true)}
            activeOpacity={0.8}
            disabled={loadingGovernorates}
          >
            {loadingGovernorates ? (
              <ActivityIndicator size="small" color={ORANGE} />
            ) : (
              <Text style={[styles.pickerTriggerTxt, !selectedGovernorate && { color: "#9ca3af" }]}>
                {selectedGovernorate
                  ? (isRTL ? selectedGovernorate.name_ar : selectedGovernorate.name_en)
                  : (isRTL 
                      ? (activeCountry?.market_code === 'AE' ? t("forms.selectEmirate") : t("forms.selectGovernorate"))
                      : (activeCountry?.market_code === 'AE' ? t("forms.selectEmirate") : t("forms.selectGovernorate")))}
              </Text>
            )}
            <Feather name="chevron-down" size={18} color="#6b7280" />
          </TouchableOpacity>
          {fieldErrors.governorate ? <Text style={styles.errTxt}>{fieldErrors.governorate}</Text> : null}
        </View>

        {/* Group Profession (Sub-sector) Picker */}
        {groupsList.length > 0 && (
          <View style={styles.fieldBlock}>
            <Text style={[styles.label, { textAlign: isRTL ? "right" : "left" }]}>
              {isRTL ? "المجموعة المهنية (القسم الفرعي)" : "Profession Group (Sub-sector)"}
            </Text>
            <TouchableOpacity
              style={[styles.input, styles.pickerTrigger, { flexDirection: isRTL ? "row-reverse" : "row" }]}
              onPress={() => setShowGroupModal(true)}
              activeOpacity={0.8}
              disabled={loadingGroups}
            >
              {loadingGroups ? (
                <ActivityIndicator size="small" color={ORANGE} />
              ) : (
                <Text style={[styles.pickerTriggerTxt, !selectedGroup && { color: "#9ca3af" }]}>
                  {selectedGroup
                    ? getLocalizedGroupName(selectedGroup, lang)
                    : (isRTL ? "اختر المجموعة أو اختر المهنة مباشرة لتحديدها..." : "Select group or pick profession directly...")}
                </Text>
              )}
              <Feather name="chevron-down" size={18} color="#6b7280" />
            </TouchableOpacity>
          </View>
        )}

        {/* Job Title / Profession Picker (All Professions DB Dropdown) */}
        <View style={styles.fieldBlock}>
          <Text style={[styles.label, { textAlign: isRTL ? "right" : "left" }]}>
            {isRTL ? "المسمى الوظيفي / المهنة *" : "Job Title / Profession *"}
          </Text>
          <TouchableOpacity
            style={[styles.input, styles.pickerTrigger, { flexDirection: isRTL ? "row-reverse" : "row" }, fieldErrors.profession && styles.inputError]}
            onPress={() => setShowProfessionModal(true)}
            activeOpacity={0.8}
          >
            <Text style={[styles.pickerTriggerTxt, !selectedProfession && { color: "#9ca3af" }]}>
              {selectedProfession
                ? (getLocalizedProfessionName(selectedProfession, lang) || (isRTL ? selectedProfession.name_ar || selectedProfession.name_en : selectedProfession.name_en || selectedProfession.name_ar))
                : (isRTL ? "اختر مسمى وظيفي من جميع المهن..." : "Select profession from all jobs...")}
            </Text>
            <Feather name="chevron-down" size={18} color="#6b7280" />
          </TouchableOpacity>
          {fieldErrors.profession ? <Text style={styles.errTxt}>{fieldErrors.profession}</Text> : null}

          {/* Custom Profession TextInput (Shown when "Other Profession" or custom entry selected) */}
          {isCustomProfession && (
            <View style={{ marginTop: 10 }}>
              <Text style={[styles.label, { textAlign: isRTL ? "right" : "left" }, { color: ORANGE }]}>
                {isRTL ? "اكتب اسم مهنتك بالكامل *" : "Specify Your Custom Job Title / Profession *"}
              </Text>
              <TextInput
                value={customProfession}
                onChangeText={setCustomProfession}
                placeholder={isRTL ? "مثال: فني أجهزة طبية، مبرمج شبكات، أخصائي..." : "e.g. Medical Device Technician, Network Engineer..."}
                placeholderTextColor="#9ca3af"
                style={[styles.input, { textAlign: isRTL ? "right" : "left", borderColor: ORANGE }, fieldErrors.customProfession && styles.inputError]}
              />
              {fieldErrors.customProfession ? <Text style={styles.errTxt}>{fieldErrors.customProfession}</Text> : null}
            </View>
          )}
        </View>

        {/* Mobile Phone Input */}
        <View style={styles.fieldBlock}>
          <Text style={[styles.label, { textAlign: isRTL ? "right" : "left" }]}>
            {isRTL ? "رقم الجوال *" : "Mobile Phone *"}
          </Text>
          <View style={[styles.phoneRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <TouchableOpacity
              style={styles.countryBtn}
              onPress={() => { setShowCountryModal(true); setCountrySearch(""); }}
              activeOpacity={0.8}
            >
              <Text style={{ fontSize: 16 }}>{selectedCountry.flag}</Text>
              <Text style={styles.dialTxt}>{selectedCountry.dialCode}</Text>
            </TouchableOpacity>
            <TextInput
              value={phoneLocal}
              onChangeText={setPhoneLocal}
              placeholder="90000000"
              placeholderTextColor="#9ca3af"
              keyboardType="phone-pad"
              style={[styles.input, { flex: 1, textAlign: isRTL ? "right" : "left" }, fieldErrors.phone && styles.inputError]}
            />
          </View>
          {fieldErrors.phone ? <Text style={styles.errTxt}>{fieldErrors.phone}</Text> : null}
        </View>

        {/* Age & Experience Row */}
        <View style={[styles.rowFields, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { textAlign: isRTL ? "right" : "left" }]}>
              {isRTL ? "العمر" : "Age"}
            </Text>
            <TextInput
              value={age}
              onChangeText={setAge}
              placeholder="25"
              placeholderTextColor="#9ca3af"
              keyboardType="number-pad"
              style={[styles.input, { textAlign: isRTL ? "right" : "left" }]}
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={[styles.label, { textAlign: isRTL ? "right" : "left" }]}>
              {isRTL ? "سنوات الخبرة" : "Years of Exp."}
            </Text>
            <TextInput
              value={experienceYears}
              onChangeText={setExperienceYears}
              placeholder="5"
              placeholderTextColor="#9ca3af"
              keyboardType="number-pad"
              style={[styles.input, { textAlign: isRTL ? "right" : "left" }]}
            />
          </View>
        </View>

        {/* Bio / Summary */}
        <View style={styles.fieldBlock}>
          <Text style={[styles.label, { textAlign: isRTL ? "right" : "left" }]}>
            {isRTL ? "نبذة عنك والخبرات" : "Bio & Summary"}
          </Text>
          <TextInput
            value={bio}
            onChangeText={setBio}
            placeholder={isRTL ? "اكتب نبذة مختصرة عن مؤهلاتك ورغباتك الوظيفية..." : "Write a brief summary of your skills..."}
            placeholderTextColor="#9ca3af"
            multiline
            numberOfLines={4}
            style={[styles.input, styles.textarea, { textAlign: isRTL ? "right" : "left" }]}
          />
        </View>

        {/* Attachments Section */}
        <View style={styles.fieldBlock}>
          <Text style={[styles.label, { textAlign: isRTL ? "right" : "left" }]}>
            {isRTL ? "الصورة الشخصية والمرفقات" : "Personal Photo & Attachments"}{" "}
            <Text style={{ color: "#EF4444" }}>*</Text>
          </Text>

          <View style={styles.attachGrid}>
            <TouchableOpacity
              style={[
                styles.attachCard,
                photo && { borderColor: ORANGE, borderWidth: 1.5, backgroundColor: "#FFF7ED" },
                !photo && fieldErrors.photo && { borderColor: "#EF4444", borderWidth: 1.5, backgroundColor: "#FEF2F2" },
              ]}
              onPress={pickPhoto}
              activeOpacity={0.8}
            >
              <Feather name="image" size={24} color={photo ? ORANGE : (!photo && fieldErrors.photo ? "#EF4444" : "#6b7280")} />
              <Text
                style={[
                  styles.attachTxt,
                  photo && { color: ORANGE, fontWeight: "bold" },
                  !photo && fieldErrors.photo && { color: "#EF4444", fontWeight: "bold" },
                ]}
                numberOfLines={1}
              >
                {photo ? photo.name : (isRTL ? "+ إضافة صورة *" : "+ Add Photo *")}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.attachCard} onPress={pickCv} activeOpacity={0.8}>
              <Feather name="file-text" size={24} color={cvFile ? ORANGE : "#6b7280"} />
              <Text style={styles.attachTxt} numberOfLines={1}>
                {cvFile ? cvFile.name : (isRTL ? "+ ملف الـ CV" : "+ Upload CV")}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.attachCard} onPress={pickCert} activeOpacity={0.8}>
              <Feather name="award" size={24} color={certFile ? ORANGE : "#6b7280"} />
              <Text style={styles.attachTxt} numberOfLines={1}>
                {certFile ? certFile.name : (isRTL ? "+ شهادات" : "+ Certificate")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Publish Plan Card (Injected from app_plans table) */}
        <View style={[styles.planCard, isFirstAd && { borderColor: ORANGE, borderWidth: 1.5 }]}>
          {isFirstAd && (
            <View style={{ backgroundColor: "#fff7ed", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, alignSelf: isRTL ? "flex-end" : "flex-start", marginBottom: 8 }}>
              <Text style={{ color: ORANGE, fontSize: 12, fontWeight: "bold" }}>
                {isRTL ? "✨ إعلانك الأول مجاناً بدون رسوم!" : "✨ Your 1st Ad is FREE!"}
              </Text>
            </View>
          )}
          <View style={[styles.planHeaderRow, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 8 }}>
              <Feather name="shield" size={18} color={ORANGE} />
              <Text style={[styles.planTitle, { textAlign: isRTL ? "right" : "left" }]}>
                {isRTL
                  ? activePlan?.name_ar || (isFirstAd ? "الإعلان الأول (مجاني)" : "خطة النشر المباشر")
                  : activePlan?.name_en || (isFirstAd ? "First Ad (Free)" : "Direct Publish Plan")}
              </Text>
            </View>
            <View style={[styles.planPriceBadge, (isFirstAd || Number(activePlan?.price || 0) === 0) && { backgroundColor: "#10b981" }]}>
              <Text style={styles.planPriceTxt}>
                {loadingPlan
                  ? "..."
                  : isFirstAd || Number(activePlan?.price || 0) === 0
                  ? (isRTL ? "مجاناً" : "Free")
                  : `${Math.round(((activePlan?.price || 0) * (activeCountry?.exchange_rate || 1)) * 1000) / 1000} ${isRTL ? (activeCountry?.currency_symbol || "د.ك") : (activeCountry?.currency_code || "KWD")}`}
              </Text>
            </View>
          </View>
          <Text style={[styles.planSubTxt, { textAlign: isRTL ? "right" : "left" }]}>
            {isRTL
              ? `مدة نشر السيرة الذاتية: ${activePlan?.duration_days || 30} يوم في قسم المتقدمين`
              : `CV Publication Duration: ${activePlan?.duration_days || 30} Days in Applicants Section`}
          </Text>
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.submitBtn, submitting && { opacity: 0.7 }, isFirstAd && { backgroundColor: ORANGE }]}
          onPress={handleSubmit}
          disabled={submitting}
          activeOpacity={0.85}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBtnTxt}>
              {isFirstAd
                ? (isRTL ? "نشر السيرة الذاتية مجاناً" : "Post Free CV Ad")
                : (isRTL ? "حفظ ورفع السيرة الذاتية" : "Submit & Upload CV")}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Profession Modal (All Professions DB Dropdown) */}
      <Modal visible={showProfessionModal} animationType="slide" transparent>
        <SafeAreaView style={styles.modalBg}>
          <View style={styles.modalContent}>
            <View style={[styles.modalHeader, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <Text style={styles.modalTitle}>
                {isRTL ? "اختر المسمى الوظيفي (جميع المهن)" : "Select Job Title (All Professions)"}
              </Text>
              <TouchableOpacity onPress={() => setShowProfessionModal(false)}>
                <Feather name="x" size={22} color="#374151" />
              </TouchableOpacity>
            </View>

            <View style={styles.searchBarWrap}>
              <Feather name="search" size={18} color="#9ca3af" style={{ marginHorizontal: 8 }} />
              <TextInput
                value={professionSearch}
                onChangeText={setProfessionSearch}
                placeholder={isRTL ? "ابحث باسم المهنة..." : "Search profession name..."}
                placeholderTextColor="#9ca3af"
                style={[styles.modalSearchInput, { textAlign: isRTL ? "right" : "left" }]}
              />
            </View>

            {/* Quick Add Custom Profession Action Banner */}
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
                if (professionSearch.trim()) {
                  setCustomProfession(professionSearch.trim());
                }
                setSelectedProfession(OTHER_PROFESSION_ITEM);
                setShowProfessionModal(false);
              }}
              activeOpacity={0.8}
            >
              <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 8, flex: 1 }}>
                <Feather name="edit-3" size={16} color={ORANGE} />
                <Text style={[styles.profName, { color: ORANGE, fontWeight: "700", flex: 1 }]} numberOfLines={1}>
                  {professionSearch.trim()
                    ? (isRTL ? `+ كتابة "${professionSearch.trim()}" كمهنة خاصة` : `+ Write "${professionSearch.trim()}" as custom profession`)
                    : (isRTL ? "+ لم تجد مهنتك؟ اكتبها بنفسك" : "+ Didn't find your profession? Type it yourself")}
                </Text>
              </View>
              {selectedProfession?.id === -1 && <Feather name="check" size={18} color={ORANGE} />}
            </TouchableOpacity>

            {loadingProfessions ? (
              <ActivityIndicator color={ORANGE} style={{ marginVertical: 30 }} />
            ) : (
              <FlatList
                data={filteredProfessions}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[styles.profItem, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                    onPress={() => handleSelectProfession(item)}
                  >
                    <Text style={styles.profName}>
                      {getLocalizedProfessionName(item, lang) || (isRTL ? item.name_ar || item.name_en : item.name_en || item.name_ar)}
                    </Text>
                    {selectedProfession?.id === item.id && <Feather name="check" size={18} color={ORANGE} />}
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <View style={{ padding: 24, alignItems: "center" }}>
                    <Feather name="search" size={24} color="#9CA3AF" style={{ marginBottom: 8 }} />
                    <Text style={{ color: "#6B7280", fontSize: 14, fontWeight: "600", textAlign: "center", marginBottom: 12 }}>
                      {isRTL ? "لم تظهر نتائج بحث لمهنتك؟" : "No exact matching profession found"}
                    </Text>
                    <TouchableOpacity
                      style={{ backgroundColor: ORANGE, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 }}
                      onPress={() => {
                        if (professionSearch.trim()) setCustomProfession(professionSearch.trim());
                        setSelectedProfession(OTHER_PROFESSION_ITEM);
                        setShowProfessionModal(false);
                      }}
                    >
                      <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 14 }}>
                        {isRTL ? `إضافة "${professionSearch.trim() || "مهنة جديدة"}" كمهنة خاصة` : `Add "${professionSearch.trim() || "Custom Job"}" as your profession`}
                      </Text>
                    </TouchableOpacity>
                  </View>
                }
              />
            )}
          </View>
        </SafeAreaView>
      </Modal>

      {/* Group Modal */}
      <Modal visible={showGroupModal} animationType="slide" transparent>
        <SafeAreaView style={styles.modalBg} onTouchStart={() => setShowGroupModal(false)}>
          <View style={styles.modalContent} onTouchStart={(e) => e.stopPropagation()}>
            <View style={[styles.modalHeader, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <Text style={styles.modalTitle}>
                {isRTL ? "اختر المجموعة المهنية (القسم الفرعي)" : "Select Profession Group"}
              </Text>
              <TouchableOpacity onPress={() => setShowGroupModal(false)}>
                <Feather name="x" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={[null, ...groupsList]}
              keyExtractor={(item, idx) => (item ? String(item.id) : "all")}
              renderItem={({ item }) => {
                const isAll = item === null;
                const isSelected = isAll ? !selectedGroup : selectedGroup?.id === item.id;
                const label = isAll
                  ? (isRTL ? "جميع المجموعات في هذا القطاع" : "All Groups in this Sector")
                  : getLocalizedGroupName(item, lang);

                return (
                  <TouchableOpacity
                    style={[styles.profItem, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                    onPress={() => handleSelectGroup(item)}
                  >
                    <Text style={[styles.profName, isSelected && { color: ORANGE, fontWeight: "800" }, { textAlign: isRTL ? "right" : "left" }]}>
                      {label}
                    </Text>
                    {isSelected && <Feather name="check" size={18} color={ORANGE} />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </SafeAreaView>
      </Modal>

      {/* Country Dial Modal (All Global Countries) */}
      <Modal visible={showCountryModal} animationType="fade" transparent>
        <TouchableOpacity style={styles.modalBg} activeOpacity={1} onPress={() => setShowCountryModal(false)}>
          <View style={[styles.modalContentSmall, { maxHeight: "75%" }]}>
            <View style={{ flexDirection: isRTL ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <Text style={styles.modalTitle}>
                {isRTL ? "اختر رمز الدولة" : "Select Country Dial Code"}
              </Text>
              <TouchableOpacity onPress={() => setShowCountryModal(false)}>
                <Feather name="x" size={20} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <View style={[styles.searchBarWrap, { flexDirection: isRTL ? "row-reverse" : "row", paddingHorizontal: 10, marginVertical: 8 }]}>
              <Feather name="search" size={16} color="#9ca3af" />
              <TextInput
                value={countrySearch}
                onChangeText={setCountrySearch}
                placeholder={isRTL ? "ابحث باسم الدولة أو الرمز..." : "Search country or code..."}
                placeholderTextColor="#9ca3af"
                style={[styles.modalSearchInput, { textAlign: isRTL ? "right" : "left", marginHorizontal: 8 }]}
                autoFocus
              />
            </View>

            <FlatList
              data={
                countrySearch.trim()
                  ? GLOBAL_DIAL_CODES.filter(
                      (c) =>
                        c.nameEn.toLowerCase().includes(countrySearch.toLowerCase()) ||
                        c.nameAr.includes(countrySearch) ||
                        c.dialCode.includes(countrySearch) ||
                        c.iso2.toLowerCase().includes(countrySearch.toLowerCase())
                    )
                  : GLOBAL_DIAL_CODES
              }
              keyExtractor={(item) => item.iso2}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.countryItem, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                  onPress={() => {
                    setSelectedCountry(item);
                    setShowCountryModal(false);
                  }}
                >
                  <Text style={{ fontSize: 20 }}>{item.flag}</Text>
                  <Text style={{ flex: 1, marginHorizontal: 10, fontWeight: "600", textAlign: isRTL ? "right" : "left" }}>
                    {isRTL ? item.nameAr : item.nameEn}
                  </Text>
                  <Text style={{ color: "#f57c00", fontWeight: "700" }}>{item.dialCode}</Text>
                </TouchableOpacity>
              )}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <View style={{ padding: 24, alignItems: "center" }}>
                  <Text style={{ color: "#6b7280" }}>{isRTL ? "لا توجد نتائج" : "No results found"}</Text>
                </View>
              }
            />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Governorate Modal */}
      <Modal visible={showGovernorateModal} animationType="slide" transparent>
        <SafeAreaView style={styles.modalBg} onTouchStart={() => setShowGovernorateModal(false)}>
          <View style={styles.modalContent} onTouchStart={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {isRTL 
                   ? (activeCountry?.market_code === 'AE' ? t("forms.selectEmirate") : t("forms.selectGovernorate"))
                   : (activeCountry?.market_code === 'AE' ? t("forms.selectEmirate") : t("forms.selectGovernorate"))}
              </Text>
              <TouchableOpacity onPress={() => setShowGovernorateModal(false)}>
                <Feather name="x" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={governoratesList}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.profItem, { flexDirection: isRTL ? "row-reverse" : "row" }]}
                  onPress={() => {
                    setSelectedGovernorate(item);
                    setShowGovernorateModal(false);
                    setFieldErrors((prev) => ({ ...prev, governorate: "" }));
                  }}
                >
                  <Text style={[styles.profName, { textAlign: isRTL ? "right" : "left" }]}>
                    {isRTL ? item.name_ar : item.name_en}
                  </Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={{ padding: 24, alignItems: "center" }}>
                  <Text style={{ color: "#6b7280" }}>{isRTL ? "لا توجد نتائج" : "No results found"}</Text>
                </View>
              }
            />
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8F9FA" },
  header: { paddingHorizontal: 16, paddingBottom: 16 },
  headerRow: { alignItems: "center", gap: 12 },
  backBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.25)", alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: "800", color: "#FFFFFF" },
  scrollContent: { padding: 16, paddingBottom: 40 },
  fieldBlock: { marginBottom: 16 },
  rowFields: { gap: 12, marginBottom: 16 },
  label: { fontSize: 14, fontWeight: "700", color: "#374151", marginBottom: 6 },
  input: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E5E7EB", borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: "#1F2937" },
  inputError: { borderColor: "#EF4444" },
  errTxt: { color: "#EF4444", fontSize: 12, marginTop: 4 },
  pickerTrigger: { justifyContent: "space-between", alignItems: "center" },
  pickerTriggerTxt: { fontSize: 15, color: "#1F2937", fontWeight: "600" },
  phoneRow: { gap: 8, alignItems: "center" },
  countryBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E5E7EB", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12 },
  dialTxt: { fontSize: 14, fontWeight: "700", color: "#374151" },
  textarea: { height: 90, textAlignVertical: "top" },
  attachGrid: { flexDirection: "row", gap: 10 },
  attachCard: { flex: 1, backgroundColor: "#FFFFFF", borderWidth: 1.5, borderColor: "#E5E7EB", borderStyle: "dashed", borderRadius: 10, padding: 12, alignItems: "center", justifyContent: "center", gap: 6 },
  attachTxt: { fontSize: 12, fontWeight: "600", color: "#4B5563" },
  submitBtn: { backgroundColor: ORANGE, borderRadius: 12, paddingVertical: 15, alignItems: "center", marginTop: 10, marginBottom: 10, shadowColor: ORANGE, shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  submitBtnTxt: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  modalBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  modalContent: { backgroundColor: "#FFFFFF", borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "80%", padding: 16 },
  modalContentSmall: { backgroundColor: "#FFFFFF", borderRadius: 16, marginHorizontal: 20, marginVertical: "auto", padding: 16, maxHeight: "60%" },
  modalHeader: { justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  modalTitle: { fontSize: 16, fontWeight: "800", color: "#1F2937" },
  searchBarWrap: { flexDirection: "row", alignItems: "center", backgroundColor: "#F3F4F6", borderRadius: 10, paddingHorizontal: 8, marginVertical: 8 },
  modalSearchInput: { flex: 1, paddingVertical: 10, fontSize: 14, color: "#1F2937" },
  profItem: { justifyContent: "space-between", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  profName: { fontSize: 15, fontWeight: "600", color: "#374151" },
  countryItem: { alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" },
  planCard: {
    backgroundColor: "#FFF8F0",
    borderWidth: 1,
    borderColor: "#FFE0C2",
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  planHeaderRow: {
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  planTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#C25E00",
  },
  planPriceBadge: {
    backgroundColor: ORANGE,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  planPriceTxt: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  planSubTxt: {
    fontSize: 12,
    color: "#9A4B00",
    fontWeight: "500",
  },
  sectorCard: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#FFEDC7",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    gap: 12,
  },
  sectorCardLabel: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "600",
    marginBottom: 2,
  },
  sectorCardTitle: {
    fontSize: 16,
    color: "#1F2937",
    fontWeight: "800",
  },
  changeSectorBtn: {
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FDBA74",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  changeSectorBtnTxt: {
    color: ORANGE,
    fontSize: 12,
    fontWeight: "700",
  },
});
