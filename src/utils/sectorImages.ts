import { supabase } from "@/src/lib/supabase";

/**
 * Normalizes an app language code to the database column suffix.
 * Note: App language code 'id' (Bahasa Indonesia) maps to the DB column suffix 'in'.
 * Supported languages: 'ar', 'en', 'hi', 'ur', 'bn', 'tl', 'id'/'in', 'ml', 'te', 'ta'.
 */
export function getDbLanguageSuffix(lang: string = "ar"): string {
  const l = (lang || "").toLowerCase().trim();
  if (l === "id") return "in";
  return l || "ar";
}

/**
 * Builds a public URL for a sector image, handling direct URLs or storage bucket/path
 * with optional image transformation options.
 */
export function buildPublicSectorImageUrl(
  imageUrl?: string | null,
  imageBucket?: string | null,
  imagePath?: string | null,
  transform?: { width?: number; height?: number; resize?: "cover" | "contain"; quality?: number }
): string {
  const direct = (typeof imageUrl === "string" ? imageUrl : "")?.trim();
  if (direct && direct.startsWith("http")) return direct;

  const bucket = (typeof imageBucket === "string" ? imageBucket : "")?.trim();
  const path = (typeof imagePath === "string" ? imagePath : "")?.trim();

  if (bucket && path) {
    try {
      if (transform) {
        const transformed = supabase.storage.from(bucket).getPublicUrl(path, { transform });
        if (transformed?.data?.publicUrl) return transformed.data.publicUrl;
      }
      const pub = supabase.storage.from(bucket).getPublicUrl(path);
      return pub?.data?.publicUrl || "";
    } catch {
      return "";
    }
  }
  return "";
}

/**
 * Resolves the localized sector banner URL for a given sector row and language.
 *
 * Supported language triggers:
 * - 'ar' -> image_url_ar
 * - 'en' -> image_url_en
 * - 'hi' -> image_url_hi
 * - 'ur' -> image_url_ur
 * - 'bn' -> image_url_bn
 * - 'tl' -> image_url_tl
 * - 'id' / 'in' -> image_url_in
 * - 'ml' -> image_url_ml
 * - 'te' -> image_url_te
 * - 'ta' -> image_url_ta
 *
 * Fallback chain:
 * 1. Exact language column (`image_url_${suffix}`)
 * 2. If not available:
 *    - For RTL languages ('ar', 'ur'): Arabic -> Default (`image_url`) -> English
 *    - For LTR languages ('en', 'hi', 'bn', 'tl', 'in', 'ml', 'te', 'ta'): English -> Default (`image_url`) -> Arabic
 */
export function getLocalizedSectorBannerUrl(
  row?: { [key: string]: any } | null,
  lang: string = "ar",
  transform?: { width?: number; height?: number; resize?: "cover" | "contain"; quality?: number }
): string {
  if (!row) return "";

  const suffix = getDbLanguageSuffix(lang);
  const isRTL = suffix === "ar" || suffix === "ur";

  // 1. Language-specific image
  const langUrl = buildPublicSectorImageUrl(
    row[`image_url_${suffix}`],
    row[`image_bucket_${suffix}`],
    row[`image_path_${suffix}`],
    transform
  );
  if (langUrl) return langUrl;

  // 2. Build fallbacks
  const enUrl = buildPublicSectorImageUrl(
    row.image_url_en,
    row.image_bucket_en,
    row.image_path_en,
    transform
  );
  const arUrl = buildPublicSectorImageUrl(
    row.image_url_ar,
    row.image_bucket_ar,
    row.image_path_ar,
    transform
  );
  const defaultUrl = buildPublicSectorImageUrl(
    row.image_url,
    row.image_bucket,
    row.image_path,
    transform
  );

  // 3. Direction-aware fallback chain
  if (isRTL) {
    return arUrl || defaultUrl || enUrl || "";
  } else {
    return enUrl || defaultUrl || arUrl || "";
  }
}

/**
 * Builds original and thumbnail URLs for a sector banner in the active language.
 */
export function getLocalizedSectorImageUrls(
  row?: { [key: string]: any } | null,
  lang: string = "ar",
  thumbTransform: { width?: number; height?: number; resize?: "cover" | "contain"; quality?: number } = {
    width: 640,
    height: 246,
    resize: "cover",
    quality: 75,
  }
): { original: string; thumb: string } {
  if (!row) return { original: "", thumb: "" };

  const original = getLocalizedSectorBannerUrl(row, lang);
  if (!original) return { original: "", thumb: "" };

  // If Supabase storage URL, try transformed thumbnail
  const thumb = getLocalizedSectorBannerUrl(row, lang, thumbTransform) || original;

  return {
    original,
    thumb,
  };
}

/**
 * Standard Supabase select query string for app_sectors including all localized name
 * and banner image fields.
 */
export const APP_SECTORS_SELECT_FIELDS = [
  "code",
  "sort_order",
  "is_active",
  "name_ar",
  "name_en",
  "name_hi",
  "name_ur",
  "name_bn",
  "name_tl",
  "name_in",
  "name_ml",
  "name_te",
  "name_ta",
  "image_url",
  "image_bucket",
  "image_path",
  "image_url_ar",
  "image_bucket_ar",
  "image_path_ar",
  "image_url_en",
  "image_bucket_en",
  "image_path_en",
  "image_url_hi",
  "image_bucket_hi",
  "image_path_hi",
  "image_url_ur",
  "image_bucket_ur",
  "image_path_ur",
  "image_url_bn",
  "image_bucket_bn",
  "image_path_bn",
  "image_url_tl",
  "image_bucket_tl",
  "image_path_tl",
  "image_url_in",
  "image_bucket_in",
  "image_path_in",
  "image_url_ml",
  "image_bucket_ml",
  "image_path_ml",
  "image_url_te",
  "image_bucket_te",
  "image_path_te",
  "image_url_ta",
  "image_bucket_ta",
  "image_path_ta",
].join(",");
