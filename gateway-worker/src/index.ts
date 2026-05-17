export interface Env {
  SUPABASE_FUNCTIONS_BASE: string; // مثال: https://XXXX.functions.supabase.co
  RATE_LIMITER?: {
    limit(options: { key: string }): Promise<{ success: boolean }>;
  };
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

    // IP-based rate limiting (30 req / 60 s per IP).
    // RATE_LIMITER is optional so the worker still functions in local dev
    // without the binding configured.
    if (env.RATE_LIMITER) {
      const ip = req.headers.get("CF-Connecting-IP") ?? "anon";
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success) {
        return json({ error: "Too Many Requests" }, 429);
      }
    }

    // Reject oversized request bodies (1 MB limit) before forwarding upstream.
    const MAX_BODY_BYTES = 1_048_576; // 1 MB
    const contentLength = Number(req.headers.get("content-length") ?? "0");
    if (contentLength > MAX_BODY_BYTES) {
      return json({ error: "Payload Too Large" }, 413);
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
      // Do not leak internal error details (timeouts, network errors, upstream internals).
      const isTimeout = String(e?.message ?? e).toLowerCase().includes("timeout") || e?.name === "AbortError";
      console.error("[gateway] upstream error:", e);
      return json({ error: isTimeout ? "Gateway Timeout" : "Bad Gateway" }, isTimeout ? 504 : 502);
    } finally {
      clearTimeout(t);
    }
  },
};
