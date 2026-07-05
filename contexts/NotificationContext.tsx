import React, { createContext, useContext, useEffect, useState, useRef } from "react";
import { Platform, Modal, View, Text, TouchableOpacity, StyleSheet } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Feather } from "@expo/vector-icons";
import { supabase } from "@/src/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "expo-router";
import { useI18n } from "@/i18n/I18nProvider";

// Configure how notifications are handled when the app is in the foreground.
// We disable the system alert so we can show our custom popup.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: false, // We'll show a custom popup
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: false,
    shouldShowList: false,
  }),
});

interface NotificationContextData {
  expoPushToken: string | null;
  unreadCount: number;
  refreshUnreadCount: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextData | undefined>(undefined);

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotifications must be used within a NotificationProvider");
  }
  return context;
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  
  // Custom popup state
  const [popupVisible, setPopupVisible] = useState(false);
  const [popupData, setPopupData] = useState<{ title: string; body: string; type?: string; room_id?: string } | null>(null);

  const notificationListener = useRef<Notifications.Subscription | undefined>(undefined);
  const responseListener = useRef<Notifications.Subscription | undefined>(undefined);

  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const { t, dir } = useI18n();
  const isRTL = dir === "rtl";

  // 1. Fetch unread count
  const refreshUnreadCount = async () => {
    if (!user) return;
    try {
      const { count, error } = await supabase
        .from("user_notifications")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_read", false);

      if (!error && count !== null) {
        setUnreadCount(count);
      }
    } catch (e) {
      console.warn("Error fetching unread count", e);
    }
  };

  useEffect(() => {
    let interval: any = null;

    if (isAuthenticated && user) {
      refreshUnreadCount();

      // Refresh unread count every 120 seconds (120000 ms)
      interval = setInterval(() => {
        refreshUnreadCount();
      }, 120000);
    } else {
      setUnreadCount(0);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isAuthenticated, user]);

  // 2. Register for push notifications
  useEffect(() => {
    registerForPushNotificationsAsync().then((token) => {
      setExpoPushToken(token ?? null);
    });

    // Handle notification while app is in foreground
    notificationListener.current = Notifications.addNotificationReceivedListener((notification) => {
      const title = notification.request.content.title || t("chat.notificationFallback");
      const body = notification.request.content.body || "";
      const data = notification.request.content.data as any;
      
      setPopupData({ 
        title, 
        body,
        type: data?.type,
        room_id: data?.room_id,
      });
      setPopupVisible(true);
      refreshUnreadCount();
    });

    // Handle notification tap (background -> foreground or fully closed)
    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      // User tapped the system notification.
      const data = response.notification.request.content.data as any;
      if (data?.type === "chat_message" && data?.room_id) {
        router.push(`/chats/${data.room_id}` as any);
      } else {
        const title = response.notification.request.content.title || t("chat.notificationFallback");
        const body = response.notification.request.content.body || "";
        
        setPopupData({ 
          title, 
          body,
          type: data?.type,
          room_id: data?.room_id,
        });
        setPopupVisible(true);
        router.push("/" as any);
      }
    });

    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (responseListener.current) {
        responseListener.current.remove();
      }
    };
  }, [router]);

  // 3. Save token to Supabase if authenticated
  useEffect(() => {
    if (isAuthenticated && user && expoPushToken) {
      saveTokenToSupabase(user.id, expoPushToken);
    }
  }, [isAuthenticated, user, expoPushToken]);

  const saveTokenToSupabase = async (userId: string, token: string) => {
    try {
      await supabase
        .from("push_tokens")
        .upsert({
          user_id: userId,
          expo_push_token: token,
          device_type: Platform.OS,
          updated_at: new Date().toISOString(),
        }, { onConflict: "user_id, expo_push_token" });
    } catch (error) {
      console.warn("Failed to save push token to supabase", error);
    }
  };

  const closePopup = () => {
    setPopupVisible(false);
  };

  return (
    <NotificationContext.Provider value={{ expoPushToken, unreadCount, refreshUnreadCount }}>
      {children}

      {/* Custom Foreground Popup (Modern Premium UI) */}
      <Modal transparent visible={popupVisible} animationType="fade">
        <View style={styles.popupOverlay}>
          <View style={styles.popupContainer}>
            {/* Close Button */}
            <TouchableOpacity style={styles.closeButton} onPress={closePopup} activeOpacity={0.85}>
              <Feather name="x" size={18} color="#64748B" />
            </TouchableOpacity>
            
            {/* Header: Icon Bubble + Title */}
            <View style={[styles.popupHeader, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
              <View style={styles.popupIconBubble}>
                <Feather name="bell" size={22} color="#E47F07" />
              </View>
              <Text style={[styles.popupTitle, { textAlign: isRTL ? "right" : "left" }]}>
                {popupData?.title}
              </Text>
            </View>

            {/* Body Description */}
            <Text style={[styles.popupBody, { textAlign: isRTL ? "right" : "left" }]}>
              {popupData?.body}
            </Text>
            
            {/* Action Button */}
            <TouchableOpacity 
              style={styles.actionButton} 
              activeOpacity={0.85}
              onPress={() => {
                closePopup();
                if (popupData?.type === "chat_message" && popupData?.room_id) {
                  router.push(`/chats/${popupData.room_id}` as any);
                } else {
                  router.push("/notifications" as any);
                }
              }}
            >
              <Text style={styles.actionButtonText}>{t("chat.viewDetails")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </NotificationContext.Provider>
  );
}

async function registerForPushNotificationsAsync() {
  let token;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#FF231F7C",
    });
  }

  const isAndroidEmulator = Platform.OS === "android" && !Device.isDevice;

  if (Device.isDevice || isAndroidEmulator) {
    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== "granted") {
        console.log("Failed to get push token for push notification!");
        return null;
      }
      // Make sure you have setup your project ID in app.json if using EAS build
      token = (await Notifications.getExpoPushTokenAsync({
        projectId: "7dd395cd-2cd1-4b50-8d92-ff9d3553659b",
      })).data;
    } catch (error) {
      console.warn("Failed to get push token. Note: emulators require Google Play Services/APIs system image.", error);
    }
  } else {
    console.log("Must use physical device for Push Notifications");
  }

  return token;
}

const styles = StyleSheet.create({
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
