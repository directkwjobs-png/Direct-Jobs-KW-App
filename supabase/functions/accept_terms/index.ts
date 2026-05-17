import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  safeJson,
  ValidationError,
  vStr,
  TERMS_VERSION_RE,
  DEFAULT_MAX_BODY,
} from "../_shared/validate.ts";

type Body = {
  terms_version?: string;
};

Deno.serve(async (req) => {
  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing Authorization header" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    // 1) verify user from JWT
    const supabaseAuth = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userRes, error: userErr } = await supabaseAuth.auth.getUser();
    if (userErr || !userRes?.user?.id) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const userId = userRes.user.id;

    // 2) parse body
    const [body, parseErr] = await safeJson(req, DEFAULT_MAX_BODY);
    if (parseErr) return parseErr;

    let termsVersion: string;
    try {
      termsVersion = vStr(body!, "terms_version", {
        required: true,
        maxLen: 20,
        pattern: TERMS_VERSION_RE,
      })!;
    } catch (e) {
      if (e instanceof ValidationError) {
        return new Response(JSON.stringify({ error: e.message }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw e;
    }

    // 3) admin upsert (bypass RLS safely)
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const payload = {
      user_id: userId,
      terms_version: termsVersion,
      accepted_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin
      .from("app_terms_acceptances")
      .upsert(payload, { onConflict: "user_id,terms_version" });

    if (error) {
      console.error("[accept_terms] upsert error:", error);
      return new Response(JSON.stringify({ error: "TERMS_WRITE_FAILED" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[accept_terms] exception:", e);
    return new Response(JSON.stringify({ error: "INTERNAL_ERROR" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
