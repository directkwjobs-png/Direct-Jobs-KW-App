// PATH: supabase/functions/init_payment/index.ts
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  safeJson,
  ValidationError,
  validationErrResponse,
  vStr,
  vEnum,
  UUID_RE,
  DEFAULT_MAX_BODY,
} from "../_shared/validate.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-requested-with",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: any) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

serve(async (req: Request) => {
  try {
    if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
    if (req.method !== "POST") return json(405, { ok: false, error: "Method not allowed" });

    const SUPABASE_URL = env("SUPABASE_URL");
    const authHeader = req.headers.get("authorization") || "";
    if (!authHeader.toLowerCase().startsWith("bearer ")) return json(401, { ok: false, error: "Missing bearer token" });

    const [rawBody, parseErr] = await safeJson(req, DEFAULT_MAX_BODY, corsHeaders);
    if (parseErr) return parseErr;

    let adType: string, adId: string, paymentKind: string, language: string | undefined;
    try {
      const rawAdId = vStr(rawBody!, "ad_id", { maxLen: 36 });
      const rawAppId = vStr(rawBody!, "applicationId", { maxLen: 36 });
      adId = (rawAdId || rawAppId || "").trim();
      if (!adId) throw new ValidationError("ad_id/applicationId is required");
      if (!UUID_RE.test(adId)) throw new ValidationError("ad_id must be a valid UUID");

      adType = String(rawBody!.ad_type || (rawAdId ? "service" : "application")).toLowerCase().slice(0, 32);
      paymentKind = vEnum(rawBody!, "payment_kind", ["direct_ad", "pin_upgrade"] as const, false) ?? "direct_ad";
      language = vStr(rawBody!, "language", { maxLen: 8 });
    } catch (e) {
      if (e instanceof ValidationError) return validationErrResponse(e.message, corsHeaders);
      throw e;
    }

    const userClient = createClient(SUPABASE_URL, env("SUPABASE_ANON_KEY"), {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json(401, { ok: false, error: "Invalid session" });

    const uid = userData.user.id;
    const admin = createClient(SUPABASE_URL, env("SUPABASE_SERVICE_ROLE_KEY"));

    let amount = 0;
    let currency = "KWD";
    let currentPaymentId: string | null = null;
    let customerName = "Customer";
    let customerEmail = "";

    if (adType === "commercial") {
      const { data: cAd, error: cErr } = await admin
        .from("app_commercial_ads")
        .select("id, advertiser_user_id, status, payment_status, payment_id, pin_payment_id, payment_amount, pin_amount, pin_status, pin_expires_at, ad_duration_weeks, currency")
        .eq("id", adId)
        .single();
      if (cErr || !cAd) return json(404, { ok: false, error: "Commercial ad not found" });
      if (cAd.advertiser_user_id !== uid) return json(403, { ok: false, error: "Not your commercial ad" });
      if (paymentKind === "pin_upgrade") {
        if (cAd.status !== "active" || cAd.payment_status !== "paid") {
          return json(400, { ok: false, error: "Pin upgrade requires an active paid ad" });
        }
        if (cAd.pin_status === "active" && cAd.pin_expires_at && new Date(cAd.pin_expires_at).getTime() > Date.now()) {
          return json(400, { ok: false, error: "Ad is already pinned" });
        }
        amount = Number(cAd.pin_amount || 10);
        currentPaymentId = cAd.pin_payment_id || null;
      } else {
        amount = Number(cAd.payment_amount || 0);
        currentPaymentId = cAd.payment_id || null;
      }
      currency = cAd.currency || "KWD";
      customerName = "Commercial Ad";
    } else if (adType === "service") {
      const { data: service, error: serviceErr } = await admin
        .from("app_services")
        .select("id, provider_user_id, status, payment_status, payment_id, pin_payment_id, payment_amount, pin_amount, pin_status, pin_expires_at, currency, title")
        .eq("id", adId)
        .single();
      if (serviceErr || !service) return json(404, { ok: false, error: "Service not found" });
      if (service.provider_user_id !== uid) return json(403, { ok: false, error: "Not your service ad" });
      if (paymentKind === "pin_upgrade") {
        if (service.status !== "active" || service.payment_status !== "paid") {
          return json(400, { ok: false, error: "Pin upgrade requires an active paid ad" });
        }
        if (service.pin_status === "active" && service.pin_expires_at && new Date(service.pin_expires_at).getTime() > Date.now()) {
          return json(400, { ok: false, error: "Ad is already pinned" });
        }
        amount = Number(service.pin_amount || 10);
        currentPaymentId = service.pin_payment_id || null;
      } else {
        amount = Number(service.payment_amount || 0);
        currentPaymentId = service.payment_id || null;
      }
      currency = service.currency || "KWD";
      customerName = (service.title || "Service Ad").toString();
    } else {
      const { data: app, error: appErr } = await admin
        .from("app_applications")
        .select("id, applicant_user_id, status, payment_id, pin_payment_id, payment_status, payment_amount, pin_amount, pin_status, pin_expires_at, currency, full_name, phone, email")
        .eq("id", adId)
        .single();
      if (appErr || !app) return json(404, { ok: false, error: "Application not found" });
      if (app.applicant_user_id !== uid) {
        const { data: affReg, error: affErr } = await admin
          .from("app_affiliate_registrations")
          .select("id")
          .eq("application_id", adId)
          .eq("affiliate_id", uid)
          .maybeSingle();

        if (affErr || !affReg) {
          return json(403, { ok: false, error: "Not your application" });
        }
      }
      if (paymentKind === "pin_upgrade") {
        if (app.status !== "active" || app.payment_status !== "paid") {
          return json(400, { ok: false, error: "Pin upgrade requires an active paid ad" });
        }
        if (app.pin_status === "active" && app.pin_expires_at && new Date(app.pin_expires_at).getTime() > Date.now()) {
          return json(400, { ok: false, error: "Ad is already pinned" });
        }
        amount = Number(app.pin_amount || 10);
        currentPaymentId = app.pin_payment_id || null;
      } else {
        amount = Number(app.payment_amount || 0);
        currentPaymentId = app.payment_id || null;
      }
      currency = app.currency || "KWD";
      customerName = ((app.full_name || "").toString() || "Customer").replace(/[&<>"']/g, " ");
      customerEmail = (app.email || "").toString().trim();
    }

    if (!amount || amount <= 0) return json(400, { ok: false, error: "payment_amount invalid" });

    let paymentId: string | null = currentPaymentId;

    if (paymentId) {
      const { data: payRow } = await admin.from("app_payments").select("id, status").eq("id", paymentId).maybeSingle();
      if (!["pending", "authorized"].includes((payRow?.status || "").toString())) paymentId = null;
    }

    if (!paymentId) {
      const { data: payIns, error: payErr } = await admin.from("app_payments").insert({
        user_id: uid,
        application_id: adType === "application" ? adId : null,
        provider: "payzah",
        amount,
        currency,
        status: "pending",
        metadata: { kind: paymentKind, ad_type: adType, ad_id: adId },
      }).select("id").single();
      if (payErr || !payIns?.id) return json(500, { ok: false, error: "Failed to create payment" });
      paymentId = payIns.id;
      if (adType === "commercial") {
        if (paymentKind === "pin_upgrade") {
          await admin.from("app_commercial_ads").update({ pin_payment_id: paymentId, pin_payment_status: "pending" }).eq("id", adId);
        } else {
          await admin.from("app_commercial_ads").update({ payment_id: paymentId, payment_status: "pending" }).eq("id", adId);
        }
      } else if (adType === "service") {
        if (paymentKind === "pin_upgrade") {
          await admin.from("app_services").update({ pin_payment_id: paymentId, pin_payment_status: "pending" }).eq("id", adId);
        } else {
          await admin.from("app_services").update({ payment_id: paymentId, payment_status: "pending" }).eq("id", adId);
        }
      } else {
        if (paymentKind === "pin_upgrade") {
          await admin.from("app_applications").update({ pin_payment_id: paymentId, pin_payment_status: "pending" }).eq("id", adId);
        } else {
          await admin.from("app_applications").update({ payment_id: paymentId, payment_status: "pending" }).eq("id", adId);
        }
      }
    }
    const paymentIdSafe = String(paymentId || "");

    // ── MyFatoorah API Integration (Kuwait KWD Gateway) ─────────────────────
    const MYFATOORAH_API_TOKEN = env("MYFATOORAH_API_TOKEN");
    const MYFATOORAH_URL = "https://api.myfatoorah.com/v2/SendPayment";

    const callbackBase = `${SUPABASE_URL}/functions/v1/myfatoorah_callback`;
    const successUrl = `${callbackBase}?app_id=${adId}&pay_id=${paymentId}&type=success&ad_type=${adType}&ad_id=${adId}`;
    const errorUrl = `${callbackBase}?app_id=${adId}&pay_id=${paymentId}&type=error&ad_type=${adType}&ad_id=${adId}`;

    const lang = (language || "ar").toString().toLowerCase() === "ar" ? "ar" : "en";

    const myFatoorahBody: Record<string, any> = {
      CustomerName: customerName.trim() || "Customer",
      NotificationOption: "LNK",
      InvoiceValue: parseFloat(amount.toFixed(3)),
      CallBackUrl: successUrl,
      ErrorUrl: errorUrl,
      Language: lang,
      UserDefinedField: `${adType}|${adId}|${uid}|${paymentId}`.slice(0, 255),
      DisplayCurrencyIso: currency
    };

    if (customerEmail && customerEmail.includes("@")) {
      myFatoorahBody.CustomerEmail = customerEmail;
    }

    console.log("[init_payment] Sending to MyFatoorah:", JSON.stringify(myFatoorahBody));

    const token = MYFATOORAH_API_TOKEN.trim();
    
    const mfRes = await fetch(MYFATOORAH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify(myFatoorahBody),
    });

    const mfText = await mfRes.text();
    let mfData: any;
    try {
      mfData = JSON.parse(mfText);
    } catch {
      return json(500, { ok: false, error: "PAYMENT_GATEWAY_ERROR", details: mfText });
    }

    if (!mfData.IsSuccess) {
      return json(400, { ok: false, error: mfData.Message || "MyFatoorah error", validation: mfData.ValidationErrors });
    }

    const myFatoorahInvoiceId = mfData.Data?.InvoiceId || "";
    const checkoutUrl = mfData.Data?.InvoiceURL || "";

    if (!checkoutUrl) {
      return json(500, { ok: false, error: "No checkout URL from MyFatoorah" });
    }

    await admin.from("app_payments").update({
      metadata: { kind: paymentKind, ad_type: adType, ad_id: adId, myfatoorah_invoice_id: myFatoorahInvoiceId },
    }).eq("id", paymentId);

    return json(200, {
      ok: true, paymentId, paymentKind, adType, adId, checkoutUrl, myFatoorahInvoiceId, amount, currency
    });
  } catch (e: any) {
    console.error("[init_payment] exception:", e);
    return json(500, { ok: false, error: "INTERNAL_ERROR" });
  }
});