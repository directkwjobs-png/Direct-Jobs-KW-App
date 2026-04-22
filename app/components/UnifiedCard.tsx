import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { Feather } from "@expo/vector-icons";

/* ========================= CONFIG ========================= */

const { width } = Dimensions.get("window");
const ORANGE = "#f57c00";

// Standard dimensions for consistency
const STANDARD_GAP = 12;
const STANDARD_H_PADDING = 16;
const STANDARD_CARD_W = Math.floor((width - STANDARD_H_PADDING * 2 - STANDARD_GAP) / 2);
const STANDARD_CARD_H = 150;
const STANDARD_IMAGE_H = 82;
const STANDARD_BOTTOM_H = STANDARD_CARD_H - STANDARD_IMAGE_H - 2; // 2px for divider

/* ========================= TYPES ========================= */

export interface UnifiedCardProps {
  /** Image URI to display */
  imageUri?: string | null;
  /** Card title text */
  title: string;
  /** Called when card is pressed */
  onPress: () => void;
  /** Optional subtitle or hint text */
  subtitle?: string | null;
  /** Show subtitle with icon (for sub-items) */
  showSubtitleIcon?: boolean;
  /** RTL support */
  isRTL?: boolean;
  /** Custom card width (defaults to calculated responsive width) */
  cardWidth?: number;
  /** Custom card height (defaults to 150) */
  cardHeight?: number;
  /** Custom image height (defaults to 82) */
  imageHeight?: number;
  /** Placeholder icon name */
  placeholderIcon?: keyof typeof Feather.glyphMap;
  /** Background color for image placeholder */
  placeholderBg?: string;
  /** Custom blurhash for image loading */
  blurhash?: string;
  /** Cache policy for images */
  cachePolicy?: "none" | "disk" | "memory" | "memory-disk";
}

/* ========================= COMPONENT ========================= */

export default function UnifiedCard({
  imageUri,
  title,
  onPress,
  subtitle,
  showSubtitleIcon = false,
  isRTL = false,
  cardWidth = STANDARD_CARD_W,
  cardHeight = STANDARD_CARD_H,
  imageHeight = STANDARD_IMAGE_H,
  placeholderIcon = "image",
  placeholderBg = "#FFF7ED",
  blurhash,
  cachePolicy = "memory-disk",
}: UnifiedCardProps) {
  const bottomHeight = cardHeight - imageHeight - 2; // 2px divider

  const styles = StyleSheet.create({
    card: {
      width: cardWidth,
      height: cardHeight,
      backgroundColor: "#ffffff",
      borderRadius: 18,
      borderWidth: 2,
      borderColor: "#ffffff",
      overflow: "hidden",
      elevation: 3,
      shadowColor: "#000",
      shadowOpacity: 0.06,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
    },
    imageWrap: {
      width: "100%",
      height: imageHeight,
      backgroundColor: placeholderBg,
    },
    image: {
      width: "100%",
      height: "100%",
    },
    imagePlaceholder: {
      width: "100%",
      height: "100%",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: placeholderBg,
    },
    divider: {
      width: "100%",
      height: 2,
      backgroundColor: "#ffffff",
    },
    cardBody: {
      height: bottomHeight,
      backgroundColor: ORANGE,
      paddingHorizontal: 10,
      paddingVertical: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    cardText: {
      width: "100%",
      fontSize: 15,
      lineHeight: 20,
      fontWeight: "800",
      color: "#ffffff",
      textAlign: "center",
    },
    subtitleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      marginTop: 6,
    },
    subtitleText: {
      textAlign: "center",
      fontSize: 12,
      fontWeight: "900",
      color: "#ffffff",
    },
  });

  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={onPress}>
      {/* Image Section */}
      <View style={styles.imageWrap}>
        {imageUri ? (
          <ExpoImage
            source={{ uri: imageUri }}
            style={styles.image}
            contentFit="cover"
            transition={0}
            cachePolicy={cachePolicy}
            placeholder={blurhash ? { blurhash } : undefined}
            placeholderContentFit="cover"
            priority="high"
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Feather name={placeholderIcon} size={26} color={ORANGE} />
          </View>
        )}
      </View>

      {/* Divider */}
      <View style={styles.divider} />

      {/* Bottom Section - Fixed Height */}
      <View style={styles.cardBody}>
        <Text style={styles.cardText} numberOfLines={2}>
          {title}
        </Text>
        
        {subtitle && (
          <View style={styles.subtitleRow}>
            {showSubtitleIcon && (
              <Feather name="layers" size={14} color="#ffffff" />
            )}
            <Text style={styles.subtitleText}>{subtitle}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

/* ========================= EXPORT CONSTANTS ========================= */

export {
  STANDARD_CARD_W,
  STANDARD_CARD_H,
  STANDARD_IMAGE_H,
  STANDARD_GAP,
  STANDARD_H_PADDING,
};