// supabase/functions/moderate_image/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { safeJson, IMAGE_MAX_BODY } from "../_shared/validate.ts";
import { checkRateLimit } from "../_shared/rateLimit.ts";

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
    // ── Auth: require a valid user JWT ──────────────────────────────────────
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.toLowerCase().startsWith("bearer ")) {
      return json({ ok: false, flagged: false, reason: "unauthorized" });
    }

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user?.id) {
      return json({ ok: false, flagged: false, reason: "unauthorized" });
    }
    const userId = userData.user.id;

    // ── Rate limit: 20 moderations per 15 min per user ──────────────────────
    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const rl = await checkRateLimit(admin, `moderate_image:${userId}`, 20, 900);
    if (!rl.allowed) {
      return json({ ok: false, flagged: false, reason: "rate_limited" });
    }

    const key = Deno.env.get("OPENAI_API_KEY");
    if (!key) return json({ ok: false, flagged: false, reason: "missing_openai_key" });

    const [body, parseErr] = await safeJson(req, IMAGE_MAX_BODY);
    if (parseErr) return json({ ok: false, flagged: false, reason: "payload_too_large" });

    const image = body?.image;

    if (!image || typeof image !== "string") {
      return json({ ok: false, flagged: false, reason: "missing_image_string" });
    }

    if (image.length > IMAGE_MAX_BODY) {
      return json({ ok: false, flagged: false, reason: "image_too_large" });
    }

    // Only allow data: URLs or HTTPS URLs from your own Supabase storage.
    // This prevents SSRF via arbitrary third-party URLs.
    const isDataUrl = image.startsWith("data:");
    const isOwnStorageUrl = (() => {
      if (!image.startsWith("https://")) return false;
      try {
        const u = new URL(image);
        // Allow only *.supabase.co (project storage CDN)
        return u.hostname.endsWith(".supabase.co") || u.hostname === "supabase.co";
      } catch { return false; }
    })();
    if (!isDataUrl && !isOwnStorageUrl) {
      return json({ ok: false, flagged: false, reason: "invalid_image_host" });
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

    console.log("[moderate_image] safety check done", { flagged });

    // If flagged by safety moderation, reject immediately
    if (flagged) {
      return json({ ok: false, flagged: true, reason: "safety_violation", categories });
    }

    // ── Context-based Inspection (Commercial Ad Job Vacancy Filter) ───────────
    const context = body?.context;
    if (context === "commercial_ad") {
      try {
        console.log("[moderate_image] running commercial_ad vision inspection...");
        const visionPayload = {
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                "You are an advertisement policy compliance inspector for the 'Direct Jobs KW' mobile app in Kuwait. " +
                "Commercial Ads on this platform are strictly for commercial products, businesses, retail offers, real estate, and professional services. " +
                "Users are STRICTLY FORBIDDEN from posting Job Vacancies, Staff Hiring announcements, or employment offers as commercial banners (because job recruitment must go through the dedicated Job Postings system). " +
                "Analyze the text (Arabic and English) and visual layout of the image. " +
                "Detect if this image is a Job Vacancy / Hiring Ad / Staff Wanted poster (e.g. 'مطلوب موظفين', 'وظائف شاغرة', 'فرص عمل', 'نبحث عن', 'مطلوب شيف/سائق/كاشير/محاسب/مندوب', 'انضم لفريقنا', 'للتعيين الفوري', 'We are hiring', 'Job opening', 'Wanted staff', 'Apply now for role', 'Walk-in interview', or listing employee requirements, salaries, or candidate qualifications). " +
                "Return a valid JSON object strictly matching this schema: " +
                "{\"is_job_vacancy\": boolean, \"confidence\": number, \"detected_terms\": string[], \"explanation\": string}",
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: "Please inspect this commercial banner image for job vacancy or hiring content.",
                },
                {
                  type: "image_url",
                  image_url: {
                    url: image,
                    detail: "low",
                  },
                },
              ],
            },
          ],
          max_tokens: 300,
          temperature: 0.1,
        };

        const visionRes = await fetchWithRetry(
          "https://api.openai.com/v1/chat/completions",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${key}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(visionPayload),
          },
          2,
          12000
        );

        if (visionRes.ok) {
          const contentStr = visionRes.data?.choices?.[0]?.message?.content;
          if (contentStr) {
            const parsed = JSON.parse(contentStr);
            console.log("[moderate_image] vision inspection result:", parsed);
            if (parsed.is_job_vacancy === true) {
              return json({
                ok: false,
                flagged: true,
                rejection_code: "JOB_VACANCY_NOT_ALLOWED",
                reason: "job_vacancy_not_allowed",
                detected_terms: parsed.detected_terms || [],
                explanation: parsed.explanation || "",
              });
            }
          }
        } else {
          console.log("[moderate_image] vision call non-critical error status:", visionRes.status);
        }
      } catch (visionErr) {
        console.log("[moderate_image] vision inspection error:", visionErr);
      }
    }

    // ok=true يعني الصورة مسموحة
    return json({ ok: true, flagged: false, categories });
  } catch (e) {
    return json({
      ok: false,
      flagged: false,
      reason: "server_error",
      message: String((e as any)?.message || e),
    });
  }
});
