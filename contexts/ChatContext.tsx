import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
let Notifications: any = null;
try {
  Notifications = require("expo-notifications");
} catch (e) {
  console.warn("expo-notifications not available in Expo Go.");
}
import { supabase } from "@/src/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface ChatContextData {
  unreadCount: number;
  refreshUnread: () => Promise<void>;
  activeRoomId: string | null;
  setActiveRoomId: (id: string | null) => void;
}

const ChatContext = createContext<ChatContextData>({
  unreadCount: 0,
  refreshUnread: async () => {},
  activeRoomId: null,
  setActiveRoomId: () => {},
});

export function useChatUnread(): number {
  return useContext(ChatContext).unreadCount;
}

export function useChatContext(): ChatContextData {
  return useContext(ChatContext);
}

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  const channelRef = useRef<any>(null);

  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
  }, [activeRoomId]);

  const refreshUnread = useCallback(async () => {
    if (!user?.id) return;
    try {
      // Count messages addressed to us (not sent by us) that are unread
      let query = supabase
        .from("app_chat_messages")
        .select("id", { count: "exact", head: true })
        .eq("is_read", false)
        .neq("sender_user_id", user.id);

      if (activeRoomId) {
        query = query.neq("room_id", activeRoomId);
      }

      const { count, error } = await query;

      if (!error && count !== null) {
        setUnreadCount(count);
      }
    } catch (e) {
      console.warn("[ChatContext] refreshUnread error:", e);
    }
  }, [user?.id, activeRoomId]);

  const triggerLocalNotification = async (newMsg: any) => {
    try {
      if (!newMsg || !newMsg.room_id) return;

      // Fetch room details to resolve sender Contact NAME
      const { data: room } = await supabase
        .from("app_chat_rooms")
        .select(
          `company_id, applicant_user_id,
           company:app_companies!app_chat_rooms_company_id_fkey(name, display_name),
           applicant:app_profiles!app_chat_rooms_applicant_user_id_fkey(full_name)`
        )
        .eq("id", newMsg.room_id)
        .maybeSingle();

      if (!room) return;

      let senderName = "";
      if (newMsg.sender_user_id === room.applicant_user_id) {
        senderName = (room as any)?.applicant?.full_name || "مستخدم";
      } else {
        senderName =
          (room as any)?.company?.display_name ||
          (room as any)?.company?.name ||
          "شركة";
      }

      let bodyText = (newMsg.message_text || "").trim();
      if (!bodyText && Array.isArray(newMsg.attachments) && newMsg.attachments.length > 0) {
        const isImg = newMsg.attachments.some(
          (a: any) =>
            a.type?.startsWith("image/") ||
            a.name?.match(/\.(jpg|jpeg|png|gif|webp|mp4|mov)$/i)
        );
        bodyText = isImg ? "📷 صورة" : "📄 ملف مرفق";
      }
      if (!bodyText) {
        bodyText = "رسالة جديدة";
      }

      if (Notifications) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: senderName,
            body: bodyText,
            data: {
              type: "chat_message",
              room_id: newMsg.room_id,
            },
            sound: "default",
          },
          trigger: null,
        });
      }
    } catch (e) {
      console.warn("[ChatContext] triggerLocalNotification error:", e);
    }
  };

  useEffect(() => {
    refreshUnread();
  }, [activeRoomId, refreshUnread]);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setUnreadCount(0);
      return;
    }

    refreshUnread();

    // Subscribe to real-time inserts on chat_messages
    const channel = supabase
      .channel(`chat_unread_${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "app_chat_messages",
        },
        (payload) => {
          const newMsg = payload.new as any;
          if (newMsg && newMsg.sender_user_id !== user.id) {
            // Trigger device system notification if user is not active in this room
            if (activeRoomIdRef.current !== newMsg.room_id) {
              triggerLocalNotification(newMsg);
            }
          }
          refreshUnread();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "app_chat_messages",
        },
        () => {
          refreshUnread();
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [isAuthenticated, user?.id, refreshUnread]);

  return (
    <ChatContext.Provider value={{ unreadCount, refreshUnread, activeRoomId, setActiveRoomId }}>
      {children}
    </ChatContext.Provider>
  );
}
