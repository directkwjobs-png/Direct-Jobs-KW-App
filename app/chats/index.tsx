// app/chats/index.tsx
// Conversations list screen — shows all active chat rooms for the logged-in user

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
  Animated,
  Platform,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";

import { supabase } from "@/src/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useChatContext } from "@/contexts/ChatContext";
import { useI18n } from "@/i18n/I18nProvider";

const ORANGE = "#f57c00";

// ─── Types ───────────────────────────────────────────────────────────────────

type ChatRoomItem = {
  id: string;
  company_id: string;
  applicant_user_id: string;
  last_message_text: string | null;
  last_message_at: string | null;
  updated_at: string;
  // joined
  company_name?: string;
  applicant_name?: string;
  other_name: string; // whoever the current user is NOT
  other_avatar?: string | null;
  unread: number;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatRelativeTime(dateStr: string | null, t: any): string {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return t("chat.today");
  if (diffDays === 1) return t("chat.yesterday");
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks === 0) {
    const key = diffDays === 1 ? "chat.daysAgo_one" : "chat.daysAgo_other";
    return t(key, { count: diffDays });
  }
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths === 0) {
    const key = diffWeeks === 1 ? "chat.weeksAgo_one" : "chat.weeksAgo_other";
    return t(key, { count: diffWeeks });
  }
  const key = diffMonths === 1 ? "chat.monthsAgo_one" : "chat.monthsAgo_other";
  return t(key, { count: diffMonths });
}

// ─── Skeleton ────────────────────────────────────────────────────────────────

function SkeletonRow() {
  const anim = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0.4, duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <Animated.View style={[styles.skeletonRow, { opacity: anim }]}>
      <View style={{ flex: 1, gap: 8, paddingHorizontal: 8 }}>
        <View style={styles.skeletonLine} />
        <View style={[styles.skeletonLine, { width: "60%" }]} />
      </View>
      <View style={styles.skeletonAvatar} />
    </Animated.View>
  );
}

// ─── Chat Room Row ────────────────────────────────────────────────────────────
// Figma layout (RTL): [Avatar + initial]  [Name + Last message]  [Time + Unread badge]
// LTR reverses the order automatically via flexDirection prop

