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
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-requested-with",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Body = { id?: string };

function json(status: number, body: any) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function chunk<T>(arr: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

Deno.serve(async (req) => {
  try {
    // ✅ CORS preflight
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }

    if (req.method !== "POST") {
      return json(405, { ok: false, error: "Method not allowed" });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader) {
      return json(401, { ok: false, error: "Missing Authorization header" });
    }

    // 1) Verify user
    const supabaseAuth = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userRes, error: userErr } = await supabaseAuth.auth.getUser();
    if (userErr || !userRes?.user?.id) {
      return json(401, { ok: false, error: "Unauthorized" });
    }
    const userId = userRes.user.id;

    // 2) Parse body
    const [body, parseErr] = await safeJson(req, DEFAULT_MAX_BODY, corsHeaders);
    if (parseErr) return parseErr;

    let adId: string;
    try {
      adId = vUuid(body!, "id")!;
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }

    console.log(`[delete_my_ad] start userId=${userId} adId=${adId}`);

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // 3) Ensure ownership
    const { data: ownerRow, error: ownerErr } = await supabaseAdmin
      .from("app_applications")
      .select("id")
      .eq("id", adId)
      .eq("applicant_user_id", userId)
      .maybeSingle();

    if (ownerErr) {
      console.error("[delete_my_ad] ownership check error:", ownerErr);
      return json(500, { ok: false, error: "OWNERSHIP_CHECK_FAILED" });
    }

    if (!ownerRow) {
      console.log("[delete_my_ad] not found or no permission");
      return json(404, { ok: false, error: "Not found or no permission" });
    }

    // 4) List attachments
    const { data: atts, error: attErr } = await supabaseAdmin
      .from("app_application_attachments")
      .select("id, storage_bucket, storage_path")
      .eq("application_id", adId);

    if (attErr) {
      console.error("[delete_my_ad] list attachments error:", attErr);
      return json(500, { ok: false, error: "ATTACHMENT_READ_FAILED" });
    }

    const attachments = (atts || []) as Array<{ id: string; storage_bucket: string | null; storage_path: string | null }>;
    console.log(`[delete_my_ad] found ${attachments.length} attachments`);

    // 5) Remove files from storage (best-effort)
    const byBucket: Record<string, string[]> = {};
    for (const a of attachments) {
      const b = a.storage_bucket || "applications";
      const p = a.storage_path;
      if (!p) continue;
      if (!byBucket[b]) byBucket[b] = [];
      byBucket[b].push(p);
    }

    for (const bucket of Object.keys(byBucket)) {
      const paths = byBucket[bucket];
      for (const group of chunk(paths, 100)) {
        const rm = await supabaseAdmin.storage.from(bucket).remove(group);
        if (rm.error) {
          console.log("[delete_my_ad] storage remove error:", bucket, rm.error);
        }
      }
    }

    // 6) Delete attachments rows
    if (attachments.length) {
      const ids = attachments.map((x) => x.id);
      for (const group of chunk(ids, 200)) {
        const delAtt = await supabaseAdmin
          .from("app_application_attachments")
          .delete()
          .in("id", group);

        if (delAtt.error) {
          console.error("[delete_my_ad] delete attachments error:", delAtt.error);
          return json(500, { ok: false, error: "ATTACHMENT_DELETE_FAILED" });
        }
      }
    }

    // 7) Delete application
    const delApp = await supabaseAdmin
      .from("app_applications")
      .delete()
      .eq("id", adId)
      .eq("applicant_user_id", userId);

    if (delApp.error) {
      console.error("[delete_my_ad] delete application error:", delApp.error);
      return json(500, { ok: false, error: "APPLICATION_DELETE_FAILED" });
    }

    console.log(`[delete_my_ad] OK deleted adId=${adId} attachments=${attachments.length}`);

    return json(200, {
      ok: true,
      deleted: true,
      attachmentsDeleted: attachments.length,
    });
  } catch (e) {
    console.error("[delete_my_ad] exception:", e);
    return json(500, { ok: false, error: "INTERNAL_ERROR" });
  }
});