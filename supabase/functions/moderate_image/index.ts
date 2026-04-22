// supabase/functions/moderate_image/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown) {
  return new Response(JSON.stringify(data), {
    status: 200, // ✅ دائماً 200 حتى invoke ما يرمي non-2xx
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  maxAttempts = 3,
  timeoutMs = 15000
): Promise<{ ok: boolean; status: number; data: any }> {
  let lastData: any = null;
  let lastStatus = 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timeout);

      const data = await res.json().catch(() => ({}));
      lastData = data;
      lastStatus = res.status;

      // ✅ لو 429 أو 5xx جرّب مرة ثانية مع backoff
      if (res.status === 429 || (res.status >= 500 && res.status <= 599)) {
        const ra = res.headers.get("retry-after");
        const base = ra ? Number(ra) * 1000 : Math.min(4000, 600 * 2 ** (attempt - 1));
        const jitter = Math.floor(Math.random() * 250);
        const wait = base + jitter;

        console.log("[moderate_image] retryable status:", res.status, "attempt:", attempt, "waitMs:", wait);

        if (attempt < maxAttempts) {
          await sleep(wait);
          continue;
        }
      }

      return { ok: res.ok, status: res.status, data };
    } catch (e) {
      clearTimeout(timeout);
      console.log("[moderate_image] fetch error attempt:", attempt, String((e as any)?.message || e));

      // retry على أخطاء الشبكة/timeout
      if (attempt < maxAttempts) {
        const wait = Math.min(4000, 600 * 2 ** (attempt - 1)) + Math.floor(Math.random() * 250);
        await sleep(wait);
        continue;
      }

      return { ok: false, status: lastStatus || 0, data: { error: String((e as any)?.message || e) } };
    }
  }

  return { ok: false, status: lastStatus || 0, data: lastData || {} };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, flagged: false, reason: "method_not_allowed" });

  try {
    const key = Deno.env.get("OPENAI_API_KEY");
    if (!key) return json({ ok: false, flagged: false, reason: "missing_openai_key" });

    const body = await req.json().catch(() => ({}));
    const image = body?.image;

    if (!image || typeof image !== "string") {
      return json({ ok: false, flagged: false, reason: "missing_image_string" });
    }

    // ✅ حماية من dataURL كبير جداً (اختياري)
    if (image.startsWith("data:") && image.length > 1_500_000) {
      return json({ ok: false, flagged: false, reason: "image_too_large" });
    }

    console.log("[moderate_image] start", {
      kind: image.startsWith("data:") ? "dataUrl" : "url",
      length: image.length,
      head: image.slice(0, 40),
    });

    // ✅ payload الصحيح حسب OpenAI Moderations
    const payload = {
      model: "omni-moderation-latest",
      input: [
        {
          type: "image_url",
          image_url: { url: image }, // dataURL أو https URL
        },
      ],
    };

    const r = await fetchWithRetry(
      "https://api.openai.com/v1/moderations",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      },
      3
    );

    if (!r.ok) {
      console.log("[moderate_image] openai not ok", r.status);
      return json({
        ok: false,
        flagged: false,
        reason: "openai_http_" + (r.status || "0"),
        details: r.data,
      });
    }

    const result = r.data?.results?.[0];
    const flagged = Boolean(result?.flagged);
    const categories = result?.categories ?? {};

    console.log("[moderate_image] done", { flagged });

    // ok=true يعني الصورة مسموحة
    return json({ ok: !flagged, flagged, categories });
  } catch (e) {
    return json({
      ok: false,
      flagged: false,
      reason: "server_error",
      message: String((e as any)?.message || e),
    });
  }
});
