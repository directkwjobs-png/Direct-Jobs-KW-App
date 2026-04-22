import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
    const body = (await req.json().catch(() => ({}))) as Body;
    const adId = String(body?.id || "").trim();

    if (!adId) {
      return json(400, { ok: false, error: "id is required" });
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
      console.log("[delete_my_ad] ownership check error:", ownerErr);
      return json(400, { ok: false, error: ownerErr.message });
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
      console.log("[delete_my_ad] list attachments error:", attErr);
      return json(400, { ok: false, error: attErr.message });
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
          console.log("[delete_my_ad] delete attachments error:", delAtt.error);
          return json(400, { ok: false, error: delAtt.error.message });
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
      console.log("[delete_my_ad] delete application error:", delApp.error);
      return json(400, { ok: false, error: delApp.error.message });
    }

    console.log(`[delete_my_ad] OK deleted adId=${adId} attachments=${attachments.length}`);

    return json(200, {
      ok: true,
      deleted: true,
      attachmentsDeleted: attachments.length,
    });
  } catch (e) {
    console.log("[delete_my_ad] exception:", e);
    return json(500, { ok: false, error: String(e) });
  }
});