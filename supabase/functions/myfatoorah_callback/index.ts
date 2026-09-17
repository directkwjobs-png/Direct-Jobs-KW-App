// PATH: supabase/functions/myfatoorah_callback/index.ts
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { UUID_RE } from "../_shared/validate.ts";

function clampParam(s: string, max = 200): string {
  return (s || "").toString().slice(0, max);
}

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

serve(async (req) => {
  try {
    const url = new URL(req.url);
    const SUPABASE_URL = env("SUPABASE_URL");
    const admin = createClient(SUPABASE_URL, env("SUPABASE_SERVICE_ROLE_KEY"));

    let paymentId = "";
    let myFatoorahPaymentId = "";
    let myFatoorahInvoiceId = "";
    let callbackType = "";
    let adTypeFromUrl = "";
    let adIdFromUrl = "";
    let isWebhook = false;

    // Handle both GET (Browser Redirect) and POST (Webhook)
    if (req.method === "POST") {
      isWebhook = true;
      try {
        const body = await req.json();
        console.log("[myfatoorah_callback] Webhook POST body:", JSON.stringify(body));
        
        myFatoorahPaymentId = (body?.Data?.PaymentId || "").toString();
        myFatoorahInvoiceId = (body?.Data?.InvoiceId || "").toString();
        
        // Extract from UserDefinedField if available (we passed adType|adId|uid)
        const udf = (body?.Data?.UserDefinedField || "").toString();
        const parts = udf.split("|");
        if (parts.length >= 2) {
          adTypeFromUrl = parts[0];
          adIdFromUrl = parts[1];
        }

        // To find our internal paymentId, query app_payments metadata by myfatoorah_invoice_id
        if (myFatoorahInvoiceId) {
           const { data: payRow } = await admin
            .from("app_payments")
            .select("id")
            .contains("metadata", { myfatoorah_invoice_id: Number(myFatoorahInvoiceId) })
            .maybeSingle();
           
           if (!payRow) {
             // Fallback to string match
             const { data: payRowStr } = await admin
              .from("app_payments")
              .select("id")
              .contains("metadata", { myfatoorah_invoice_id: myFatoorahInvoiceId })
              .maybeSingle();
              if (payRowStr) paymentId = payRowStr.id;
           } else {
             paymentId = payRow.id;
           }
        }
      } catch (e) {
        console.log("[myfatoorah_callback] Failed to parse webhook POST body", e);
      }
    } else {
      // GET Request - Browser Redirect
      const params = url.searchParams;
      const applicationId = clampParam(params.get("app_id") || "");
      paymentId = clampParam(params.get("pay_id") || "");
      callbackType = clampParam(params.get("type") || "", 16);
      adTypeFromUrl = clampParam((params.get("ad_type") || "").toLowerCase(), 32);
      adIdFromUrl = clampParam(params.get("ad_id") || applicationId || "");
      myFatoorahPaymentId = clampParam(params.get("paymentId") || params.get("Id") || "");
      
      console.log("[myfatoorah_callback] Received GET redirect:", {
        paymentId, callbackType, myFatoorahPaymentId, adIdFromUrl,
        allParams: Object.fromEntries(params.entries()),
      });
    }

    if (paymentId && !UUID_RE.test(paymentId)) {
      console.log("[myfatoorah_callback] Invalid pay_id format:", paymentId);
      if (isWebhook) return new Response("Invalid pay_id", { status: 400 });
      return redirectToApp("error", "invalid_params");
    }

    if (!paymentId) {
      console.log("[myfatoorah_callback] Missing paymentId (not found in DB for webhook or missing in URL)");
      if (isWebhook) return new Response("Missing paymentId", { status: 400 });
      return redirectToApp("error", "missing_params");
    }

    // ── Verify payment status via MyFatoorah Status Check API ──────
    let verifiedStatus = "PENDING";
    let resolvedAdType = adTypeFromUrl || "application";
    let resolvedAdId = adIdFromUrl;
    let resolvedKind = "direct_ad";
    let invoiceReference = "";

    try {
      const MYFATOORAH_API_TOKEN = env("MYFATOORAH_API_TOKEN");
      const STATUS_URL = "https://api.myfatoorah.com/v2/GetPaymentStatus";

      const { data: payRow } = await admin
        .from("app_payments")
        .select("metadata, status")
        .eq("id", paymentId)
        .maybeSingle();

      // Skip if already processed successfully by a previous webhook or redirect
      if (payRow?.status === "paid" || payRow?.status === "failed" || payRow?.status === "canceled") {
         console.log(`[myfatoorah_callback] Payment ${paymentId} is already ${payRow.status}. Skipping processing.`);
         if (isWebhook) return new Response("Already processed", { status: 200 });
         return redirectToApp(payRow.status, "already_processed");
      }

      if (payRow?.metadata?.ad_type) resolvedAdType = String(payRow.metadata.ad_type).toLowerCase();
      if (payRow?.metadata?.ad_id) resolvedAdId = String(payRow.metadata.ad_id);
      if (payRow?.metadata?.kind) resolvedKind = String(payRow.metadata.kind).toLowerCase();

      myFatoorahInvoiceId = myFatoorahInvoiceId || payRow?.metadata?.myfatoorah_invoice_id || "";

      if (myFatoorahPaymentId || myFatoorahInvoiceId) {
        const checkKey = myFatoorahPaymentId || myFatoorahInvoiceId;
        const checkType = myFatoorahPaymentId ? "PaymentId" : "InvoiceId";

        const statusRes = await fetch(STATUS_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${MYFATOORAH_API_TOKEN}`,
          },
          body: JSON.stringify({
            Key: checkKey,
            KeyType: checkType,
          }),
        });

        const statusData = await statusRes.json();
        console.log("[myfatoorah_callback] Status check response:", JSON.stringify(statusData));

        if (statusData.IsSuccess && statusData.Data?.InvoiceStatus) {
          verifiedStatus = statusData.Data.InvoiceStatus.toUpperCase();
          invoiceReference = statusData.Data.InvoiceReference || invoiceReference;
        }
      }
    } catch (e) {
      console.log("[myfatoorah_callback] Status check failed:", e);
    }

    // ── Map MyFatoorah status to our status ─────────────────────────
    let ourStatus: string;
    if (verifiedStatus === "PAID") {
      ourStatus = "paid";
    } else if (verifiedStatus === "CANCELED" || verifiedStatus === "CANCELLED") {
      ourStatus = "canceled";
    } else if (verifiedStatus === "PENDING" && callbackType === "error") {
      // If user hit the error redirect but MyFatoorah still says pending, treat as canceled by user
      ourStatus = "canceled";
    } else if (verifiedStatus === "PENDING") {
      ourStatus = "pending";
    } else {
      ourStatus = "failed";
    }

    console.log("[myfatoorah_callback] Status mapping:", verifiedStatus, "->", ourStatus);

    // If still pending (e.g. webhook for initialized, or redirect without status change), don't process activation
    if (ourStatus === "pending") {
       if (isWebhook) return new Response("Pending", { status: 200 });
       return redirectToApp("pending", "payment_pending");
    }

    // ── Update database ─────────────────────────────────────────
    const { error: payUpdateErr } = await admin.from("app_payments").update({
      status: ourStatus,
      metadata: {
        kind: resolvedKind,
        ad_type: resolvedAdType,
        ad_id: resolvedAdId,
        myfatoorah_payment_id: myFatoorahPaymentId,
        myfatoorah_invoice_id: myFatoorahInvoiceId,
        invoice_reference: invoiceReference,
        payment_status: verifiedStatus,
        payment_date: new Date().toISOString(),
      },
    }).eq("id", paymentId);

    if (payUpdateErr) {
      console.log("[myfatoorah_callback] ERROR updating app_payments:", JSON.stringify(payUpdateErr));
    } else {
      console.log("[myfatoorah_callback] app_payments updated OK");
    }

    let adActivationSucceeded = true;
    let adActivationError = "";

    if (ourStatus === "paid") {
      if (resolvedKind === "pin_upgrade") {
        const pinExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
        if (resolvedAdType === "commercial") {
          const { error: cUpdateErr } = await admin.from("app_commercial_ads").update({
            pin_payment_status: "paid",
            pin_status: "active",
            pinned_at: new Date().toISOString(),
            pin_expires_at: pinExpiresAt,
          }).eq("id", resolvedAdId);
          if (cUpdateErr) {
            adActivationSucceeded = false;
            adActivationError = "commercial_pin_update_failed";
            console.error("[myfatoorah_callback] commercial pin update error:", cUpdateErr);
          }
        } else if (resolvedAdType === "service") {
          const { error: serviceUpdateErr } = await admin.from("app_services").update({
            pin_payment_status: "paid",
            pin_status: "active",
            pinned_at: new Date().toISOString(),
            pin_expires_at: pinExpiresAt,
          }).eq("id", resolvedAdId);
          if (serviceUpdateErr) {
            adActivationSucceeded = false;
            adActivationError = "service_pin_update_failed";
            console.error("[myfatoorah_callback] service pin update error:", serviceUpdateErr);
          }
        } else {
          const { error: appUpdateErr } = await admin.from("app_applications").update({
            pin_payment_status: "paid",
            pin_status: "active",
            pinned_at: new Date().toISOString(),
            pin_expires_at: pinExpiresAt,
          }).eq("id", resolvedAdId);
          if (appUpdateErr) {
            adActivationSucceeded = false;
            adActivationError = "application_pin_update_failed";
            console.error("[myfatoorah_callback] application pin update error:", appUpdateErr);
          }
        }
      } else {
        // Compute expires_at based on active plan duration
        const { data: plan } = await admin
          .from("app_plans")
          .select("duration_days")
          .eq("is_active", true)
          .order("sort_order", { ascending: true })
          .limit(1)
          .maybeSingle();

        const days = Number(plan?.duration_days || 30);
        const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

        console.log("[myfatoorah_callback] Setting active with expires_at:", expiresAt, "days:", days);

        if (resolvedAdType === "commercial") {
          // Commercial ads store duration in weeks; compute expires_at from ad_duration_weeks
          const { data: cAd } = await admin.from("app_commercial_ads").select("ad_duration_weeks").eq("id", resolvedAdId).maybeSingle();
          const cWeeks = Number(cAd?.ad_duration_weeks || 1);
          const cExpiresAt = new Date(Date.now() + cWeeks * 7 * 24 * 60 * 60 * 1000).toISOString();
          const { error: cUpdateErr } = await admin.from("app_commercial_ads").update({
            payment_status: "paid",
            status: "active",
            expires_at: cExpiresAt,
          }).eq("id", resolvedAdId);
          if (cUpdateErr) {
            adActivationSucceeded = false;
            adActivationError = "commercial_update_failed";
            console.error("[myfatoorah_callback] commercial ad update error:", cUpdateErr);
          } else {
            console.log("[myfatoorah_callback] app_commercial_ads updated OK -> active, expires:", cExpiresAt);
          }
        } else if (resolvedAdType === "service") {
          const { error: serviceUpdateErr } = await admin.from("app_services").update({
            payment_status: "paid",
            status: "active",
            expires_at: expiresAt,
          }).eq("id", resolvedAdId);

          if (serviceUpdateErr) {
            adActivationSucceeded = false;
            adActivationError = "service_update_failed";
            console.error("[myfatoorah_callback] service ad update error:", serviceUpdateErr);
          } else {
            console.log("[myfatoorah_callback] app_services updated OK -> active");
          }
        } else {
          // For renewals: extend from current expires_at if still in the future.
          // For new ads: extends from now (expires_at is null or in the past).
          const { data: currApp } = await admin
            .from("app_applications")
            .select("expires_at, status, ad_duration")
            .eq("id", resolvedAdId)
            .maybeSingle();

          let days = 30; // fallback
          if (currApp?.ad_duration) {
            const d = currApp.ad_duration.toLowerCase();
            if (d === "1w") days = 7;
            else if (d === "2w") days = 14;
            else if (d === "1m") days = 30;
            else if (d === "2m") days = 60;
            else if (d === "3m") days = 90;
            else if (d === "6m") days = 180;
            else if (d === "1y") days = 365;
          }

          const currExpMs = currApp?.expires_at ? new Date(currApp.expires_at).getTime() : 0;
          const baseMs = currExpMs > Date.now() ? currExpMs : Date.now();
          const appExpiresAt = new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();

          const { error: appUpdateErr } = await admin.from("app_applications").update({
            payment_status: "paid",
            status: "active",
            expires_at: appExpiresAt,
          }).eq("id", resolvedAdId);

          if (appUpdateErr) {
            adActivationSucceeded = false;
            adActivationError = "application_update_failed";
            console.log("[myfatoorah_callback] ERROR updating app_applications:", JSON.stringify(appUpdateErr));
          } else {
            console.log("[myfatoorah_callback] app_applications updated OK -> active, expires:", appExpiresAt);
          }
        }
      }
    } else {
      const failStatus = ourStatus === "canceled" ? "canceled" : "failed";
      if (resolvedKind === "pin_upgrade") {
        const pinFailStatus = ourStatus === "canceled" ? "cancelled" : "failed";
        if (resolvedAdType === "commercial") {
          await admin.from("app_commercial_ads").update({ pin_payment_status: pinFailStatus }).eq("id", resolvedAdId);
        } else if (resolvedAdType === "service") {
          await admin.from("app_services").update({ pin_payment_status: pinFailStatus }).eq("id", resolvedAdId);
        } else {
          await admin.from("app_applications").update({ pin_payment_status: pinFailStatus }).eq("id", resolvedAdId);
        }
      } else {
        if (resolvedAdType === "commercial") {
          await admin.from("app_commercial_ads").update({ payment_status: failStatus }).eq("id", resolvedAdId);
        } else if (resolvedAdType === "service") {
          await admin.from("app_services").update({ payment_status: failStatus }).eq("id", resolvedAdId);
        } else {
          await admin.from("app_applications").update({ payment_status: failStatus }).eq("id", resolvedAdId);
        }
      }
    }

    if (ourStatus === "paid" && !adActivationSucceeded) {
      console.log("[myfatoorah_callback] activation failed after paid status:", adActivationError);
      ourStatus = "failed";
      await admin.from("app_payments").update({ status: "failed" }).eq("id", paymentId);
    }

    console.log("[myfatoorah_callback] DB done.");

    if (isWebhook) {
      // Respond to MyFatoorah webhook successfully
      return new Response("OK", { status: 200 });
    }

    // ── Redirect to app deep link (for GET requests) ─────────────
    return redirectToApp(ourStatus, adActivationSucceeded ? (verifiedStatus || callbackType) : adActivationError);

  } catch (e: any) {
    console.log("[myfatoorah_callback] error:", e);
    // If webhook, return 500
    if (req.method === "POST") return new Response("Internal Error", { status: 500 });
    return redirectToApp("error", "exception");
  }
});

function redirectToApp(status: string, detail: string): Response {
  // Deep link to the app's payment result screen
  const scheme = (Deno.env.get("APP_DEEPLINK_SCHEME") || "directjobs").trim();
  const deepLink = `${scheme}://payment-result?status=${status}&detail=${encodeURIComponent(detail)}`;

  // HTML page that tries deep link, then shows message
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Payment</title>
  <style>
    body { font-family: -apple-system, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #f5f5f5; text-align: center; direction: rtl; }
    .box { background: white; padding: 40px; border-radius: 16px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); max-width: 400px; }
    .success { color: #22c55e; }
    .fail { color: #ef4444; }
    h2 { font-size: 24px; margin-bottom: 8px; }
    p { color: #666; margin-top: 4px; }
  </style>
</head>
<body>
  <div class="box">
    ${status === "paid"
      ? '<h2 class="success">✓ تمت العملية بنجاح</h2><p>جاري العودة للتطبيق...</p>'
      : '<h2 class="fail">✗ لم تتم العملية</h2><p>جاري العودة للتطبيق...</p>'
    }
  </div>
  <script>
    setTimeout(function() { window.location.href = "${deepLink}"; }, 1500);
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}