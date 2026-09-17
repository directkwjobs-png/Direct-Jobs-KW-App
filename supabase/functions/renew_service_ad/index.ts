import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  safeJson,
  ValidationError,
  validationErrResponse,
  vUuid,
  DEFAULT_MAX_BODY,
} from "../_shared/validate.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader) return json({ ok: false, error: "Missing authorization" }, 401);

    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userRes, error: userErr } = await authClient.auth.getUser();
    if (userErr || !userRes?.user?.id) return json({ ok: false, error: "Unauthorized" }, 401);

    const [body, parseErr] = await safeJson(req, DEFAULT_MAX_BODY, corsHeaders);
    if (parseErr) return parseErr;

    let id: string;
    try {
      id = vUuid(body!, "id")!;
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: existingService, error: serviceErr } = await admin
      .from("app_services")
      .select("id, market_code")
      .eq("id", id)
      .eq("provider_user_id", userRes.user.id)
      .maybeSingle();

    if (serviceErr || !existingService) return json({ ok: false, error: "Not found or no permission" }, 404);

    const { data: plan, error: planErr } = await admin
      .from("app_plans")
      .select("duration_days, price")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .limit(1)
      .single();

    if (planErr || !plan) return json({ ok: false, error: "No active plan" }, 500);

    const marketCode = (existingService as any)?.market_code || "KW";
    const { data: marketData } = await admin
      .from("app_markets")
      .select("currency_code, exchange_rate")
      .eq("market_code", marketCode)
      .maybeSingle();

    const rate = Number(marketData?.exchange_rate || 1);
    const paymentAmount = Math.round(Number(plan.price || 0) * rate * 1000) / 1000;
    const currency = marketData?.currency_code || "KWD";

    const { data: updated, error: updErr } = await admin
      .from("app_services")
      .update({
        status: "pending",
        payment_status: "pending",
        payment_id: null,
        payment_amount: paymentAmount,
        currency: currency,
        ad_duration: `${Number(plan.duration_days || 30)}d`,
        expires_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("provider_user_id", userRes.user.id)
      .select("id")
      .maybeSingle();

    if (updErr) {
      console.error("[renew_service_ad] update error:", updErr);
      return json({ ok: false, error: "UPDATE_FAILED" }, 500);
    }
    if (!updated) return json({ ok: false, error: "Not found or no permission" }, 404);
    return json({ ok: true, serviceId: updated.id });
  } catch (e) {
    console.error("[renew_service_ad] exception:", e);
    return json({ ok: false, error: "INTERNAL_ERROR" }, 500);
  }
});
