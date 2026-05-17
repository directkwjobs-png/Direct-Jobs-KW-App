// supabase/functions/delete_account/index.ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkRateLimit } from "../_shared/rateLimit.ts";
import { safeJson, vStr, ValidationError, DEFAULT_MAX_BODY } from "../_shared/validate.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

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
  if (!authHeader) return json(401, { ok: false, error: "MISSING_AUTH" });

  // 1) تحقق من المستخدم عبر JWT
  const supabaseAuth = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: userData, error: userErr } = await supabaseAuth.auth.getUser();
  if (userErr || !userData?.user) return json(401, { ok: false, error: "INVALID_TOKEN" });

  const userId = userData.user.id;

  // 2a) Rate-limit check — 5 attempts per 15 min per user.
  //     The password-verify call below is server-to-server, so Supabase Auth
  //     sees the infra IP, not the end-user.  We must guard it ourselves.
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  const rl = await checkRateLimit(admin, `delete_account:${userId}`, 5, 900, true);
  if (!rl.allowed) {
    return json(429, { ok: false, error: "RATE_LIMITED" });
  }

  // 2) تحقق من كلمة المرور (اختياري — للأمان)
  let password: string | undefined;
  try {
    const [body] = await safeJson(req, DEFAULT_MAX_BODY);
    if (body) {
      try {
        password = vStr(body, "password", { maxLen: 1000 });
      } catch (e) {
        if (e instanceof ValidationError) return json(400, { ok: false, error: "INVALID_PASSWORD_FORMAT" });
        throw e;
      }
    }
  } catch {}

  if (password) {
    const email = userData.user.email;
    if (email) {
      const verifyRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ email, password }),
      });
      if (!verifyRes.ok) {
        return json(403, { ok: false, error: "WRONG_PASSWORD" });
      }
    }
  }

  // 3) admin client already initialised above for rate-limit check.

  try {
    // ── Step 1: Collect child IDs before cascade deletion ───────
    const { data: appIds } = await admin
      .from("app_applications")
      .select("id")
      .eq("applicant_user_id", userId);

    const { data: serviceIds } = await admin
      .from("app_services")
      .select("id")
      .eq("provider_user_id", userId);

    // ── Step 2: Delete attachment/child rows first ───────────────

    // Application attachments + views
    if (appIds && appIds.length > 0) {
      const ids = appIds.map((a: any) => a.id);
      await admin.from("app_application_attachments").delete().in("application_id", ids);
      await admin.from("app_application_views").delete().in("application_id", ids);
    }

    // Application views made by this user (as a viewer)
    await admin.from("app_application_views").delete().eq("viewer_user_id", userId);

    // Service images
    if (serviceIds && serviceIds.length > 0) {
      const ids = serviceIds.map((s: any) => s.id);
      await admin.from("app_service_images").delete().in("service_id", ids);
    }

    // ── Step 3: Delete top-level user-owned rows ─────────────────
    await admin.from("app_applications").delete().eq("applicant_user_id", userId);
    await admin.from("app_services").delete().eq("provider_user_id", userId);
    await admin.from("app_commercial_ads").delete().eq("advertiser_user_id", userId);
    await admin.from("app_payments").delete().eq("user_id", userId);
    await admin.from("app_search_history").delete().eq("user_id", userId);
    await admin.from("app_terms_acceptances").delete().eq("user_id", userId);
    await admin.from("app_user_settings").delete().eq("user_id", userId);
    await admin.from("app_companies").delete().eq("owner_user_id", userId);

    // Profile last (other tables may reference it)
    await admin.from("app_profiles").delete().eq("id", userId);

    // ── Step 4: Delete from Auth ─────────────────────────────────
    const { error: deleteErr } = await admin.auth.admin.deleteUser(userId);

    if (deleteErr) {
      console.error("[delete_account] auth delete error:", deleteErr);
      return json(500, { ok: false, error: "AUTH_DELETE_FAILED" });
    }

    console.log("[delete_account] user fully deleted:", userId);
    return json(200, { ok: true, deleted_user_id: userId });

  } catch (e: any) {
    console.error("[delete_account] exception:", e);
    return json(500, { ok: false, error: "INTERNAL_ERROR" });
  }
});