import { supabase } from "@/src/lib/supabase";

type SendChatPushParams = {
  roomId: string;
  senderUserId: string;
  messageText?: string | null;
  attachments?: any[];
};

/**
 * Sends a native Expo push notification to the recipient of a chat message.
 * Displays the Contact NAME as the notification title and the message text as the body.
 * Does NOT pollute the in-app user_notifications table.
 */
export async function sendChatPushNotification({
  roomId,
  senderUserId,
  messageText,
  attachments = [],
}: SendChatPushParams): Promise<void> {
  try {
    if (!roomId || !senderUserId) return;

    // 1. Fetch room details including company and applicant
    const { data: room, error: roomError } = await supabase
      .from("app_chat_rooms")
      .select(
        `company_id, applicant_user_id,
         company:app_companies!app_chat_rooms_company_id_fkey(id, name, display_name, owner_user_id),
         applicant:app_profiles!app_chat_rooms_applicant_user_id_fkey(id, full_name)`
      )
      .eq("id", roomId)
      .maybeSingle();

    if (roomError || !room) {
      console.warn("[sendChatPushNotification] Could not load room details", roomError);
      return;
    }

    const isApplicantSender = senderUserId === room.applicant_user_id;

    // 2. Determine Contact NAME (Sender's name) and Recipient User IDs
    let senderName = "";
    let recipientUserIds: string[] = [];

    if (isApplicantSender) {
      // Sender is Applicant -> Contact NAME is Applicant's Full Name
      senderName = (room as any)?.applicant?.full_name || "مستخدم";

      // Recipient is Company (owner + company members)
      const companyOwnerId = (room as any)?.company?.owner_user_id;
      if (companyOwnerId && companyOwnerId !== senderUserId) {
        recipientUserIds.push(companyOwnerId);
      }

      // Fetch company members if any
      if (room.company_id) {
        const { data: members } = await supabase
          .from("app_company_members")
          .select("user_id")
          .eq("company_id", room.company_id);

        if (members) {
          members.forEach((m: any) => {
            if (m.user_id && m.user_id !== senderUserId && !recipientUserIds.includes(m.user_id)) {
              recipientUserIds.push(m.user_id);
            }
          });
        }
      }
    } else {
      // Sender is Company -> Contact NAME is Company Display Name / Name
      senderName =
        (room as any)?.company?.display_name ||
        (room as any)?.company?.name ||
        "شركة";

      // Recipient is Applicant
      if (room.applicant_user_id && room.applicant_user_id !== senderUserId) {
        recipientUserIds.push(room.applicant_user_id);
      }
    }

    if (recipientUserIds.length === 0) return;

    // 3. Format message preview text
    let bodyText = (messageText || "").trim();
    if (!bodyText && attachments.length > 0) {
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

    // 4. Fetch push tokens for recipient user IDs
    const { data: tokenRows, error: tokenError } = await supabase
      .from("push_tokens")
      .select("expo_push_token")
      .in("user_id", recipientUserIds);

    if (tokenError || !tokenRows || tokenRows.length === 0) return;

    const expoTokens = tokenRows
      .map((r: any) => r.expo_push_token)
      .filter(
        (t: any) =>
          typeof t === "string" &&
          (t.startsWith("ExponentPushToken") || t.startsWith("ExpoPushToken"))
      );

    if (expoTokens.length === 0) return;

    // 5. Send Push Notification via Expo API
    const pushPayloads = expoTokens.map((token: string) => ({
      to: token,
      sound: "default",
      title: senderName,
      body: bodyText,
      data: {
        type: "chat_message",
        room_id: roomId,
      },
      priority: "high",
      channelId: "default",
    }));

    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(pushPayloads),
    });
  } catch (err) {
    console.warn("[sendChatPushNotification] Error sending chat push notification:", err);
  }
}
