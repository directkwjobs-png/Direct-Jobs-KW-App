import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  safeJson,
  ValidationError,
  validationErrResponse,
  vUuid,
  vNum,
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

    let adId: string, weeks: number;
    try {
      adId = vUuid(body!, "id")!;
      weeks = Math.max(1, Math.min(52, Math.floor(vNum(body!, "weeks", { min: 1, max: 52, integer: true }) ?? 1)));
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }

    const admin = createClient(SUPABASE_URL, env("SUPABASE_SERVICE_ROLE_KEY"));

    const { data: existing, error: fetchErr } = await admin
      .from("app_commercial_ads")
      .select("id, advertiser_user_id, market_code")
      .eq("id", adId)
      .single();
    if (fetchErr || !existing) return json(404, { ok: false, error: "Ad not found" });
    if (existing.advertiser_user_id !== uid) return json(403, { ok: false, error: "Not your ad" });

    const { data: plan, error: planErr } = await admin
      .from("app_plans")
      .select("price")
      .eq("name_en", "Commercial Ads")
      .single();
      
    if (planErr || !plan) return json(500, { ok: false, error: "Plan not found" });

    const marketCode = (existing as any)?.market_code || "KW";
    const { data: marketData } = await admin
      .from("app_markets")
      .select("currency_code, exchange_rate")
      .eq("market_code", marketCode)
      .maybeSingle();

    const rate = Number(marketData?.exchange_rate || 1);
    const paymentAmount = Math.round(weeks * Number(plan.price || 0) * rate * 1000) / 1000;
    const currency = marketData?.currency_code || "KWD";

    const { error: updateErr } = await admin
      .from("app_commercial_ads")
      .update({
        ad_duration_weeks: weeks,
        payment_amount: paymentAmount,
        currency: currency,
        payment_status: "pending",
        payment_id: null,
        status: "pending",
        updated_at: new Date().toISOString(),
      })
      .eq("id", adId);
    if (updateErr) {
      console.error("[renew_commercial_ad] update error:", updateErr);
      return json(500, { ok: false, error: "UPDATE_FAILED" });
    }

    console.log("[renew_commercial_ad] renewed:", adId, "weeks:", weeks, "amount:", paymentAmount);
    return json(200, { ok: true, adId });
  } catch (e: any) {
    console.error("[renew_commercial_ad] exception:", e);
    return json(500, { ok: false, error: "INTERNAL_ERROR" });
  }
});
