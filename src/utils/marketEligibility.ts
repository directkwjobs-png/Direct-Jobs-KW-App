import { Alert } from "react-native";
import { GLOBAL_DIAL_CODES } from "../constants/middleEastDialCodes";
import type { Market } from "@/contexts/MarketContext";

export type EligibleUser = {
  role?: string | null;
  country_of_residency?: string | null;
  phone?: string | null;
  nationality?: string | null;
} | null | undefined;

export type InsideMarketEligibilityResult = {
  eligible: boolean;
  residencyMatches: boolean;
  phoneMatches: boolean;
  marketCode: string;
  marketName: string;
  expectedDialCode: string;
  reason?: "not_authenticated" | "missing_profile" | "residency_mismatch" | "phone_mismatch" | "both_mismatch";
};

const MARKET_ALIASES: Record<string, string[]> = {
  KW: ["KW", "KWT", "KUWAIT", "الكويت", "دولة الكويت", "كويت"],
  SA: ["SA", "SAU", "KSA", "SAUDI", "SAUDI ARABIA", "السعودية", "المملكة العربية السعودية", "المملكة"],
  AE: ["AE", "ARE", "UAE", "UNITED ARAB EMIRATES", "EMIRATES", "الإمارات", "الامارات", "الإمارات العربية المتحدة", "الامارات العربية المتحدة"],
  QA: ["QA", "QAT", "QATAR", "قطر", "دولة قطر"],
  BH: ["BH", "BHR", "BAHRAIN", "البحرين", "مملكة البحرين"],
  OM: ["OM", "OMN", "OMAN", "عمان", "عُمان", "سلطنة عمان", "سلطنة عُمان"],
  EG: ["EG", "EGY", "EGYPT", "مصر", "جمهورية مصر العربية"],
};

/**
 * Validates whether a phone number matches a market, accepting both:
 * 1. Full international format (+96592209792, 0096592209792, 96592209792)
 * 2. Standard local formats (e.g. 8-digit Kuwait numbers like 92209792; 05XXXXXXXX / 5XXXXXXXX in SA/AE)
 */
export function isPhoneMatchForMarket(
  phone: string | null | undefined,
  marketCode: string,
  expectedDialCode?: string
): boolean {
  if (!phone) return false;
  let raw = phone.replace(/\D/g, "");
  if (!raw) return false;
  if (raw.startsWith("00")) raw = raw.slice(2);

  const code = marketCode.toUpperCase().trim();

  // 1. Kuwait (KW)
  // International: starts with 965 + 8 digits
  // Local: exactly 8 digits starting with 1, 2, 4, 5, 6, 9
  if (code === "KW" || code === "KWT") {
    if (raw.startsWith("965")) return raw.length >= 11;
    if (raw.length === 8 && /^[124569]/.test(raw)) return true;
    return false;
  }

  // 2. Saudi Arabia (SA)
  // International: starts with 966
  // Local: starts with 05 (10 digits) or 5 (9 digits)
  if (code === "SA" || code === "SAU" || code === "KSA") {
    if (raw.startsWith("966")) return raw.length >= 11;
    if (raw.startsWith("05") && raw.length === 10) return true;
    if (raw.startsWith("5") && raw.length === 9) return true;
    return false;
  }

  // 3. United Arab Emirates (AE)
  // International: starts with 971
  // Local: starts with 05 (10 digits) or 5 (9 digits)
  if (code === "AE" || code === "ARE" || code === "UAE") {
    if (raw.startsWith("971")) return raw.length >= 11;
    if (raw.startsWith("05") && raw.length === 10) return true;
    if (raw.startsWith("5") && raw.length === 9) return true;
    return false;
  }

  // 4. Qatar (QA)
  if (code === "QA" || code === "QAT") {
    if (raw.startsWith("974")) return true;
    if (raw.length === 8) return true;
    return false;
  }

  // 5. Bahrain (BH)
  if (code === "BH" || code === "BHR") {
    if (raw.startsWith("973")) return true;
    if (raw.length === 8) return true;
    return false;
  }

  // 6. Oman (OM)
  if (code === "OM" || code === "OMN") {
    if (raw.startsWith("968")) return true;
    if (raw.length === 8) return true;
    return false;
  }

  // 7. Egypt (EG)
  if (code === "EG" || code === "EGY") {
    if (raw.startsWith("20")) return true;
    if (raw.startsWith("01") && raw.length === 11) return true;
    return false;
  }

  // Fallback: check expected dial prefix
  const dialDigits = (expectedDialCode || "").replace(/\D/g, "");
  return Boolean(dialDigits && raw.startsWith(dialDigits));
}

/**
 * Validates whether a job seeker is eligible to access the "Inside [Country X]" section.
 * Criteria:
 * 1. user.country_of_residency (or user.nationality) must match Country X
 * 2. user.phone must match Country X (international dial code or standard local format)
 */
