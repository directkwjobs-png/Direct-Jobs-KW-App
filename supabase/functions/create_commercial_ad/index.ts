import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const PRICE_PER_WEEK = 5;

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
    const body = await req.json().catch(() => ({}));

    const categoryId = String(body.category_id || "").trim();
    const description = (body.description || "").toString().trim() || null;
    const externalUrl = (body.external_url || "").toString().trim() || null;
    const weeks = Math.max(1, Math.floor(Number(body.ad_duration_weeks || 1)));
    const image = body.image || {};

    const whatsappCountryCode = (body.whatsapp_country_code || "").toString().trim() || null;
    const whatsappNumber = (body.whatsapp_number || "").toString().replace(/\D/g, "").trim() || null;
    const callCountryCode = (body.call_country_code || "").toString().trim() || null;
    const callNumber = (body.call_number || "").toString().replace(/\D/g, "").trim() || null;

    if (!categoryId) return json(400, { ok: false, error: "category_id required" });
    if (!image.storage_path) return json(400, { ok: false, error: "image required" });
    if (!whatsappNumber) return json(400, { ok: false, error: "whatsapp_number required" });
    if (!callNumber) return json(400, { ok: false, error: "call_number required" });

    const paymentAmount = weeks * PRICE_PER_WEEK;

    const admin = createClient(SUPABASE_URL, env("SUPABASE_SERVICE_ROLE_KEY"));

    const { data: inserted, error: insErr } = await admin
      .from("app_commercial_ads")
      .insert({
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
      currency: "KWD",
    });
  } catch (e: any) {
    console.log("[create_commercial_ad] error:", e);
    return json(500, { ok: false, error: String(e?.message || e) });
  }
});
