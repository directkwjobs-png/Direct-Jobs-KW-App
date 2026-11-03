import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/src/lib/supabase";

export type ServiceCategory = {
  id: string;
  slug: string | null;
  name_ar: string;
  name_en: string | null;
  icon: string | null;
  sort_order: number | null;
};

export type ServiceSubcategory = {
  id: string;
  category_id: string;
  slug: string | null;
  name_ar: string;
  name_en: string | null;
  icon: string | null;
  sort_order: number | null;
};

export type ServiceChildCategory = {
  id: string;
  subcategory_id: string;
  slug: string | null;
  name_ar: string;
  name_en: string | null;
  icon: string | null;
  sort_order: number | null;
};

export type ServiceImage = {
  id: string;
  service_id: string;
  storage_bucket: string | null;
  storage_path: string | null;
  public_url: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  sort_order: number | null;
  is_cover: boolean | null;
};

export type ServiceAd = {
  id: string;
  provider_user_id: string;
  category_id: string;
  subcategory_id: string | null;
  child_category_id: string | null;
  title: string;
  description: string | null;
  price: number | null;
  currency: string | null;
  whatsapp_country_code: string | null;
  whatsapp_number: string | null;
  call_country_code: string | null;
  call_number: string | null;
  pin_status: string | null;
  pin_payment_status: string | null;
  pinned_at: string | null;
  pin_expires_at: string | null;
  status: string | null;
  payment_status: string | null;
  payment_id: string | null;
  payment_amount: number | null;
  ad_duration: string | null;
  expires_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  category?: ServiceCategory | null;
  subcategory?: ServiceSubcategory | null;
  childCategory?: ServiceChildCategory | null;
  images?: ServiceImage[] | null;
};

export type ServiceListFilters = {
  subcategoryId?: string;
  categoryId?: string;
  childCategoryId?: string;
  q?: string;
  status?: "all" | "active" | "pending" | "expired";
  myOnly?: boolean;
  userId?: string;
  countryCode?: string;
};

export const servicesKeys = {
  categories: ["services", "categories"] as const,
  subcategories: (categoryId?: string) => ["services", "subcategories", categoryId || "all"] as const,
  childCategories: (subcategoryId?: string) =>
    ["services", "child-categories", subcategoryId || "all"] as const,
  ads: (filters: ServiceListFilters) => ["services", "ads", filters] as const,
  ad: (id: string) => ["services", "ad", id] as const,
  myAds: (userId: string, status: string) => ["services", "my-ads", userId, status] as const,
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
    .from("app_service_categories")
    .select("id, slug, name_ar, name_en, icon, sort_order")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) throw error;
  return (data || []) as ServiceCategory[];
}

async function fetchSubcategories(categoryId?: string) {
  let q = supabase
    .from("app_service_subcategories")
    .select("id, category_id, slug, name_ar, name_en, icon, sort_order")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (categoryId) q = q.eq("category_id", categoryId);

  const { data, error } = await q;
  if (error) throw error;
  return (data || []) as ServiceSubcategory[];
}

async function fetchChildCategories(subcategoryId?: string) {
  let q = supabase
    .from("app_service_child_categories")
    .select("id, subcategory_id, slug, name_ar, name_en, icon, sort_order")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (subcategoryId) q = q.eq("subcategory_id", subcategoryId);

  const { data, error } = await q;
  if (error) throw error;
  return (data || []) as ServiceChildCategory[];
}

