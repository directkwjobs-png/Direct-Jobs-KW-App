import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Platform,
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
const STANDARD_IMAGE_H = 105; // 70% of card height for the clean split look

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
  /** If true, renders a 100% image graphic banner with no text container */
  imageOnly?: boolean;
  /** Custom card width (defaults to calculated responsive width) */
  cardWidth?: number;
  /** Custom card height (defaults to 150) */
  cardHeight?: number;
  /** Custom image height (defaults to 105) */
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
  imageOnly = false,
  cardWidth = STANDARD_CARD_W,
  cardHeight = STANDARD_CARD_H,
  imageHeight = STANDARD_IMAGE_H,
  placeholderIcon = "image",
  placeholderBg = "#FFF7ED",
  blurhash,
  cachePolicy = "memory-disk",
}: UnifiedCardProps) {
  const trimmedTitle = (title || "").trim();
  const isLongTitle = trimmedTitle.length > 20;
  // Adjusted font sizes to fit comfortably in the clean split text area
  const titleFontSize = isRTL ? (isLongTitle ? 12 : 13) : (isLongTitle ? 12 : 13);
  const titleLineHeight = isRTL ? (isLongTitle ? 18 : 20) : (isLongTitle ? 16 : 18);

  const actualImageHeight = imageOnly ? cardHeight : imageHeight;

  const styles = StyleSheet.create({
    card: {
      width: cardWidth,
      height: cardHeight,
      backgroundColor: "#ffffff",
      borderRadius: 18,
      borderWidth: 1,
      borderColor: "rgba(17,24,39,0.05)",
      overflow: "hidden",
      elevation: 4,
      shadowColor: "#000",
      shadowOpacity: 0.08,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
    },
    imageWrap: {
      width: "100%",
      height: actualImageHeight,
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
    textContainer: {
      flex: 1,
      width: "100%",
      backgroundColor: ORANGE,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    cardText: {
      width: "100%",
      fontSize: titleFontSize,
      lineHeight: titleLineHeight,
      color: "#ffffff",
      textAlign: "center",
      fontFamily: isRTL ? 'Almarai-ExtraBold' : 'Inter-Bold',
      fontWeight: undefined,
      letterSpacing: isRTL ? 0 : 0.15,
    },
    subtitleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      marginTop: 2,
    },
    subtitleText: {
      textAlign: "center",
      fontSize: isRTL ? 11 : 11,
      color: "rgba(255,255,255,0.85)",
      fontFamily: isRTL ? 'Almarai-Bold' : 'Inter-Bold',
      fontWeight: undefined,
    },
  });

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.9}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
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

      {/* Text Section (Conditionally Rendered) */}
      {!imageOnly && (
        <View style={styles.textContainer}>
          <Text style={styles.cardText} numberOfLines={subtitle ? 1 : 2}>
            {title}
          </Text>

          {subtitle && (
            <View style={styles.subtitleRow}>
              {showSubtitleIcon && (
                <Feather name="layers" size={12} color="rgba(255,255,255,0.85)" />
              )}
              <Text style={styles.subtitleText} numberOfLines={1}>
                {subtitle}
              </Text>
            </View>
          )}
        </View>
      )}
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
