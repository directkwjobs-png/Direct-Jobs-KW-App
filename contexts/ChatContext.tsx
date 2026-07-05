// contexts/ChatContext.tsx
// Provides real-time chat unread count and room/message utilities across the app.

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/src/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface ChatContextData {
  unreadCount: number;
  refreshUnread: () => Promise<void>;
}

const ChatContext = createContext<ChatContextData>({
  unreadCount: 0,
  refreshUnread: async () => {},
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
  const channelRef = useRef<any>(null);

  const refreshUnread = useCallback(async () => {
    if (!user?.id) return;
    try {
      // Count messages addressed to us (not sent by us) that are unread
      const { count, error } = await supabase
        .from("app_chat_messages")
        .select("id", { count: "exact", head: true })
        .eq("is_read", false)
        .neq("sender_user_id", user.id);

      if (!error && count !== null) {
        setUnreadCount(count);
      }
    } catch (e) {
      console.warn("[ChatContext] refreshUnread error:", e);
    }
  }, [user?.id]);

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
          // We can't filter by room here easily (would need user's rooms),
          // so we refresh whenever any message arrives and check count server-side
        },
        () => {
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
    <ChatContext.Provider value={{ unreadCount, refreshUnread }}>
      {children}
    </ChatContext.Provider>
  );
}
