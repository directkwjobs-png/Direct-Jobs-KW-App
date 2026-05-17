// supabase/functions/search_history_add/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function normalizeSpaces(s: string) {
  return s.replace(/\s+/g, " ").trim();
}

function clampStr(s: string, max = 60) {
  const v = s.trim();
  return v.length > max ? v.slice(0, max) : v;
}

function isSafeQuery(q: string) {
  return /^[A-Za-z0-9\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\s\-_.#@+]+$/.test(q);
}

function getBearerToken(req: Request) {
  const h = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!h) return null;
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m?.[1] || null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const jwt = getBearerToken(req);
    if (!jwt) {
      return new Response(JSON.stringify({ error: "Missing Authorization Bearer token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Reject oversized payloads — search queries are tiny
    const MAX_BODY = 4_096;
    const cl = Number(req.headers.get("content-length") ?? "0");
    if (cl > MAX_BODY) {
      return new Response(JSON.stringify({ error: "PAYLOAD_TOO_LARGE" }), {
        status: 413,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const bodyText = await req.text().catch(() => "");
    if (bodyText.length > MAX_BODY) {
      return new Response(JSON.stringify({ error: "PAYLOAD_TOO_LARGE" }), {
        status: 413,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    let body: Record<string, unknown> = {};
    try {
      body = bodyText ? JSON.parse(bodyText) : {};
    } catch {
      return new Response(JSON.stringify({ error: "INVALID_JSON" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const rawQuery = String(body?.query ?? "");
    const q = clampStr(normalizeSpaces(rawQuery), 60);

    if (!q || q.length < 2 || !isSafeQuery(q)) {
      return new Response(JSON.stringify({ error: "Invalid query" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 1) Verify user by JWT (anon client)
    const authClient = createClient(supabaseUrl, anonKey);
    const { data: userRes, error: userErr } = await authClient.auth.getUser(jwt);
    const user = userRes?.user;

    if (userErr || !user?.id) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2) Write using service-role (bypass RLS)
    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { error: insErr } = await admin.from("app_search_history").insert({
      user_id: user.id,
      query: q,
    });

    if (insErr) {
      return new Response(JSON.stringify({ error: "DB insert failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Unexpected error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
