import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image as ExpoImage } from "expo-image";

import { supabase } from "./supabase";
import { isOtherProfession } from "@/constants/types";

export const JOBSEEKER_SECTORS_CACHE_KEY = "@jobseeker_sectors_dbnames_cache_v3_fast";
const JOBSEEKER_PROF_CACHE_VERSION = 8;
export const COMPANY_SECTORS_CACHE_KEY = "@companies_sectors_dbnames_cache_v3";
const COMPANY_PROF_CACHE_VERSION = 8;
export const CATALOG_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7;

const MAX_PREFETCH_IMAGE_URLS = 80;

let runningPrefetch: Promise<void> | null = null;

export type CatalogSectorCacheRow = {
  code: string;
  name_ar?: string | null;
  name_en?: string | null;
  sort_order: number;
  is_active: boolean;
  image_url?: string | null;
  image_bucket?: string | null;
  image_path?: string | null;
};

type DbProfession = {
  id: number;
  profession_code: string;
  name_key: string;
  name_ar?: string | null;
  name_en?: string | null;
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
  name_key?: string | null;
  imageUri?: string | null;
};

export type CompanyProfessionCacheItem = {
  id: string;
  name_ar?: string | null;
  name_en?: string | null;
  parentId?: string | null;
  imageThumbUri?: string | null;
  imageOriginalUri?: string | null;
};

export type CatalogSectionCacheBlock<T> = {
  title_ar?: string | null;
  title_en?: string | null;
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
        data: sectors.map((r) => ({
          code: r.code,
          name_ar: r.name_ar ?? null,
          name_en: r.name_en ?? null,
          sort_order: r.sort_order ?? 0,
          image_url: r.image_url ?? null,
          image_bucket: r.image_bucket ?? null,
          image_path: r.image_path ?? null,
          is_active: !!r.is_active,
        })),
      })
    ),
    AsyncStorage.setItem(
      COMPANY_SECTORS_CACHE_KEY,
      JSON.stringify({
        ts: now,
        rows: sectors.map((r) => ({
          code: r.code,
          name_ar: r.name_ar ?? null,
          name_en: r.name_en ?? null,
          sort_order: r.sort_order ?? 0,
          image_url: r.image_url ?? null,
          image_bucket: r.image_bucket ?? null,
          image_path: r.image_path ?? null,
          is_active: !!r.is_active,
        })),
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
          name_key: p.name_key ?? null,
          imageUri,
        };
      });

      return {
        title_ar: g.name_ar ?? null,
        title_en: g.name_en ?? null,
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
          parentId: p.parent_profession_id != null ? String(p.parent_profession_id) : null,
          imageThumbUri: thumb || null,
          imageOriginalUri: original || null,
        };
      });

      return {
        title_ar: g.name_ar ?? null,
        title_en: g.name_en ?? null,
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
      sort_order,
      app_group_professions(
        sort_order,
        profession:app_professions(
          id,
          profession_code,
          name_key,
          name_ar,
          name_en,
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
        .select("code,name_ar,name_en,sort_order,is_active,image_url,image_bucket,image_path")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (error) throw error;

      const sectors = ((data || []) as CatalogSectorCacheRow[]).filter((s) => s?.code && s?.is_active);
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
