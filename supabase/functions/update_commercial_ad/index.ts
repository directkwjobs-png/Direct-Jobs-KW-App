import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  safeJson,
  ValidationError,
  validationErrResponse,
  vUuid,
  vStr,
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
    let patch: Record<string, unknown>;
    try {
      adId = vUuid(body!, "id")!;
      patch = (body!.patch != null && typeof body!.patch === "object" && !Array.isArray(body!.patch))
        ? body!.patch as Record<string, unknown>
        : {};
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }

    const admin = createClient(SUPABASE_URL, env("SUPABASE_SERVICE_ROLE_KEY"));

    const { data: existing, error: fetchErr } = await admin
      .from("app_commercial_ads")
      .select("id, advertiser_user_id")
      .eq("id", adId)
      .single();
    if (fetchErr || !existing) return json(404, { ok: false, error: "Ad not found" });
    if (existing.advertiser_user_id !== uid) return json(403, { ok: false, error: "Not your ad" });

    const allowed: Record<string, unknown> = {};
    try {
      if (patch.description !== undefined) {
        allowed.description = vStr(patch, "description", { maxLen: 2000 }) ?? null;
      }
      if (patch.external_url !== undefined) {
        allowed.external_url = vStr(patch, "external_url", { maxLen: 500 }) ?? null;
      }
      if (patch.whatsapp_country_code !== undefined) {
        allowed.whatsapp_country_code = vStr(patch, "whatsapp_country_code", { maxLen: 8 }) ?? null;
      }
      if (patch.whatsapp_number !== undefined) {
        const n = String(patch.whatsapp_number || "").replace(/\D/g, "").trim();
        if (n.length > 20) throw new ValidationError("whatsapp_number too long");
        allowed.whatsapp_number = n || null;
      }
      if (patch.call_country_code !== undefined) {
        allowed.call_country_code = vStr(patch, "call_country_code", { maxLen: 8 }) ?? null;
      }
      if (patch.call_number !== undefined) {
        const n = String(patch.call_number || "").replace(/\D/g, "").trim();
        if (n.length > 20) throw new ValidationError("call_number too long");
        allowed.call_number = n || null;
      }
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }
    allowed.updated_at = new Date().toISOString();

    const { error: updateErr } = await admin
      .from("app_commercial_ads")
      .update(allowed)
      .eq("id", adId);
    if (updateErr) {
      console.error("[update_commercial_ad] update error:", updateErr);
      return json(500, { ok: false, error: "UPDATE_FAILED" });
    }

    return json(200, { ok: true });
  } catch (e: any) {
    console.log("[update_commercial_ad] error:", e);
    return json(500, { ok: false, error: String(e?.message || e) });
  }
});
