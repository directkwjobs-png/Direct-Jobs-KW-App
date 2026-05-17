import { Link, Stack } from "expo-router";
import { StyleSheet, Text } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useT } from "@/i18n/I18nProvider";

export default function NotFoundScreen() {
  const t = useT();

  return (
    <>
      <Stack.Screen
        options={{
          title: t("notFound.headerTitle"),
          headerShown: true,
        }}
      />

      <LinearGradient colors={["#1a237e", "#3949ab"]} style={styles.container}>
        <Text style={styles.title}>{t("notFound.title")}</Text>

        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>{t("notFound.backHome")}</Text>
        </Link>
      </LinearGradient>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: "700" as const,
    color: "#fff",
    marginBottom: 20,
  },
  link: {
    marginTop: 15,
    paddingVertical: 15,
    paddingHorizontal: 30,
    backgroundColor: "#ffd700",
    borderRadius: 25,
  },
  linkText: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#1a237e",
  },
});

