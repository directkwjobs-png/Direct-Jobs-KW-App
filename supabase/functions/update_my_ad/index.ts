import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  safeJson,
  ValidationError,
  validationErrResponse,
  vUuid,
  vStr,
  vEmail,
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
    const [body, parseErr] = await safeJson(req, DEFAULT_MAX_BODY, corsHeaders);
    if (parseErr) return parseErr;

    let adId: string;
    const safePatch: any = {};

    try {
      adId = vUuid(body!, "id")!;
      const patch = (body!.patch != null && typeof body!.patch === "object" && !Array.isArray(body!.patch))
        ? body!.patch as Record<string, unknown>
        : {};

      if ("ad_title" in patch) {
        const v = vStr(patch, "ad_title", { maxLen: 200 });
        safePatch.ad_title = v ? sanitizeText(v) : null;
      }
      if ("full_name" in patch) {
        const v = vStr(patch, "full_name", { maxLen: 100 });
        safePatch.full_name = v ? sanitizeText(v) : null;
      }
      if ("phone" in patch) {
        const v = vStr(patch, "phone", { maxLen: 30 });
        safePatch.phone = v ? v.replace(/\D/g, "") || null : null;
      }
      if ("email" in patch) {
        safePatch.email = patch.email != null ? vEmail(patch, "email", false) ?? null : null;
      }
      if ("age" in patch) {
        safePatch.age = patch.age != null ? String(vNum(patch, "age", { min: 0, max: 120, integer: true }) ?? "") || null : null;
      }
      if ("nationality_code" in patch) {
        const v = vStr(patch, "nationality_code", { maxLen: 5 });
        safePatch.nationality_code = v ? v.toUpperCase() : null;
      }
      if ("experience_years" in patch) {
        safePatch.experience_years = patch.experience_years != null
          ? vNum(patch, "experience_years", { min: 0, max: 60, integer: true }) ?? null
          : null;
      }
      if ("bio" in patch) {
        const v = vStr(patch, "bio", { maxLen: 1000 });
        safePatch.bio = v ? sanitizeText(v) : null;
      }
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }

    console.log("[update_my_ad] userId:", userId, "adId:", adId, "patch keys:", Object.keys(safePatch));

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
      console.error("[update_my_ad] update error:", updErr);
      return json({ error: "UPDATE_FAILED" }, 500);
    }

    if (!updated) {
      console.log("[update_my_ad] no rows updated - not found or wrong owner");
      return json({ error: "Not found or no permission" }, 404);
    }

    console.log("[update_my_ad] OK id:", updated.id);

    return json({ ok: true, application: updated });
  } catch (e) {
    console.error("[update_my_ad] exception:", e);
    return json({ error: "INTERNAL_ERROR" }, 500);
  }
});