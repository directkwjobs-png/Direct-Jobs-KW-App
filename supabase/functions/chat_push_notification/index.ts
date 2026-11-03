// @ts-ignore
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
// @ts-ignore
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req: any) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const payload = await req.json();
    console.log("Webhook payload:", payload);

    // Only process INSERTS
    if (payload.type !== "INSERT" || !payload.record) {
      return new Response("Not an insert event", { status: 200, headers: corsHeaders });
    }

    const { room_id, sender_user_id, message_text, attachments } = payload.record;

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const adminClient = createClient(supabaseUrl, serviceKey);

    // 1. Fetch room details
    const { data: room, error: roomError } = await adminClient
      .from("app_chat_rooms")
      .select(`
        company_id, applicant_user_id,
        company:app_companies!app_chat_rooms_company_id_fkey(id, name, display_name, owner_user_id),
        applicant:app_profiles!app_chat_rooms_applicant_user_id_fkey(id, full_name)
      `)
      .eq("id", room_id)
      .maybeSingle();

    if (roomError || !room) {
      console.warn("Could not load room details", roomError);
      return new Response("Room not found", { status: 200, headers: corsHeaders });
    }

    const isApplicantSender = sender_user_id === room.applicant_user_id;

    // 2. Determine Contact NAME (Sender's name) and Recipient User IDs
    let senderName = "";
    let recipientUserIds: string[] = [];

    if (isApplicantSender) {
      // Sender is Applicant
      senderName = (room as any)?.applicant?.full_name || "مستخدم";

      const companyOwnerId = (room as any)?.company?.owner_user_id;
      if (companyOwnerId && companyOwnerId !== sender_user_id) {
        recipientUserIds.push(companyOwnerId);
      }

      if (room.company_id) {
        const { data: members } = await adminClient
          .from("app_company_members")
          .select("user_id")
          .eq("company_id", room.company_id);

        if (members) {
          members.forEach((m: any) => {
            if (m.user_id && m.user_id !== sender_user_id && !recipientUserIds.includes(m.user_id)) {
              recipientUserIds.push(m.user_id);
            }
          });
        }
      }
    } else {
      // Sender is Company
      senderName =
        (room as any)?.company?.display_name ||
        (room as any)?.company?.name ||
        "شركة";

      if (room.applicant_user_id && room.applicant_user_id !== sender_user_id) {
        recipientUserIds.push(room.applicant_user_id);
      }
    }

    if (recipientUserIds.length === 0) {
      return new Response("No recipients", { status: 200, headers: corsHeaders });
    }

    // 3. Format message preview text
    let bodyText = (message_text || "").trim();
    if (!bodyText && attachments && attachments.length > 0) {
      const isImg = attachments.some(
        (a: any) =>
          a.type?.startsWith("image/") ||
          a.type?.startsWith("video/") ||
          a.name?.match(/\.(jpg|jpeg|png|gif|webp|mp4|mov)$/i)
      );
      bodyText = isImg ? "📷 صورة" : "📄 ملف مرفق";
    }
    if (!bodyText) {
      bodyText = "رسالة جديدة";
    }

    // 4. Calculate total unread count for badge
    const primaryRecipient = recipientUserIds[0];
    
    const { count: unreadSysNotifs } = await adminClient
      .from("user_notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", primaryRecipient)
      .eq("is_read", false);
      
    // A simplified badge count: unread system + 1 (this new message)
    const badgeCount = (unreadSysNotifs || 0) + 1;

    // 5. Fetch push tokens
    const { data: tokenRows, error: tokenError } = await adminClient
      .from("push_tokens")
      .select("expo_push_token")
      .in("user_id", recipientUserIds);

    if (tokenError || !tokenRows || tokenRows.length === 0) {
      return new Response("No push tokens", { status: 200, headers: corsHeaders });
    }

    const expoTokens = tokenRows
      .map((r: any) => r.expo_push_token)
      .filter(
        (t: any) =>
          typeof t === "string" &&
          (t.startsWith("ExponentPushToken") || t.startsWith("ExpoPushToken"))
      );

    if (expoTokens.length === 0) {
      return new Response("No valid Expo push tokens", { status: 200, headers: corsHeaders });
    }

    // 6. Send Push Notification via Expo API
    const pushPayloads = expoTokens.map((token: string) => ({
      to: token,
      sound: "default",
      title: senderName,
      body: bodyText,
      badge: badgeCount, // CRITICAL FOR iOS BACKGROUND!
      data: {
        type: "chat_message",
        room_id: room_id,
      },
      priority: "high", // EXPO BACKGROUND
      channelId: "default",
    }));

    const expoRes = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(pushPayloads),
    });
    
    const expoResult = await expoRes.json();
    console.log("Expo Push Response:", expoResult);

    // Dead-letter logging
    if (expoResult?.data) {
      expoResult.data.forEach((ticket: any, idx: number) => {
        if (ticket.status === "error") {
          console.error(`Error sending to token ${pushPayloads[idx].to}:`, ticket.message, ticket.details);
        }
      });
    }

    return new Response(JSON.stringify({ success: true, tickets: expoResult }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Error processing chat push:", err);
    return new Response("Internal Server Error", { status: 500, headers: corsHeaders });
  }
});
