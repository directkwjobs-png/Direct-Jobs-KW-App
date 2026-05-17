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
    const safePatch: Record<string, unknown> = {};

    try {
      id = vUuid(body!, "id")!;
      const patch = (body!.patch != null && typeof body!.patch === "object" && !Array.isArray(body!.patch))
        ? body!.patch as Record<string, unknown>
        : {};

      if ("title" in patch) {
        const v = vStr(patch, "title", { maxLen: 200 });
        safePatch.title = v ? sanitizeText(v) : undefined;
      }
      if ("description" in patch) {
        const v = vStr(patch, "description", { maxLen: 5000 });
        safePatch.description = v ? sanitizeText(v) : undefined;
      }
      if ("price" in patch) {
        safePatch.price = vNum(patch, "price", { min: 0, max: 999_999 }) ?? 0;
      }
      if ("whatsapp_country_code" in patch) {
        safePatch.whatsapp_country_code = vStr(patch, "whatsapp_country_code", { maxLen: 8 });
      }
      if ("whatsapp_number" in patch) {
        const n = String(patch.whatsapp_number ?? "").replace(/\D/g, "").trim();
        if (n.length > 20) throw new ValidationError("whatsapp_number too long");
        safePatch.whatsapp_number = n;
      }
      if ("call_country_code" in patch) {
        safePatch.call_country_code = vStr(patch, "call_country_code", { maxLen: 8 });
      }
      if ("call_number" in patch) {
        const n = String(patch.call_number ?? "").replace(/\D/g, "").trim();
        if (n.length > 20) throw new ValidationError("call_number too long");
        safePatch.call_number = n;
      }
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }
    safePatch.updated_at = new Date().toISOString();

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: updated, error: updErr } = await admin
      .from("app_services")
      .update(safePatch)
      .eq("id", id)
      .eq("provider_user_id", userRes.user.id)
      .select("id")
      .maybeSingle();

    if (updErr) {
      console.error("[update_service_ad] update error:", updErr);
      return json({ ok: false, error: "UPDATE_FAILED" }, 500);
    }
    if (!updated) return json({ ok: false, error: "Not found or no permission" }, 404);
    return json({ ok: true, id: updated.id });
  } catch (e) {
    console.error("[update_service_ad] exception:", e);
    return json({ ok: false, error: "INTERNAL_ERROR" }, 500);
  }
});
