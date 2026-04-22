export type DialCode = {
  iso2: string;
  nameEn: string;
  nameAr: string;
  dialCode: string;
  flag: string;
  /** rough local-number digit count (for soft validation) */
  digits: number;
};

export const MIDDLE_EAST_DIAL_CODES: DialCode[] = [
  { iso2: "KW", nameEn: "Kuwait",       nameAr: "الكويت",       dialCode: "+965", flag: "🇰🇼", digits: 8 },
  { iso2: "SA", nameEn: "Saudi Arabia", nameAr: "السعودية",     dialCode: "+966", flag: "🇸🇦", digits: 9 },
  { iso2: "AE", nameEn: "UAE",          nameAr: "الإمارات",     dialCode: "+971", flag: "🇦🇪", digits: 9 },
  { iso2: "QA", nameEn: "Qatar",        nameAr: "قطر",          dialCode: "+974", flag: "🇶🇦", digits: 8 },
  { iso2: "BH", nameEn: "Bahrain",      nameAr: "البحرين",      dialCode: "+973", flag: "🇧🇭", digits: 8 },
  { iso2: "OM", nameEn: "Oman",         nameAr: "عُمان",         dialCode: "+968", flag: "🇴🇲", digits: 8 },
  { iso2: "JO", nameEn: "Jordan",       nameAr: "الأردن",       dialCode: "+962", flag: "🇯🇴", digits: 9 },
  { iso2: "IQ", nameEn: "Iraq",         nameAr: "العراق",       dialCode: "+964", flag: "🇮🇶", digits: 10 },
  { iso2: "LB", nameEn: "Lebanon",      nameAr: "لبنان",        dialCode: "+961", flag: "🇱🇧", digits: 8 },
  { iso2: "EG", nameEn: "Egypt",        nameAr: "مصر",          dialCode: "+20",  flag: "🇪🇬", digits: 10 },
  { iso2: "PS", nameEn: "Palestine",    nameAr: "فلسطين",       dialCode: "+970", flag: "🇵🇸", digits: 9 },
  { iso2: "YE", nameEn: "Yemen",        nameAr: "اليمن",        dialCode: "+967", flag: "🇾🇪", digits: 9 },
  { iso2: "SY", nameEn: "Syria",        nameAr: "سوريا",        dialCode: "+963", flag: "🇸🇾", digits: 9 },
];

export const DEFAULT_DIAL_CODE = MIDDLE_EAST_DIAL_CODES[0]; // Kuwait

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
