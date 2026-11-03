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
  country_code?: string;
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
  governorate_id?: number | null;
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
      part_time_type: string | undefined,
      governorate_id: number | undefined;

    let market_code = "KW";
    try {
      market_code = vStr(body!, "market_code", { required: false, maxLen: 2 }) || vStr(body!, "country_code", { required: false, maxLen: 2 }) || "KW";
    } catch (_) {
      market_code = "KW";
    }

    try {
      mode = vEnum(body!, "mode", ["inside_kw", "outside_kw", "part_time_kw", "gcc", "no_nationality", "saudi", "direct_ad"] as const) ?? "inside_kw";
      market_code = market_code.toUpperCase();
      apply_case = vStr(body!, "apply_case", { maxLen: 32 });
      sector_code = vStr(body!, "sector_code", { required: false, maxLen: 32 }) || "other";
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
      governorate_id = vNum(body!, "governorate_id", { integer: true, min: 1 });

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

    // Determine apply_case & applicant_category
    const isSaudiCategory = mode === "saudi" || apply_case === "saudi";
    const finalApplyCase = isSaudiCategory
      ? "saudi"
      : (apply_case === "gcc" || apply_case === "no_nationality")
      ? "inside"
      : (apply_case || (mode === "inside_kw" || mode === "gcc" || mode === "no_nationality" ? "inside" : mode === "part_time_kw" ? "extra" : "outside"));
      
    const applicantCategory = (mode === "gcc" || apply_case === "gcc") ? "gcc_citizen" :
                              (mode === "no_nationality" || apply_case === "no_nationality") ? "no_nationality" :
                              isSaudiCategory ? "saudi_citizen" :
                              "standard";

    // ── Server-Side Guard: Enforce residency & phone dial key for inside job applications ──
    if (finalApplyCase === "inside" && applicantCategory === "standard") {
      const { data: userProfile } = await admin
        .from("app_profiles")
        .select("country_of_residency, phone, role")
        .eq("id", uid)
        .maybeSingle();

      if (userProfile?.role !== "company") {
        const rawResidency = (userProfile?.country_of_residency || "").trim().toUpperCase();
        let rawPhone = (userProfile?.phone || "").replace(/\D/g, "");
        if (rawPhone.startsWith("00")) rawPhone = rawPhone.slice(2);

        const dialMap: Record<string, string> = {
          KW: "965",
          SA: "966",
          AE: "971",
          QA: "974",
          BH: "973",
          OM: "968",
          EG: "20",
        };
        const expectedDial = dialMap[market_code] || "965";

        const aliasMap: Record<string, string[]> = {
          KW: ["KW", "KWT", "KUWAIT", "الكويت", "دولة الكويت", "كويت"],
          SA: ["SA", "SAU", "KSA", "SAUDI", "SAUDI ARABIA", "السعودية", "المملكة العربية السعودية", "المملكة"],
          AE: ["AE", "ARE", "UAE", "UNITED ARAB EMIRATES", "EMIRATES", "الإمارات", "الامارات", "الإمارات العربية المتحدة", "الامارات العربية المتحدة"],
          QA: ["QA", "QAT", "QATAR", "قطر", "دولة قطر"],
          BH: ["BH", "BHR", "BAHRAIN", "البحرين", "مملكة البحرين"],
          OM: ["OM", "OMN", "OMAN", "عمان", "عُمان", "سلطنة عمان", "سلطنة عُمان"],
          EG: ["EG", "EGY", "EGYPT", "مصر", "جمهورية مصر العربية"],
        };
        const validAliases = aliasMap[market_code] || [market_code];

        const residencyMatches = Boolean(
          rawResidency &&
          validAliases.some((alias) => {
            const a = alias.toUpperCase().trim();
            return rawResidency === a || rawResidency.includes(a) || a.includes(rawResidency);
          })
        );

        let phoneMatches = Boolean(rawPhone && rawPhone.startsWith(expectedDial));
        if (!phoneMatches && rawPhone) {
          if (market_code === "KW") {
            phoneMatches = /^[124569]\d{7}$/.test(rawPhone);
          } else if (market_code === "SA" || market_code === "AE") {
            phoneMatches = /^(?:0)?5\d{8}$/.test(rawPhone);
          } else if (market_code === "EG") {
            phoneMatches = /^(?:0)?1[0125]\d{8}$/.test(rawPhone);
          } else if (market_code === "QA") {
            phoneMatches = /^[3567]\d{7}$/.test(rawPhone);
          } else if (market_code === "BH") {
            phoneMatches = /^[3679]\d{7}$/.test(rawPhone);
          } else if (market_code === "OM") {
            phoneMatches = /^[79]\d{7}$/.test(rawPhone);
          }
        }

        if (!residencyMatches || !phoneMatches) {
          return json(403, {
            ok: false,
            error: `Access to 'inside' job application is restricted to residents of ${market_code} with a local phone number.`,
            residencyMatches,
            phoneMatches,
          });
        }
      }
    }

    // Check if user has any previous ads in app_applications (Count all user ads)
    const { count: userAdCount, error: countErr } = await admin
      .from("app_applications")
      .select("id", { count: "exact", head: true })
      .eq("applicant_user_id", uid);

    if (countErr) {
      console.log("[create_direct_ad] user ad count error:", countErr);
    }

    const isSaudi = isSaudiCategory || finalApplyCase === "saudi" || applicantCategory === "saudi_citizen";
    const isPartTime = mode === "part_time_kw" || finalApplyCase === "extra";
    const isInside = mode === "inside_kw" || finalApplyCase === "inside";
    const isFirstAd = (userAdCount ?? 0) === 0 && (isInside || isPartTime || isSaudi);

    // Read active plan dynamically from app_plans ("First Ad" if isFirstAd, else dynamic active plan)
    let plan: { id: string; name_ar: string; name_en: string | null; duration_days: number; price: number; base_price?: number; plan_key?: string } | null = null;

    if (isFirstAd) {
      // Fetch the "First Ad" free plan dynamically from app_plans
      const { data: firstAdPlan } = await admin
        .from("app_plans")
        .select("id, name_ar, name_en, duration_days, price, base_price, plan_key")
        .eq("is_active", true)
        .or("plan_key.eq.first_ad,name_en.ilike.First Ad,name_ar.ilike.%الأول%,price.eq.0")
        .order("sort_order", { ascending: true })
        .limit(1)
        .maybeSingle();
      plan = firstAdPlan;
    } else if (finalApplyCase === "outside") {
      // Fetch the "outside_application" plan
      const { data: outsidePlan } = await admin
        .from("app_plans")
        .select("id, name_ar, name_en, duration_days, price, base_price, plan_key")
        .eq("is_active", true)
        .eq("plan_key", "outside_application")
        .limit(1)
        .maybeSingle();
      plan = outsidePlan;
    } 
    
    // If not first ad or specific plan not found, fetch active dynamic plan from app_plans
    if (!plan) {
      const { data: publishPlan } = await admin
        .from("app_plans")
        .select("id, name_ar, name_en, duration_days, price, base_price, plan_key")
        .eq("is_active", true)
        .or("plan_key.eq.direct_ad_publish,name_en.ilike.Publish,name_ar.ilike.%نشر%")
        .order("sort_order", { ascending: true })
        .limit(1)
        .maybeSingle();
      plan = publishPlan;

      // Fallback: first active plan in app_plans
      if (!plan) {
        const { data: fallbackPlan } = await admin
          .from("app_plans")
          .select("id, name_ar, name_en, duration_days, price, base_price, plan_key")
          .eq("is_active", true)
          .order("sort_order", { ascending: true })
          .limit(1)
          .maybeSingle();
        plan = fallbackPlan;
      }
    }

    if (!plan) {
      return json(400, {
        ok: false,
        error: "No active plan found in app_plans database table.",
      });
    }

    // Fetch market to get currency and exchange rate (with robust defaults)
    let currency = "KWD";
    let exchangeRate = 1.0;

    const { data: marketData } = await admin
      .from("app_markets")
      .select("currency_code, exchange_rate")
      .eq("market_code", market_code)
      .maybeSingle();
      
    if (marketData?.currency_code) {
      currency = marketData.currency_code;
      exchangeRate = Number(marketData.exchange_rate || 1);
    } else if (market_code === "SA") {
      currency = "SAR";
      exchangeRate = 12.5;
    } else if (market_code === "AE") {
      currency = "AED";
      exchangeRate = 12.0;
    }

    const priceVal = plan.price !== undefined ? plan.price : (plan.base_price ?? 0);
    // Truly free ONLY if user is eligible for first ad AND the resolved plan is actually free
    const isFree = isFirstAd && (Number(priceVal) === 0 || plan.name_en === "First Ad" || plan.plan_key === "first_ad" || (plan.name_ar && plan.name_ar.includes("الأول")));
    const basePrice = isFree ? 0 : Number(priceVal);
    const price = isFree ? 0 : Math.round(basePrice * exchangeRate * 1000) / 1000;
    const durationDays = Number(plan.duration_days || 30);
    const status = isFree ? "active" : "pending";
    const paymentStatus = isFree ? "paid" : "pending";
    const expiresAt = isFree
      ? new Date(Date.now() + durationDays * 86400 * 1000).toISOString()
      : null;

    console.log(`[create_direct_ad] user=${uid} finalApplyCase=${finalApplyCase} plan=${plan?.name_en} planPrice=${plan?.price} basePrice=${basePrice} price=${price}`);

    // Create application
    const { data: inserted, error: insErr } = await admin
      .from("app_applications")
      .insert({
        market_code,
        mode: "direct_ad",
        status,
        applicant_user_id: uid,
        sector_code,
        group_id: group_id ?? null,
        profession_id: profession_id ?? null,
        apply_case: finalApplyCase,
        applicant_category: applicantCategory,
        part_time_type: part_time_type ?? null,
        ad_title: ad_title || (profession_other_title?.trim() ? profession_other_title.trim() : null),
        ad_duration: (function(dur?: string | null) {
          if (!dur) return "1m";
          const d = dur.trim().toLowerCase();
          // Postgres enum only contains: '2w', '1m', '3m', '6m', '1y'
          if (d === "7d" || d === "1w" || d === "7") return "2w"; // fallback to 2w since 1w is missing
          if (d === "14d" || d === "2w" || d === "14") return "2w";
          if (d === "30d" || d === "31d" || d === "1m" || d === "30") return "1m";
          if (d === "60d" || d === "2m" || d === "60") return "3m"; // fallback to 3m since 2m is missing
          if (d === "90d" || d === "3m" || d === "90") return "3m";
          return "1m";
        })(ad_duration),
        expires_at: expiresAt,
        full_name,
        phone,
        email: email ?? null,
        age: age ?? null,
        nationality_code: nationality_code ?? null,
        experience_years: experience_years != null ? String(experience_years) : null,
        bio: bio ?? null,
        payment_status: paymentStatus,
        payment_id: null,
        payment_amount: price,
        currency,
        governorate_id,
        profession_other_title: profession_other_title?.trim() ? profession_other_title.trim() : null,
      })
      .select("id")
      .single();

    if (insErr || !inserted?.id) {
      console.log("[create_direct_ad] insert error:", insErr);
      return json(500, {
        ok: false,
        error: insErr?.message ? `Insert failed: ${insErr.message}` : "Insert failed",
        details: insErr?.details || insErr?.hint || null,
      });
    }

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

    const attachments = (body as ReqBody | null)?.attachments || [];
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
      is_free: isFree,
      status,
      currency,
      uploads,
    });
  } catch (e: any) {
    console.log("[create_direct_ad] error:", e);
    return json(500, { ok: false, error: String(e?.message || e) });
  }
});