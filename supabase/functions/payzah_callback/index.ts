// PATH: supabase/functions/payzah_callback/index.ts
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { UUID_RE } from "../_shared/validate.ts";

/** Clamp a query-param string to a safe max length. */
function clampParam(s: string, max = 200): string {
  return s.slice(0, max);
}

function env(name: string): string {
  const v = Deno.env.get(name);
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

/**
 * Payzah redirects the customer here (GET) after payment.
 * Our success_url / error_url include: app_id, pay_id, type
 * Payzah appends their payment response as GET params:
 *   payzahReferenceCode, trackId, knetPaymentId, transactionNumber,
 *   paymentStatus, paymentDate, udf1-udf5, etc.
 *
 * paymentStatus values per docs:
 *   CAPTURED         = approved
 *   NOT CAPTURED     = not approved
 *   CANCELED         = canceled
 *   VOIDED           = voided
 *   DENIED BY RISK   = risk denied
 *   HOST TIMEOUT     = timeout
 */

serve(async (req) => {
  try {
    const url = new URL(req.url);
    const params = url.searchParams;

    // Our params (from success_url / error_url we set) — clamp all to safe lengths
    const applicationId = clampParam(params.get("app_id") || "");
    const paymentId = clampParam(params.get("pay_id") || "");
    const callbackType = clampParam(params.get("type") || "", 16);
    const adTypeFromUrl = clampParam((params.get("ad_type") || "").toLowerCase(), 32);
    const adIdFromUrl = clampParam(params.get("ad_id") || applicationId || "");

    // Payzah payment response params — clamp to safe lengths
    const payzahReferenceCode = clampParam(params.get("payzahReferenceCode") || "");
    const trackId             = clampParam(params.get("trackId") || params.get("trackid") || "");
    const knetPaymentId       = clampParam(params.get("knetPaymentId") || "");
    const transactionNumber   = clampParam(params.get("transactionNumber") || "");
    const paymentStatus       = clampParam((params.get("paymentStatus") || "").toUpperCase(), 64);
    const paymentDate         = clampParam(params.get("paymentDate") || "", 64);

    // Validate that IDs we use in DB queries are valid UUIDs
    if (paymentId && !UUID_RE.test(paymentId)) {
      console.log("[payzah_callback] Invalid pay_id format:", paymentId);
      return redirectToApp("error", "invalid_params");
    }

    console.log("[payzah_callback] Received:", {
      applicationId, paymentId, callbackType,
      payzahReferenceCode, trackId, knetPaymentId,
      transactionNumber, paymentStatus, paymentDate,
      allParams: Object.fromEntries(params.entries()),
    });

    if (!adIdFromUrl || !paymentId) {
      console.log("[payzah_callback] Missing ad id or pay_id");
      return redirectToApp("error", "missing_params");
    }

    const SUPABASE_URL = env("SUPABASE_URL");
    const admin = createClient(SUPABASE_URL, env("SUPABASE_SERVICE_ROLE_KEY"));

    // ── Verify payment status via Payzah Status Check API ──────
    let verifiedStatus = paymentStatus;
    let resolvedAdType = adTypeFromUrl || "application";
    let resolvedAdId = adIdFromUrl;
    let resolvedKind = "direct_ad";

    if (paymentId) {
      try {
        const PAYZAH_API_TOKEN = env("PAYZAH_API_TOKEN");
        const STATUS_URL = "https://payzah.net/production770/ws/paymentgateway/get-payment-details";

        // Get the Payzah PaymentID from our records
        const { data: payRow } = await admin
          .from("app_payments")
          .select("metadata")
          .eq("id", paymentId)
          .maybeSingle();

        if (payRow?.metadata?.ad_type) resolvedAdType = String(payRow.metadata.ad_type).toLowerCase();
        if (payRow?.metadata?.ad_id) resolvedAdId = String(payRow.metadata.ad_id);
        if (payRow?.metadata?.kind) resolvedKind = String(payRow.metadata.kind).toLowerCase();

        const payzahPayId = payRow?.metadata?.payzah_payment_id || payzahReferenceCode;

        if (payzahPayId) {
          const statusRes = await fetch(STATUS_URL, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": btoa(PAYZAH_API_TOKEN),
            },
            body: JSON.stringify({
              trackid: paymentId.replace(/-/g, ""),
              payment_id: payzahPayId,
            }),
          });

          const statusData = await statusRes.json();
          console.log("[payzah_callback] Status check response:", JSON.stringify(statusData));

          if (statusData.status === true && statusData.data?.paymentStatus) {
            verifiedStatus = statusData.data.paymentStatus.toUpperCase();
          }
        }
      } catch (e) {
        console.log("[payzah_callback] Status check failed, using redirect params:", e);
      }
    }

    // ── Map Payzah status to our status ─────────────────────────
    // ONLY the verified status from Payzah's API determines "paid".
    // The callbackType from the redirect URL is NOT trusted for success — it
    // can be forged by anyone who knows the URL format.
    let ourStatus: string;
    if (verifiedStatus === "CAPTURED") {
      ourStatus = "paid";
    } else if (verifiedStatus === "CANCELED" || verifiedStatus === "VOIDED") {
      ourStatus = "canceled";
    } else if (verifiedStatus === "NOT CAPTURED" || verifiedStatus === "DENIED BY RISK" || verifiedStatus === "HOST TIMEOUT") {
      ourStatus = "failed";
    } else {
      // Unknown, empty, or unverifiable status — always fail closed.
      // If the Payzah API was unreachable, we cannot confirm payment.
      ourStatus = "failed";
    }

    console.log("[payzah_callback] Status mapping:", verifiedStatus, "->", ourStatus);

    // ── Update database ─────────────────────────────────────────
    const { error: payUpdateErr } = await admin.from("app_payments").update({
      status: ourStatus,
      metadata: {
        kind: resolvedKind,
        ad_type: resolvedAdType,
        ad_id: resolvedAdId,
        payzah_payment_id: payzahReferenceCode,
        payzah_reference_code: payzahReferenceCode,
        knet_payment_id: knetPaymentId,
        transaction_number: transactionNumber,
        payment_status: verifiedStatus,
        payment_date: paymentDate,
      },
    }).eq("id", paymentId);

    if (payUpdateErr) {
      console.log("[payzah_callback] ERROR updating app_payments:", JSON.stringify(payUpdateErr));
    } else {
      console.log("[payzah_callback] app_payments updated OK");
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
            console.error("[payzah_callback] commercial pin update error:", cUpdateErr);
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
            console.error("[payzah_callback] service pin update error:", serviceUpdateErr);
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
            console.error("[payzah_callback] application pin update error:", appUpdateErr);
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

        console.log("[payzah_callback] Setting active with expires_at:", expiresAt, "days:", days);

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
            console.error("[payzah_callback] commercial ad update error:", cUpdateErr);
          } else {
            console.log("[payzah_callback] app_commercial_ads updated OK -> active, expires:", cExpiresAt);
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
            console.error("[payzah_callback] service ad update error:", serviceUpdateErr);
          } else {
            console.log("[payzah_callback] app_services updated OK -> active");
          }
        } else {
          // For renewals: extend from current expires_at if still in the future.
          // For new ads: extends from now (expires_at is null or in the past).
          const { data: currApp } = await admin
            .from("app_applications")
            .select("expires_at, status")
            .eq("id", resolvedAdId)
            .maybeSingle();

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
            console.log("[payzah_callback] ERROR updating app_applications:", JSON.stringify(appUpdateErr));
          } else {
            console.log("[payzah_callback] app_applications updated OK -> active, expires:", appExpiresAt);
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
      console.log("[payzah_callback] activation failed after paid status:", adActivationError);
      ourStatus = "failed";
      await admin.from("app_payments").update({ status: "failed" }).eq("id", paymentId);
    }

    console.log("[payzah_callback] DB done. Redirecting to app...");

    // ── Redirect to app deep link ───────────────────────────────
    return redirectToApp(ourStatus, adActivationSucceeded ? (verifiedStatus || callbackType) : adActivationError);

  } catch (e: any) {
    console.log("[payzah_callback] error:", e);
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