export type DialCode = {
  iso2: string;
  nameEn: string;
  nameAr: string;
  dialCode: string;
  flag: string;
  /** rough local-number digit count (for soft validation) */
  digits: number;
};

export const GLOBAL_DIAL_CODES: DialCode[] = [
  // ── GCC & Arab Countries ──────────────────────────────
  { iso2: "KW", nameEn: "Kuwait",               nameAr: "الكويت",               dialCode: "+965", flag: "🇰🇼", digits: 8 },
  { iso2: "SA", nameEn: "Saudi Arabia",         nameAr: "المملكة العربية السعودية", dialCode: "+966", flag: "🇸🇦", digits: 9 },
  { iso2: "AE", nameEn: "UAE",                  nameAr: "الإمارات العربية المتحدة", dialCode: "+971", flag: "🇦🇪", digits: 9 },
  { iso2: "QA", nameEn: "Qatar",                nameAr: "قطر",                  dialCode: "+974", flag: "🇶🇦", digits: 8 },
  { iso2: "BH", nameEn: "Bahrain",              nameAr: "البحرين",              dialCode: "+973", flag: "🇧🇭", digits: 8 },
  { iso2: "OM", nameEn: "Oman",                 nameAr: "سلطنة عُمان",          dialCode: "+968", flag: "🇴🇲", digits: 8 },
  { iso2: "EG", nameEn: "Egypt",                nameAr: "مصر",                  dialCode: "+20",  flag: "🇪🇬", digits: 10 },
  { iso2: "JO", nameEn: "Jordan",               nameAr: "الأردن",               dialCode: "+962", flag: "🇯🇴", digits: 9 },
  { iso2: "IQ", nameEn: "Iraq",                 nameAr: "العراق",               dialCode: "+964", flag: "🇮🇶", digits: 10 },
  { iso2: "LB", nameEn: "Lebanon",              nameAr: "لبنان",                dialCode: "+961", flag: "🇱🇧", digits: 8 },
  { iso2: "SY", nameEn: "Syria",                nameAr: "سوريا",                dialCode: "+963", flag: "🇸🇾", digits: 9 },
  { iso2: "PS", nameEn: "Palestine",            nameAr: "فلسطين",               dialCode: "+970", flag: "🇵🇸", digits: 9 },
  { iso2: "YE", nameEn: "Yemen",                nameAr: "اليمن",                dialCode: "+967", flag: "🇾🇪", digits: 9 },
  { iso2: "SD", nameEn: "Sudan",                nameAr: "السودان",              dialCode: "+249", flag: "🇸🇩", digits: 9 },
  { iso2: "MA", nameEn: "Morocco",              nameAr: "المغرب",               dialCode: "+212", flag: "🇲🇦", digits: 9 },
  { iso2: "DZ", nameEn: "Algeria",              nameAr: "الجزائر",              dialCode: "+213", flag: "🇩🇿", digits: 9 },
  { iso2: "TN", nameEn: "Tunisia",              nameAr: "تونس",                 dialCode: "+216", flag: "🇹🇳", digits: 8 },
  { iso2: "LY", nameEn: "Libya",                nameAr: "ليبيا",                dialCode: "+218", flag: "🇱🇾", digits: 9 },
  { iso2: "MR", nameEn: "Mauritania",           nameAr: "موريتانيا",            dialCode: "+222", flag: "🇲🇷", digits: 8 },
  { iso2: "SO", nameEn: "Somalia",              nameAr: "الصومال",              dialCode: "+252", flag: "🇸🇴", digits: 8 },
  { iso2: "DJ", nameEn: "Djibouti",             nameAr: "جيبوتي",               dialCode: "+253", flag: "🇩🇯", digits: 8 },
  { iso2: "KM", nameEn: "Comoros",              nameAr: "جزر القمر",            dialCode: "+269", flag: "🇰🇲", digits: 7 },

  // ── Key Labor & Expat Markets ─────────────────────────
  { iso2: "IN", nameEn: "India",                nameAr: "الهند",                dialCode: "+91",  flag: "🇮🇳", digits: 10 },
  { iso2: "PK", nameEn: "Pakistan",             nameAr: "باكستان",              dialCode: "+92",  flag: "🇵🇰", digits: 10 },
  { iso2: "PH", nameEn: "Philippines",          nameAr: "الفلبين",              dialCode: "+63",  flag: "🇵🇭", digits: 10 },
  { iso2: "BD", nameEn: "Bangladesh",           nameAr: "بنغلاديش",             dialCode: "+880", flag: "🇧🇩", digits: 10 },
  { iso2: "LK", nameEn: "Sri Lanka",            nameAr: "سريلانكا",             dialCode: "+94",  flag: "🇱🇰", digits: 9 },
  { iso2: "NP", nameEn: "Nepal",                nameAr: "نيبال",                dialCode: "+977", flag: "🇳🇵", digits: 10 },
  { iso2: "ID", nameEn: "Indonesia",            nameAr: "إندونيسيا",            dialCode: "+62",  flag: "🇮🇩", digits: 10 },
  { iso2: "ET", nameEn: "Ethiopia",             nameAr: "إثيوبيا",              dialCode: "+251", flag: "🇪🇹", digits: 9 },
  { iso2: "KE", nameEn: "Kenya",                nameAr: "كينيا",                dialCode: "+254", flag: "🇰🇪", digits: 9 },
  { iso2: "UG", nameEn: "Uganda",               nameAr: "أوغندا",               dialCode: "+256", flag: "🇺🇬", digits: 9 },
  { iso2: "NG", nameEn: "Nigeria",              nameAr: "نيجيريا",              dialCode: "+234", flag: "🇳🇬", digits: 10 },
  { iso2: "GH", nameEn: "Ghana",                nameAr: "غانا",                 dialCode: "+233", flag: "🇬🇭", digits: 9 },
  { iso2: "TR", nameEn: "Turkey",               nameAr: "تركيا",                dialCode: "+90",  flag: "🇹🇷", digits: 10 },
  { iso2: "IR", nameEn: "Iran",                 nameAr: "إيران",                dialCode: "+98",  flag: "🇮🇷", digits: 10 },
  { iso2: "AF", nameEn: "Afghanistan",          nameAr: "أفغانستان",            dialCode: "+93",  flag: "🇦🇫", digits: 9 },

  // ── Americas, Europe & Global ─────────────────────────
  { iso2: "US", nameEn: "United States",        nameAr: "الولايات المتحدة",     dialCode: "+1",   flag: "🇺🇸", digits: 10 },
  { iso2: "CA", nameEn: "Canada",               nameAr: "كندا",                 dialCode: "+1",   flag: "🇨🇦", digits: 10 },
  { iso2: "GB", nameEn: "United Kingdom",       nameAr: "المملكة المتحدة",      dialCode: "+44",  flag: "🇬🇧", digits: 10 },
  { iso2: "DE", nameEn: "Germany",              nameAr: "ألمانيا",              dialCode: "+49",  flag: "🇩🇪", digits: 10 },
  { iso2: "FR", nameEn: "France",               nameAr: "فرنسا",                dialCode: "+33",  flag: "🇫🇷", digits: 9 },
  { iso2: "IT", nameEn: "Italy",                nameAr: "إيطاليا",              dialCode: "+39",  flag: "🇮🇹", digits: 10 },
  { iso2: "ES", nameEn: "Spain",                nameAr: "إسبانيا",              dialCode: "+34",  flag: "🇪🇸", digits: 9 },
  { iso2: "NL", nameEn: "Netherlands",          nameAr: "هولندا",               dialCode: "+31",  flag: "🇳🇱", digits: 9 },
  { iso2: "CH", nameEn: "Switzerland",          nameAr: "سويسرا",               dialCode: "+41",  flag: "🇨🇭", digits: 9 },
  { iso2: "SE", nameEn: "Sweden",               nameAr: "السويد",               dialCode: "+46",  flag: "🇸🇪", digits: 9 },
  { iso2: "NO", nameEn: "Norway",               nameAr: "النرويج",              dialCode: "+47",  flag: "🇳🇴", digits: 8 },
  { iso2: "RU", nameEn: "Russia",               nameAr: "روسيا",                dialCode: "+7",   flag: "🇷🇺", digits: 10 },
  { iso2: "CN", nameEn: "China",                nameAr: "الصين",                dialCode: "+86",  flag: "🇨🇳", digits: 11 },
  { iso2: "JP", nameEn: "Japan",                nameAr: "اليابان",              dialCode: "+81",  flag: "🇯🇵", digits: 10 },
  { iso2: "KR", nameEn: "South Korea",          nameAr: "كوريا الجنوبية",       dialCode: "+82",  flag: "🇰🇷", digits: 10 },
  { iso2: "AU", nameEn: "Australia",            nameAr: "أستراليا",             dialCode: "+61",  flag: "🇦🇺", digits: 9 },
  { iso2: "NZ", nameEn: "New Zealand",          nameAr: "نيوزيلندا",            dialCode: "+64",  flag: "🇳🇿", digits: 9 },
  { iso2: "BR", nameEn: "Brazil",               nameAr: "البرازيل",             dialCode: "+55",  flag: "🇧🇷", digits: 11 },
  { iso2: "ZA", nameEn: "South Africa",         nameAr: "جنوب أفريقيا",         dialCode: "+27",  flag: "🇿🇦", digits: 9 },
  { iso2: "MY", nameEn: "Malaysia",             nameAr: "ماليزيا",              dialCode: "+60",  flag: "🇲🇾", digits: 9 },
  { iso2: "TH", nameEn: "Thailand",             nameAr: "تايلاند",              dialCode: "+66",  flag: "🇹🇭", digits: 9 },
  { iso2: "VN", nameEn: "Vietnam",              nameAr: "فيتنام",               dialCode: "+84",  flag: "🇻🇳", digits: 9 },
];

