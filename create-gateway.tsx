import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useI18n } from "@/i18n/I18nProvider";
import { ENABLE_SERVICES_MARKETPLACE } from "@/src/constants/featureFlags";

const { width } = Dimensions.get("window");

export default function CreateGatewayScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  return (
    <View style={styles.container}>
      {/* Background styling to match the premium theme */}
      <View style={styles.backgroundAccent} />
      
      <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
        <TouchableOpacity style={styles.closeBtn} onPress={() => router.back()}>
          <Feather name="x" size={28} color="#111827" />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Text style={[styles.title, { textAlign: isRTL ? "right" : "left" }]}>
          {isRTL ? "ماذا تود أن تعلن؟" : "What would you like to advertise?"}
        </Text>
        <Text style={[styles.subtitle, { textAlign: isRTL ? "right" : "left" }]}>
          {isRTL ? "اختر نوع الإعلان للبدء" : "Select an ad type to get started"}
        </Text>

        <View style={styles.cardsContainer}>
          {/* Card A: Commercial Ads */}
          <TouchableOpacity 
            activeOpacity={0.9} 
            style={styles.card}
            onPress={() => router.push("/commercial/create" as any)}
          >
            <LinearGradient
              colors={["#f7fafc", "#f0fdf4"]}
              style={styles.cardGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={[styles.cardInner, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                <View style={[styles.iconWrapper, { backgroundColor: "#10b981" }]}>
                  <MaterialCommunityIcons name="bullhorn" size={32} color="#fff" />
                </View>
                <View style={[styles.textWrapper, { alignItems: isRTL ? "flex-end" : "flex-start" }]}>
                  <Text style={styles.cardTitle}>
                    {isRTL ? "إعلان تجاري" : "Commercial Ad"}
                  </Text>
                  <Text style={[styles.cardDesc, { textAlign: isRTL ? "right" : "left" }]}>
                    {isRTL ? "روّج لعملك أو منتجك بشريط الإعلانات الرئيسي" : "Promote your business or product in the main banner"}
                  </Text>
                </View>
                <Feather name={isRTL ? "chevron-left" : "chevron-right"} size={24} color="#9ca3af" />
              </View>
            </LinearGradient>
          </TouchableOpacity>

          {/* Card B: Services Marketplace */}
          {ENABLE_SERVICES_MARKETPLACE && (
            <TouchableOpacity 
              activeOpacity={0.9} 
              style={styles.card}
              onPress={() => router.push("/services/create" as any)}
            >
              <LinearGradient
                colors={["#f7fafc", "#eff6ff"]}
                style={styles.cardGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={[styles.cardInner, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
                  <View style={[styles.iconWrapper, { backgroundColor: "#3b82f6" }]}>
                    <Feather name="tool" size={30} color="#fff" />
                  </View>
                  <View style={[styles.textWrapper, { alignItems: isRTL ? "flex-end" : "flex-start" }]}>
                    <Text style={styles.cardTitle}>
                      {isRTL ? "سوق الخدمات" : "Services Marketplace"}
                    </Text>
                    <Text style={[styles.cardDesc, { textAlign: isRTL ? "right" : "left" }]}>
                      {isRTL ? "قدم مهاراتك وخدماتك للعملاء مباشرة" : "Offer your skills and services directly to clients"}
                    </Text>
                  </View>
                  <Feather name={isRTL ? "chevron-left" : "chevron-right"} size={24} color="#9ca3af" />
                </View>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  backgroundAccent: {
    position: "absolute",
    top: -width * 0.5,
    right: -width * 0.2,
    width: width,
    height: width,
    borderRadius: width / 2,
    backgroundColor: "#fff7ed",
    opacity: 0.7,
  },
  header: {
    paddingHorizontal: 20,
    alignItems: "flex-end",
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: "900",
    color: "#111827",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "#6b7280",
    fontWeight: "600",
    marginBottom: 40,
  },
  cardsContainer: {
    gap: 20,
  },
  card: {
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 8,
  },
  cardGradient: {
    padding: 24,
  },
  cardInner: {
    alignItems: "center",
    gap: 16,
  },
  iconWrapper: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  textWrapper: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1f2937",
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 14,
    color: "#6b7280",
    fontWeight: "500",
    lineHeight: 20,
  },
});

