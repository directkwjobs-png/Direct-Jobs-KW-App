import React, { useEffect, useRef, useState, useMemo } from "react";
import { StyleSheet, Dimensions, Animated, Easing, View, Image, Text } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

// Defensive import for expo-video
let ExpoVideo: any = null;
try {
  ExpoVideo = require("expo-video");
} catch (e) {
  console.warn("expo-video native module not found, falling back to image splash.");
}

const { width, height } = Dimensions.get("window");

interface VideoSplashProps {
  onFinish: () => void;
}

const VideoSplash: React.FC<VideoSplashProps> = ({ onFinish }) => {
  const [videoFinished, setVideoFinished] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const isNativeModuleAvailable = !!(ExpoVideo && ExpoVideo.useVideoPlayer);

  // We use useMemo or conditional logic to avoid calling hooks if the module is missing
  // However, hooks must be called at the top level. We'll use a dummy hook if missing.
  const player = isNativeModuleAvailable 
    ? ExpoVideo.useVideoPlayer(require("../../assets/videos/Direct Jobs intro animation.mp4"), (p: any) => {
        p.loop = false;
        p.play();
      })
    : null;

  useEffect(() => {
    // If native module is missing, just show the splash for 3 seconds and finish
    if (!isNativeModuleAvailable) {
      const timer = setTimeout(() => {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 600,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start(() => {
          onFinish();
        });
      }, 3000);
      return () => clearTimeout(timer);
    }

    if (!player) return;

    const playToEndSubscription = player.addListener("playToEnd", () => {
      if (!videoFinished) {
        setVideoFinished(true);
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 600,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start(() => {
          onFinish();
        });
      }
    });

    const safetyTimeout = setTimeout(() => {
      if (!videoFinished) {
        setVideoFinished(true);
        onFinish();
      }
    }, 12000);

    return () => {
      if (playToEndSubscription) playToEndSubscription.remove();
      clearTimeout(safetyTimeout);
    };
  }, [player, videoFinished, fadeAnim, onFinish, isNativeModuleAvailable]);

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      {isNativeModuleAvailable && player ? (
        <ExpoVideo.VideoView
          player={player}
          style={styles.video}
          contentFit="cover"
          nativeControls={false}
        />
      ) : (
        <LinearGradient
          colors={["#FFEDC7", "#FD8D08"]}
          style={styles.fallbackContainer}
        >
          {/* Fallback to a logo or placeholder image */}
          <Image 
            source={require("../../assets/images/splash-icon.png")} 
            style={styles.fallbackLogo}
            resizeMode="contain"
          />
          <Text style={styles.fallbackText}>Direct Jobs</Text>
        </LinearGradient>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#f57c00",
    zIndex: 9999,
    alignItems: "center",
    justifyContent: "center",
  },
  video: {
    width: width,
    height: height,
  },
  fallbackContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    height: "100%",
  },
  fallbackLogo: {
    width: width * 0.48,
    height: width * 0.48,
    tintColor: "#ffffff",
  },
  fallbackText: {
    marginTop: 18,
    fontSize: 26,
    color: "#ffffff",
    fontFamily: "Inter-Bold",
    letterSpacing: 0.5,
    textAlign: "center",
  },
});

export default VideoSplash;
