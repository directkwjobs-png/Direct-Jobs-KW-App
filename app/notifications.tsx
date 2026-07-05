import React, { useEffect, useState, useMemo } from "react";
import { 
  View, 
  Text, 
  StyleSheet, 
  SectionList, 
  TouchableOpacity, 
  ActivityIndicator, 
  Modal, 
  StatusBar 
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { supabase } from "@/src/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/NotificationContext";
import { useI18n } from "@/i18n/I18nProvider";

type NotificationItem = {
  id: string; // user_notification id
  is_read: boolean;
  created_at: string;
  app_notifications: {
    id: string;
    title: string;
    description: string;
  };
};

type GroupedNotifications = {
  title: string;
  data: NotificationItem[];
};

// ─── Keyword-based Icon Map ──────────────────────────────────────────────────
const getNotificationIcon = (title: string, description: string): keyof typeof MaterialCommunityIcons.glyphMap => {
  const t = (title || "").toLowerCase();
  const d = (description || "").toLowerCase();

  // Megaphone/Broadcast (Alerts, announcements, system updates)
  if (
    t.includes("إعلان") || t.includes("تنبيه") || t.includes("تحديث") || t.includes("هام") ||
    t.includes("announcement") || t.includes("broadcast") || t.includes("alert") || t.includes("update") ||
    d.includes("إعلان") || d.includes("تنبيه") || d.includes("تحديث") || d.includes("هام") ||
    d.includes("announcement") || d.includes("broadcast") || d.includes("alert") || d.includes("update")
  ) {
    return "bullhorn-outline";
  }

  // Profile views / application status viewed (Eye)
  if (
    t.includes("شاهد") || t.includes("رؤية") || t.includes("عرض") || t.includes("مشاهدة") ||
    t.includes("view") || t.includes("profile_view") || t.includes("seen") ||
    d.includes("شاهد") || d.includes("رؤية") || d.includes("عرض") || d.includes("مشاهدة") ||
    d.includes("view") || d.includes("profile_view") || d.includes("seen")
  ) {
    return "eye-outline";
  }

  // Job / Application (Briefcase)
  if (
    t.includes("وظيفة") || t.includes("عمل") || t.includes("مقدم") || t.includes("تقديم") ||
    t.includes("job") || t.includes("work") || t.includes("apply") || t.includes("application") ||
    d.includes("وظيفة") || d.includes("عمل") || d.includes("مقدم") || d.includes("تقديم") ||
    d.includes("job") || d.includes("work") || d.includes("apply") || d.includes("application")
  ) {
    return "briefcase-outline";
  }

  // Document / CV (File text)
  if (
    t.includes("مقابلة") || t.includes("موعد") || t.includes("مجدولة") || t.includes("سيرة ذاتية") || t.includes("ملف") || t.includes("وثيقة") ||
    t.includes("cv") || t.includes("resume") || t.includes("document") || t.includes("file") || t.includes("pdf") || t.includes("interview") || t.includes("schedule") ||
    d.includes("مقابلة") || d.includes("موعد") || d.includes("مجدولة") || d.includes("سيرة ذاتية") || d.includes("ملف") || d.includes("وثيقة") ||
    d.includes("cv") || d.includes("resume") || d.includes("document") || d.includes("file") || d.includes("pdf") || d.includes("interview") || d.includes("schedule")
  ) {
    return "file-document-outline";
  }

  // Fallback (Bell)
  return "bell-outline";
};

// ─── Relative Time Formatter (Matches mockup strings exactly) ───────────────
const formatRelativeTime = (createdAt: string, isRTL: boolean): string => {
  const now = new Date();
  const date = new Date(createdAt);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);

  if (diffMins < 1) {
    return isRTL ? "الآن" : "Now";
  }
  if (diffMins < 60) {
    return isRTL ? `منذ ${diffMins} دقيقة` : `${diffMins}m ago`;
  }
  if (diffHours === 1) {
    return isRTL ? "منذ ساعة" : "1h ago";
  }
  if (diffHours === 2) {
    return isRTL ? "منذ 2 ساعات" : "2h ago";
  }
  if (diffHours < 11) {
    return isRTL ? `منذ ${diffHours} ساعات` : `${diffHours}h ago`;
  }
  if (diffHours < 24) {
    return isRTL ? `منذ ${diffHours} ساعة` : `${diffHours}h ago`;
  }
  
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return isRTL ? "أمس" : "Yesterday";
  }
  if (diffDays < 7) {
    return isRTL ? `منذ ${diffDays} أيام` : `${diffDays}d ago`;
  }
  
  return date.toLocaleDateString(isRTL ? "ar-KW" : "en-US", {
    month: "short",
    day: "numeric",
  });
};