async function fetchServiceAds(filters: ServiceListFilters) {
  const nowIso = new Date().toISOString();
  let q = supabase
    .from("app_services")
    .select(
      `
      id, provider_user_id, category_id, subcategory_id, child_category_id, title, description, price, currency,
      whatsapp_country_code, whatsapp_number, call_country_code, call_number,
      pin_status, pin_payment_status, pinned_at, pin_expires_at,
      status, payment_status, payment_id, payment_amount, ad_duration,
      expires_at, created_at, updated_at,
      category:app_service_categories(id,slug,name_ar,name_en,icon,sort_order),
      subcategory:app_service_subcategories(id,category_id,slug,name_ar,name_en,icon,sort_order),
      childCategory:app_service_child_categories(id,subcategory_id,slug,name_ar,name_en,icon,sort_order),
      images:app_service_images(id,service_id,storage_bucket,storage_path,public_url,mime_type,size_bytes,sort_order,is_cover)
    `
    )
    .order("created_at", { ascending: false });

  if (filters.subcategoryId) q = q.eq("subcategory_id", filters.subcategoryId);
  if (filters.categoryId) q = q.eq("category_id", filters.categoryId);
  if (filters.childCategoryId) q = q.eq("child_category_id", filters.childCategoryId);
  if (filters.myOnly && filters.userId) q = q.eq("provider_user_id", filters.userId);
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
  if (filters.q?.trim()) q = q.ilike("title", `%${filters.q.trim()}%`);

  const { data, error } = await q.limit(120);
  if (error) throw error;
  const rows = ((data || []) as unknown as ServiceAd[]).sort((a, b) => {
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

async function fetchServiceAdById(id: string) {
  const { data, error } = await supabase
    .from("app_services")
    .select(
      `
      id, provider_user_id, category_id, subcategory_id, child_category_id, title, description, price, currency,
      whatsapp_country_code, whatsapp_number, call_country_code, call_number,
      pin_status, pin_payment_status, pinned_at, pin_expires_at,
      status, payment_status, payment_id, payment_amount, ad_duration,
      expires_at, created_at, updated_at,
      category:app_service_categories(id,slug,name_ar,name_en,icon,sort_order),
      subcategory:app_service_subcategories(id,category_id,slug,name_ar,name_en,icon,sort_order),
      childCategory:app_service_child_categories(id,subcategory_id,slug,name_ar,name_en,icon,sort_order),
      images:app_service_images(id,service_id,storage_bucket,storage_path,public_url,mime_type,size_bytes,sort_order,is_cover)
    `
    )
    .eq("id", id)
    .single();

  if (error) throw error;
  return data as unknown as ServiceAd;
}

export function useServiceCategoriesQuery() {
  return useQuery({
    queryKey: servicesKeys.categories,
    queryFn: fetchCategories,
    staleTime: 60_000,
  });
}

export function useServiceSubcategoriesQuery(categoryId?: string) {
  return useQuery({
    queryKey: servicesKeys.subcategories(categoryId),
    queryFn: () => fetchSubcategories(categoryId),
    staleTime: 60_000,
  });
}

export function useServiceChildCategoriesQuery(subcategoryId?: string) {
  return useQuery({
    queryKey: servicesKeys.childCategories(subcategoryId),
    queryFn: () => fetchChildCategories(subcategoryId),
    staleTime: 60_000,
  });
}

export function useServiceAdsQuery(filters: ServiceListFilters) {
  return useQuery({
    queryKey: servicesKeys.ads(filters),
    queryFn: () => fetchServiceAds(filters),
    staleTime: 20_000,
  });
}

export function useServiceAdQuery(id?: string) {
  return useQuery({
    queryKey: servicesKeys.ad(id || ""),
    queryFn: () => fetchServiceAdById(String(id)),
    enabled: !!id,
  });
}

export type CreateServiceAdInput = {
  category_id: string;
  /** Omit or null when the category has no active parent categories. */
  subcategory_id?: string | null;
  /** Omit or null when the selected parent category has no active child categories. */
  child_category_id?: string | null;
  title: string;
  description: string;
  price: number;
  whatsapp_country_code: string;
  whatsapp_number: string;
  call_country_code: string;
  call_number: string;
  images?: Array<{
    storage_bucket: string;
    storage_path: string;
    public_url?: string | null;
    mime_type?: string | null;
    size_bytes?: number | null;
    sort_order?: number | null;
    is_cover?: boolean | null;
  }>;
  country_code: string;
};

export function useCreateServiceAdMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateServiceAdInput) => {
      const { data, error } = await supabase.functions.invoke("create_service_ad", { body: input });
      if (error) throw new Error(getInvokeErrorMessage(error, data, "Failed to create service ad"));
      return data as { ok: boolean; serviceId: string; paymentAmount: number; currency: string };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["services"] });
    },
  });
}

export function useUpdateServiceAdMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { id: string; patch: Record<string, unknown> }) => {
      const { data, error } = await supabase.functions.invoke("update_service_ad", { body });
      if (error) throw new Error(getInvokeErrorMessage(error, data, "Failed to update service ad"));
      return data as { ok: boolean };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["services"] }),
  });
}

export function useDeleteServiceAdMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.functions.invoke("delete_service_ad", { body: { id } });
      if (error) throw new Error(getInvokeErrorMessage(error, data, "Failed to delete service ad"));
      return data as { ok: boolean };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["services"] }),
  });
}

export function useRenewServiceAdMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.functions.invoke("renew_service_ad", { body: { id } });
      if (error) throw new Error(getInvokeErrorMessage(error, data, "Failed to renew service ad"));
      return data as { ok: boolean; serviceId: string };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["services"] }),
  });
}

