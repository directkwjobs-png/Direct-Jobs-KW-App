// supabase/functions/bootstrap_user/index.ts
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import {
  safeJson,
  ValidationError,
  validationErrResponse,
  vStr,
  vEmail,
  vEnum,
  DEFAULT_MAX_BODY,
} from "../_shared/validate.ts";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Role = "job_seeker" | "company";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    if (req.method !== "POST") {
      return json(405, { ok: false, error: "METHOD_NOT_ALLOWED" });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SERVICE_ROLE) {
      return json(500, { ok: false, error: "MISSING_ENV" });
    }

    // ✅ لازم JWT من المستخدم (يعني يكون مسجل دخول/جلسة)
    const authHeader = req.headers.get("Authorization") || "";
    const jwt = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!jwt) {
      return json(401, { ok: false, error: "NO_JWT" });
    }

    const [body, parseErr] = await safeJson(req, DEFAULT_MAX_BODY, corsHeaders);
    if (parseErr) return parseErr;

    let role: Role, full_name: string, company_name: string | null, terms_version: string;
    try {
      role = (vEnum(body!, "role", ["company", "job_seeker"] as const, false) ?? "job_seeker") as Role;
      full_name = vStr(body!, "full_name", { required: true, minLen: 2, maxLen: 100 })!;
      // Intentionally ignore body email — we use the verified email from the JWT below.
      company_name = body!.company_name != null
        ? vStr(body!, "company_name", { minLen: 2, maxLen: 100 }) ?? null
        : null;
      terms_version = vStr(body!, "terms_version", { required: true, maxLen: 20, pattern: /^v\d+(\.\d+)*$/i }) ?? "v1";

      if (role === "company" && !company_name) {
        throw new ValidationError("company_name is required for company role");
      }
    } catch (e) {
      if (e instanceof ValidationError) {
        const code = e.message.toUpperCase().replace(/\s+/g, "_");
        return json(400, { ok: false, error: code });
      }
      throw e;
    }

    // ✅ Client للتحقق من التوكن وجلب user.id الحقيقي
    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false },
    });

    const { data: userData, error: userErr } = await authClient.auth.getUser(jwt);
    if (userErr || !userData?.user?.id) {
      return json(401, { ok: false, error: "INVALID_JWT" });
    }

    const uid = userData.user.id;
    // Use the verified email from the JWT — never trust email from the request body.
    const email = userData.user.email ?? "";

    // ✅ Service client للكتابة على DB
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
      auth: { persistSession: false },
    });

    // 1) app_profiles upsert (idempotent)
    const { error: pErr } = await admin
      .from("app_profiles")
      .upsert(
        {
          id: uid,
          role,
          full_name,
          phone: null,
          username: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

    if (pErr) {
      console.error("[bootstrap_user] profile upsert error:", pErr);
      return json(500, { ok: false, error: "PROFILE_WRITE_FAILED" });
    }

    // 2) app_companies (idempotent بدون unique: نتحقق أولًا)
    let company_id: string | null = null;

    if (role === "company") {
      const { data: existing, error: exErr } = await admin
        .from("app_companies")
        .select("id")
        .eq("owner_user_id", uid)
        .limit(1)
        .maybeSingle();

      if (exErr) {
        console.error("[bootstrap_user] company check error:", exErr);
        return json(500, { ok: false, error: "COMPANY_READ_FAILED" });
      }

      if (existing?.id) {
        company_id = existing.id;
      } else {
        const { data: cRow, error: cErr } = await admin
          .from("app_companies")
          .insert({
            owner_user_id: uid,
            name: company_name,
            display_name: company_name,
            phone: null,
            email,
            address: null,
            website: null,
            description: null,
            is_verified: false,
          })
          .select("id")
          .single();

        if (cErr) {
          console.error("[bootstrap_user] company insert error:", cErr);
          return json(500, { ok: false, error: "COMPANY_WRITE_FAILED" });
        }
        company_id = cRow?.id ?? null;
      }
    }

    // 3) app_terms_acceptances upsert
    const { error: tErr } = await admin
      .from("app_terms_acceptances")
      .upsert(
        {
          user_id: uid,
          terms_version,
          accepted_at: new Date().toISOString(),
        },
        { onConflict: "user_id,terms_version" }
      );

    if (tErr) {
      console.error("[bootstrap_user] terms upsert error:", tErr);
      return json(500, { ok: false, error: "TERMS_WRITE_FAILED" });
    }

    // 4) app_user_settings upsert
    const { error: sErr } = await admin
      .from("app_user_settings")
      .upsert(
        {
          user_id: uid,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (sErr) {
      console.error("[bootstrap_user] settings upsert error:", sErr);
      return json(500, { ok: false, error: "SETTINGS_WRITE_FAILED" });
    }

    return json(200, { ok: true, user_id: uid, company_id });
  } catch (e) {
    console.error("[bootstrap_user] unexpected error:", e);
    return json(500, { ok: false, error: "UNEXPECTED" });
  }
});
