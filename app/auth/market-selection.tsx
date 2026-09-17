import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ImageBackground,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useI18n } from "@/i18n/I18nProvider";
import { Brand } from "@/src/theme/designTokens";
import { useMarket } from "@/contexts/MarketContext";

export default function MarketSelectionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: string }>();
  const accountType = params.type || "jobseeker"; // 'company' or 'jobseeker'

  const { lang, setLanguage, dir } = useI18n();
  const { countries, setCountry, isLoading } = useMarket();

  const [selectedMarketCode, setSelectedMarketCode] = useState<string | null>(null);

  const toggleLanguage = () => {
    setLanguage(lang === "en" ? "ar" : "en");
  };

  const handleNext = async () => {
    if (!selectedMarketCode) return;
    
    // Set global market
    await setCountry(selectedMarketCode);

    // Navigate to respective registration page
    if (accountType === "company") {
      router.push("/auth/company-register" as any);
    } else {
      router.push("/auth/register" as any);
    }
  };

  const isRTL = dir === "rtl";
  const dirText = useMemo(() => ({ textAlign: isRTL ? ("right" as const) : ("left" as const) }), [isRTL]);
  const dirRow = useMemo(() => ({ flexDirection: isRTL ? ("row-reverse" as const) : ("row" as const) }), [isRTL]);
  const isAr = lang === "ar";

  const F = useMemo(
    () => ({
      black: { fontFamily: isAr ? "Cairo-Black" : "Inter-Black" },
      bold: { fontFamily: isAr ? "Cairo-Bold" : "Inter-Bold" },
      semibold: { fontFamily: isAr ? "Cairo-SemiBold" : "Inter-SemiBold" },
      medium: { fontFamily: isAr ? "Cairo-Medium" : "Inter-Medium" },
      regular: { fontFamily: isAr ? "Cairo-Regular" : "Inter-Regular" },
    }),
    [isAr]
  );

  // Dynamic Title based on account type
  const title = useMemo(() => {
    if (accountType === "company") {
      return isAr ? "في أي دولة تقع شركتك؟" : "Which country is your company in?";
    }
    return isAr ? "في أي دولة تبحث عن عمل؟" : "In which country do you seek employment?";
  }, [accountType, isAr]);

  const nextText = isAr ? "التالي" : "Next";

  return (
    <ImageBackground 
      source={require("@/assets/images/onboarding/bg.png")} 
      style={styles.container}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.safeArea}>
        
        {/* Header - Language Toggle */}
        <View style={styles.header}>
          <TouchableOpacity onPress={toggleLanguage} style={styles.langBtn}>
            <Feather name="globe" size={16} color="black" style={styles.langIcon} />
            <Text style={[styles.langText, F.bold]}>{lang === "en" ? "العربية" : "English"}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView 
          style={{ flex: 1 }} 
          contentContainerStyle={styles.scrollContent} 
          showsVerticalScrollIndicator={false}
        >
          {/* Logo Section */}
          <View style={styles.logoContainer}>
            <Image
              source={require("@/assets/images/logo-color.png")}
              style={styles.logoImage}
              resizeMode="contain"
              defaultSource={require("@/assets/images/icon.png")}
            />
          </View>

          {/* Main Content */}
          <View style={styles.content}>
            <Text style={[styles.title, dirText, F.bold]}>{title}</Text>

            {isLoading ? (
              <ActivityIndicator size="large" color={Brand.primary} />
            ) : (
              countries.map((market) => (
                <TouchableOpacity 
                  key={market.market_code}
                  style={[styles.optionCard, selectedMarketCode === market.market_code && styles.optionCardSelected]}
                  onPress={() => setSelectedMarketCode(market.market_code)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.optionContent, dirRow]}>
                    <Text style={styles.flagText}>{market.flag_emoji}</Text>
                    <Text style={[styles.optionText, dirText, F.bold]}>
                      {isAr ? market.name_ar : market.name_en}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        </ScrollView>

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity 
            style={[styles.nextButton, (!selectedMarketCode || isLoading) && styles.nextButtonDisabled]}
            onPress={handleNext}
            disabled={!selectedMarketCode || isLoading}
          >
            <Text style={[styles.nextButtonText, F.bold]}>{nextText}</Text>
          </TouchableOpacity>
        </View>

      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: 20,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingBottom: 20,
  },
  header: {
    alignItems: "flex-start",
    paddingTop: 10,
    marginBottom: 10,
  },
  langBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.5)",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.1)",
  },
  langIcon: {
    marginRight: 6,
  },
  langText: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#000",
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 30,
    marginTop: 20,
  },
  logoImage: {
    width: "100%",
    height: 180,
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "right",
    marginBottom: 30,
    color: "#000",
  },
  content: {
    justifyContent: "center",
  },
  optionCard: {
    backgroundColor: "rgba(255, 255, 255, 0.4)",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.1)",
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  optionCardSelected: {
    borderColor: Brand.primary,
    borderWidth: 2,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
  },
  optionContent: {
    alignItems: "center",
  },
  flagText: {
    fontSize: 24,
  },
  optionText: {
    fontSize: 18,
    fontWeight: "600",
    marginHorizontal: 12,
    flex: 1,
  },
  footer: {
    paddingBottom: 20,
  },
  nextButton: {
    backgroundColor: Brand.primary,
    paddingVertical: 16,
    borderRadius: 15,
    alignItems: "center",
  },
  nextButtonDisabled: {
    opacity: 0.5,
  },
  nextButtonText: {
    color: "#FFF",
    fontSize: 18,
    fontWeight: "bold",
  },
});
