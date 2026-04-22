// supabase/functions/finalize_application_attachments/index.ts
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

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

type AttachmentRow = {
  application_id: string;
  kind: "photo" | "cv" | "certificate" | "other";
  storage_bucket: string;
  storage_path: string;
  original_name?: string | null;
  mime_type?: string | null;
  size_bytes?: number | null;
};

type Body = {
  applicationId: string;
  attachments: AttachmentRow[];
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (!SUPABASE_URL || !ANON_KEY || !SERVICE_KEY) {
      return json({ error: "Missing env vars" }, 500);
    }

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Missing auth" }, 401);

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: "Unauthorized" }, 401);
    const user = userData.user;

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);

    const body = (await req.json()) as Body;
    if (!body?.applicationId || !Array.isArray(body.attachments)) {
      return json({ error: "Invalid body" }, 400);
    }

    // تأكد الإعلان للـ user
    const { data: app, error: aErr } = await admin
      .from("app_applications")
      .select("id, applicant_user_id")
      .eq("id", body.applicationId)
      .maybeSingle();

    if (aErr) return json({ error: "Read application failed", details: aErr.message }, 500);
    if (!app) return json({ error: "Application not found" }, 404);
    if (app.applicant_user_id !== user.id) return json({ error: "Not allowed" }, 403);

    const rows = body.attachments.map((x) => ({
      application_id: body.applicationId,
      kind: x.kind,
      storage_bucket: x.storage_bucket,
      storage_path: x.storage_path,
      original_name: x.original_name ?? null,
      mime_type: x.mime_type ?? null,
      size_bytes: x.size_bytes ?? null,
    }));

    if (!rows.length) return json({ ok: true, inserted: 0 });

    const { error: insErr } = await admin.from("app_application_attachments").insert(rows);
    if (insErr) return json({ error: "Insert attachments failed", details: insErr.message }, 500);

    return json({ ok: true, inserted: rows.length });
  } catch (e) {
    return json({ error: "Unexpected error", details: String(e?.message || e) }, 500);
  }
});
