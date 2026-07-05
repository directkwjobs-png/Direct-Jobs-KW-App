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
  const { t } = useI18n();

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
      setPopupVisible(false);
      
      // Route to chat room if it's a chat notification
      const data = response.notification.request.content.data as any;
      if (data?.type === "chat_message" && data?.room_id) {
        router.push(`/chats/${data.room_id}` as any);
      } else {
        router.push("/notifications" as any);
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

      {/* Custom Foreground Popup */}
      <Modal transparent visible={popupVisible} animationType="fade">
        <View style={styles.popupOverlay}>
          <View style={styles.popupContainer}>
            <TouchableOpacity style={styles.closeButton} onPress={closePopup}>
              <Feather name="x" size={24} color="#666" />
            </TouchableOpacity>
            
            <View style={styles.popupHeader}>
              <Feather name="bell" size={24} color="#f57c00" style={styles.popupIcon} />
              <Text style={styles.popupTitle}>{popupData?.title}</Text>
            </View>
            <Text style={styles.popupBody}>{popupData?.body}</Text>
            
            <TouchableOpacity 
              style={styles.actionButton} 
              onPress={() => {
                closePopup();
                // Route to chat room or generic notifications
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
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  popupContainer: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  closeButton: {
    position: "absolute",
    top: 12,
    right: 12,
    padding: 8,
    zIndex: 10,
  },
  popupHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    paddingRight: 24, // Make room for close button
  },
  popupIcon: {
    marginRight: 10,
  },
  popupTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    flex: 1,
  },
  popupBody: {
    fontSize: 15,
    color: "#555",
    lineHeight: 22,
    marginBottom: 20,
  },
  actionButton: {
    backgroundColor: "#f57c00",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  actionButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
});
