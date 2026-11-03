import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  FlatList,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Image,
  Alert,
  Linking,
} from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import Animated, { 
  useAnimatedStyle, 
  useSharedValue, 
  withSpring, 
  interpolateColor 
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";

import { useI18n } from "@/i18n/I18nProvider";
import { Banner } from "@/src/lib/banners";
import CommercialAdModal, { CommercialAdModalData } from "@/src/components/CommercialAdModal";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

interface ImageBannerCarouselProps {
  banners: Banner[];
  aspectRatio?: number; // width/height, default 2 (2:1)
  autoPlayInterval?: number; // default 6000ms
}

/**
 * ImageBannerCarousel - A premium 10/10 animated slideshow.
 */
export default function ImageBannerCarousel({
  banners,
  aspectRatio = 2,
  autoPlayInterval = 6000,
}: ImageBannerCarouselProps) {
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const [activeIndex, setActiveIndex] = useState(0);
  const [carouselWidth, setCarouselWidth] = useState(SCREEN_WIDTH);
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useSharedValue(0);
  const isAutoPlaying = useRef(true);
  const timerRef = useRef<any>(null);
  const [selectedBannerModal, setSelectedBannerModal] = useState<CommercialAdModalData | null>(null);
  
  // Layout Constants (Moved up to fix hoisting errors)
  const viewportWidth = carouselWidth || SCREEN_WIDTH;
  const BANNER_WIDTH = viewportWidth;
  const HORIZONTAL_GAP = 0;
  const SNAP_INTERVAL = viewportWidth;
  const bannerHeight = BANNER_WIDTH / aspectRatio;
  const PADDING_OFFSET = 0;

  // Auto-play logic using custom SNAP_INTERVAL
  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      if (!isAutoPlaying.current || banners.length <= 1) return;
      
      const nextIndex = (activeIndex + 1) % banners.length;
      flatListRef.current?.scrollToOffset({
        offset: nextIndex * SNAP_INTERVAL,
        animated: true,
      });
    }, autoPlayInterval);
  }, [activeIndex, banners.length, autoPlayInterval, SNAP_INTERVAL]);

  useEffect(() => {
    startTimer();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [startTimer]);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = event.nativeEvent.contentOffset.x;
    scrollX.value = x;
    
    // Calculate index based on the new SNAP_INTERVAL for pixel-perfect centering
    const index = Math.round(x / SNAP_INTERVAL);
    
    if (index !== activeIndex && index >= 0 && index < banners.length) {
      setActiveIndex(index);
    }
  }, [activeIndex, banners.length, scrollX, SNAP_INTERVAL]);

  const onScrollBegin = () => {
    isAutoPlaying.current = false; // Pause auto-play on manual touch
  };

  const onScrollEnd = () => {
    isAutoPlaying.current = true; // Resume after manual interaction
    startTimer();
  };

  const handlePress = async (banner: Banner) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (banner.link_url?.trim()) {
      await WebBrowser.openBrowserAsync(banner.link_url.trim(), {
        showTitle: true,
        enableBarCollapsing: true,
      });
    } else {
      setSelectedBannerModal({
        id: banner.id,
        imageUrl: banner.image_url,
        description: (banner as any).description ?? null,
        whatsappCountryCode: null,
        whatsappNumber: null,
        callCountryCode: null,
        callNumber: null,
      });
    }
  };

  const handleContactPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(
      isRTL ? "تواصل معنا للإعلان" : "Contact Us to Advertise",
      isRTL ? "اختر أحد الأرقام التالية لرفع بنرك الإعلاني:" : "Select a contact number to publish your ad banner:",
      [
        { text: "+965 55587660", onPress: () => Linking.openURL("tel:+96555587660") },
        { text: "+965 55587990", onPress: () => Linking.openURL("tel:+96555587990") },
        { text: isRTL ? "إلغاء" : "Cancel", style: "cancel" },
      ]
    );
  };

  if (!banners || banners.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={{ position: 'relative' }}>
        <FlatList
        ref={flatListRef}
        data={banners}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        onScrollBeginDrag={onScrollBegin}
        onMomentumScrollEnd={onScrollEnd}
        scrollEventThrottle={16}
        keyExtractor={(item) => item.id}
        snapToInterval={SNAP_INTERVAL}
        snapToAlignment="start"
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: PADDING_OFFSET }}
        onLayout={(event) => {
          setCarouselWidth(event.nativeEvent.layout.width);
        }}
        renderItem={({ item, index }) => (
          <TouchableOpacity
            onPress={() => handlePress(item)}
            activeOpacity={0.9}
            style={[styles.slide, { width: BANNER_WIDTH, marginHorizontal: HORIZONTAL_GAP / 2 }]}
          >
            <View style={[styles.imageClipper, { width: BANNER_WIDTH, height: bannerHeight }]}>
              <Image
                source={{ uri: item.image_url }}
                style={{ width: "100%", height: "100%" }}
                resizeMode="cover"
              />
            </View>
          </TouchableOpacity>
        )}
      />
      
      {banners.length > 1 && (
        <View style={styles.dotContainer}>
          {banners.map((_, i) => (
            <Dot key={i} index={i} activeIndex={activeIndex} />
          ))}
        </View>
      )}
      </View>

      {/* Banner Upload Contact Pill */}
      <TouchableOpacity
        style={[styles.bannerPill, { flexDirection: isRTL ? "row-reverse" : "row" }]}
        onPress={handleContactPress}
        activeOpacity={0.8}
      >
        <Feather name="phone-call" size={12} color="#fd8d08" />
        <Text style={styles.bannerPillText}>
          {isRTL
            ? "إذا كنت ترغب في رفع بنرك الإعلاني تواصل معنا"
            : "If you want to upload your banner contact us"}
        </Text>
        <Feather
          name={isRTL ? "chevron-left" : "chevron-right"}
          size={12}
          color="#9CA3AF"
        />
      </TouchableOpacity>

      {/* Commercial Ad Full Image Modal */}
      <CommercialAdModal
        visible={selectedBannerModal !== null}
        onClose={() => setSelectedBannerModal(null)}
        ad={selectedBannerModal}
      />
    </View>
  );
}

function Dot({ index, activeIndex }: { index: number; activeIndex: number }) {
  const isActive = index === activeIndex;
  
  const animatedStyle = useAnimatedStyle(() => {
    return {
      width: withSpring(isActive ? 22 : 8, { damping: 20, stiffness: 150 }),
      opacity: withSpring(isActive ? 1 : 0.4),
      backgroundColor: isActive ? "#f57c00" : "#999",
    };
  }, [isActive]);

  return <Animated.View style={[styles.dot, animatedStyle]} />;
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 0,
  },
  slide: {
    alignItems: "center",
    justifyContent: "center",
  },
  imageClipper: {
    backgroundColor: "transparent",
  },
  image: {
    backgroundColor: "transparent",
  },
  dotContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    position: "absolute",
    bottom: 12,
    left: 0,
    right: 0,
    gap: 6,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  bannerPill: {
    alignSelf: "center",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FFEDC7",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 8,
    shadowColor: "#fd8d08",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  bannerPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#C25E00",
  },
});

