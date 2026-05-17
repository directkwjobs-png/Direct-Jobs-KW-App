// supabase/functions/save_user_settings/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  safeJson,
  ValidationError,
  vObject,
  DEFAULT_MAX_BODY,
} from "../_shared/validate.ts";

type Body = {
  notifications?: Record<string, any>; // نحن نخزن كل شيء داخل notifications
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

    // 1) Verify user by JWT (anon client with auth header)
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

    // 2) Parse body
    const [body, parseErr] = await safeJson(req, DEFAULT_MAX_BODY);
    if (parseErr) return parseErr;

    let notifications: Record<string, unknown>;
    try {
      notifications = (vObject(body!, "notifications", { maxJsonBytes: 8_192 }) ?? {}) as Record<string, unknown>;
    } catch (e) {
      if (e instanceof ValidationError) {
        return new Response(JSON.stringify({ error: e.message }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw e;
    }

    // 3) Admin upsert (bypass RLS safely)
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const payload = {
      user_id: userId,
      notifications,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabaseAdmin
      .from("app_user_settings")
      .upsert(payload, { onConflict: "user_id" });

    if (error) {
      console.error("[save_user_settings] upsert error:", error);
      return new Response(JSON.stringify({ error: "SETTINGS_WRITE_FAILED" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("[save_user_settings] exception:", e);
    return new Response(JSON.stringify({ error: "INTERNAL_ERROR" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
