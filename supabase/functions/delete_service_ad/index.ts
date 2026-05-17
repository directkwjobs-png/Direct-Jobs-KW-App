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
    const { data: images } = await admin
      .from("app_service_images")
      .select("id, storage_bucket, storage_path")
      .eq("service_id", id);

    for (const img of images || []) {
      if (img.storage_bucket && img.storage_path) {
        await admin.storage.from(img.storage_bucket).remove([img.storage_path]);
      }
    }

    await admin.from("app_service_images").delete().eq("service_id", id);

    const { data: del, error: delErr } = await admin
      .from("app_services")
      .delete()
      .eq("id", id)
      .eq("provider_user_id", userRes.user.id)
      .select("id")
      .maybeSingle();

    if (delErr) {
      console.error("[delete_service_ad] delete error:", delErr);
      return json({ ok: false, error: "DELETE_FAILED" }, 500);
    }
    if (!del) return json({ ok: false, error: "Not found or no permission" }, 404);
    return json({ ok: true });
  } catch (e) {
    console.error("[delete_service_ad] exception:", e);
    return json({ ok: false, error: "INTERNAL_ERROR" }, 500);
  }
});
