// supabase/functions/delete_account/index.ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return json(200, { ok: true });
  if (req.method !== "POST") return json(405, { ok: false, error: "METHOD_NOT_ALLOWED" });

  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader) return json(401, { ok: false, error: "MISSING_AUTH" });

  // 1) تحقق من المستخدم عبر JWT
  const supabaseAuth = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: userData, error: userErr } = await supabaseAuth.auth.getUser();
  if (userErr || !userData?.user) return json(401, { ok: false, error: "INVALID_TOKEN" });

  const userId = userData.user.id;

  // 2) تحقق من كلمة المرور (اختياري — للأمان)
  let password: string | undefined;
  try {
    const body = await req.json();
    password = body?.password;
  } catch {}

  if (password) {
    const email = userData.user.email;
    if (email) {
      const verifyRes = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ email, password }),
      });
      if (!verifyRes.ok) {
        return json(403, { ok: false, error: "WRONG_PASSWORD" });
      }
    }
  }

  // 3) Admin client
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    // ✅ حذف بيانات المستخدم من الجداول
    // عدّل الجداول حسب تطبيقك
    const tables = [
      { table: "app_application_attachments", column: "application_id", via: "app_applications", viaColumn: "applicant_user_id" },
      { table: "app_application_views", column: "viewer_user_id" },
      { table: "app_applications", column: "applicant_user_id" },
      { table: "app_profiles", column: "id" },
    ];

    // حذف المرفقات المرتبطة بالطلبات
    const { data: appIds } = await admin
      .from("app_applications")
      .select("id")
      .eq("applicant_user_id", userId);

    if (appIds && appIds.length > 0) {
      const ids = appIds.map((a: any) => a.id);

      await admin
        .from("app_application_attachments")
        .delete()
        .in("application_id", ids);

      await admin
        .from("app_application_views")
        .delete()
        .in("application_id", ids);
    }

    // حذف views اللي سواها هو
    await admin
      .from("app_application_views")
      .delete()
      .eq("viewer_user_id", userId);

    // حذف الطلبات
    await admin
      .from("app_applications")
      .delete()
      .eq("applicant_user_id", userId);

    // حذف البروفايل
    await admin
      .from("app_profiles")
      .delete()
      .eq("id", userId);

    // 4) ✅ حذف المستخدم من Auth نهائياً
    const { error: deleteErr } = await admin.auth.admin.deleteUser(userId);

    if (deleteErr) {
      console.error("[delete_account] auth delete error:", deleteErr);
      return json(500, { ok: false, error: "AUTH_DELETE_FAILED", detail: deleteErr.message });
    }

    console.log("[delete_account] user deleted:", userId);
    return json(200, { ok: true, deleted_user_id: userId });

  } catch (e: any) {
    console.error("[delete_account] exception:", e);
    return json(500, { ok: false, error: "INTERNAL_ERROR", detail: e?.message });
  }
});