// ─── Chronological Grouping (Today, Yesterday, Earlier) ──────────────────────
const groupNotifications = (items: NotificationItem[], isRTL: boolean): GroupedNotifications[] => {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const todayStr = today.toDateString();
  const yesterdayStr = yesterday.toDateString();

  const todayGroup: NotificationItem[] = [];
  const yesterdayGroup: NotificationItem[] = [];
  const earlierGroup: NotificationItem[] = [];

  items.forEach((item) => {
    const itemDate = new Date(item.created_at);
    const itemDateStr = itemDate.toDateString();

    if (itemDateStr === todayStr) {
      todayGroup.push(item);
    } else if (itemDateStr === yesterdayStr) {
      yesterdayGroup.push(item);
    } else {
      earlierGroup.push(item);
    }
  });

  const sections: GroupedNotifications[] = [];
  if (todayGroup.length > 0) {
    sections.push({
      title: isRTL ? "اليوم" : "Today",
      data: todayGroup,
    });
  }
  if (yesterdayGroup.length > 0) {
    sections.push({
      title: isRTL ? "أمس" : "Yesterday",
      data: yesterdayGroup,
    });
  }
  if (earlierGroup.length > 0) {
    sections.push({
      title: isRTL ? "سابقاً" : "Earlier",
      data: earlierGroup,
    });
  }

  return sections;
};

