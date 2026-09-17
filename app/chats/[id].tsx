// app/chats/[id].tsx
// Real-time chat messaging screen — UI matches Figma design

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useMemo,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
  Alert,
  ActionSheetIOS,
  Linking,
  Animated,
  Modal,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";

import { supabase } from "@/src/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useChatContext } from "@/contexts/ChatContext";
import { useI18n } from "@/i18n/I18nProvider";
import { sendChatPushNotification } from "@/src/lib/chatNotifications";

const ORANGE = "#f57c00";
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const CHAT_BUCKET = "chat-attachments";

// ─── Types ───────────────────────────────────────────────────────────────────

type AttachmentMeta = {
  url: string;
  name: string;
  type: string;
  size: number;
};

type ChatMessage = {
  id: string;
  room_id: string;
  sender_user_id: string;
  message_text: string | null;
  attachments: AttachmentMeta[];
  created_at: string;
  is_read: boolean;
  // UI-only
  isMine?: boolean;
  sending?: boolean;
  failed?: boolean;
};

// Extended room info — includes company_id and role flag for the profile button
type RoomInfo = {
  company_id: string;
  company_name: string;
  applicant_name: string;
  other_name: string;
  is_applicant: boolean; // true = current user is the job-seeker side
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatTime(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDaySeparator(dateStr: string, isRTL: boolean, t: any): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.floor(
    (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays === 0) return t("chat.today");
  if (diffDays === 1) return t("chat.yesterday");
  return date.toLocaleDateString(isRTL ? "ar-KW" : "en-KW", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function sameDay(a: string, b: string) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

function isImageType(type: string, name?: string) {
  const t = type ? type.toLowerCase() : "";
  const n = name ? name.toLowerCase() : "";
  return (
    t.startsWith("image/") ||
    t.startsWith("video/") ||
    n.endsWith(".jpg") ||
    n.endsWith(".jpeg") ||
    n.endsWith(".png") ||
    n.endsWith(".gif") ||
    n.endsWith(".webp") ||
    n.endsWith(".mp4") ||
    n.endsWith(".mov")
  );
}

// ─── Avatar bubble helper ──────────────────────────────────────────────────

function AvatarCircle({ initial, size = 30 }: { initial: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: ORANGE,
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <Text
        style={{
          color: "#fff",
          fontSize: size * 0.45,
          fontFamily: "Cairo-Bold",
          lineHeight: size * 0.56,
        }}
      >
        {initial}
      </Text>
    </View>
  );
}

// ─── Message Bubble ───────────────────────────────────────────────────────────
// Figma design: orange bubbles (sent/mine) on LEFT in RTL, white bubbles (received)
// on RIGHT in RTL. Small avatar circle sits beside each bubble on the "outer" edge.

const MessageBubble = React.memo(function MessageBubble({
  msg,
  isRTL,
  t,
  otherInitial,
  myInitial,
  onImagePress,
}: {
  msg: ChatMessage;
  isRTL: boolean;
  t: any;
  otherInitial: string;
  myInitial: string;
  onImagePress: (url: string) => void;
}) {
  const isMine = !!msg.isMine;
  const bg        = isMine ? ORANGE : "#FFFFFF";
  const textColor = isMine ? "#fff" : "#111";

  // Outer row alignment:
  //   mine   + RTL  → flex-start (LEFT side of screen)
  //   mine   + LTR  → flex-end   (RIGHT side of screen)
  //   theirs + RTL  → flex-end   (RIGHT side of screen)
  //   theirs + LTR  → flex-start (LEFT side of screen)
  const outerJustify: "flex-start" | "flex-end" = isMine
    ? isRTL ? "flex-start" : "flex-end"
    : isRTL ? "flex-end"   : "flex-start";

  // Avatar sits on the "outer" side of the bubble:
  //   mine   + RTL  → avatar LEFT  of bubble  → avatarFirst = true
  //   mine   + LTR  → avatar RIGHT of bubble  → avatarFirst = false
  //   theirs + RTL  → avatar RIGHT of bubble  → avatarFirst = false
  //   theirs + LTR  → avatar LEFT  of bubble  → avatarFirst = true
  const avatarFirst = isMine === isRTL;
  const initial     = isMine ? myInitial : otherInitial;

  return (
    <View style={[styles.bubbleRow, { justifyContent: outerJustify }]}>
      {/* Avatar + Bubble in a row, avatar on outer edge */}
      <View style={styles.bubbleWithAvatar}>
        {avatarFirst && <AvatarCircle initial={initial} />}

        <View
          style={[
            styles.bubble,
            {
              backgroundColor: bg,
              borderBottomRightRadius: isMine && !isRTL ? 4 : 16,
              borderBottomLeftRadius:  isMine && isRTL  ? 4 : (!isMine && !isRTL ? 4 : 16),
              opacity: msg.sending ? 0.7 : 1,
              // White bubbles get a light shadow/border
              borderWidth:       isMine ? 0 : 1,
              borderColor:       isMine ? "transparent" : "#F0F0F0",
              shadowColor:       isMine ? ORANGE : "#000",
              shadowOffset:      { width: 0, height: 1 },
              shadowOpacity:     isMine ? 0.12 : 0.05,
              shadowRadius:      3,
              elevation:         isMine ? 2 : 1,
            },
          ]}
        >
          {/* Attachments */}
          {msg.attachments &&
            msg.attachments.length > 0 &&
            msg.attachments.map((att, idx) => (
              <TouchableOpacity
                key={idx}
                onPress={() => {
                  if (isImageType(att.type, att.name)) {
                    onImagePress(att.url);
                  } else {
                    Linking.openURL(att.url).catch(() => {});
                  }
                }}
                style={styles.attachmentChip}
                activeOpacity={0.85}
              >
                {isImageType(att.type, att.name) ? (
                  <Image
                    source={{ uri: att.url }}
                    style={styles.attachmentImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.attachmentDocRow}>
                    <Feather
                      name="file"
                      size={18}
                      color={isMine ? "#fff" : ORANGE}
                    />
                    <Text
                      style={[
                        styles.attachmentDocName,
                        { color: isMine ? "#fff" : "#444" },
                      ]}
                      numberOfLines={1}
                    >
                      {att.name}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}

          {/* Message text */}
          {!!msg.message_text && (
            <Text
              style={[
                styles.bubbleText,
                {
                  color: textColor,
                  textAlign: isRTL ? "right" : "left",
                },
              ]}
            >
              {msg.message_text}
            </Text>
          )}

          {/* Time + read tick */}
          <View
            style={[
              styles.bubbleMeta,
              { justifyContent: isRTL ? "flex-start" : "flex-end" },
            ]}
          >
            <Text
              style={[
                styles.bubbleTime,
                { color: isMine ? "rgba(255,255,255,0.75)" : "#AAAAAA" },
              ]}
            >
              {msg.sending ? t("chat.uploading") : formatTime(msg.created_at)}
            </Text>
            {isMine && !msg.sending && (
              <View style={{ flexDirection: "row", alignItems: "center", marginLeft: 4 }}>
                {msg.is_read ? (
                  <View style={{ flexDirection: "row", width: 15, alignItems: "center" }}>
                    <Feather name="check" size={13} color="rgba(255,255,255,0.9)" />
                    <Feather name="check" size={13} color="rgba(255,255,255,0.9)" style={{ marginLeft: -6 }} />
                  </View>
                ) : (
                  <Feather name="check" size={13} color="rgba(255,255,255,0.5)" />
                )}
              </View>
            )}
          </View>
        </View>

        {!avatarFirst && <AvatarCircle initial={initial} />}
      </View>
    </View>
  );
});

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ChatRoomScreen() {
  const router   = useRouter();
  const insets   = useSafeAreaInsets();
  const { user } = useAuth();
  const { refreshUnread, setActiveRoomId } = useChatContext();
  const { t, dir } = useI18n();
  const isRTL = dir === "rtl";

  const params = useLocalSearchParams<{ id?: string }>();
  const roomId = typeof params.id === "string" ? params.id : "";

  const [messages,  setMessages]  = useState<ChatMessage[]>([]);

  // Set active room id in ChatContext to immediately ignore its messages in the global unread badge
  useEffect(() => {
    if (roomId) {
      setActiveRoomId(roomId);
    }
    return () => {
      setActiveRoomId(null);
    };
  }, [roomId, setActiveRoomId]);
  const [loading,   setLoading]   = useState(true);
  const [roomInfo,  setRoomInfo]  = useState<RoomInfo | null>(null);
  const [text,      setText]      = useState("");
  const [uploading, setUploading] = useState(false);

  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const listRef    = useRef<FlatList>(null);
  const channelRef = useRef<any>(null);

  // ── Derived initials for avatar circles ────────────────────────────────

  const myInitial = useMemo(() => {
    if (!roomInfo) return "أ";
    return roomInfo.is_applicant
      ? (roomInfo.applicant_name || "أ").charAt(0)
      : (roomInfo.company_name  || "ش").charAt(0);
  }, [roomInfo]);

  const otherInitial = useMemo(
    () => (roomInfo?.other_name || "؟").charAt(0),
    [roomInfo]
  );

  // ── Fetch room info ───────────────────────────────────────────────────────

  const fetchRoomInfo = useCallback(async () => {
    if (!roomId || !user?.id) return;
    try {
      const { data, error } = await supabase
        .from("app_chat_rooms")
        .select(
          `company_id, applicant_user_id,
           company:app_companies!app_chat_rooms_company_id_fkey(name, display_name),
           applicant:app_profiles!app_chat_rooms_applicant_user_id_fkey(full_name)`
        )
        .eq("id", roomId)
        .single();

      if (error) throw error;

      const companyName   = (data as any)?.company?.display_name  || (data as any)?.company?.name || t("chat.fallbackCompany");
      const applicantName = (data as any)?.applicant?.full_name   || t("chat.fallbackUser");
      const isApplicant   = user.id === (data as any).applicant_user_id;
      const other_name    = isApplicant ? companyName : applicantName;

      setRoomInfo({
        company_id:     (data as any).company_id,
        company_name:   companyName,
        applicant_name: applicantName,
        other_name,
        is_applicant:   isApplicant,
      });
    } catch (e) {
      console.warn("[ChatRoom] fetchRoomInfo error:", e);
    }
  }, [roomId, user?.id, t]);

  // ── Fetch messages ────────────────────────────────────────────────────────

  const fetchMessages = useCallback(async () => {
    if (!roomId || !user?.id) return;
    try {
      const { data, error } = await supabase
        .from("app_chat_messages")
        .select("*")
        .eq("room_id", roomId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      const msgs: ChatMessage[] = (data || []).map((m: any) => ({
        ...m,
        attachments: Array.isArray(m.attachments) ? m.attachments : [],
        isMine: m.sender_user_id === user.id,
      }));

      setMessages(msgs);
    } catch (e) {
      console.warn("[ChatRoom] fetchMessages error:", e);
    } finally {
      setLoading(false);
    }
  }, [roomId, user?.id]);

  const markAsRead = useCallback(async () => {
    if (!roomId || !user?.id) return;
    const { error } = await supabase
      .from("app_chat_messages")
      .update({ is_read: true })
      .eq("room_id", roomId)
      .neq("sender_user_id", user.id)
      .eq("is_read", false);
    if (error) {
      console.error("[ChatRoom] markAsRead error:", error);
    }
    refreshUnread();
  }, [roomId, user?.id, refreshUnread]);

  useEffect(() => {
    fetchRoomInfo();
    fetchMessages();
  }, [fetchRoomInfo, fetchMessages]);

  useEffect(() => {
    if (!loading) markAsRead();
  }, [loading, markAsRead]);

  // ── Real-time subscription ────────────────────────────────────────────────

  useEffect(() => {
    if (!roomId || !user?.id) return;

    const channelId = `chat_room_${roomId}_${Math.random().toString(36).substring(7)}`;
    const channel = supabase
      .channel(channelId)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "app_chat_messages",
        },
        async (payload) => {
          const newMsg = payload.new as any;
          if (newMsg.room_id !== roomId) return;

          const chatMsg: ChatMessage = {
            ...newMsg,
            attachments: Array.isArray(newMsg.attachments) ? newMsg.attachments : [],
            isMine: newMsg.sender_user_id === user.id,
          };

          setMessages((prev) => {
            // Avoid duplicate
            if (prev.find((m) => m.id === chatMsg.id)) return prev;
            return [...prev, chatMsg];
          });

          // Mark as read if it's not ours
          if (newMsg.sender_user_id !== user.id) {
            await supabase
              .from("app_chat_messages")
              .update({ is_read: true })
              .eq("id", newMsg.id);
            refreshUnread();
          }

          // Scroll to bottom
          setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "app_chat_messages",
        },
        (payload) => {
          const updated = payload.new as any;
          if (updated.room_id !== roomId) return;

          setMessages((prev) =>
            prev.map((m) =>
              m.id === updated.id
                ? { ...m, is_read: updated.is_read }
                : m
            )
          );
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
  }, [roomId, user?.id, refreshUnread]);

  // Scroll to bottom when messages first load
  useEffect(() => {
    if (messages.length > 0 && !loading) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 200);
    }
  }, [loading]);

  // ── Send message ──────────────────────────────────────────────────────────

  const sendMessage = useCallback(
    async (msgText: string, attachments: AttachmentMeta[] = []) => {
      if (!roomId || !user?.id) return;
      if (!msgText.trim() && attachments.length === 0) return;

      const tempId = `temp_${Date.now()}`;
      const optimistic: ChatMessage = {
        id: tempId,
        room_id: roomId,
        sender_user_id: user.id,
        message_text: msgText.trim() || null,
        attachments,
        created_at: new Date().toISOString(),
        is_read: false,
        isMine: true,
        sending: true,
      };

      setMessages((prev) => [...prev, optimistic]);
      setText("");
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);

      try {
        const { error } = await supabase.from("app_chat_messages").insert({
          room_id: roomId,
          sender_user_id: user.id,
          message_text: msgText.trim() || null,
          attachments: attachments.length > 0 ? attachments : [],
        });

        if (error) throw error;

        // Remove optimistic message (real one arrives via subscription)
        setMessages((prev) => prev.filter((m) => m.id !== tempId));

        // Dispatch device push notification to recipient with Contact NAME and message text
        sendChatPushNotification({
          roomId,
          senderUserId: user.id,
          messageText: msgText.trim() || null,
          attachments,
        }).catch((err) =>
          console.warn("[ChatRoom] Failed to send chat push notification:", err)
        );
      } catch (e) {
        console.warn("[ChatRoom] sendMessage error:", e);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId ? { ...m, sending: false, failed: true } : m
          )
        );
      }
    },
    [roomId, user?.id]
  );

  // ── Attachment picker ─────────────────────────────────────────────────────

  const uploadToStorage = useCallback(
    async (uri: string, name: string, type: string, fileSize?: number): Promise<string | null> => {
      try {
        if (fileSize && fileSize > MAX_FILE_SIZE_BYTES) {
          Alert.alert("", t("chat.attachmentTooLarge"));
          return null;
        }

        // Fetch the local file as an ArrayBuffer — most reliable in Expo React Native
        const response = await fetch(uri);
        const arrayBuffer = await response.arrayBuffer();

        if (arrayBuffer.byteLength === 0) {
          Alert.alert("Upload Error", `File read returned 0 bytes. URI: ${uri.substring(0, 80)}`);
          return null;
        }

        const safeType = type || "application/octet-stream";
        const path = `${user?.id}/${Date.now()}_${name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from(CHAT_BUCKET)
          .upload(path, arrayBuffer, {
            contentType: safeType,
            upsert: false,
          });

        if (uploadError) {
          Alert.alert("Upload Error", uploadError.message);
          throw uploadError;
        }

        const { data: signed } = await supabase.storage
          .from(CHAT_BUCKET)
          .createSignedUrl(path, 60 * 60 * 24 * 365); // 1-year signed URL

        if (!signed?.signedUrl) {
          Alert.alert("URL Error", "Could not generate a signed URL for the uploaded file.");
          return null;
        }

        return signed.signedUrl;
      } catch (e: any) {
        Alert.alert("Upload Exception", e?.message || String(e));
        console.warn("[ChatRoom] uploadToStorage error:", e);
        return null;
      }
    },
    [user?.id, t]
  );

  const pickAndSendImage = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      quality: 0.85,
      allowsMultipleSelection: false,
    });

    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    const name  = asset.fileName || `media_${Date.now()}.jpg`;
    const type  = asset.mimeType || "image/jpeg";

    setUploading(true);
    try {
      const url = await uploadToStorage(asset.uri, name, type, asset.fileSize || 0);
      if (!url) return;
      await sendMessage("", [{ url, name, type, size: asset.fileSize || 0 }]);
    } finally {
      setUploading(false);
    }
  }, [uploadToStorage, sendMessage]);

  const pickAndSendDocument = useCallback(async () => {
    const result = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    const name  = asset.name || `doc_${Date.now()}`;
    const type  = asset.mimeType || "application/octet-stream";

    if (asset.size && asset.size > MAX_FILE_SIZE_BYTES) {
      Alert.alert("", t("chat.attachmentTooLarge"));
      return;
    }

    setUploading(true);
    try {
      const url = await uploadToStorage(asset.uri, name, type, asset.size || 0);
      if (!url) return;
      await sendMessage("", [{ url, name, type, size: asset.size || 0 }]);
    } finally {
      setUploading(false);
    }
  }, [uploadToStorage, sendMessage, t]);

  const showAttachmentSheet = useCallback(() => {
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [
            t("chat.attachmentPickCancel"),
            t("chat.attachmentPickImage"),
            t("chat.attachmentPickDocument"),
          ],
          cancelButtonIndex: 0,
        },
        (idx) => {
          if (idx === 1) pickAndSendImage();
          if (idx === 2) pickAndSendDocument();
        }
      );
    } else {
      Alert.alert(t("chat.attachment"), "", [
        { text: t("chat.attachmentPickCancel"),   style: "cancel" },
        { text: t("chat.attachmentPickImage"),    onPress: pickAndSendImage },
        { text: t("chat.attachmentPickDocument"), onPress: pickAndSendDocument },
      ]);
    }
  }, [t, pickAndSendImage, pickAndSendDocument]);

  // ── Day separator logic ─────────────────────────────────────────────────

  const messagesWithSeparators = useMemo(() => {
    const items: (ChatMessage | { _type: "day"; date: string })[] = [];
    messages.forEach((msg, idx) => {
      if (
        idx === 0 ||
        !sameDay(messages[idx - 1].created_at, msg.created_at)
      ) {
        items.push({ _type: "day", date: msg.created_at });
      }
      items.push(msg);
    });
    return items;
  }, [messages]);

  // ── Stable renderItem ──────────────────────────────────────────────────

  const renderItem = useCallback(
    ({ item }: any) => {
      if (item._type === "day") {
        return (
          <View style={styles.daySepWrap}>
            <Text style={styles.daySepText}>
              {formatDaySeparator(item.date, isRTL, t)}
            </Text>
          </View>
        );
      }
      return (
        <MessageBubble
          msg={item}
          isRTL={isRTL}
          t={t}
          otherInitial={otherInitial}
          myInitial={myInitial}
          onImagePress={setPreviewImage}
        />
      );
    },
    [isRTL, t, otherInitial, myInitial]
  );

  const keyExtractor = useCallback((item: any) => item.id || item.date, []);

  const listContentStyle = useMemo(
    () => ({
      paddingHorizontal: 12,
      paddingTop: 12,
      paddingBottom: insets.bottom + 80,
    }),
    [insets.bottom]
  );

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <View style={{ flex: 1 }}>
      <View style={[styles.container, { paddingTop: insets.top }]}>

        {/* ── Header: white bg, company info right, back+button left (Figma) ── */}
        <View style={styles.header}>
          <View style={styles.headerRow}>

            {/* LEFT group: back arrow + "Company Profile" button */}
            <View style={styles.headerLeft}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={styles.backBtn}
                activeOpacity={0.8}
              >
                <Feather
                  name="arrow-left"
                  size={20}
                  color="#333333"
                  style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
                />
              </TouchableOpacity>

              {/* "ملف الشركة" button — only for applicants viewing a company chat */}
              {roomInfo?.is_applicant && roomInfo.company_id && (
                <TouchableOpacity
                  style={styles.companyProfileBtn}
                  onPress={() =>
                    router.push(`/companies/${roomInfo.company_id}` as any)
                  }
                  activeOpacity={0.8}
                >
                  <Text style={styles.companyProfileBtnText}>
                    {isRTL ? "ملف الشركة" : "Company"}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* RIGHT group: name + status + avatar */}
            <View style={styles.headerRight}>
              <View style={styles.headerNameBlock}>
                <Text
                  style={[styles.headerName, { textAlign: "right" }]}
                  numberOfLines={1}
                >
                  {roomInfo?.other_name || "..."}
                </Text>
              </View>
              {/* Avatar circle with initial */}
              <View style={styles.headerAvatarCircle}>
                <Text style={styles.headerAvatarText}>
                  {otherInitial}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── Messages ── */}
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={ORANGE} size="large" />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messagesWithSeparators}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
            contentContainerStyle={listContentStyle}
            showsVerticalScrollIndicator={false}
            windowSize={10}
            maxToRenderPerBatch={10}
            initialNumToRender={20}
            removeClippedSubviews={false}
          />
        )}

        {/* ── Input bar: Figma — send button LEFT (RTL), attach RIGHT, gray input center ── */}
        <View
          style={[
            styles.inputBar,
            {
              paddingBottom: insets.bottom > 0 ? insets.bottom : 10,
              // Figma RTL: [send] [input] [attach]  →  row-reverse on the icons
              flexDirection: isRTL ? "row-reverse" : "row",
            },
          ]}
        >
          {/* Attach button */}
          <TouchableOpacity
            style={styles.attachBtn}
            onPress={showAttachmentSheet}
            activeOpacity={0.8}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator size="small" color="#AAAAAA" />
            ) : (
              <Feather name="paperclip" size={22} color="#AAAAAA" />
            )}
          </TouchableOpacity>

          {/* Text input */}
          <TextInput
            style={[
              styles.input,
              { textAlign: isRTL ? "right" : "left" },
            ]}
            placeholder={isRTL ? "اكتب رسالة" : t("chat.typeMessage")}
            placeholderTextColor="#BBBBBB"
            multiline
            value={text}
            onChangeText={setText}
            editable={!uploading}
          />

          {/* Send button — orange circle (Figma) */}
          <TouchableOpacity
            style={[
              styles.sendBtn,
              { opacity: text.trim().length === 0 ? 0.45 : 1 },
            ]}
            onPress={() => sendMessage(text)}
            disabled={text.trim().length === 0 || uploading}
            activeOpacity={0.85}
          >
            <Feather
              name="send"
              size={18}
              color="#fff"
              style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Image Preview Modal */}
      {previewImage && (
        <Modal
          visible={!!previewImage}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setPreviewImage(null)}
        >
          <View style={styles.modalContainer}>
            <TouchableOpacity 
              style={styles.modalCloseButton} 
              onPress={() => setPreviewImage(null)}
            >
              <Feather name="x" size={28} color="#fff" />
            </TouchableOpacity>
            
            <Image 
              source={{ uri: previewImage }} 
              style={styles.modalImage} 
              resizeMode="contain" 
            />
          </View>
        </Modal>
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F7F7",
  },

  // ── Header (Figma: white bg, clean flat header with bottom border) ──
  header: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },

  // Left side: back button + company profile pill
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  companyProfileBtn: {
    borderWidth: 1.5,
    borderColor: ORANGE,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  companyProfileBtnText: {
    color: ORANGE,
    fontSize: 12,
    fontFamily: "Cairo-SemiBold",
  },

  // Right side: avatar circle + name
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    justifyContent: "flex-end",
  },
  headerNameBlock: {
    alignItems: "flex-end",
    flex: 1,
  },
  headerName: {
    fontSize: 16,
    fontFamily: "Cairo-Bold",
    color: "#111111",
  },
  headerAvatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },
  headerAvatarText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontFamily: "Cairo-Bold",
    lineHeight: 22,
  },

  // ── Loading ──
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  // ── Day separator ──
  daySepWrap: {
    alignItems: "center",
    marginVertical: 12,
  },
  daySepText: {
    fontSize: 12,
    color: "#AAAAAA",
    fontFamily: "Cairo-Regular",
    backgroundColor: "#EBEBEB",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: "hidden",
  },

  // ── Bubble row (outer — determines left/right alignment) ──
  bubbleRow: {
    flexDirection: "row",
    marginBottom: 6,
  },
  // Inner row: avatar + bubble
  bubbleWithAvatar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    maxWidth: "85%",
  },
  bubble: {
    flexShrink: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 23,
    fontFamily: "Cairo-Regular",
  },
  bubbleMeta: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  bubbleTime: {
    fontSize: 10,
    fontFamily: "Cairo-Regular",
  },

  // ── Attachment ──
  attachmentChip:    { marginBottom: 6 },
  attachmentImage:   { width: 200, height: 150, borderRadius: 10, backgroundColor: "#ddd" },
  attachmentDocRow:  { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  attachmentDocName: { fontSize: 13, flexShrink: 1, fontFamily: "Cairo-Regular" },

  // ── Input bar (Figma: white bg, gray input, orange send circle) ──
  inputBar: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
    paddingHorizontal: 10,
    paddingTop: 10,
    alignItems: "flex-end",
    gap: 8,
  },
  attachBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    flex: 1,
    maxHeight: 120,
    fontSize: 15,
    color: "#222222",
    backgroundColor: "#F5F5F5",
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: "Cairo-Regular",
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCloseButton: {
    position: "absolute",
    top: Platform.OS === "ios" ? 50 : 30,
    right: 20,
    zIndex: 10,
    padding: 10,
  },
  modalImage: {
    width: "100%",
    height: "80%",
  },
});
