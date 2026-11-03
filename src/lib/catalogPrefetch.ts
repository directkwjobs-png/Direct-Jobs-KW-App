import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image as ExpoImage } from "expo-image";

import { supabase } from "./supabase";
import { isOtherProfession } from "@/constants/types";
export {
  getLocalizedProfessionName,
  getLocalizedProfessionLabel,
  getLocalizedGroupName,
  getLocalizedGroupLabel,
  getLocalizedSectorName,
  getLocalizedSectorLabel,
  getLocalizedSectorBannerUrl,
  getLocalizedSectorImageUrls,
  buildPublicSectorImageUrl,
  getDbLanguageSuffix,
  APP_SECTORS_SELECT_FIELDS,
} from "@/i18n/I18nProvider";
import { APP_SECTORS_SELECT_FIELDS, buildPublicSectorImageUrl } from "@/src/utils/sectorImages";

export const JOBSEEKER_SECTORS_CACHE_KEY = "@jobseeker_sectors_dbnames_cache_v4_multilang";
const JOBSEEKER_PROF_CACHE_VERSION = 10;
export const COMPANY_SECTORS_CACHE_KEY = "@companies_sectors_dbnames_cache_v4_multilang";
const COMPANY_PROF_CACHE_VERSION = 10;
export const CATALOG_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7;

const MAX_PREFETCH_IMAGE_URLS = 80;

let runningPrefetch: Promise<void> | null = null;

export type CatalogSectorCacheRow = {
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
  sort_order: number;
  is_active: boolean;
  image_url?: string | null;
  image_bucket?: string | null;
  image_path?: string | null;
  image_url_ar?: string | null;
  image_bucket_ar?: string | null;
  image_path_ar?: string | null;
  image_url_en?: string | null;
  image_bucket_en?: string | null;
  image_path_en?: string | null;
  image_url_hi?: string | null;
  image_bucket_hi?: string | null;
  image_path_hi?: string | null;
  image_url_ur?: string | null;
  image_bucket_ur?: string | null;
  image_path_ur?: string | null;
  image_url_bn?: string | null;
  image_bucket_bn?: string | null;
  image_path_bn?: string | null;
  image_url_tl?: string | null;
  image_bucket_tl?: string | null;
  image_path_tl?: string | null;
  image_url_in?: string | null;
  image_bucket_in?: string | null;
  image_path_in?: string | null;
  image_url_ml?: string | null;
  image_bucket_ml?: string | null;
  image_path_ml?: string | null;
  image_url_te?: string | null;
  image_bucket_te?: string | null;
  image_path_te?: string | null;
  image_url_ta?: string | null;
  image_bucket_ta?: string | null;
  image_path_ta?: string | null;
};

type DbProfession = {
  id: number;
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
  sort_order: number;
  is_active: boolean;
  sector_code: string;
  parent_profession_id?: number | null;
  image_url?: string | null;
  image_bucket?: string | null;
  image_path?: string | null;
};

type DbGroupRow = {
  id: number;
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
  sort_order: number;
  app_group_professions?: {
    sort_order: number;
    profession: DbProfession | DbProfession[] | null;
  }[];
};

export type JobSeekerProfessionCacheItem = {
  id: string;
  dbId?: number;
  parent_profession_id?: number | null;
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
  name_key?: string | null;
  imageUri?: string | null;
};

export type CompanyProfessionCacheItem = {
  id: string;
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
  parentId?: string | null;
  imageThumbUri?: string | null;
  imageOriginalUri?: string | null;
};

export type CatalogSectionCacheBlock<T> = {
  title_ar?: string | null;
  title_en?: string | null;
  title_hi?: string | null;
  title_ur?: string | null;
  title_bn?: string | null;
  title_tl?: string | null;
  title_in?: string | null;
  title_ml?: string | null;
  title_te?: string | null;
  title_ta?: string | null;
  group_id?: number | null;
  data: T[];
};

export function companyProfCacheKey(sectorId: string) {
  return `@cache_company_professions_v${COMPANY_PROF_CACHE_VERSION}:${sectorId}`;
}