export default function NotificationsScreen() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { refreshUnreadCount } = useNotifications();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Popup state for reading a notification (sustained UX logic)
  const [selectedNotification, setSelectedNotification] = useState<NotificationItem | null>(null);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      setLoading(false);
      return;
    }

    fetchNotifications(true);

    // Auto-refresh notifications list in background every 120 seconds
    const interval = setInterval(() => {
      fetchNotifications(false);
    }, 120000);

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [user, authLoading]);

  const fetchNotifications = async (showLoading = true) => {
    try {
      if (showLoading) {
        setLoading(true);
      }
      const { data, error } = await supabase
        .from("user_notifications")
        .select(`
          id,
          is_read,
          created_at,
          app_notifications (
            id,
            title,
            description
          )
        `)
        .eq("user_id", user?.id)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching notifications:", error);
      } else {
        // @ts-ignore
        setNotifications(data || []);
      }
    } finally {
      if (showLoading) {
        setLoading(false);
      }
    }
  };

  const markAsRead = async (id: string) => {
    try {
      await supabase
        .from("user_notifications")
        .update({ is_read: true })
        .eq("id", id);
        
      setNotifications(prev => 
        prev.map(n => n.id === id ? { ...n, is_read: true } : n)
      );
      refreshUnreadCount();
    } catch (error) {
      console.warn("Failed to mark notification as read", error);
    }
  };

  const markAllAsRead = async () => {
    const unreadNotifications = notifications.filter(n => !n.is_read);
    if (unreadNotifications.length === 0) return;

    try {
      const { error } = await supabase
        .from("user_notifications")
        .update({ is_read: true })
        .eq("user_id", user?.id)
        .eq("is_read", false);

      if (error) {
        console.error("Error marking all notifications as read:", error);
      } else {
        setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
        refreshUnreadCount();
      }
    } catch (error) {
      console.warn("Failed to mark all notifications as read", error);
    }
  };

  const handleNotificationClick = (item: NotificationItem) => {
    setSelectedNotification(item);
    if (!item.is_read) {
      markAsRead(item.id);
    }
  };

  // Group notifications chronologically
  const groupedSections = useMemo(() => groupNotifications(notifications, isRTL), [notifications, isRTL]);
  const hasUnread = useMemo(() => notifications.some(n => !n.is_read), [notifications]);

  const renderNotificationItem = ({ item, index, section }: { item: NotificationItem; index: number; section: GroupedNotifications }) => {
    const isUnread = !item.is_read;
    const { title, description } = item.app_notifications;
    const iconName = getNotificationIcon(title, description);

    // Unread items are rendered as cards, Read items are rendered as flat list items divided by line
    if (isUnread) {
      return (
        <TouchableOpacity 
          style={styles.unreadCard}
          onPress={() => handleNotificationClick(item)}
          activeOpacity={0.85}
        >
          {/* Accent vertical line indicator */}
          <View style={[styles.unreadLineIndicator, isRTL ? { right: 0, borderTopRightRadius: 16, borderBottomRightRadius: 16 } : { left: 0, borderTopLeftRadius: 16, borderBottomLeftRadius: 16 }]} />
          
          <View style={[styles.cardContent, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            {/* Icon Container with Badge */}
            <View style={styles.unreadIconContainer}>
              <MaterialCommunityIcons name={iconName} size={22} color="#E47F07" />
              <View style={styles.unreadDot} />
            </View>

            {/* Title & Description */}
            <View style={[styles.textContainer, { alignItems: isRTL ? "flex-end" : "flex-start" }]}>
              <Text style={[styles.title, { textAlign: isRTL ? "right" : "left" }]}>
                {title}
              </Text>
              <Text style={[styles.description, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={2}>
                {description}
              </Text>
            </View>

            {/* Relative Time */}
            <Text style={[styles.timeText, { textAlign: isRTL ? "left" : "right" }]}>
              {formatRelativeTime(item.created_at, isRTL)}
            </Text>
          </View>
        </TouchableOpacity>
      );
    }

    // Read Notification
    return (
      <TouchableOpacity 
        style={styles.readCard}
        onPress={() => handleNotificationClick(item)}
        activeOpacity={0.85}
      >
        <View style={[styles.cardContent, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          {/* Icon Container */}
          <View style={styles.readIconContainer}>
            <MaterialCommunityIcons name={iconName} size={22} color="#94A3B8" />
          </View>

          {/* Title & Description */}
          <View style={[styles.textContainer, { alignItems: isRTL ? "flex-end" : "flex-start" }]}>
            <Text style={[styles.readTitle, { textAlign: isRTL ? "right" : "left" }]}>
              {title}
            </Text>
            <Text style={[styles.description, { textAlign: isRTL ? "right" : "left" }]} numberOfLines={2}>
              {description}
            </Text>
          </View>

          {/* Relative Time */}
          <Text style={[styles.timeText, { textAlign: isRTL ? "left" : "right" }]}>
            {formatRelativeTime(item.created_at, isRTL)}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (!authLoading && !isAuthenticated) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

        {/* Header */}
        <SafeAreaView edges={["top"]} style={styles.headerContainer}>
          <View style={styles.header}>
            {/* Back Button */}
            <TouchableOpacity onPress={() => router.back()} style={[styles.backButton, isRTL ? { right: 16 } : { left: 16 }]}>
              <Feather name={isRTL ? "chevron-right" : "chevron-left"} size={22} color="#333333" />
            </TouchableOpacity>

            {/* Centered Title */}
            <Text style={styles.headerTitle}>{isRTL ? "الإشعارات" : "Notifications"}</Text>
          </View>
        </SafeAreaView>

        <View style={styles.center}>
          <Feather name="lock" size={52} color="#ddd" style={{ marginBottom: 16 }} />
          <Text style={styles.emptyText}>
            {isRTL ? "يرجى تسجيل الدخول لعرض الإشعارات الخاصة بك." : "Please log in to view your notifications."}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Header */}
      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={styles.header}>
          {/* Back Button */}
          <TouchableOpacity onPress={() => router.back()} style={[styles.backButton, isRTL ? { right: 16 } : { left: 16 }]}>
            <Feather name={isRTL ? "chevron-right" : "chevron-left"} size={22} color="#333333" />
          </TouchableOpacity>

          {/* Centered Title */}
          <Text style={styles.headerTitle}>{isRTL ? "الإشعارات" : "Notifications"}</Text>

          {/* Mark All As Read */}
          <TouchableOpacity 
            onPress={markAllAsRead} 
            disabled={!hasUnread}
            style={[styles.markAllButton, isRTL ? { left: 16 } : { right: 16 }, { opacity: hasUnread ? 1 : 0.5 }]}
          >
            <Text style={styles.markAllText}>{isRTL ? "تحديد الكل كمقروء" : "Mark all as read"}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#F57C00" />
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.center}>
          <Feather name="bell-off" size={48} color="#ccc" style={{ marginBottom: 16 }} />
          <Text style={styles.emptyText}>{isRTL ? "لا توجد إشعارات" : "No notifications yet."}</Text>
        </View>
      ) : (
        <SectionList
          sections={groupedSections}
          keyExtractor={(item) => item.id}
          renderItem={renderNotificationItem}
          renderSectionHeader={({ section: { title } }) => (
            <Text style={[styles.sectionHeader, { textAlign: isRTL ? "right" : "left" }]}>
              {title}
            </Text>
          )}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Description Popup Modal (Modern UI matching global modal) */}
      <Modal 
        transparent 
        visible={!!selectedNotification} 
        animationType="fade"
        onRequestClose={() => setSelectedNotification(null)}
      >
        <View style={styles.popupOverlay}>
          <View style={styles.popupContainer}>
            <TouchableOpacity 
              style={styles.closeButton} 
              activeOpacity={0.85}
              onPress={() => setSelectedNotification(null)}
            >
              <Feather name="x" size={18} color="#64748B" />
            </TouchableOpacity>
            
            <View style={[styles.popupHeader, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <View style={styles.popupIconBubble}>
                <MaterialCommunityIcons 
                  name={selectedNotification ? getNotificationIcon(selectedNotification.app_notifications.title, selectedNotification.app_notifications.description) : "bell-outline"} 
                  size={22} 
                  color="#E47F07" 
                />
              </View>
              <Text style={[styles.popupTitle, { textAlign: isRTL ? "right" : "left" }]}>
                {selectedNotification?.app_notifications?.title}
              </Text>
            </View>
            <Text style={[styles.popupBody, { textAlign: isRTL ? "right" : "left" }]}>
              {selectedNotification?.app_notifications?.description}
            </Text>
            
            <TouchableOpacity 
              style={styles.actionButton} 
              activeOpacity={0.85}
              onPress={() => setSelectedNotification(null)}
            >
              <Text style={styles.actionButtonText}>{isRTL ? "إغلاق" : "Close"}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC", // soft page background
  },
  headerContainer: {
    backgroundColor: "#FFFFFF",
    zIndex: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  header: {
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
    backgroundColor: "#FFFFFF",
  },
  backButton: {
    position: "absolute",
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Cairo-Bold",
    color: "#0F172A", // slate-900
    zIndex: 1,
  },
  markAllButton: {
    position: "absolute",
    zIndex: 2,
    paddingVertical: 8,
  },
  markAllText: {
    color: "#E47F07",
    fontFamily: "Cairo-Bold",
    fontSize: 13,
  },
  listContent: {
    paddingVertical: 14,
  },
  sectionHeader: {
    fontSize: 15,
    fontFamily: "Cairo-Bold",
    color: "#475569", // slate-600
    marginTop: 18,
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  
  // Unread Card Styles (Premium Slack-like cards)
  unreadCard: {
    position: "relative",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
    overflow: "hidden",
  },
  unreadLineIndicator: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: "#E47F07",
  },
  cardContent: {
    alignItems: "center",
  },
  unreadIconContainer: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: "#FFF4E6", // warm tint
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  unreadDot: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF5350",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },

  // Read Card Styles
  readCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F8FAFC",
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    opacity: 0.76,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 1,
  },
  readIconContainer: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: "#F1F5F9", // soft gray tint
    alignItems: "center",
    justifyContent: "center",
  },

  // General item elements
  textContainer: {
    flex: 1,
    marginHorizontal: 12,
  },
  title: {
    fontSize: 14,
    fontFamily: "Cairo-Bold",
    color: "#1E293B", // slate-800
  },
  readTitle: {
    fontSize: 14,
    fontFamily: "Cairo-SemiBold",
    color: "#64748B", // slate-500
  },
  description: {
    fontSize: 12,
    fontFamily: "Cairo-Regular",
    color: "#475569", // slate-600
    marginTop: 3,
    lineHeight: 18,
  },
  timeText: {
    fontSize: 11,
    fontFamily: "Cairo-Regular",
    color: "#94A3B8", // slate-400
    alignSelf: "center",
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Cairo-Regular",
    color: "#64748B",
    marginTop: 8,
  },
  
  // Popup Styles (Premium modern UI)
  popupOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)", // Slate dark overlay
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  popupContainer: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 8,
    borderWidth: 1,
    borderColor: "rgba(15, 23, 42, 0.05)",
  },
  closeButton: {
    position: "absolute",
    top: 18,
    right: 18,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F8FAFC",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  popupHeader: {
    alignItems: "center",
    marginBottom: 16,
    gap: 12,
  },
  popupIconBubble: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFF4E6",
    alignItems: "center",
    justifyContent: "center",
  },
  popupTitle: {
    fontSize: 18,
    fontFamily: "Cairo-Bold",
    color: "#1E293B", // slate-800
    flex: 1,
    lineHeight: 26,
  },
  popupBody: {
    fontSize: 14,
    color: "#475569", // slate-600
    lineHeight: 22,
    marginBottom: 24,
    fontFamily: "Cairo-Regular",
  },
  actionButton: {
    backgroundColor: "#E47F07",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    shadowColor: "#E47F07",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 2,
  },
  actionButtonText: {
    color: "#ffffff",
    fontFamily: "Cairo-Bold",
    fontSize: 15,
  },
});
