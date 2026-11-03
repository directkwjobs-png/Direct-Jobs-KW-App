import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/src/lib/supabase";

export type CommercialCategory = {
  id: string;
  slug: string | null;
  name_ar: string;
  name_en: string | null;
  icon: string | null;
  sort_order: number | null;
};

export type CommercialAd = {
  id: string;
  advertiser_user_id: string;
  category_id: string;
  description: string | null;
  external_url: string | null;
  image_bucket: string | null;
  image_path: string | null;
  image_public_url: string | null;
  status: string | null;
  payment_status: string | null;
  payment_id: string | null;
  payment_amount: number | null;
  ad_duration_weeks: number | null;
  expires_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  whatsapp_country_code: string | null;
  whatsapp_number: string | null;
  call_country_code: string | null;
  call_number: string | null;
  pin_status: string | null;
  pin_payment_status: string | null;
  pinned_at: string | null;
  pin_expires_at: string | null;
  category?: CommercialCategory | null;
};

export type CommercialListFilters = {
  categoryId?: string;
  q?: string;
  status?: "all" | "active" | "pending" | "expired";
  myOnly?: boolean;
  userId?: string;
  countryCode?: string;
};

export const commercialKeys = {
  categories: ["commercial", "categories"] as const,
  ads: (filters: CommercialListFilters) => ["commercial", "ads", filters] as const,
  ad: (id: string) => ["commercial", "ad", id] as const,
};

function getInvokeErrorMessage(error: any, data: any, fallback: string) {
  if (typeof data?.error === "string" && data.error.trim()) return data.error;
  const raw = error?.context;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (typeof parsed?.error === "string" && parsed.error.trim()) return parsed.error;
      if (typeof parsed?.message === "string" && parsed.message.trim()) return parsed.message;
    } catch {
      return raw;
    }
  }
  if (typeof error?.message === "string" && error.message.trim()) return error.message;
  return fallback;
}

async function fetchCategories() {
  const { data, error } = await supabase
    .from("app_commercial_categories")
    .select("id, slug, name_ar, name_en, icon, sort_order")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data || []) as CommercialCategory[];
}

async function fetchCommercialAds(filters: CommercialListFilters) {
  const nowIso = new Date().toISOString();
  let q = supabase
    .from("app_commercial_ads")
    .select(
      `
      id, advertiser_user_id, category_id, description, external_url,
      image_bucket, image_path, image_public_url,
      status, payment_status, payment_id, payment_amount,
      ad_duration_weeks, expires_at, created_at, updated_at,
      whatsapp_country_code, whatsapp_number,
      call_country_code, call_number,
      pin_status, pin_payment_status, pinned_at, pin_expires_at,
      category:app_commercial_categories(id,slug,name_ar,name_en,icon,sort_order)
    `
    )
    .order("created_at", { ascending: false });

  if (filters.categoryId) q = q.eq("category_id", filters.categoryId);
  if (filters.myOnly && filters.userId) q = q.eq("advertiser_user_id", filters.userId);

  if (filters.status && filters.status !== "all") {
    q = q.eq("status", filters.status);
  } else if (!filters.myOnly) {
    q = q.eq("status", "active");
    q = q.eq("payment_status", "paid");
    q = q.gt("expires_at", nowIso);
  }

  if (filters.countryCode) {
    q = q.eq("market_code", filters.countryCode);
  }

  if (filters.q?.trim()) q = q.ilike("description", `%${filters.q.trim()}%`);

  const { data, error } = await q.limit(200);
  if (error) throw error;
  const rows = ((data || []) as unknown as CommercialAd[]).sort((a, b) => {
    const aPinned = a.pin_status === "active" && !!a.pin_expires_at && a.pin_expires_at > nowIso;
    const bPinned = b.pin_status === "active" && !!b.pin_expires_at && b.pin_expires_at > nowIso;
    if (aPinned !== bPinned) return aPinned ? -1 : 1;
    if (aPinned && bPinned) {
      const aPinnedAt = a.pinned_at ? new Date(a.pinned_at).getTime() : 0;
      const bPinnedAt = b.pinned_at ? new Date(b.pinned_at).getTime() : 0;
      if (aPinnedAt !== bPinnedAt) return bPinnedAt - aPinnedAt;
    }
    const aCreated = a.created_at ? new Date(a.created_at).getTime() : 0;
    const bCreated = b.created_at ? new Date(b.created_at).getTime() : 0;
    return bCreated - aCreated;
  });
  return rows;
}

async function fetchCommercialAdById(id: string) {
  const { data, error } = await supabase
    .from("app_commercial_ads")
    .select(
      `
      id, advertiser_user_id, category_id, description, external_url,
      image_bucket, image_path, image_public_url,
      status, payment_status, payment_id, payment_amount,
      ad_duration_weeks, expires_at, created_at, updated_at,
      whatsapp_country_code, whatsapp_number,
      call_country_code, call_number,
      pin_status, pin_payment_status, pinned_at, pin_expires_at,
      category:app_commercial_categories(id,slug,name_ar,name_en,icon,sort_order)
    `
    )
    .eq("id", id)
    .single();
  if (error) throw error;
  return data as unknown as CommercialAd;
}

export function useCommercialCategoriesQuery() {
  return useQuery({
    queryKey: commercialKeys.categories,
    queryFn: fetchCategories,
    staleTime: 60_000,
  });
}

export function useCommercialAdsQuery(filters: CommercialListFilters) {
  return useQuery({
    queryKey: commercialKeys.ads(filters),
    queryFn: () => fetchCommercialAds(filters),
    staleTime: 20_000,
  });
}

export function useCommercialAdQuery(id?: string) {
  return useQuery({
    queryKey: commercialKeys.ad(id || ""),
    queryFn: () => fetchCommercialAdById(String(id)),
    enabled: !!id,
  });
}

export type CreateCommercialAdInput = {
  category_id: string;
  description?: string | null;
  external_url?: string | null;
  ad_duration_weeks: number;
  whatsapp_country_code: string;
  whatsapp_number: string;
  call_country_code: string;
  call_number: string;
  image: {
    storage_bucket: string;
    storage_path: string;
    public_url?: string | null;
    mime_type?: string | null;
    size_bytes?: number | null;
  };
  country_code: string;
};

export function useCreateCommercialAdMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateCommercialAdInput) => {
      const { data, error } = await supabase.functions.invoke("create_commercial_ad", { body: input });
      if (error) throw new Error(getInvokeErrorMessage(error, data, "Failed to create ad"));
      return data as { ok: boolean; adId: string; paymentAmount: number; currency: string };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["commercial"] }),
  });
}

export function useUpdateCommercialAdMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { id: string; patch: Record<string, unknown> }) => {
      const { data, error } = await supabase.functions.invoke("update_commercial_ad", { body });
      if (error) throw new Error(getInvokeErrorMessage(error, data, "Failed to update ad"));
      return data as { ok: boolean };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["commercial"] }),
  });
}

export function useDeleteCommercialAdMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.functions.invoke("delete_commercial_ad", { body: { id } });
      if (error) throw new Error(getInvokeErrorMessage(error, data, "Failed to delete ad"));
      return data as { ok: boolean };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["commercial"] }),
  });
}

export function useRenewCommercialAdMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { id: string; weeks: number }) => {
      const { data, error } = await supabase.functions.invoke("renew_commercial_ad", { body });
      if (error) throw new Error(getInvokeErrorMessage(error, data, "Failed to renew ad"));
      return data as { ok: boolean; adId: string };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["commercial"] }),
  });
}