export function checkInsideMarketEligibility(
  user: EligibleUser,
  market: Market | null | undefined | string
): InsideMarketEligibilityResult {
  const marketCode = (
    typeof market === "string" ? market : market?.market_code || "KW"
  ).toUpperCase().trim();

  const dialInfo = GLOBAL_DIAL_CODES.find((c) => c.iso2 === marketCode);
  const expectedDialCode = dialInfo?.dialCode || (marketCode === "SA" ? "+966" : marketCode === "AE" ? "+971" : "+965");
  const marketName = typeof market === "object" && market ? (market.name_ar || market.name_en || dialInfo?.nameAr || marketCode) : (dialInfo?.nameAr || marketCode);

  if (!user) {
    return {
      eligible: false,
      residencyMatches: false,
      phoneMatches: false,
      marketCode,
      marketName,
      expectedDialCode,
      reason: "not_authenticated",
    };
  }

  // Companies & Admins are not subject to job seeker applicant residency restrictions
  if (user.role === "company") {
    return {
      eligible: true,
      residencyMatches: true,
      phoneMatches: true,
      marketCode,
      marketName,
      expectedDialCode,
    };
  }

  // 1. Check Country of Residency
  const rawResidency = (user.country_of_residency || "").trim().toUpperCase();
  const baseAliases = MARKET_ALIASES[marketCode] || [];
  const dynamicAliases = [
    marketCode,
    dialInfo?.nameEn?.toUpperCase(),
    dialInfo?.nameAr,
    typeof market === "object" && market?.name_en ? market.name_en.toUpperCase() : null,
    typeof market === "object" && market?.name_ar ? market.name_ar : null,
  ].filter(Boolean) as string[];

  const allAliases = Array.from(new Set([...baseAliases, ...dynamicAliases]));
  const residencyMatches = Boolean(
    rawResidency &&
    allAliases.some((alias) => {
      const a = alias.toUpperCase().trim();
      return rawResidency === a || rawResidency.includes(a) || a.includes(rawResidency);
    })
  );

  // 2. Check Phone (accepts full international or valid local national format)
  const rawPhone = (user.phone || "").trim();
  const phoneMatches = isPhoneMatchForMarket(rawPhone, marketCode, expectedDialCode);

  const eligible = residencyMatches && phoneMatches;

  let reason: InsideMarketEligibilityResult["reason"] = undefined;
  if (!eligible) {
    if (!rawResidency && !rawPhone) reason = "missing_profile";
    else if (!residencyMatches && !phoneMatches) reason = "both_mismatch";
    else if (!residencyMatches) reason = "residency_mismatch";
    else if (!phoneMatches) reason = "phone_mismatch";
  }

  return {
    eligible,
    residencyMatches,
    phoneMatches,
    marketCode,
    marketName,
    expectedDialCode,
    reason,
  };
}

/**
 * Displays a clean, bilingual alert explaining why access to "Inside [Country X]" is restricted,
 * with quick navigation to "Outside [Country X]" or "Edit Profile".
 */
export function showInsideMarketRestrictedAlert(
  result: InsideMarketEligibilityResult,
  isRTL: boolean,
  router: { push: (route: any) => void; replace?: (route: any) => void },
  onDismiss?: () => void
) {
  const { marketName, expectedDialCode } = result;

  const title = isRTL ? "تنبيه التقديم الداخلي" : "Inside Application Notice";

  const message = isRTL
    ? `هذا القسم مخصص حصرياً للباحثين عن عمل المقيمين داخل ${marketName} ويحملون رقم هاتف محلي يبدأ بـ (${expectedDialCode}).\n\nنظراً لأن بيانات إقامتك أو رقم هاتفك الحالي مسجلان خارج ${marketName}، يمكنك التقديم بسهولة من خلال قسم «الباحثون عن عمل من الخارج» للتوظيف داخل ${marketName}، أو تحديث بياناتك في ملفك الشخصي إذا كنت تقيم بالداخل.`
    : `This section is restricted to job seekers residing inside ${marketName} with a local phone number starting with (${expectedDialCode}).\n\nAs your current residency or phone number is registered outside ${marketName}, you can easily apply through the 'Outside ${marketName}' section, or update your profile if you currently live here.`;

  const btnOutside = isRTL ? "التقديم من الخارج" : "Apply from Outside";
  const btnEditProfile = isRTL ? "تحديث الملف الشخصي" : "Update Profile";
  const btnCancel = isRTL ? "إلغاء" : "Cancel";

  Alert.alert(
    title,
    message,
    [
      {
        text: btnOutside,
        onPress: () => {
          router.push("/sectors/select?mode=outside_kw" as any);
        },
      },
      {
        text: btnEditProfile,
        onPress: () => {
          router.push("/edit" as any);
        },
      },
      {
        text: btnCancel,
        style: "cancel",
        onPress: onDismiss,
      },
    ],
    { cancelable: true }
  );
}
