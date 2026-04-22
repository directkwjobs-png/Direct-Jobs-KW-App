// supabase/functions/bootstrap_user/index.ts
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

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

    const body = await req.json().catch(() => null);
    if (!body) return json(400, { ok: false, error: "INVALID_JSON" });

    const role: Role = body.role === "company" ? "company" : "job_seeker";
    const full_name = String(body.full_name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const company_name = body.company_name ? String(body.company_name).trim() : null;
    const terms_version = String(body.terms_version || "v1").trim();

    if (!full_name) return json(400, { ok: false, error: "FULL_NAME_REQUIRED" });
    if (!email.includes("@")) return json(400, { ok: false, error: "EMAIL_REQUIRED" });
    if (!terms_version) return json(400, { ok: false, error: "TERMS_VERSION_REQUIRED" });

    if (role === "company" && (!company_name || company_name.length < 2)) {
      return json(400, { ok: false, error: "COMPANY_NAME_REQUIRED" });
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

    if (pErr) return json(500, { ok: false, step: "profiles", details: pErr.message });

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
        return json(500, { ok: false, step: "companies_check", details: exErr.message });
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

        if (cErr) return json(500, { ok: false, step: "companies_insert", details: cErr.message });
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

    if (tErr) return json(500, { ok: false, step: "terms", details: tErr.message });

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

    if (sErr) return json(500, { ok: false, step: "settings", details: sErr.message });

    return json(200, { ok: true, user_id: uid, company_id });
  } catch (e) {
    return json(500, { ok: false, error: "UNEXPECTED", details: String(e?.message || e) });
  }
});
