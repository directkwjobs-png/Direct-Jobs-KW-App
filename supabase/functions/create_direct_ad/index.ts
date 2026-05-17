// supabase/functions/create_direct_ad/index.ts
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  safeJson,
  ValidationError,
  validationErrResponse,
  vStr,
  vEnum,
  vEmail,
  vNum,
  vArray,
  sanitizeText,
  DEFAULT_MAX_BODY,
} from "../_shared/validate.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-requested-with",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Mode = "inside_kw" | "outside_kw" | "part_time_kw";

type ReqBody = {
  mode: string;
  apply_case?: string;
  sector_code: string;
  group_id?: number | null;
  profession_id?: number | null;
  profession_other_title?: string | null;
  ad_title?: string | null;
  ad_duration?: string | null;
  full_name: string;
  phone: string;
  email?: string | null;
  age?: string | null;
  nationality_code?: string | null;
  experience_years?: string | null;
  bio?: string | null;
  part_time_type?: string | null;
  payment_amount?: number | null;
  currency?: string | null;
  attachments?: Array<{
    kind: "photo" | "cv" | "certificate";
    original_name: string;
    mime_type: string | null;
    size_bytes: number | null;
  }>;
};

function json(status: number, body: any) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  try {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    if (req.method !== "POST") return json(405, { ok: false, error: "Method not allowed" });

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("authorization") || "";
    if (!authHeader.toLowerCase().startsWith("bearer ")) {
      return json(401, { ok: false, error: "Missing bearer token" });
    }

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json(401, { ok: false, error: "Invalid session" });

    const uid = userData.user.id;

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const [body, parseErr] = await safeJson(req, DEFAULT_MAX_BODY, corsHeaders);
    if (parseErr) return parseErr;

    let mode: string,
      apply_case: string | undefined,
      sector_code: string,
      group_id: number | undefined,
      profession_id: number | undefined,
      profession_other_title: string | undefined,
      ad_title: string | undefined,
      ad_duration: string | undefined,
      full_name: string,
      phone: string,
      email: string | undefined,
      age: string | undefined,
      nationality_code: string | undefined,
      experience_years: number | undefined,
      bio: string | undefined,
      part_time_type: string | undefined;

    try {
      mode = vEnum(body!, "mode", ["inside_kw", "outside_kw", "part_time_kw"] as const) ?? "inside_kw";
      apply_case = vStr(body!, "apply_case", { maxLen: 32 });
      sector_code = vStr(body!, "sector_code", { required: true, maxLen: 32 })!;
      group_id = vNum(body!, "group_id", { integer: true, min: 0 });
      profession_id = vNum(body!, "profession_id", { integer: true, min: 0 });
      profession_other_title = vStr(body!, "profession_other_title", { maxLen: 200 });
      if (profession_other_title) profession_other_title = sanitizeText(profession_other_title);
      ad_title = vStr(body!, "ad_title", { maxLen: 200 });
      if (ad_title) ad_title = sanitizeText(ad_title);
      ad_duration = vStr(body!, "ad_duration", { maxLen: 16 });
      full_name = vStr(body!, "full_name", { required: true, minLen: 2, maxLen: 100 })!;
      full_name = sanitizeText(full_name);
      phone = vStr(body!, "phone", { required: true, maxLen: 30 })!;
      phone = phone.replace(/\D/g, "");
      if (!phone) throw new ValidationError("phone must contain digits");
      email = body!.email != null ? vEmail(body!, "email", false) : undefined;
      age = vStr(body!, "age", { maxLen: 10 });
      nationality_code = vStr(body!, "nationality_code", { maxLen: 5 });
      if (nationality_code) nationality_code = nationality_code.toUpperCase();
      experience_years = vNum(body!, "experience_years", { min: 0, max: 60, integer: true });
      bio = vStr(body!, "bio", { maxLen: 1000 });
      if (bio) bio = sanitizeText(bio);
      part_time_type = vStr(body!, "part_time_type", { maxLen: 32 });

      // Validate attachments array
      const rawAtts = vArray(body!, "attachments", { maxItems: 10 });
      if (rawAtts) {
        for (let i = 0; i < rawAtts.length; i++) {
          const att = rawAtts[i] as Record<string, unknown>;
          if (typeof att !== "object" || att === null) throw new ValidationError(`attachments[${i}] must be an object`);
          const attBody = att as Record<string, unknown>;
          const kind = vEnum(attBody, "kind", ["photo", "cv", "certificate"] as const);
          if (!kind) throw new ValidationError(`attachments[${i}].kind is required`);
          vStr(attBody, "original_name", { required: true, maxLen: 200 });
          if (attBody.mime_type != null) vStr(attBody, "mime_type", { maxLen: 100 });
          if (attBody.size_bytes != null) vNum(attBody, "size_bytes", { min: 0, max: 52_428_800, integer: true });
        }
      }
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }

    // Determine apply_case
    const finalApplyCase = apply_case || (mode === "inside_kw" ? "inside" : mode === "part_time_kw" ? "extra" : "outside");

    // Read active plan (price/duration)
    const { data: plan, error: planErr } = await admin
      .from("app_plans")
      .select("id, duration_days, price")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .limit(1)
      .single();

    if (planErr || !plan) return json(500, { ok: false, error: "No active plan" });

    const price = Number(plan.price || 0);
    const currency = "KWD";

    // Create application as PENDING until payment success
    const { data: inserted, error: insErr } = await admin
      .from("app_applications")
      .insert({
        mode: "direct_ad",
        status: "pending",
        applicant_user_id: uid,
        sector_code,
        group_id: group_id ?? null,
        profession_id: profession_id ?? null,
        apply_case: finalApplyCase,
        part_time_type: part_time_type ?? null,
        ad_title: ad_title || (profession_other_title?.trim() ? profession_other_title.trim() : null),
        ad_duration: ad_duration || "1m",
        expires_at: null,
        full_name,
        phone,
        email: email ?? null,
        age: age ?? null,
        nationality_code: nationality_code ?? null,
        experience_years: experience_years ?? null,
        bio: bio ?? null,
        payment_status: "pending",
        payment_id: null,
        payment_amount: price,
        currency,
        profession_other_title: profession_other_title?.trim() ? profession_other_title.trim() : null,
      })
      .select("id")
      .single();

    if (insErr || !inserted?.id) return json(500, { ok: false, error: "Insert failed" });

    const applicationId = inserted.id;

    // ── Generate signed upload URLs for attachments ──────────────
    const uploads: Array<{
      kind: string;
      storage_bucket: string;
      storage_path: string;
      signedUrl: string;
      token: string;
      original_name: string;
      mime_type: string | null;
      size_bytes: number | null;
    }> = [];

    const attachments = body.attachments || [];
    const BUCKET = "applications";

    for (const att of attachments) {
      const ext = (att.original_name || "file").split(".").pop() || "bin";
      const safeName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const storagePath = `${uid}/${applicationId}/${att.kind}/${safeName}`;

      try {
        const { data: signedData, error: signErr } = await admin.storage
          .from(BUCKET)
          .createSignedUploadUrl(storagePath);

        if (signErr || !signedData) {
          console.log(`[create_direct_ad] signed URL error for ${att.kind}:`, signErr);
          continue;
        }

        uploads.push({
          kind: att.kind,
          storage_bucket: BUCKET,
          storage_path: storagePath,
          signedUrl: signedData.signedUrl,
          token: signedData.token,
          original_name: att.original_name || safeName,
          mime_type: att.mime_type || null,
          size_bytes: att.size_bytes || null,
        });
      } catch (e) {
        console.log(`[create_direct_ad] signed URL exception for ${att.kind}:`, e);
      }
    }

    console.log(`[create_direct_ad] OK id=${applicationId} uploads=${uploads.length}`);

    return json(200, {
      ok: true,
      application_id: applicationId,
      applicationId: applicationId,
      amount: price,
      currency,
      uploads,
    });
  } catch (e) {
    console.log("[create_direct_ad] error:", e);
    return json(500, { ok: false, error: String(e?.message || e) });
  }
});