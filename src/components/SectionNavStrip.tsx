// src/components/SectionNavStrip.tsx
//
// Horizontal chips for in-page jump-to-section navigation.
// • Tapping a chip calls onPress(navKey).
// • Active chip uses solid orange fill on the chip itself (no sliding indicator).
// • Strip scrolls horizontally to center the active chip when activeKey changes.

import React, { useEffect, useRef, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  Platform,
} from "react-native";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";

type SectionItem = {
  navKey: string;
  title_ar?: string | null;
  title_en?: string | null;
};

type Props = {
  sections: SectionItem[];
  activeKey: string | null;
  onPress: (navKey: string) => void;
  isRTL: boolean;
  pickName: (row?: { name_ar?: any; name_en?: any }) => string;
};

const ORANGE = "#f57c00";

export default function SectionNavStrip({
  sections,
  activeKey,
  onPress,
  isRTL,
  pickName,
}: Props) {
  const scrollRef = useRef<ScrollView>(null);
  const chipLayouts = useRef<Array<{ x: number; w: number }>>([]);
  const [viewportW, setViewportW] = useState(0);
  /** Bumps when horizontal content size changes so we can re-center the active chip after layouts. */
  const [contentStamp, setContentStamp] = useState(0);

  const activeIndex = sections.findIndex((s) => s.navKey === activeKey);
  const sectionKeysSig = sections.map((s) => s.navKey).join("|");

  useEffect(() => {
    chipLayouts.current = [];
  }, [sectionKeysSig]);

  useEffect(() => {
    if (activeIndex < 0 || viewportW <= 0) return;

    let cancelled = false;
    let attempt = 0;

    const runScroll = () => {
      if (cancelled || !scrollRef.current) return;
      const layout = chipLayouts.current[activeIndex];
      if (!layout?.w) return;

      const targetX = Math.max(0, layout.x + layout.w / 2 - viewportW / 2);
      scrollRef.current.scrollTo({ x: targetX, animated: true });
    };

    const schedule = () => {
      if (cancelled) return;
      const layout = chipLayouts.current[activeIndex];
      if (layout?.w) {
        requestAnimationFrame(() => {
          requestAnimationFrame(runScroll);
        });
        return;
      }
      attempt += 1;
      if (attempt <= 12) {
        setTimeout(schedule, 48);
      }
    };

    schedule();
    return () => {
      cancelled = true;
    };
  }, [activeKey, activeIndex, viewportW, contentStamp, sectionKeysSig]);

  const handlePress = (navKey: string) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPress(navKey);
  };

  if (sections.length < 2) return null;

  return (
    <BlurView intensity={80} tint="light" style={styles.wrap}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { flexDirection: "row" },
        ]}
        // Arabic (isRTL=true)  → normal LTR row (left-to-right, starts from left)
        // English (isRTL=false) → flip the ScrollView so it starts from the right
        style={!isRTL ? { transform: [{ scaleX: -1 }] } : undefined}
        onLayout={(e) => {
          setViewportW(e.nativeEvent.layout.width);
        }}
        onContentSizeChange={() => setContentStamp((n) => n + 1)}
      >
        {sections.map((s, i) => {
          const label = pickName({ name_ar: s.title_ar, name_en: s.title_en });
          const active = s.navKey === activeKey;
          return (
            <TouchableOpacity
              key={s.navKey}
              activeOpacity={0.75}
              onPress={() => handlePress(s.navKey)}
              onLayout={(e) => {
                chipLayouts.current[i] = {
                  x: e.nativeEvent.layout.x,
                  w: e.nativeEvent.layout.width,
                };
              }}
              style={[
                styles.chip,
                active && styles.chipActive,
                // Counter-flip each chip so the text stays readable
                !isRTL && { transform: [{ scaleX: -1 }] },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[styles.chipText, active && styles.chipTextActive]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </BlurView>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 224, 178, 0.5)",
    paddingVertical: 8,
  },
  content: {
    paddingHorizontal: 14,
    gap: 8,
    alignItems: "center",
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "transparent",
    borderWidth: 1.5,
    borderColor: "rgba(120, 53, 15, 0.2)",
  },
  chipActive: {
    backgroundColor: ORANGE,
    borderColor: ORANGE,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#78350f",
  },
  chipTextActive: {
    color: "#fff",
  },
});

