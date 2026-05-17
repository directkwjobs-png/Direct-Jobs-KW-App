// supabase/functions/audit_log/index.ts
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import {
  safeJson,
  ValidationError,
  validationErrResponse,
  vStr,
  vObject,
  DEFAULT_MAX_BODY,
} from "../_shared/validate.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "METHOD_NOT_ALLOWED" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";

    // 1) نجيب المستخدم من JWT (باستخدام anon + Authorization)
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ ok: false, error: "UNAUTHORIZED" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const user = userData.user;

    const [body, parseErr] = await safeJson(req, DEFAULT_MAX_BODY, corsHeaders);
    if (parseErr) return parseErr;

    let action: string, entity: string, entity_id: unknown, meta: unknown;
    try {
      action = vStr(body!, "action", { required: true, maxLen: 100 })!;
      entity = vStr(body!, "entity", { required: true, maxLen: 100 })!;
      entity_id = body!.entity_id ?? null;
      if (typeof entity_id === "string" && entity_id.length > 200) {
        throw new ValidationError("entity_id is too long");
      }
      meta = vObject(body!, "meta", { maxJsonBytes: 4_096 }) ?? null;
    } catch (e) {
      if (e instanceof ValidationError) {
        return new Response(JSON.stringify({ ok: false, error: "INVALID_BODY", detail: e.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw e;
    }

    // 2) insert بالسيرفر (service role)
    const admin = createClient(supabaseUrl, serviceKey);

    const { error: insErr } = await admin.from("app_audit_log").insert({
      actor_user_id: user.id,
      action,
      entity,
      entity_id,
      meta,
    });

    if (insErr) {
      return new Response(JSON.stringify({ ok: false, error: "INSERT_FAILED" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: "UNEXPECTED" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
