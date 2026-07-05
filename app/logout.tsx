// app/logout.tsx

import React, { useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
  StatusBar,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "@/contexts/AuthContext";
import { useI18n, useT } from "@/i18n/I18nProvider";

const ORANGE = "#f57c00";

export default function LogoutScreen() {
  const router = useRouter();
  const { logout } = useAuth();
  const t = useT();
  const { dir, lang } = useI18n();
  const isRTL = dir === "rtl";

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      }) as const,
    [isRTL]
  );

  const dirRow = useMemo(
    () => ({ flexDirection: isRTL ? "row-reverse" : "row" } as const),
    [isRTL]
  );

  const backIcon = isRTL ? "chevron-right" : "chevron-left";

  const doLogout = useCallback(() => {
    // ✅ روح فوراً لصفحة الدخول مع skip=1 حتى ما تعلق على "جار تحقق"
    router.replace({
      pathname: "/auth/login",
      params: { skip: "1", ts: String(Date.now()) },
    } as any);

    // ✅ نفّذ تسجيل الخروج بالخلفية
    logout().catch(() => {});
  }, [logout, router]);

  const confirmLogout = useCallback(() => {
    Alert.alert(t("logout.confirm.title"), t("logout.confirm.message"), [
      {
        text: t("logout.confirm.cancel"),
        style: "cancel",
        onPress: () => router.back(),
      },
      {
        text: t("logout.confirm.ok"),
        style: "destructive",
        onPress: doLogout,
      },
    ]);
  }, [t, router, doLogout]);

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        translucent={Platform.OS === "android"}
        backgroundColor="transparent"
      />

      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.header, dirRow]}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backBtn}
            activeOpacity={0.8}
          >
            <Feather name="arrow-left" size={20} color="#333333" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>

          <View style={[styles.headerTitleWrap, dirRow]}>
            <Feather
              name="log-out"
              size={18}
              color="#333333"
              style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
            />
            <Text style={[styles.headerTitle, dirText]}>
              {t("logout.title")}
            </Text>
          </View>
        </View>
      </SafeAreaView>

      <View style={styles.body}>
        <View style={styles.card}>
          <Feather name="alert-triangle" size={28} color={ORANGE} />
          <Text style={[styles.mainText, dirText]}>
            {t("logout.card.title")}
          </Text>
          <Text style={[styles.subText, dirText]}>
            {t("logout.card.subtitle")}
          </Text>

          <TouchableOpacity
            activeOpacity={0.9}
            onPress={confirmLogout}
            style={styles.logoutBtnWrap}
          >
            <LinearGradient
              colors={[ORANGE, "#ff9800"]}
              style={[styles.logoutBtnGrad, dirRow]}
            >
              <Feather
                name="log-out"
                size={18}
                color="#fff"
                style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
              />
              <Text style={[styles.logoutBtnText, lang === "ar" && { fontSize: 10.5 }]}>
                {t("logout.card.button")}
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.back()}
            style={styles.cancelBtn}
          >
            <Text style={[styles.cancelText, dirText]}>
              {t("logout.card.cancel")}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F7F7" },

  headerContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    paddingBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 10,
    justifyContent: "space-between",
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitleWrap: {
    alignItems: "center",
    gap: 8,
    flex: 1,
    justifyContent: "flex-start",
    marginLeft: 12,
  },
  headerTitle: { fontSize: 20, fontFamily: "Cairo-Bold", color: "#111111" },

  body: { flex: 1, padding: 16, justifyContent: "center" },

  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(15,23,42,0.04)",
    alignItems: "center",
    gap: 10,
  },
  mainText: { fontSize: 16, fontFamily: "Cairo-Bold", color: "#111827" },
  subText: { fontSize: 12.5, fontFamily: "Cairo-Regular", color: "#6b7280", lineHeight: 18 },

  logoutBtnWrap: {
    width: "100%",
    borderRadius: 999,
    overflow: "hidden",
    marginTop: 6,
  },
  logoutBtnGrad: {
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  logoutBtnText: { color: "#fff", fontFamily: "Cairo-Bold", fontSize: 14 },

  cancelBtn: { marginTop: 10 },
  cancelText: {
    color: "#64748b",
    fontFamily: "Cairo-Bold",
    fontSize: 13,
    textDecorationLine: "underline",
  },
});
