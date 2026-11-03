// supabase/functions/track_application_view/index.ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { safeJson, ValidationError, vUuid, vStr, DEFAULT_MAX_BODY } from "../_shared/validate.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function isUuid(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json(200, { ok: true });
  if (req.method !== "POST") return json(405, { ok: false, error: "METHOD_NOT_ALLOWED" });

  const authHeader = req.headers.get("Authorization") || "";

  let application_id: string | undefined;
  let viewer_role: string | undefined;
  let viewer_company_id: string | undefined;
  let guest_id: string | undefined;

  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };

  const [body, parseErr] = await safeJson(req, DEFAULT_MAX_BODY, corsHeaders);
  if (parseErr) return parseErr;

  try {
    application_id = vUuid(body!, "application_id")!;
    viewer_role = body!.viewer_role != null ? vStr(body!, "viewer_role", { maxLen: 32 }) : undefined;
    viewer_company_id = body!.viewer_company_id != null ? vUuid(body!, "viewer_company_id", false) : undefined;
    guest_id = body!.guest_id != null ? vStr(body!, "guest_id", { maxLen: 64 }) : undefined;
  } catch (e) {
    if (e instanceof ValidationError) {
      return json(400, { ok: false, error: e.message.includes("application_id") ? "BAD_APPLICATION_ID" : "BAD_COMPANY_ID" });
    }
    throw e;
  }

  let viewer_user_id: string | null = null;
  if (authHeader) {
    const supabaseAuth = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await supabaseAuth.auth.getUser();
    if (!userErr && userData?.user) {
      viewer_user_id = userData.user.id;
    }
  }

  // Admin client (يتجاوز RLS)
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  // 1) حاول تسجيل في جدول المشاهدات إذا وُجد مستخدم بدون تعطيل العداد
  let inserted = false;

  if (viewer_user_id) {
    try {
      const { data: insData, error: insErr } = await admin
        .from("app_application_views")
        .insert({
          application_id,
          viewer_user_id,
          viewer_role: viewer_role || null,
          viewer_company_id: viewer_company_id || null,
        })
        .select("id");

      if (!insErr && Array.isArray(insData) && insData.length > 0) {
        inserted = true;
      }
    } catch {
      // نتجاهل أي تكرار أو قيد فريد لأن كل ضغطة يجب أن تُحسب في العداد
    }
  }

  // 2) كل ضغطة تزيد العداد فوراً (Every click increments counter)
  let views_count: number | null = null;

  const { data: cnt, error: bumpErr } = await admin.rpc("app_increment_application_views", {
    p_application_id: application_id,
  });

  if (!bumpErr) {
    const n = typeof cnt === "string" ? Number(cnt) : Number(cnt);
    views_count = Number.isFinite(n) ? n : null;
  }

  return json(200, { ok: true, inserted: true, views_count });
});
