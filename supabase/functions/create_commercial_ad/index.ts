import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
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

// PRICE_PER_WEEK dynamically loaded from app_plans

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { ok: false, error: "Method not allowed" });

  try {
    const SUPABASE_URL = env("SUPABASE_URL");
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader) return json(401, { ok: false, error: "Missing authorization" });

    const userClient = createClient(SUPABASE_URL, env("SUPABASE_ANON_KEY"), {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user?.id) return json(401, { ok: false, error: "Unauthorized" });

    const uid = userData.user.id;
    const [body, parseErr] = await safeJson(req, DEFAULT_MAX_BODY, corsHeaders);
    if (parseErr) return parseErr;

    let categoryId: string, description: string | null, externalUrl: string | null;
    let weeks: number, whatsappCountryCode: string | null, whatsappNumber: string | null;
    let callCountryCode: string | null, callNumber: string | null;
    let image: Record<string, unknown>;
    let market_code: string;

    try {
      categoryId = vUuid(body!, "category_id")!;
      market_code = (vStr(body!, "market_code", { required: false, maxLen: 2 }) || vStr(body!, "country_code", { required: false, maxLen: 2 }) || "KW").toUpperCase();
      description = body!.description != null
        ? (vStr(body!, "description", { maxLen: 2000 }) ?? null)
        : null;
      if (description) description = sanitizeText(description);
      externalUrl = body!.external_url != null
        ? (vStr(body!, "external_url", { maxLen: 500 }) ?? null)
        : null;
      weeks = Math.max(1, Math.min(52, Math.floor(vNum(body!, "ad_duration_weeks", { min: 1, max: 52, integer: true }) ?? 1)));

      if (typeof body!.image !== "object" || body!.image === null || Array.isArray(body!.image)) {
        throw new ValidationError("image must be an object");
      }
      image = body!.image as Record<string, unknown>;
      vStr(image, "storage_path", { required: true, maxLen: 500 });

      whatsappCountryCode = vStr(body!, "whatsapp_country_code", { maxLen: 8 }) ?? null;
      const rawWa = String(body!.whatsapp_number ?? "").replace(/\D/g, "").trim();
      if (!rawWa) throw new ValidationError("whatsapp_number is required");
      if (rawWa.length > 20) throw new ValidationError("whatsapp_number too long");
      whatsappNumber = rawWa;

      callCountryCode = vStr(body!, "call_country_code", { maxLen: 8 }) ?? null;
      const rawCall = String(body!.call_number ?? "").replace(/\D/g, "").trim();
      if (!rawCall) throw new ValidationError("call_number is required");
      if (rawCall.length > 20) throw new ValidationError("call_number too long");
      callNumber = rawCall;
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }

    const admin = createClient(SUPABASE_URL, env("SUPABASE_SERVICE_ROLE_KEY"));

    const { data: plan, error: planErr } = await admin
      .from("app_plans")
      .select("price, base_price")
      .eq("name_en", "Commercial Ads")
      .single();
      
    if (planErr || !plan) return json(500, { ok: false, error: "Plan not found" });

    const { data: marketData, error: marketErr } = await admin
      .from("app_markets")
      .select("currency_code, exchange_rate")
      .eq("market_code", market_code)
      .maybeSingle();

    if (marketErr || !marketData) return json(400, { ok: false, error: "Invalid market_code" });

    const basePrice = Number(plan.base_price ?? plan.price ?? 0);
    const paymentAmount = Math.round(weeks * basePrice * Number(marketData.exchange_rate) * 1000) / 1000;

    const { data: inserted, error: insErr } = await admin
      .from("app_commercial_ads")
      .insert({
        market_code,
        advertiser_user_id: uid,
        category_id: categoryId,
        description,
        external_url: externalUrl,
        image_bucket: image.storage_bucket || "applications",
        image_path: image.storage_path,
        image_public_url: image.public_url || null,
        status: "pending",
        payment_status: "pending",
        payment_amount: paymentAmount,
        ad_duration_weeks: weeks,
        whatsapp_country_code: whatsappCountryCode,
        whatsapp_number: whatsappNumber,
        call_country_code: callCountryCode,
        call_number: callNumber,
      })
      .select("id, payment_amount")
      .single();

    if (insErr || !inserted?.id) {
      console.log("[create_commercial_ad] insert error:", insErr);
      return json(500, { ok: false, error: "Insert failed" });
    }

    console.log("[create_commercial_ad] created:", inserted.id, "amount:", paymentAmount);

    return json(200, {
      ok: true,
      adId: inserted.id,
      paymentAmount,
      currency: countryData.currency_code,
    });
  } catch (e: any) {
    console.log("[create_commercial_ad] error:", e);
    return json(500, { ok: false, error: String(e?.message || e) });
  }
});
