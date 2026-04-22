// PATH: supabase/functions/renew_my_ad/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type Body = {
  id?: string;
  plan?: string; // للتوافق مع الكود القديم - لكن نتجاهله ونستخدم الخطة من DB
};

const SELECT_APP = `
  id,
  status,
  mode,
  ad_title,
  created_at,
  expires_at,
  full_name,
  phone,
  email,
  age,
  nationality_code,
  experience_years,
  bio,
  ad_duration,
  payment_amount,
  currency,
  payment_id,
  payment_status,
  profession_id,
  profession:app_professions(id,name_key,profession_code)
`;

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

    // 1) Verify user from JWT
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
    const body = (await req.json().catch(() => ({}))) as Body;
    const adId = String(body?.id || "").trim();

    if (!adId) {
      return new Response(JSON.stringify({ error: "id is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // 3) Admin client (bypass RLS) BUT enforce ownership in WHERE
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // ✅ جلب الخطة النشطة من app_plans
    const { data: activePlan, error: planErr } = await supabaseAdmin
      .from("app_plans")
      .select("id, name_ar, name_en, duration_days, price, is_active")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (planErr) {
      return new Response(JSON.stringify({ error: "Failed to fetch plan", details: planErr.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!activePlan) {
      return new Response(JSON.stringify({ error: "No active plan found" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // ✅ استخدام المدة والسعر من الخطة
    const days = activePlan.duration_days;
    const amount = activePlan.price;

    if (!days || days <= 0) {
      return new Response(JSON.stringify({ error: "Invalid plan duration" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Fetch current expires_at/currency (and ensure ownership)
    const { data: current, error: curErr } = await supabaseAdmin
      .from("app_applications")
      .select("id, expires_at, currency")
      .eq("id", adId)
      .eq("applicant_user_id", userId)
      .maybeSingle();

    if (curErr) {
      return new Response(JSON.stringify({ error: curErr.message }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (!current) {
      return new Response(JSON.stringify({ error: "Not found or no permission" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    // تمديد من تاريخ الانتهاء إذا ما زال فعال، وإلا من الآن
    const now = Date.now();
    const currentExp = current.expires_at ? new Date(current.expires_at).getTime() : 0;
    const baseMs = currentExp && currentExp > now ? currentExp : now;
    const newExp = new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();

    const patch: any = {
      expires_at: newExp,
      status: "active",
      ad_duration: "2w", // نحافظ على "2w" للتوافق مع الكود القديم
      payment_amount: amount, // ✅ السعر من الخطة
      currency: "KWD",
      payment_status: "pending",
      payment_id: null,
      updated_at: new Date().toISOString(),
    };

    const { data: updated, error: updErr } = await supabaseAdmin
      .from("app_applications")
      .update(patch)
      .eq("id", adId)
      .eq("applicant_user_id", userId)
      .select(SELECT_APP)
      .maybeSingle();

    if (updErr) {
      return new Response(JSON.stringify({ error: updErr.message }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({
      ok: true,
      application: updated,
      // ✅ إرجاع معلومات الخطة
      plan: {
        id: activePlan.id,
        name_ar: activePlan.name_ar,
        name_en: activePlan.name_en,
        duration_days: days,
        price: amount,
      },
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});