import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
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

    let adId: string;
    try {
      adId = vUuid(body!, "id")!;
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }

    const admin = createClient(SUPABASE_URL, env("SUPABASE_SERVICE_ROLE_KEY"));

    const { data: existing, error: fetchErr } = await admin
      .from("app_commercial_ads")
      .select("id, advertiser_user_id, image_bucket, image_path")
      .eq("id", adId)
      .single();
    if (fetchErr || !existing) return json(404, { ok: false, error: "Ad not found" });
    if (existing.advertiser_user_id !== uid) return json(403, { ok: false, error: "Not your ad" });

    if (existing.image_bucket && existing.image_path) {
      await admin.storage.from(existing.image_bucket).remove([existing.image_path]).catch(() => {});
    }

    const { error: delErr } = await admin
      .from("app_commercial_ads")
      .delete()
      .eq("id", adId);
    if (delErr) {
      console.error("[delete_commercial_ad] delete error:", delErr);
      return json(500, { ok: false, error: "DELETE_FAILED" });
    }

    console.log("[delete_commercial_ad] deleted:", adId);
    return json(200, { ok: true });
  } catch (e: any) {
    console.error("[delete_commercial_ad] exception:", e);
    return json(500, { ok: false, error: "INTERNAL_ERROR" });
  }
});