const RoomRow = React.memo(function RoomRow({
  item,
  onPress,
  isRTL,
  t,
}: {
  item: ChatRoomItem;
  onPress: () => void;
  isRTL: boolean;
  t: any;
}) {
  const relTime = formatRelativeTime(item.last_message_at, t);
  // First character of the other party's name as the avatar initial
  const initial = item.other_name ? item.other_name.charAt(0) : "؟";
  const hasUnread = item.unread > 0;

  // Figma: avatar on the right in RTL, time on the left in RTL.
  // Using flexDirection: 'row' with JSX order [timeCol, content, avatarWrap] gives:
  //   RTL (row):          timeCol=LEFT  | content=CENTER | avatarWrap=RIGHT  ✓
  //   LTR (row-reverse):  timeCol=RIGHT | content=CENTER | avatarWrap=LEFT   ✓
  return (
    <TouchableOpacity
      style={[
        styles.roomRow,
        { flexDirection: isRTL ? "row" : "row-reverse" },
      ]}
      onPress={onPress}
      activeOpacity={0.82}
    >
      {/* Left side (RTL) — Time + Unread badge */}
      <View style={styles.timeCol}>
        <Text style={styles.roomTime}>{relTime}</Text>
        {hasUnread && (
          <View style={styles.unreadBubble}>
            <Text style={styles.unreadBubbleText}>
              {item.unread > 99 ? "99+" : item.unread}
            </Text>
          </View>
        )}
      </View>

      {/* Center — Name + Last message preview */}
      <View style={styles.roomContent}>
        <Text
          style={[
            styles.roomName,
            { textAlign: isRTL ? "right" : "left" },
          ]}
          numberOfLines={1}
        >
          {item.other_name}
        </Text>
        <Text
          style={[
            styles.roomLastMsg,
            {
              textAlign: isRTL ? "right" : "left",
              fontWeight: hasUnread ? "600" : "400",
              color: hasUnread ? "#555" : "#888",
            },
          ]}
          numberOfLines={1}
        >
          {item.last_message_text || t("chat.newMessage")}
        </Text>
      </View>

      {/* Right side (RTL) — Rounded-square avatar with letter initial */}
      <View style={styles.avatarWrap}>
        {item.other_avatar ? (
          <Image source={{ uri: item.other_avatar }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback]}>
            <Text style={styles.avatarInitial}>{initial}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
});

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function ChatsIndexScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated } = useAuth();
  const { refreshUnread } = useChatContext();
  const { t, dir } = useI18n();
  const isRTL = dir === "rtl";

  const [rooms, setRooms] = useState<ChatRoomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const channelRef = useRef<any>(null);

  // ── Fetch chat rooms ──────────────────────────────────────────────────────

  const fetchRooms = useCallback(async () => {
    if (!user?.id) return;

    try {
      // Get all rooms where this user participates
      const { data: rawRooms, error } = await supabase
        .from("app_chat_rooms")
        .select(
          `id, company_id, applicant_user_id, last_message_text, last_message_at, updated_at,
           company:app_companies!app_chat_rooms_company_id_fkey(id, name, display_name),
           applicant:app_profiles!app_chat_rooms_applicant_user_id_fkey(id, full_name)`
        )
        .order("updated_at", { ascending: false });

      if (error) throw error;

      const mappedRooms: ChatRoomItem[] = await Promise.all(
        (rawRooms || []).map(async (r: any) => {
          const isCompanyUser =
            r.company?.id &&
            // the user is a member of this company — we determine this by trying to find company_member
            user.role === "company";

          // Determine the "other" party name
          const companyName = r.company?.display_name || r.company?.name || t("chat.fallbackCompany");
          const applicantName = r.applicant?.full_name || t("chat.fallbackUser");

          // current user is the applicant: show company name as the other side
          // current user is a company member: show applicant name
          const other_name =
            user.id === r.applicant_user_id ? companyName : applicantName;

          // Count unread for this room
          const { count: unread } = await supabase
            .from("app_chat_messages")
            .select("id", { count: "exact", head: true })
            .eq("room_id", r.id)
            .eq("is_read", false)
            .neq("sender_user_id", user.id);

          return {
            id: r.id,
            company_id: r.company_id,
            applicant_user_id: r.applicant_user_id,
            last_message_text: r.last_message_text,
            last_message_at: r.last_message_at,
            updated_at: r.updated_at,
            company_name: companyName,
            applicant_name: applicantName,
            other_name,
            other_avatar: null,
            unread: unread || 0,
          } as ChatRoomItem;
        })
      );

      setRooms(mappedRooms);
    } catch (e) {
      console.warn("[ChatsIndex] fetchRooms error:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id, user?.role, t]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  // ── Real-time subscription ────────────────────────────────────────────────

  useEffect(() => {
    if (!user?.id) return;

    const channelId = `chats_list_${user.id}_${Math.random().toString(36).substring(7)}`;
    const channel = supabase
      .channel(channelId)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "app_chat_rooms" },
        () => fetchRooms()
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "app_chat_messages" },
        () => {
          fetchRooms();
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
  }, [user?.id, fetchRooms, refreshUnread]);

  // ── Filtered rooms ────────────────────────────────────────────────────────

  const filteredRooms = useMemo(() =>
    search.trim()
      ? rooms.filter((r) =>
          r.other_name.toLowerCase().includes(search.toLowerCase()) ||
          (r.last_message_text || "").toLowerCase().includes(search.toLowerCase())
        )
      : rooms,
    [rooms, search]
  );

  const roomKeyExtractor = useCallback((item: ChatRoomItem) => item.id, []);

  const renderRoom = useCallback(({ item }: { item: ChatRoomItem }) => (
    <RoomRow
      item={item}
      onPress={() => router.push(`/chats/${item.id}` as any)}
      isRTL={isRTL}
      t={t}
    />
  ), [router, isRTL, t]);

  const roomContentStyle = useMemo(
    () => ({ paddingBottom: insets.bottom + 80 }),
    [insets.bottom]
  );

  const ItemSeparator = useCallback(() => <View style={styles.separator} />, []);

  // ── Render ────────────────────────────────────────────────────────────────

  if (!isAuthenticated) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
        <View style={styles.emptyWrap}>
          <Feather name="lock" size={52} color="#ddd" />
          <Text style={styles.emptyTitle}>{t("chat.pleaseLogin")}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* ── Header: Plain white, title right-aligned (Figma design) ── */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { textAlign: isRTL ? "right" : "left" }]}>
          {t("chat.title")}
        </Text>
      </View>

      {/* ── Search bar: gray pill, no border shadow (Figma design) ── */}
      <View style={styles.searchBarWrap}>
        <View
          style={[
            styles.searchBar,
            { flexDirection: isRTL ? "row-reverse" : "row" },
          ]}
        >
          <Feather
            name="search"
            size={18}
            color="#BBBBBB"
            style={{ marginHorizontal: 12 }}
          />
          <TextInput
            style={[styles.searchInput, { textAlign: isRTL ? "right" : "left" }]}
            placeholder={t("chat.searchPlaceholder")}
            placeholderTextColor="#BBBBBB"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearch("")}
              style={{ paddingHorizontal: 10 }}
            >
              <Feather name="x" size={16} color="#BBBBBB" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ── List ── */}
      {loading ? (
        <View style={{ paddingTop: 8 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <SkeletonRow key={i} />
          ))}
        </View>
      ) : filteredRooms.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Feather name="message-circle" size={64} color="#f0d9c4" />
          <Text style={[styles.emptyTitle, { textAlign: isRTL ? "right" : "center" }]}>
            {search ? t("chat.noResults") : t("chat.emptyTitle")}
          </Text>
          {!search && (
            <Text style={[styles.emptySubtitle, { textAlign: isRTL ? "right" : "center" }]}>
              {t("chat.emptySubtitle")}
            </Text>
          )}
        </View>
      ) : (
        <FlatList
          data={filteredRooms}
          keyExtractor={roomKeyExtractor}
          renderItem={renderRoom}
          contentContainerStyle={roomContentStyle}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchRooms();
              }}
              colors={[ORANGE]}
              tintColor={ORANGE}
            />
          }
          ItemSeparatorComponent={ItemSeparator}
          windowSize={5}
          maxToRenderPerBatch={10}
          removeClippedSubviews={false}
        />
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  // ── Header (Figma: plain white, large bold title, no gradient) ──
  header: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: "Cairo-Black",
    color: "#111111",
  },

  // ── Search bar (Figma: gray pill, no card shadow) ──
  searchBarWrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
  },
  searchBar: {
    backgroundColor: "#F5F5F5",
    borderRadius: 26,
    alignItems: "center",
    paddingVertical: 2,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 15,
    color: "#222222",
    fontFamily: "Cairo-Regular",
  },

  // ── Room row (Figma: white bg, gap between sections) ──
  roomRow: {
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#FFFFFF",
    gap: 12,
  },

  // ── Avatar: rounded square with initial letter (Figma) ──
  avatarWrap: {
    position: "relative",
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 14,        // rounded-square (Figma uses ~14px corner radius)
    backgroundColor: ORANGE,
  },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    color: "#FFFFFF",
    fontSize: 21,
    fontFamily: "Cairo-Bold",
    lineHeight: 26,
  },

  // ── Time column (Figma: left side in RTL, time + badge stacked) ──
  timeCol: {
    alignItems: "center",
    minWidth: 38,
    gap: 5,
  },
  roomTime: {
    fontSize: 11,
    color: "#AAAAAA",
    fontFamily: "Cairo-Regular",
  },

  // ── Unread badge (Figma: orange filled circle, white number) ──
  unreadBubble: {
    backgroundColor: ORANGE,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  unreadBubbleText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontFamily: "Cairo-Bold",
  },

  // ── Content center ──
  roomContent: {
    flex: 1,
    gap: 3,
  },
  roomName: {
    fontSize: 15,
    fontFamily: "Cairo-Bold",
    color: "#111111",
  },
  roomLastMsg: {
    fontSize: 13,
    fontFamily: "Cairo-Regular",
    color: "#888888",
  },

  // ── Separator (very subtle horizontal line) ──
  separator: {
    height: 1,
    backgroundColor: "#F5F5F5",
    marginHorizontal: 16,
  },

  // ── Empty state ──
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingTop: 40,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Cairo-Bold",
    color: "#555555",
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#999999",
    lineHeight: 21,
    fontFamily: "Cairo-Regular",
  },

  // ── Skeleton loading ──
  skeletonRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  skeletonAvatar: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#EEEEEE",
  },
  skeletonLine: {
    height: 12,
    borderRadius: 6,
    backgroundColor: "#EEEEEE",
    width: "80%",
  },
});