/** Backward-compatibility alias */
export const MIDDLE_EAST_DIAL_CODES = GLOBAL_DIAL_CODES;

export const DEFAULT_DIAL_CODE = GLOBAL_DIAL_CODES[0]; // Kuwait

/** Get appropriate default dial code for a given market/country code */
export function getDialCodeForMarket(marketCode?: string | null): DialCode {
  if (!marketCode) return DEFAULT_DIAL_CODE;
  const upper = marketCode.trim().toUpperCase();
  const match = GLOBAL_DIAL_CODES.find((c) => c.iso2 === upper);
  return match || DEFAULT_DIAL_CODE;
}

/** Find dial code object by dial string (+965, +966, etc.) */
export function findDialCodeByDial(dial?: string | null): DialCode {
  if (!dial) return DEFAULT_DIAL_CODE;
  const clean = dial.trim();
  const match = GLOBAL_DIAL_CODES.find((c) => c.dialCode === clean || c.dialCode === `+${clean.replace("+", "")}`);
  return match || DEFAULT_DIAL_CODE;
}

/** Build the full number string used in wa.me URL (no + sign) */
export function buildWaNumber(dialCode: string, localNumber: string): string {
  return `${dialCode.replace("+", "")}${localNumber.trim()}`;
}

/** Build the full number string used in tel: URL (with + sign) */
export function buildTelNumber(dialCode: string, localNumber: string): string {
  return `${dialCode}${localNumber.trim()}`;
}

/** Display string shown in the pill / detail view */
export function formatDisplayNumber(dialCode: string, localNumber: string): string {
  return `${dialCode} ${localNumber.trim()}`;
}
