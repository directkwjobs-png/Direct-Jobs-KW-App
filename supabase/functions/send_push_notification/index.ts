// @ts-ignore
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
// @ts-ignore
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req: any) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "METHOD_NOT_ALLOWED" }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) {
      return jsonResponse({ error: "UNAUTHORIZED" }, 401);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return jsonResponse({ error: "UNAUTHORIZED" }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceKey);

    const { data: profile, error: profileErr } = await adminClient
      .from("app_profiles")
      .select("id, is_admin, is_banned")
      .eq("id", userData.user.id)
      .maybeSingle();

    if (profileErr || !profile?.is_admin || profile.is_banned) {
      return jsonResponse({ error: "FORBIDDEN" }, 403);
    }

    const { title, description, target_nationality, target_country } = await req.json();

    if (!title || !description) {
      return jsonResponse({ error: "Missing title or description" }, 400);
    }

    const { data: notification, error: notifError } = await adminClient
      .from("app_notifications")
      .insert({
        title,
        description,
        target_nationality: target_nationality || null,
        target_country: target_country || null,
      })
      .select()
      .single();

    if (notifError) throw notifError;

    let usersQuery = adminClient.from("app_profiles").select("id");

    if (target_nationality) {
      usersQuery = usersQuery.eq("nationality", target_nationality);
    }
    if (target_country) {
      usersQuery = usersQuery.eq("country_of_residency", target_country);
    }

    const { data: users, error: usersError } = await usersQuery;
    if (usersError) throw usersError;

    const userIds = users?.map((u: any) => u.id) || [];

    if (userIds.length === 0) {
      return jsonResponse({
        success: false,
        message: "No matching users found",
        usersTargeted: 0,
        tokensTargeted: 0,
        notificationId: notification.id,
      });
    }

    const userNotifInserts = userIds.map((uid) => ({
      notification_id: notification.id,
      user_id: uid,
      is_read: false,
    }));

    const { error: insertUserNotifErr } = await adminClient
      .from("user_notifications")
      .insert(userNotifInserts);

    if (insertUserNotifErr) throw insertUserNotifErr;

    const { data: pushTokens, error: tokensError } = await adminClient
      .from("push_tokens")
      .select("expo_push_token")
      .in("user_id", userIds);

    if (tokensError) throw tokensError;

    const tokens = pushTokens?.map((t) => t.expo_push_token) || [];
    const expoTokens = tokens.filter(
      (token: any) => typeof token === "string" && (token.startsWith("ExponentPushToken") || token.startsWith("ExpoPushToken"))
    );

    const chunkSize = 100;
    for (let i = 0; i < expoTokens.length; i += chunkSize) {
      const chunk = expoTokens.slice(i, i + chunkSize);

      const messages = chunk.map((token: string) => ({
        to: token,
        sound: "default",
        title,
        body: description,
        badge: 1,
        data: { notification_id: notification.id },
        priority: "high",
        channelId: "default",
      }));

      const expoResponse = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(messages),
      });

      const expoResult = await expoResponse.json();
      console.log("Expo Push Response:", expoResult);
      
      // If there are errors in the tickets, log them
      if (expoResult?.data) {
        expoResult.data.forEach((ticket: any, idx: number) => {
          if (ticket.status === "error") {
            console.error(`Error sending to token ${messages[idx].to}:`, ticket.message, ticket.details);
          }
        });
      }
    }

    return jsonResponse({
      success: true,
      message: "Notifications dispatched",
      notificationId: notification.id,
      usersTargeted: userIds.length,
      tokensTargeted: expoTokens.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return jsonResponse({ error: message }, 500);
  }
});
