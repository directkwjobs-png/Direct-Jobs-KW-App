import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  FlatList,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Image,
} from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import Animated, { 
  useAnimatedStyle, 
  useSharedValue, 
  withSpring, 
  interpolateColor 
} from "react-native-reanimated";

import { Banner } from "@/src/lib/banners";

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
  const [activeIndex, setActiveIndex] = useState(0);
  const [carouselWidth, setCarouselWidth] = useState(SCREEN_WIDTH);
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useSharedValue(0);
  const isAutoPlaying = useRef(true);
  const timerRef = useRef<any>(null);
  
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
    if (banner.link_url) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await WebBrowser.openBrowserAsync(banner.link_url, {
        showTitle: true,
        enableBarCollapsing: true,
      });
    }
  };

  if (!banners || banners.length === 0) return null;

  return (
    <View style={styles.container}>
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
    marginTop: 10,
    gap: 6,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
});

