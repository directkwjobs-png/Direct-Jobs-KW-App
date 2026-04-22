import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type ReqBody = {
  category_id?: string;
  subcategory_id?: string;
  title?: string;
  description?: string;
  price?: number;
  whatsapp_country_code?: string;
  whatsapp_number?: string;
  call_country_code?: string;
  call_number?: string;
  images?: Array<{
    storage_bucket: string;
    storage_path: string;
    public_url?: string | null;
    mime_type?: string | null;
    size_bytes?: number | null;
    sort_order?: number | null;
    is_cover?: boolean | null;
  }>;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    console.log("[create_service_ad] incoming request", {
      method: req.method,
      authHeader: !!req.headers.get("Authorization"),
    });

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader) return json({ ok: false, error: "Missing authorization" }, 401);

    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userRes, error: userErr } = await authClient.auth.getUser();
    if (userErr || !userRes?.user?.id) {
      console.log("[create_service_ad] auth error", { userErr, userRes });
      return json({ ok: false, error: "Unauthorized" }, 401);
    }

    const body = (await req.json().catch(() => ({}))) as ReqBody;
    console.log("[create_service_ad] body", {
      category_id: body.category_id,
      subcategory_id: body.subcategory_id,
      hasTitle: !!body.title,
      hasDescription: !!body.description,
      hasCallNumber: !!body.call_number,
      hasWaNumber: !!body.whatsapp_number,
      imagesCount: (body.images || []).length,
    });

    if (
      !body.category_id ||
      !body.title?.trim() ||
      !body.description?.trim() ||
      !body.call_country_code?.trim() ||
      !body.call_number?.trim() ||
      !body.whatsapp_country_code?.trim() ||
      !body.whatsapp_number?.trim()
    ) {
      console.log("[create_service_ad] missing required fields");
      return json({ ok: false, error: "Missing required fields" }, 400);
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { data: catRow, error: catErr } = await admin
      .from("app_service_categories")
      .select("id")
      .eq("id", body.category_id)
      .maybeSingle();
    if (catErr || !catRow?.id) {
      console.log("[create_service_ad] invalid category", { catErr, catRow });
      return json({ ok: false, error: "Invalid category" }, 400);
    }

    const { data: activeSubs } = await admin
      .from("app_service_subcategories")
      .select("id")
      .eq("category_id", body.category_id)
      .eq("is_active", true)
      .limit(1);

    const categoryHasSubcategories = (activeSubs?.length ?? 0) > 0;
    let resolvedSubcategoryId: string | null = null;

    if (categoryHasSubcategories) {
      if (!body.subcategory_id?.trim()) {
        return json({ ok: false, error: "Subcategory is required for this category" }, 400);
      }
      const { data: subRow, error: subErr } = await admin
        .from("app_service_subcategories")
        .select("id, category_id")
        .eq("id", body.subcategory_id.trim())
        .eq("is_active", true)
        .maybeSingle();
      if (subErr || !subRow?.id || subRow.category_id !== body.category_id) {
        console.log("[create_service_ad] invalid subcategory", { subErr, subRow });
        return json({ ok: false, error: "Invalid subcategory for category" }, 400);
      }
      resolvedSubcategoryId = subRow.id;
    }

    const { data: plan, error: planErr } = await admin
      .from("app_plans")
      .select("duration_days, price")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .limit(1)
      .single();
    console.log("[create_service_ad] plan lookup", { plan, planErr });
    if (planErr || !plan) return json({ ok: false, error: "No active plan" }, 500);

    const { data: inserted, error: insErr } = await admin
      .from("app_services")
      .insert({
        provider_user_id: userRes.user.id,
        category_id: body.category_id,
        subcategory_id: resolvedSubcategoryId,
        title: body.title.trim(),
        description: body.description.trim(),
        price: Number(body.price || 0),
        currency: "KWD",
        whatsapp_country_code: body.whatsapp_country_code!.trim(),
        whatsapp_number: body.whatsapp_number!.trim().replace(/\D/g, ""),
        call_country_code: body.call_country_code!.trim(),
        call_number: body.call_number!.trim().replace(/\D/g, ""),
        status: "pending",
        payment_status: "pending",
        payment_amount: Number(plan.price || 0),
        ad_duration: `${Number(plan.duration_days || 30)}d`,
      })
      .select("id, payment_amount, currency")
      .single();

    console.log("[create_service_ad] insert service result", { inserted, insErr });
    if (insErr || !inserted?.id) return json({ ok: false, error: "Insert failed" }, 500);

    const imgs = (body.images || []).slice(0, 8).map((img, idx) => ({
      service_id: inserted.id,
      storage_bucket: img.storage_bucket,
      storage_path: img.storage_path,
      public_url: img.public_url || null,
      mime_type: img.mime_type || null,
      size_bytes: img.size_bytes || null,
      sort_order: Number(img.sort_order ?? idx),
      is_cover: Boolean(img.is_cover ?? idx === 0),
    }));

    if (imgs.length) {
      const { error: imgErr } = await admin.from("app_service_images").insert(imgs);
      console.log("[create_service_ad] insert images result", { imgErr });
      if (imgErr) return json({ ok: false, error: imgErr.message }, 400);
    }

    return json({
      ok: true,
      serviceId: inserted.id,
      paymentAmount: inserted.payment_amount,
      currency: inserted.currency || "KWD",
    });
  } catch (e) {
    console.log("[create_service_ad] unhandled error", e);
    return json({ ok: false, error: String(e) }, 500);
  }
});
