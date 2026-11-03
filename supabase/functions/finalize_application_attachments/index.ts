// supabase/functions/finalize_application_attachments/index.ts
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  safeJson,
  ValidationError,
  validationErrResponse,
  vUuid,
  vStr,
  vEnum,
  vNum,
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

serve(async (req: Request) => {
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

    const [body, parseErr] = await safeJson(req, DEFAULT_MAX_BODY, corsHeaders);
    if (parseErr) return parseErr;

    let applicationId: string;
    let attachments: AttachmentRow[];

    try {
      applicationId = vUuid(body!, "applicationId")!;

      const rawAtts = body!.attachments;
      if (!Array.isArray(rawAtts)) throw new ValidationError("attachments must be an array");
      if (rawAtts.length > 20) throw new ValidationError("attachments exceeds maximum of 20 items");

      const BUCKET = "applications";
      attachments = rawAtts.map((x: unknown, i: number) => {
        if (typeof x !== "object" || x === null) throw new ValidationError(`attachments[${i}] must be an object`);
        const a = x as Record<string, unknown>;
        const storagePath = vStr(a, "storage_path", { required: true, maxLen: 500 })!;

        // Enforce that every path belongs to this user — prevents cross-user file linking.
        if (!storagePath.startsWith(user.id + "/")) {
          throw new ValidationError(`attachments[${i}].storage_path must start with your user ID`);
        }

        return {
          application_id: applicationId,
          kind: vEnum(a, "kind", ["photo", "cv", "certificate", "other"] as const)!,
          // Hard-code the bucket — never trust the client-supplied value.
          storage_bucket: BUCKET,
          storage_path: storagePath,
          original_name: a.original_name != null ? vStr(a, "original_name", { maxLen: 200 }) ?? null : null,
          mime_type: a.mime_type != null ? vStr(a, "mime_type", { maxLen: 100 }) ?? null : null,
          size_bytes: a.size_bytes != null ? vNum(a, "size_bytes", { min: 0, max: 52_428_800, integer: true }) ?? null : null,
        } as AttachmentRow;
      });
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }

    // تأكد الإعلان للـ user
    const { data: app, error: aErr } = await admin
      .from("app_applications")
      .select("id, applicant_user_id")
      .eq("id", applicationId)
      .maybeSingle();

    if (aErr) {
      console.error("[finalize_attachments] read application error:", aErr);
      return json({ error: "APPLICATION_READ_FAILED" }, 500);
    }
    if (!app) return json({ error: "Application not found" }, 404);
    if (app.applicant_user_id !== user.id) return json({ error: "Not allowed" }, 403);

    const rows = attachments;

    if (!rows.length) return json({ ok: true, inserted: 0 });

    const { error: insErr } = await admin.from("app_application_attachments").insert(rows);
    if (insErr) {
      console.error("[finalize_attachments] insert error:", insErr);
      return json({ error: "ATTACHMENT_INSERT_FAILED" }, 500);
    }

    // Trigger AI avatar transformation asynchronously in background if user uploaded a photo
    const photoRow = rows.find((r) => r.kind === "photo");
    if (photoRow && Deno.env.get("OPENAI_API_KEY")) {
      const transformFnUrl = `${SUPABASE_URL}/functions/v1/transform_avatar`;
      fetch(transformFnUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SERVICE_KEY}`,
        },
        body: JSON.stringify({
          applicationId,
          photoStoragePath: photoRow.storage_path,
          storageBucket: photoRow.storage_bucket || "applications",
        }),
      }).catch((err) => {
        console.error("[finalize_attachments] Failed to trigger transform_avatar:", err);
      });
    }

    return json({ ok: true, inserted: rows.length });
  } catch (e) {
    console.error("[finalize_attachments] exception:", e);
    return json({ error: "INTERNAL_ERROR" }, 500);
  }
});
