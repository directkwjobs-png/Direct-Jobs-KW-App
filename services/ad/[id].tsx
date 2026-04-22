import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";

import { useI18n } from "@/app/i18n/I18nProvider";
import { useServiceAdQuery } from "@/src/lib/servicesMarketplace";
import CommercialContactPills from "@/app/components/CommercialContactPills";
import PinBadge from "@/app/components/PinBadge";

const ORANGE = "#f57c00";

export default function ServiceAdDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const { data, isLoading } = useServiceAdQuery(id);
  const images = useMemo(() => (data?.images || []).sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0)), [data?.images]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [heroWidth, setHeroWidth] = useState(0);
  const heroScrollRef = useRef<ScrollView>(null);
  const activeImage = images[activeImageIndex] || images[0] || null;

  useEffect(() => {
    if (activeImageIndex >= images.length) setActiveImageIndex(0);
  }, [activeImageIndex, images.length]);

  return (
    <View style={styles.container}>
      <SafeAreaView edges={["top"]} style={{ backgroundColor: ORANGE }}>
        <View style={[styles.header, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.back}>
            <Feather name="arrow-left" size={20} color="#fff" style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { textAlign: isRTL ? "right" : "left" }]}>
            {isRTL ? "تفاصيل الخدمة" : "Service Details"}
          </Text>
        </View>
      </SafeAreaView>

      {isLoading || !data ? (
        <Text style={styles.loading}>{isRTL ? "جار التحميل..." : "Loading..."}</Text>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.mainCard}>
            <View
              style={styles.hero}
              onLayout={(e) => {
                const nextWidth = Math.max(0, e.nativeEvent.layout.width);
                if (nextWidth !== heroWidth) setHeroWidth(nextWidth);
              }}
            >
              <PinBadge
                isPinned={
                  data.pin_status === "active" &&
                  !!data.pin_expires_at &&
                  new Date(String(data.pin_expires_at)).getTime() > Date.now()
                }
                isRTL={isRTL}
                overlay
              />
              {images.length > 0 ? (
                <ScrollView
                  ref={heroScrollRef}
                  horizontal
                  pagingEnabled
                  bounces={false}
                  showsHorizontalScrollIndicator={false}
                  onMomentumScrollEnd={(e) => {
                    const width = e.nativeEvent.layoutMeasurement.width || heroWidth;
                    if (!width) return;
                    const nextIndex = Math.round(e.nativeEvent.contentOffset.x / width);
                    setActiveImageIndex(Math.max(0, Math.min(images.length - 1, nextIndex)));
                  }}
                >
                  {images.map((img) => (
                    <View
                      key={`hero:${img.id}`}
                      style={[styles.heroSlide, heroWidth ? { width: heroWidth } : null]}
                    >
                      {img.public_url ? (
                        <ExpoImage source={{ uri: img.public_url }} style={styles.heroImage} contentFit="cover" />
                      ) : (
                        <View style={styles.heroFallback}>
                          <Text style={styles.heroFallbackText}>{isRTL ? "لا توجد صورة" : "No image"}</Text>
                        </View>
                      )}
                    </View>
                  ))}
                </ScrollView>
              ) : (
                <View style={styles.heroFallback}>
                  <Text style={styles.heroFallbackText}>{isRTL ? "لا توجد صورة" : "No image"}</Text>
                </View>
              )}
            </View>

            {images.length > 1 && (
              <View style={styles.dotsRow}>
                {images.map((img, index) => (
                  <View
                    key={`dot:${img.id}`}
                    style={[styles.dot, index === activeImageIndex && styles.dotActive]}
                  />
                ))}
              </View>
            )}

            {!!images.length && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.thumbRow}
              >
                {images.map((img, index) => {
                  const active = index === activeImageIndex;
                  return (
                    <TouchableOpacity
                      key={img.id}
                      activeOpacity={0.85}
                      style={[styles.thumbWrap, active && styles.thumbWrapActive]}
                      onPress={() => {
                        setActiveImageIndex(index);
                        if (heroWidth && heroScrollRef.current) {
                          heroScrollRef.current.scrollTo({ x: index * heroWidth, animated: true });
                        }
                      }}
                    >
                      {img.public_url ? (
                        <ExpoImage source={{ uri: img.public_url }} style={styles.thumbImage} contentFit="cover" />
                      ) : (
                        <View style={styles.thumbFallback}>
                          <Text style={styles.thumbFallbackText}>-</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <View style={styles.body}>
              <Text style={[styles.title, { textAlign: isRTL ? "right" : "left" }]}>{data.title}</Text>
              <Text style={[styles.price, { textAlign: isRTL ? "right" : "left" }]}>
                {typeof data.price === "number" ? `${data.price} ${data.currency || "KWD"}` : "-"}
              </Text>
              <Text style={[styles.desc, { textAlign: isRTL ? "right" : "left" }]}>
                {data.description || (isRTL ? "لا يوجد وصف" : "No description")}
              </Text>

              <CommercialContactPills
                whatsappCountryCode={data.whatsapp_country_code}
                whatsappNumber={data.whatsapp_number}
                callCountryCode={data.call_country_code}
                callNumber={data.call_number}
                wide
                isRTL={isRTL}
              />
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  header: { backgroundColor: ORANGE, padding: 16, alignItems: "center", gap: 10 },
  back: {
    width: 38,
    height: 38,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.24)",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { flex: 1, color: "#fff", fontWeight: "900", fontSize: 18 },
  loading: { textAlign: "center", marginTop: 30, color: "#6B7280", fontWeight: "800" },
  content: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 0,
  },
  mainCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#fed7aa",
    overflow: "hidden",
  },
  hero: {
    height: 180,
    position: "relative",
    backgroundColor: "#fff3e0",
  },
  heroSlide: {
    height: "100%",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  heroFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heroFallbackText: {
    color: "#9CA3AF",
    fontWeight: "700",
    fontSize: 13,
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    paddingTop: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: "#fdba74",
  },
  dotActive: {
    width: 18,
    backgroundColor: ORANGE,
  },
  thumbRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  thumbWrap: {
    width: 72,
    height: 72,
    borderRadius: 10,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#fed7aa",
    backgroundColor: "#fff",
  },
  thumbWrapActive: {
    borderColor: ORANGE,
    borderWidth: 2,
  },
  thumbImage: {
    width: "100%",
    height: "100%",
  },
  thumbFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff7ed",
  },
  thumbFallbackText: {
    color: "#9CA3AF",
    fontWeight: "700",
  },
  body: {
    padding: 16,
  },
  title: { fontSize: 18, fontWeight: "900", color: "#111827" },
  price: { marginTop: 6, color: ORANGE, fontWeight: "900" },
  desc: { marginTop: 8, color: "#374151", lineHeight: 20, fontWeight: "700" },
});
