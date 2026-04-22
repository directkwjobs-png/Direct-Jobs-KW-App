const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'app', '_layout.tsx');
let content = fs.readFileSync(filePath, 'utf8');

// The replacement code block
const newSplashBlock = `import AnimatedReanimated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  runOnJS,
  Easing as ReanimatedEasing,
} from "react-native-reanimated";
import { Image as ExpoImage } from "expo-image";

// ✅ Splash duration
const SPLASH_DURATION_MS = 1400;
const ORANGE = "#fb8c00"; // Matches exact app.json splash color

function AppIntroSplash({
  onFinish,
  durationMs = SPLASH_DURATION_MS,
}: {
  onFinish: () => void;
  durationMs?: number;
}) {
  const [fontsLoaded] = useFonts({
    Nunito_900Black,
    Nunito_700Bold,
  });

  const scale = useSharedValue(0.85); // Start slightly smaller
  const opacity = useSharedValue(0);
  const containerOpacity = useSharedValue(1);

  useEffect(() => {
    RNStatusBar.setHidden(true);
    
    // Entrance: Professional fade and 'spring up' (Framer Motion style)
    opacity.value = withTiming(1, { duration: 450, easing: ReanimatedEasing.out(ReanimatedEasing.cubic) });
    scale.value = withSpring(1, {
      damping: 14,
      stiffness: 120,
      mass: 0.8
    });

    // Exit: Subtle zoom in and fade entire container to reveal app
    const exitTime = Math.max(durationMs - 400, 500); 
    const timer = setTimeout(() => {
      scale.value = withTiming(1.15, { duration: 400, easing: ReanimatedEasing.inOut(ReanimatedEasing.quad) });
      containerOpacity.value = withTiming(0, { duration: 400, easing: ReanimatedEasing.inOut(ReanimatedEasing.quad) }, (finished) => {
        if (finished) {
          runOnJS(RNStatusBar.setHidden)(false);
          runOnJS(onFinish)();
        }
      });
    }, exitTime);

    return () => clearTimeout(timer);
  }, [durationMs, opacity, scale, containerOpacity, onFinish]);

  const animatedLogoStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const animatedContainerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  if (!fontsLoaded) return <View style={splashIntroStyles.root} />;

  return (
    <AnimatedReanimated.View style={[splashIntroStyles.root, animatedContainerStyle]}>
      <RNStatusBar hidden />
      <AnimatedReanimated.View style={animatedLogoStyle}>
        <ExpoImage 
          source={require('@/assets/images/splash-icon.png')} 
          style={splashIntroStyles.logo}
          contentFit="contain"
          transition={300}
        />
      </AnimatedReanimated.View>
    </AnimatedReanimated.View>
  );
}

const splashIntroStyles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
  },
  logo: {
    width: Dimensions.get("window").width * 0.55,
    height: Dimensions.get("window").width * 0.55,
  }
});`;

// Regex to find and replace everything from // ✅ Splash duration to splashIntroStyles definition 
// right before // ════════════════════ NAV
const regex = /\/\/ ✅ Splash duration[\s\S]*?const splashIntroStyles = StyleSheet\.create\({[\s\S]*?}\);/m;

if (regex.test(content)) {
  content = content.replace(regex, newSplashBlock);
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('Successfully replaced AppIntroSplash.');
} else {
  console.error('Could not find the target code block.');
}
