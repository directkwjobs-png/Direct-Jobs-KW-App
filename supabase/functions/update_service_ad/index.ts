import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

    const body = (await req.json().catch(() => ({}))) as { id?: string; patch?: Record<string, unknown> };
    const id = String(body.id || "").trim();
    if (!id) return json({ ok: false, error: "id is required" }, 400);

    const patch = body.patch || {};
    const safePatch: Record<string, unknown> = {};
    if (typeof patch.title === "string") safePatch.title = patch.title.trim();
    if (typeof patch.description === "string") safePatch.description = patch.description.trim();
    if (patch.price !== undefined) safePatch.price = Number(patch.price || 0);
    if (typeof patch.whatsapp_country_code === "string") safePatch.whatsapp_country_code = patch.whatsapp_country_code.trim();
    if (typeof patch.whatsapp_number === "string") safePatch.whatsapp_number = String(patch.whatsapp_number).trim().replace(/\D/g, "");
    if (typeof patch.call_country_code === "string") safePatch.call_country_code = patch.call_country_code.trim();
    if (typeof patch.call_number === "string") safePatch.call_number = String(patch.call_number).trim().replace(/\D/g, "");
    safePatch.updated_at = new Date().toISOString();

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: updated, error: updErr } = await admin
      .from("app_services")
      .update(safePatch)
      .eq("id", id)
      .eq("provider_user_id", userRes.user.id)
      .select("id")
      .maybeSingle();

    if (updErr) return json({ ok: false, error: updErr.message }, 400);
    if (!updated) return json({ ok: false, error: "Not found or no permission" }, 404);
    return json({ ok: true, id: updated.id });
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500);
  }
});
