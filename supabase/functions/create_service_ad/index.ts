import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  safeJson,
  ValidationError,
  validationErrResponse,
  vUuid,
  vStr,
  vNum,
  sanitizeText,
  DEFAULT_MAX_BODY,
} from "../_shared/validate.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type ReqBody = {
  category_id?: string;
  country_code?: string;
  subcategory_id?: string;
  child_category_id?: string;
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

    const [rawBody, parseErr] = await safeJson(req, DEFAULT_MAX_BODY, corsHeaders);
    if (parseErr) return parseErr;
    const body = rawBody! as unknown as ReqBody;

    try {
      vUuid(rawBody!, "category_id");
      vStr(rawBody!, "market_code", { required: false, maxLen: 2 });
      vStr(rawBody!, "country_code", { required: false, maxLen: 2 });
      vStr(rawBody!, "title", { required: true, minLen: 2, maxLen: 200 });
      vStr(rawBody!, "description", { required: true, minLen: 2, maxLen: 5000 });
      vStr(rawBody!, "call_country_code", { required: true, maxLen: 8 });
      const rawCall = String(rawBody!.call_number ?? "").replace(/\D/g, "");
      if (!rawCall) throw new ValidationError("call_number is required");
      if (rawCall.length > 20) throw new ValidationError("call_number too long");
      vStr(rawBody!, "whatsapp_country_code", { required: true, maxLen: 8 });
      const rawWa = String(rawBody!.whatsapp_number ?? "").replace(/\D/g, "");
      if (!rawWa) throw new ValidationError("whatsapp_number is required");
      if (rawWa.length > 20) throw new ValidationError("whatsapp_number too long");
      if (rawBody!.price != null) vNum(rawBody!, "price", { min: 0, max: 999_999 });
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }

    if (body.title) body.title = sanitizeText(body.title.trim());
    if (body.description) body.description = sanitizeText(body.description.trim());

    let country_code = body.country_code || "KW";
    country_code = country_code.toUpperCase();

    console.log("[create_service_ad] body", {
      category_id: body.category_id,
      subcategory_id: body.subcategory_id,
      child_category_id: body.child_category_id,
      hasTitle: !!body.title,
      hasDescription: !!body.description,
      hasCallNumber: !!body.call_number,
      hasWaNumber: !!body.whatsapp_number,
      imagesCount: (body.images || []).length,
    });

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
    let resolvedChildCategoryId: string | null = null;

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

    if (resolvedSubcategoryId) {
      const { data: activeChildren } = await admin
        .from("app_service_child_categories")
        .select("id")
        .eq("subcategory_id", resolvedSubcategoryId)
        .eq("is_active", true)
        .limit(1);

      const parentHasChildren = (activeChildren?.length ?? 0) > 0;

      if (parentHasChildren) {
        if (!body.child_category_id?.trim()) {
          return json({ ok: false, error: "Child category is required for this parent category" }, 400);
        }
        const { data: childRow, error: childErr } = await admin
          .from("app_service_child_categories")
          .select("id, subcategory_id")
          .eq("id", body.child_category_id.trim())
          .eq("is_active", true)
          .maybeSingle();
        if (childErr || !childRow?.id || childRow.subcategory_id !== resolvedSubcategoryId) {
          console.log("[create_service_ad] invalid child category", { childErr, childRow });
          return json({ ok: false, error: "Invalid child category for parent category" }, 400);
        }
        resolvedChildCategoryId = childRow.id;
      }
    }

    const { data: plan, error: planErr } = await admin
      .from("app_plans")
      .select("duration_days, price, base_price")
      .eq("name_en", "Service Marketplace")
      .single();
    console.log("[create_service_ad] plan lookup", { plan, planErr });
    if (planErr || !plan) return json({ ok: false, error: "No active plan" }, 500);

    const market_code = (String(rawBody?.market_code || rawBody?.country_code || "KW")).toUpperCase();

    const { data: marketData, error: marketErr } = await admin
      .from("app_markets")
      .select("currency_code, exchange_rate")
      .eq("market_code", market_code)
      .maybeSingle();
      
    if (marketErr || !marketData) return json({ ok: false, error: "Invalid market_code" }, 400);

    const basePrice = Number(plan.base_price ?? plan.price ?? 0);
    const paymentAmount = Math.round(basePrice * Number(marketData.exchange_rate) * 1000) / 1000;

    const { data: inserted, error: insErr } = await admin
      .from("app_services")
      .insert({
        market_code,
        provider_user_id: userRes.user.id,
        category_id: body.category_id,
        subcategory_id: resolvedSubcategoryId,
        child_category_id: resolvedChildCategoryId,
        title: body.title.trim(),
        description: body.description.trim(),
        price: Number(body.price || 0),
        currency: countryData.currency_code,
        whatsapp_country_code: body.whatsapp_country_code!.trim(),
        whatsapp_number: body.whatsapp_number!.trim().replace(/\D/g, ""),
        call_country_code: body.call_country_code!.trim(),
        call_number: body.call_number!.trim().replace(/\D/g, ""),
        status: "pending",
        payment_status: "pending",
        payment_amount: paymentAmount,
        ad_duration: `${Number(plan.duration_days || 30)}d`,
      })
      .select("id, payment_amount, currency")
      .single();

    console.log("[create_service_ad] insert service result", { inserted, insErr });
    if (insErr || !inserted?.id) return json({ ok: false, error: "Insert failed" }, 500);

    const SERVICE_BUCKET = "applications";
    const userId = userRes.user.id;
    const rawImages = (body.images || []).slice(0, 8);

    // Validate every image path belongs to this user before inserting.
    for (let idx = 0; idx < rawImages.length; idx++) {
      const img = rawImages[idx];
      const p = String(img?.storage_path || "");
      if (!p.startsWith(userId + "/")) {
        return json({ ok: false, error: `images[${idx}].storage_path must start with your user ID` }, 400);
      }
    }

    const imgs = rawImages.map((img, idx) => ({
      service_id: inserted.id,
      // Hard-code the bucket — never trust the client-supplied value.
      storage_bucket: SERVICE_BUCKET,
      storage_path: String(img.storage_path),
      public_url: img.public_url || null,
      mime_type: img.mime_type || null,
      size_bytes: img.size_bytes || null,
      sort_order: Number(img.sort_order ?? idx),
      is_cover: Boolean(img.is_cover ?? idx === 0),
    }));

    if (imgs.length) {
      const { error: imgErr } = await admin.from("app_service_images").insert(imgs);
      console.log("[create_service_ad] insert images result", { imgErr });
      if (imgErr) {
        console.error("[create_service_ad] insert images error:", imgErr);
        return json({ ok: false, error: "IMAGE_INSERT_FAILED" }, 500);
      }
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