export function jobSeekerProfCacheKey(sectorId: string) {
  return `@cache_jobseeker_professions_v${JOBSEEKER_PROF_CACHE_VERSION}:${sectorId}`;
}

type JobSeekerSectorsCacheShape = {
  ts: number;
  data: CatalogSectorCacheRow[];
};

type CompanySectorsCacheShape = {
  ts: number;
  rows: CatalogSectorCacheRow[];
};

type JobSeekerProfessionCacheShape = {
  ts: number;
  sector_ar?: string | null;
  sector_en?: string | null;
  sections: CatalogSectionCacheBlock<JobSeekerProfessionCacheItem>[];
};

type CompanyProfessionCacheShape = {
  ts: number;
  sector_ar?: string | null;
  sector_en?: string | null;
  sector_original_url?: string | null;
  sections: CatalogSectionCacheBlock<CompanyProfessionCacheItem>[];
};

function isFresh(ts?: number) {
  return Number.isFinite(ts) && Date.now() - Number(ts) <= CATALOG_CACHE_TTL_MS;
}

export async function readJobSeekerSectorsCache(): Promise<CatalogSectorCacheRow[] | null> {
  try {
    const raw = await AsyncStorage.getItem(JOBSEEKER_SECTORS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as JobSeekerSectorsCacheShape;
    if (!isFresh(parsed?.ts)) return null;
    if (!Array.isArray(parsed?.data)) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export async function readCompanySectorsCache(): Promise<CatalogSectorCacheRow[] | null> {
  try {
    const raw = await AsyncStorage.getItem(COMPANY_SECTORS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CompanySectorsCacheShape;
    if (!isFresh(parsed?.ts)) return null;
    if (!Array.isArray(parsed?.rows)) return null;
    return parsed.rows;
  } catch {
    return null;
  }
}

export async function readJobSeekerProfessionsCache(
  sectorId: string
): Promise<JobSeekerProfessionCacheShape | null> {
  try {
    const raw = await AsyncStorage.getItem(jobSeekerProfCacheKey(sectorId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as JobSeekerProfessionCacheShape;
    if (!isFresh(parsed?.ts)) return null;
    if (!Array.isArray(parsed?.sections)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function readCompanyProfessionsCache(
  sectorId: string
): Promise<CompanyProfessionCacheShape | null> {
  try {
    const raw = await AsyncStorage.getItem(companyProfCacheKey(sectorId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CompanyProfessionCacheShape;
    if (!isFresh(parsed?.ts)) return null;
    if (!Array.isArray(parsed?.sections)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function buildOriginalUrl(image_url?: string | null, image_bucket?: string | null, image_path?: string | null) {
  const direct = (typeof image_url === "string" ? image_url : "")?.trim();
  if (direct && direct.startsWith("http")) return direct;

  const bucket = (typeof image_bucket === "string" ? image_bucket : "")?.trim();
  const path = (typeof image_path === "string" ? image_path : "")?.trim();
  if (!bucket || !path) return "";

  try {
    const pub = supabase.storage.from(bucket).getPublicUrl(path);
    return pub?.data?.publicUrl || "";
  } catch {
    return "";
  }
}

function buildThumbUrlFromOriginal(originalUrl: string, w = 320, h = 200) {
  const u = (originalUrl || "").trim();
  if (!u) return "";
  if (!u.includes("/storage/v1/object/public/")) return u;

  const base = u.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/");
  return `${base}?width=${w}&height=${h}&resize=cover&quality=70`;
}

function normalizeNestedProfession(value: DbProfession | DbProfession[] | null): DbProfession | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

async function writeSectorsCaches(sectors: CatalogSectorCacheRow[]) {
  const now = Date.now();
  await Promise.all([
    AsyncStorage.setItem(
      JOBSEEKER_SECTORS_CACHE_KEY,
      JSON.stringify({
        ts: now,
        data: sectors.map((r) => ({ ...r })),
      })
    ),
    AsyncStorage.setItem(
      COMPANY_SECTORS_CACHE_KEY,
      JSON.stringify({
        ts: now,
        rows: sectors.map((r) => ({ ...r })),
      })
    ),
  ]);
}

async function writeProfessionsCachesForSector(
  sector: CatalogSectorCacheRow,
  groups: DbGroupRow[],
  imageCollector: Set<string>
) {
  const sectorCode = sector.code;
  const sectorOriginalUrl = buildOriginalUrl(sector.image_url, sector.image_bucket, sector.image_path) || null;
  if (sectorOriginalUrl) imageCollector.add(sectorOriginalUrl);

  const jobSeekerSections: CatalogSectionCacheBlock<JobSeekerProfessionCacheItem>[] = groups
    .map((g) => {
      const links = g.app_group_professions || [];
      const profs: { linkSort: number; p: DbProfession }[] = [];

      for (const link of links) {
        const p = normalizeNestedProfession(link.profession);
        if (!p || !p.is_active) continue;
        if (p.sector_code !== sectorCode) continue;
        profs.push({ linkSort: link.sort_order ?? 0, p });
      }

      profs.sort((a, b) => {
        if (a.linkSort !== b.linkSort) return a.linkSort - b.linkSort;
        return (a.p.sort_order ?? 0) - (b.p.sort_order ?? 0);
      });

      const data: JobSeekerProfessionCacheItem[] = profs.map(({ p }) => {
        const imageUri = buildOriginalUrl(p.image_url, p.image_bucket, p.image_path) || null;
        if (imageUri) imageCollector.add(imageUri);
        return {
          id: p.profession_code,
          dbId: p.id,
          parent_profession_id: p.parent_profession_id ?? null,
          name_ar: p.name_ar ?? null,
          name_en: p.name_en ?? null,
          name_hi: p.name_hi ?? null,
          name_ur: p.name_ur ?? null,
          name_bn: p.name_bn ?? null,
          name_tl: p.name_tl ?? null,
          name_in: p.name_in ?? null,
          name_ml: p.name_ml ?? null,
          name_te: p.name_te ?? null,
          name_ta: p.name_ta ?? null,
          name_key: p.name_key ?? null,
          imageUri,
        };
      });

      return {
        title_ar: g.name_ar ?? null,
        title_en: g.name_en ?? null,
        title_hi: g.name_hi ?? null,
        title_ur: g.name_ur ?? null,
        title_bn: g.name_bn ?? null,
        title_tl: g.name_tl ?? null,
        title_in: g.name_in ?? null,
        title_ml: g.name_ml ?? null,
        title_te: g.name_te ?? null,
        title_ta: g.name_ta ?? null,
        group_id: g.id ?? null,
        data,
      };
    })
    .filter((s) => s.data.length > 0);

  const companySections: CatalogSectionCacheBlock<CompanyProfessionCacheItem>[] = groups
    .map((g) => {
      const links = g.app_group_professions || [];
      const profs: { linkSort: number; p: DbProfession }[] = [];

      for (const link of links) {
        const p = normalizeNestedProfession(link.profession);
        if (!p || !p.is_active) continue;
        if (p.sector_code !== sectorCode) continue;
        profs.push({ linkSort: link.sort_order ?? 0, p });
      }

      profs.sort((a, b) => {
        if (a.linkSort !== b.linkSort) return a.linkSort - b.linkSort;
        return (a.p.sort_order ?? 0) - (b.p.sort_order ?? 0);
      });

      const data: CompanyProfessionCacheItem[] = profs.map(({ p }) => {
        const original = buildOriginalUrl(p.image_url, p.image_bucket, p.image_path) || "";
        const thumb = original ? buildThumbUrlFromOriginal(original, 320, 200) : "";
        if (thumb) imageCollector.add(thumb);
        else if (original) imageCollector.add(original);

        return {
          id: String(p.id),
          name_ar: p.name_ar ?? null,
          name_en: p.name_en ?? null,
          name_hi: p.name_hi ?? null,
          name_ur: p.name_ur ?? null,
          name_bn: p.name_bn ?? null,
          name_tl: p.name_tl ?? null,
          name_in: p.name_in ?? null,
          name_ml: p.name_ml ?? null,
          name_te: p.name_te ?? null,
          name_ta: p.name_ta ?? null,
          parentId: p.parent_profession_id != null ? String(p.parent_profession_id) : null,
          imageThumbUri: thumb || null,
          imageOriginalUri: original || null,
        };
      });

      return {
        title_ar: g.name_ar ?? null,
        title_en: g.name_en ?? null,
        title_hi: g.name_hi ?? null,
        title_ur: g.name_ur ?? null,
        title_bn: g.name_bn ?? null,
        title_tl: g.name_tl ?? null,
        title_in: g.name_in ?? null,
        title_ml: g.name_ml ?? null,
        title_te: g.name_te ?? null,
        title_ta: g.name_ta ?? null,
        group_id: g.id ?? null,
        data,
      };
    })
    .filter((s) => s.data.length > 0);

  const now = Date.now();
  await Promise.all([
    AsyncStorage.setItem(
      jobSeekerProfCacheKey(sectorCode),
      JSON.stringify({
        ts: now,
        sector_ar: sector.name_ar ?? null,
        sector_en: sector.name_en ?? null,
        sections: jobSeekerSections,
      })
    ),
    AsyncStorage.setItem(
      companyProfCacheKey(sectorCode),
      JSON.stringify({
        ts: now,
        sector_ar: sector.name_ar ?? null,
        sector_en: sector.name_en ?? null,
        sector_original_url: sectorOriginalUrl,
        sections: companySections,
      })
    ),
  ]);
}

async function fetchGroupsForSector(sectorCode: string) {
  const { data, error } = await supabase
    .from("app_sector_groups")
    .select(
      `
      id,
      name_ar,
      name_en,
      name_hi,
      name_ur,
      name_bn,
      name_tl,
      name_in,
      name_ml,
      name_te,
      name_ta,
      sort_order,
      app_group_professions(
        sort_order,
        profession:app_professions(
          id,
          profession_code,
          name_key,
          name_ar,
          name_en,
          name_hi,
          name_ur,
          name_bn,
          name_tl,
          name_in,
          name_ml,
          name_te,
          name_ta,
          sort_order,
          is_active,
          sector_code,
          parent_profession_id,
          image_url,
          image_bucket,
          image_path
        )
      )
    `
    )
    .eq("sector_code", sectorCode)
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) throw error;
  return (data || []) as unknown as DbGroupRow[];
}

export function prefetchCatalogData() {
  if (runningPrefetch) return runningPrefetch;

  runningPrefetch = (async () => {
    try {
      const { data, error } = await supabase
        .from("app_sectors")
        .select(APP_SECTORS_SELECT_FIELDS)
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (error) throw error;

      const sectors = (((data || []) as unknown) as CatalogSectorCacheRow[]).filter((s) => s?.code && s?.is_active);
      if (!sectors.length) return;

      await writeSectorsCaches(sectors);

      const imageCollector = new Set<string>();
      for (const sector of sectors) {
        try {
          const groups = await fetchGroupsForSector(sector.code);
          await writeProfessionsCachesForSector(sector, groups, imageCollector);
        } catch (e) {
          console.log("[prefetch catalog] skip sector error:", sector.code, e);
        }
      }

      const urls = Array.from(imageCollector).filter(Boolean).slice(0, MAX_PREFETCH_IMAGE_URLS);
      if (urls.length) {
        // Warm both memory and disk caches so card images render quickly.
        ExpoImage.prefetch(urls, "memory-disk").catch(() => {});
      }
    } catch (e) {
      console.log("[prefetch catalog] error:", e);
    } finally {
      runningPrefetch = null;
    }
  })();

  return runningPrefetch;
}

// Keep Expo Router from warning if this file is discovered as a route module.
export default function CatalogPrefetchRouteShim() {
  return null;
}
