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

type Patch = {
  ad_title?: string | null;
  full_name?: string | null;
  phone?: string | null;
  email?: string | null;
  age?: number | null;
  nationality_code?: string | null;
  experience_years?: number | null;
  bio?: string | null;
};

type Body = {
  id?: string;
  patch?: Patch;
};

const SELECT_APP = `
  id,
  status,
  mode,
  ad_title,
  created_at,
  expires_at,
  full_name,
  phone,
  email,
  age,
  nationality_code,
  experience_years,
  bio,
  profession_id,
  profession:app_professions(id,name_key,profession_code)
`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader) {
      return json({ error: "Missing Authorization header" }, 401);
    }

    // 1) Verify user via JWT
    const supabaseAuth = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userRes, error: userErr } = await supabaseAuth.auth.getUser();
    if (userErr || !userRes?.user?.id) {
      return json({ error: "Unauthorized" }, 401);
    }
    const userId = userRes.user.id;

    // 2) Parse body
    const body = (await req.json().catch(() => ({}))) as Body;
    const adId = String(body?.id || "").trim();
    const patch = (body?.patch || {}) as Patch;

    console.log("[update_my_ad] userId:", userId, "adId:", adId, "patch keys:", Object.keys(patch));

    if (!adId) {
      return json({ error: "id is required" }, 400);
    }

    // 3) Sanitize patch (allow only specific fields)
    const safePatch: any = {};
    if ("ad_title" in patch) safePatch.ad_title = patch.ad_title ?? null;
    if ("full_name" in patch) safePatch.full_name = patch.full_name ?? null;
    if ("phone" in patch) safePatch.phone = patch.phone ?? null;
    if ("email" in patch) safePatch.email = patch.email ?? null;
    if ("age" in patch) safePatch.age = patch.age ?? null;
    if ("nationality_code" in patch)
      safePatch.nationality_code = (patch.nationality_code ?? null)?.toString()?.toUpperCase?.() ?? null;
    if ("experience_years" in patch) safePatch.experience_years = patch.experience_years ?? null;
    if ("bio" in patch) safePatch.bio = patch.bio ?? null;

    console.log("[update_my_ad] safePatch:", JSON.stringify(safePatch));

    // 4) Admin update (bypass RLS) BUT enforce ownership in WHERE
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { data: updated, error: updErr } = await supabaseAdmin
      .from("app_applications")
      .update(safePatch)
      .eq("id", adId)
      .eq("applicant_user_id", userId) // ✅ enforce ownership
      .select(SELECT_APP)
      .maybeSingle();

    if (updErr) {
      console.log("[update_my_ad] update error:", JSON.stringify(updErr));
      return json({ error: updErr.message }, 400);
    }

    if (!updated) {
      console.log("[update_my_ad] no rows updated - not found or wrong owner");
      return json({ error: "Not found or no permission" }, 404);
    }

    console.log("[update_my_ad] OK id:", updated.id);

    return json({ ok: true, application: updated });
  } catch (e) {
    console.log("[update_my_ad] exception:", e);
    return json({ error: String(e) }, 500);
  }
});