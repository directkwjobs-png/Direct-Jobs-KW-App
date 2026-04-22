export interface Env {
  SUPABASE_FUNCTIONS_BASE: string; // مثال: https://XXXX.functions.supabase.co
}

const routes: Record<string, string> = {
  // API public paths  ->  Supabase Edge Function name
  "/v1/direct-ad/create": "create_direct_ad",
  "/v1/attachments/finalize": "finalize_application_attachments",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    // Health
    if (url.pathname === "/health") return json({ ok: true });

    // Route match
    const fn = routes[url.pathname];
    if (!fn) return json({ error: "Not Found" }, 404);
    if (!env.SUPABASE_FUNCTIONS_BASE) {
      return json({ error: "Missing SUPABASE_FUNCTIONS_BASE" }, 500);
    }
    
    // Forward to Supabase Edge Function
    const upstream = `${env.SUPABASE_FUNCTIONS_BASE.replace(/\/$/, "")}/${fn}`;

    // Clone headers (pass auth/apikey through)
    const headers = new Headers(req.headers);
    headers.set("accept", "application/json");

    // Timeout (simple)
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort("timeout"), 12_000);

    try {
      const res = await fetch(upstream, {
        method: req.method,
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer(),
        signal: controller.signal,
      });

      // return upstream response as-is
      return new Response(res.body, {
        status: res.status,
        headers: res.headers,
      });
    } catch (e: any) {
      return json({ error: "Upstream failed", detail: String(e?.message ?? e) }, 502);
    } finally {
      clearTimeout(t);
    }
  },
};
