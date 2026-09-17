// supabase/functions/update_profile/index.ts
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-requested-with",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getBearerToken(req: Request) {
  const h = req.headers.get("Authorization") || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m?.[1] || "";
}

function pickString(v: unknown, maxLen: number) {
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  if (!s) return "";
  return s.slice(0, maxLen);
}

function isValidUsername(u: string) {
  // 3-30: letters, numbers, underscore, dot
  return /^[a-zA-Z0-9._]{3,30}$/.test(u);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json(405, { ok: false, error: "Method not allowed" });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return json(500, { ok: false, error: "Missing env SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" });
  }

  const token = getBearerToken(req);
  if (!token) {
    return json(401, { ok: false, error: "Missing Authorization Bearer token" });
  }

  // ✅ Admin client (bypass RLS) لكن نحن نتحقق من هوية المستخدم أولاً
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  // ✅ تحقق JWT + احصل على المستخدم
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) {
    return json(401, { ok: false, error: "Invalid token" });
  }

  const user = userData.user;
  const uid = user.id;

  // ✅ body — reject oversized payloads (32 KB limit)
  const MAX_BODY = 32_768;
  const cl = Number(req.headers.get("content-length") ?? "0");
  if (cl > MAX_BODY) return json(413, { ok: false, error: "PAYLOAD_TOO_LARGE" });

  let bodyText: string;
  try {
    bodyText = await req.text();
  } catch {
    return json(400, { ok: false, error: "Invalid body" });
  }
  if (bodyText.length > MAX_BODY) return json(413, { ok: false, error: "PAYLOAD_TOO_LARGE" });

  let body: any = {};
  try {
    body = bodyText ? JSON.parse(bodyText) : {};
  } catch {
    return json(400, { ok: false, error: "Invalid JSON body" });
  }

  const now = new Date().toISOString();

  // =============== 1) PROFILE PATCH (allowlist) ===============
  const p = body?.profile ?? body ?? {};

  const full_name = pickString(p.full_name, 80);
  const phone = pickString(p.phone, 25);
  const bio = pickString(p.bio, 600);
  const avatar_url = pickString(p.avatar_url, 500);
  const usernameRaw = pickString(p.username, 30);

  let username: string | undefined = undefined;
  if (typeof usernameRaw === "string") {
    if (usernameRaw === "") username = ""; // يسمح بالتفريغ
    else if (!isValidUsername(usernameRaw)) {
      return json(400, {
        ok: false,
        error: "Invalid username format",
        hint: "Use 3-30 chars: letters/numbers/._ only",
      });
    } else {
      username = usernameRaw.toLowerCase();
    }
  }

  // 🔒 ممنوع تغيير role من الطلب
  // role دائماً نأخذها من الموجود أو من user_metadata إذا لم يوجد profile
  const desiredRoleFromMeta =
    (user.user_metadata?.role === "company" || user.user_metadata?.role === "employer")
      ? "company"
      : user.user_metadata?.role === "advertiser"
      ? "advertiser"
      : "job_seeker";

  const { data: existingProfile } = await admin
    .from("app_profiles")
    .select("role")
    .eq("id", uid)
    .maybeSingle();

  let finalRole = existingProfile?.role || desiredRoleFromMeta;

  // ✅ Auto-heal: If DB is stuck on job_seeker but metadata indicates employer/company
  if (existingProfile?.role === "job_seeker" && desiredRoleFromMeta === "company") {
    finalRole = "company";
  }

  const profileUpsert: Record<string, any> = {
    id: uid,
    role: finalRole,
    updated_at: now,
  };

  if (full_name !== undefined) profileUpsert.full_name = full_name;
  if (phone !== undefined) profileUpsert.phone = phone;
  if (bio !== undefined) profileUpsert.bio = bio;
  if (avatar_url !== undefined) profileUpsert.avatar_url = avatar_url;
  if (username !== undefined) profileUpsert.username = username;

  // =============== 2) OPTIONAL COMPANY PATCH ===============
  const company = body?.company;
  let companyResult: any = null;

  // Only allow company updates for users whose profile role is "company".
  // A job_seeker sending a company block is silently ignored.
  const wantsCompanyUpdate = !!company && typeof company === "object" && finalRole === "company";

  // =============== 3) WRITE (transaction-like best effort) ===============
  // 3.1 upsert profile
  const { data: profileRes, error: pErr } = await admin
    .from("app_profiles")
    .upsert(profileUpsert, { onConflict: "id" })
    .select("*")
    .maybeSingle();

  if (pErr) {
    console.error("[update_profile] profile upsert error:", pErr);
    return json(500, { ok: false, error: "PROFILE_UPDATE_FAILED" });
  }

  // 3.2 update/insert company (best-effort)
  if (wantsCompanyUpdate) {
    const cPatch: Record<string, any> = {};

    const name = pickString(company.name, 120);
    const display_name = pickString(company.display_name, 120);
    const cphone = pickString(company.phone, 25);
    const email = pickString(company.email, 120);
    const address = pickString(company.address, 200);
    const website = pickString(company.website, 200);
    const description = pickString(company.description, 800);

    if (name !== undefined) cPatch.name = name;
    if (display_name !== undefined) cPatch.display_name = display_name;
    if (cphone !== undefined) cPatch.phone = cphone;
    if (email !== undefined) cPatch.email = String(email || "").toLowerCase();
    if (address !== undefined) cPatch.address = address;
    if (website !== undefined) cPatch.website = website;
    if (description !== undefined) cPatch.description = description;

    // إذا ما في أي شي فعلاً للتحديث => تجاهل
    const hasAny = Object.keys(cPatch).length > 0;

    if (hasAny) {
      // هل يوجد شركة لهذا owner؟
      const { data: existingCompany, error: cFindErr } = await admin
        .from("app_companies")
        .select("id")
        .eq("owner_user_id", uid)
        .maybeSingle();

      if (cFindErr) {
        // تجاهل
        console.log("[update_profile] company find error:", cFindErr);
      } else {
        if (existingCompany?.id) {
          const { data: upC, error: cUpErr } = await admin
            .from("app_companies")
            .update({ ...cPatch })
            .eq("id", existingCompany.id)
            .select("*")
            .maybeSingle();

          if (cUpErr) {
            console.log("[update_profile] company update error:", cUpErr);
          } else {
            companyResult = upC;
          }
        } else {
          const { data: insC, error: cInsErr } = await admin
            .from("app_companies")
            .insert({
              owner_user_id: uid,
              ...cPatch,
            })
            .select("*")
            .maybeSingle();

          if (cInsErr) {
            console.log("[update_profile] company insert error:", cInsErr);
          } else {
            companyResult = insC;
          }
        }
      }
    }
  }

  return json(200, {
    ok: true,
    profile: profileRes,
    company: companyResult,
  });
});
