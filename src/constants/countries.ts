import { countries as countriesList } from "countries-list";

export type CountryItem = {
  code: string;
  name_en: string;
  name_ar: string;
  phoneCode: string;
};

// Comprehensive dictionary for Arabic country names
export const ARABIC_COUNTRY_NAMES: Record<string, string> = {
  KW: "الكويت",
  SA: "السعودية",
  AE: "الإمارات",
  QA: "قطر",
  BH: "البحرين",
  OM: "عُمان",
  EG: "مصر",
  JO: "الأردن",
  LB: "لبنان",
  SY: "سوريا",
  IQ: "العراق",
  YE: "اليمن",
  PS: "فلسطين",
  SD: "السودان",
  LY: "ليبيا",
  TN: "تونس",
  DZ: "الجزائر",
  MA: "المغرب",
  MR: "موريتانيا",
  SO: "الصومال",
  DJ: "جيبوتي",
  KM: "جزر القمر",
  TR: "تركيا",
  IR: "إيران",
  PK: "باكستان",
  IN: "الهند",
  BD: "بنغلاديش",
  NP: "نيبال",
  LK: "سريلانكا",
  PH: "الفلبين",
  ID: "إندونيسيا",
  MY: "ماليزيا",
  TH: "تايلاند",
  CN: "الصين",
  JP: "اليابان",
  KR: "كوريا الجنوبية",
  VN: "فيتنام",
  RU: "روسيا",
  ET: "إثيوبيا",
  KE: "كينيا",
  NG: "نيجيريا",
  GH: "غانا",
  UG: "أوغندا",
  TZ: "تنزانيا",
  ZA: "جنوب إفريقيا",
  FR: "فرنسا",
  DE: "ألمانيا",
  IT: "إيطاليا",
  ES: "إسبانيا",
  GB: "المملكة المتحدة",
  US: "الولايات المتحدة",
  CA: "كندا",
  AU: "أستراليا",
  NZ: "نيوزيلندا",
  BR: "البرازيل",
  AR: "الأرجنتين",
  MX: "المكسيك",
  CH: "سويسرا",
  NL: "هولندا",
  BE: "بلجيكا",
  SE: "السويد",
  NO: "النرويج",
  DK: "الدنمارك",
  FI: "فنلندا",
  PL: "بولندا",
  UA: "أوكرانيا",
  GR: "اليونان",
  PT: "البرتغال",
  AT: "النمسا",
  IE: "أيرلندا",
  CZ: "التشيك",
  HU: "المجر",
  RO: "رومانيا",
  CY: "قبرص",
  SG: "سنغافورة",
  BN: "غير محددي الجنسية",
};

// Priority Arab / Regional countries to put at the top of lists
const PRIORITY_CODES = [
  "BN",
  "KW", "SA", "AE", "QA", "BH", "OM", "EG", "JO", "LB", "SY",
  "IQ", "YE", "PS", "SD", "LY", "TN", "DZ", "MA", "TR", "IN",
  "PK", "BD", "PH", "NP", "LK", "US", "GB", "CA"
];

// Generate master country list
export const ALL_COUNTRIES: CountryItem[] = (() => {
  const list: CountryItem[] = [];
  const entries = Object.entries(countriesList);

  for (const [code, details] of entries) {
    if (code === "BN") {
      list.push({
        code: "BN",
        name_en: "No-Nationality",
        name_ar: "غير محددي الجنسية",
        phoneCode: "+965",
      });
      continue;
    }
    const name_en = details.name;
    const name_ar = ARABIC_COUNTRY_NAMES[code] || details.name;
    const phoneCode = details.phone && details.phone.length > 0 ? `+${details.phone[0]}` : "";
    list.push({ code, name_en, name_ar, phoneCode });
  }

  // Sort priority countries first, then rest alphabetically by English name
  list.sort((a, b) => {
    const idxA = PRIORITY_CODES.indexOf(a.code);
    const idxB = PRIORITY_CODES.indexOf(b.code);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return a.name_en.localeCompare(b.name_en);
  });

  return list;
})();

/**
 * Returns localized country display name based on current language.
 * Accepts English name, Arabic name, or ISO code.
 */
export function getCountryDisplayName(countryValue: string, isArabic: boolean): string {
  if (!countryValue) return "";
  const valLower = countryValue.trim().toLowerCase();

  const found = ALL_COUNTRIES.find(
    (c) =>
      c.name_en.toLowerCase() === valLower ||
      c.name_ar.toLowerCase() === valLower ||
      c.code.toLowerCase() === valLower
  );

  if (found) {
    return isArabic ? found.name_ar : found.name_en;
  }

  return countryValue;
}
