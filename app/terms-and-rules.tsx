// app/terms-and-rules.tsx

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  StatusBar,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";

import { useI18n, useT } from "@/i18n/I18nProvider";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/src/lib/supabase";

const ORANGE = "#f57c00";

// ✅ Edge Function (بدل upsert مباشر)
const ACCEPT_TERMS_FN = "accept_terms";

// ✅ Fix: منع قلب الأرقام في RTL
const LRM = "\u200E"; // Left-to-Right Mark
const forceLtr = (s: string) => `${LRM}${String(s ?? "").trim()}${LRM}`;

type LegalDocRow = {
  version: string;
  title_ar: string | null;
  title_en: string | null;
  body_ar: string | null;
  body_en: string | null;
  // ملاحظة: ممكن يكون عندك حقول إضافية، ما بتأثر
};

type LegalDoc = {
  version: string;
  title: string;
  body: string;
};

type Block =
  | { type: "h1" | "h2" | "h3" | "p"; text: string; key: string }
  | { type: "bullet"; text: string; key: string }
  | { type: "number"; num: string; text: string; key: string };

function isLikelyLtrValue(s: string) {
  // أرقام/إيميل/علامة + غالباً لازم LTR داخل RTL
  return /[0-9@+]/.test(s);
}

function parseBlocks(raw: string): Block[] {
  const text = String(raw ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\t/g, "  ");

  const lines = text.split("\n");

  const blocks: Block[] = [];
  let keyIndex = 0;

  for (const lineRaw of lines) {
    const line = lineRaw.trim();
    if (!line) continue;

    // Headings (Markdown-like)
    if (line.startsWith("### ")) {
      blocks.push({ type: "h3", text: line.replace(/^###\s+/, ""), key: `b${keyIndex++}` });
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push({ type: "h2", text: line.replace(/^##\s+/, ""), key: `b${keyIndex++}` });
      continue;
    }
    if (line.startsWith("# ")) {
      blocks.push({ type: "h1", text: line.replace(/^#\s+/, ""), key: `b${keyIndex++}` });
      continue;
    }

    // Bullets
    if (line.startsWith("- ") || line.startsWith("• ") || line.startsWith("* ")) {
      blocks.push({
        type: "bullet",
        text: line.replace(/^(-|\*|•)\s+/, ""),
        key: `b${keyIndex++}`,
      });
      continue;
    }

    // Numbered list
    const m = line.match(/^(\d+)\.\s+(.*)$/);
    if (m) {
      blocks.push({
        type: "number",
        num: m[1],
        text: m[2],
        key: `b${keyIndex++}`,
      });
      continue;
    }

    // Paragraph
    blocks.push({ type: "p", text: lineRaw.trim(), key: `b${keyIndex++}` });
  }

  return blocks;
}

function groupIntoSections(blocks: Block[]) {
  // كل ما شفنا h2 نبدأ Card جديد
  const sections: { title?: string; blocks: Block[] }[] = [];
  let current: { title?: string; blocks: Block[] } | null = null;

  for (const b of blocks) {
    if (b.type === "h2") {
      if (current && current.blocks.length) sections.push(current);
      current = { title: b.text, blocks: [] };
      continue;
    }
    if (!current) current = { blocks: [] };
    current.blocks.push(b);
  }

  if (current && current.blocks.length) sections.push(current);
  if (!sections.length) sections.push({ blocks });

  return sections;
}

export default function TermsAndRulesScreen() {
  const router = useRouter();
  const t = useT();
  const { dir } = useI18n();
  const { user } = useAuth();

  const isRTL = dir === "rtl";

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      }) as const,
    [isRTL]
  );

  const dirRow = useMemo(
    () => ({ flexDirection: isRTL ? "row-reverse" : "row" }) as const,
    [isRTL]
  );

  const [accepted, setAccepted] = useState(false);
  const [saving, setSaving] = useState(false);

  // ✅ legal doc from DB (الشروط + الخصوصية ضمنها)
  const [doc, setDoc] = useState<LegalDoc | null>(null);
  const [docLoading, setDocLoading] = useState(true);

  // ✅ نسخة الشروط تأتي من الداتا بيز (version)
  const termsVersion = doc?.version || "";

  // ✅ جلب نص الشروط/الخصوصية من الداتا بيز
  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        setDocLoading(true);

        // جدول النصوص القانونية: app_legal_documents
        // لازم يكون فيه: kind, version, title_ar/title_en, body_ar/body_en, is_active
        const { data, error } = await supabase
          .from("app_legal_documents")
          .select("version,title_ar,title_en,body_ar,body_en")
          .eq("kind", "terms") // ✅ terms يحتوي الشروط + الخصوصية معاً عندك
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle<LegalDocRow>();

        if (error || !data) throw error;

        const title = (isRTL ? data.title_ar : data.title_en) || t("termSs.header.title");
        const body = (isRTL ? data.body_ar : data.body_en) || "";

        if (!mounted) return;
        setDoc({
          version: String(data.version || "").trim(),
          title,
          body,
        });
      } catch (e) {
        console.log("[legal] load doc error:", e);
        if (!mounted) return;

        // fallback: ما نخلي الصفحة فاضية
        setDoc({
          version: "v1",
          title: t("termSs.header.title"),
          body:
            isRTL
              ? "تعذر تحميل النص من قاعدة البيانات. الرجاء التأكد من جدول app_legal_documents ومن وجود سجل is_active=true."
              : "Failed to load legal text from database. Please verify app_legal_documents has an active record (is_active=true).",
        });
      } finally {
        if (mounted) setDocLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [isRTL, t]);

  // ✅ تحميل حالة الموافقة من جدول app_terms_acceptances (Read فقط)
  useEffect(() => {
    if (!user?.id || !termsVersion) {
      setAccepted(false);
      return;
    }

    let mounted = true;

    (async () => {
      try {
        const { data } = await supabase
          .from("app_terms_acceptances")
          .select("terms_version")
          .eq("user_id", user.id)
          .eq("terms_version", termsVersion)
          .maybeSingle();

        if (!mounted) return;
        setAccepted(!!data);
      } catch {
        if (!mounted) return;
        setAccepted(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [user?.id, termsVersion]);

  const handleAccept = useCallback(async () => {
    if (!user?.id) {
      Alert.alert(t("common.alert.warningTitle"), t("termSs.accept.loginRequired"));
      return;
    }
    if (!termsVersion) {
      Alert.alert(t("common.alert.errorTitle"), t("termSs.accept.failed"));
      return;
    }
    if (accepted || saving) return;

    try {
      setSaving(true);

      // ✅ WRITE عبر Edge Function
      const { error } = await supabase.functions.invoke(ACCEPT_TERMS_FN, {
        body: { terms_version: termsVersion },
      });

      if (error) {
        console.log("[terms] accept fn error:", error);
        Alert.alert(t("common.alert.errorTitle"), t("termSs.accept.failed"));
        return;
      }

      setAccepted(true);
      Alert.alert(t("terms.accept.successTitle"), t("termSs.accept.successMsg"));
    } catch (e) {
      console.log("[terms] accept exception:", e);
      Alert.alert(t("common.alert.errorTitle"), t("termSs.accept.failed"));
    } finally {
      setSaving(false);
    }
  }, [user?.id, t, accepted, saving, termsVersion]);

  const blocks = useMemo(() => parseBlocks(doc?.body || ""), [doc?.body]);
  const sections = useMemo(() => groupIntoSections(blocks), [blocks]);

  const renderBlockText = (text: string, style: any) => {
    const trimmed = String(text ?? "").trim();

    // إذا RTL وفيه أرقام/إيميل نخليه LTR حتى ما ينقلب
    if (isRTL && isLikelyLtrValue(trimmed)) {
      return (
        <Text style={[styles.ltrValue, { marginTop: 6 }]}>{forceLtr(trimmed)}</Text>
      );
    }

    return <Text style={style}>{trimmed}</Text>;
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        translucent={Platform.OS === "android"}
        backgroundColor="transparent"
      />

      {/* Header */}
      <SafeAreaView edges={["top"]} style={styles.headerContainer}>
        <View style={[styles.header, dirRow]}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
            activeOpacity={0.8}
          >
            <Feather
              name="arrow-left"
              size={20}
              color="#333333"
              style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
            />
          </TouchableOpacity>

          <View style={[styles.headerTitleWrap, { flexDirection: isRTL ? "row-reverse" : "row" }]}>
            <Feather name="file-text" size={18} color="#111111" />
            <Text style={[styles.headerTitle, dirText]} numberOfLines={1}>
              {doc?.title || t("termSs.header.title")}
            </Text>
          </View>

          {/* placeholder لتوازن الهيدر */}
          <View style={{ width: 36, height: 36 }} />
        </View>
      </SafeAreaView>

      {/* Content */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 0 }}
        showsVerticalScrollIndicator={false}
      >
        {docLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={ORANGE} />
            <Text style={[styles.loadingText, dirText]}>
              {t("common.loading") || (isRTL ? "جاري التحميل..." : "Loading...")}
            </Text>
          </View>
        ) : (
          <>
            {/* إذا النص ما فيه ## فبيطلع كـ Card واحد */}
            {sections.map((sec, idx) => (
              <View key={`sec-${idx}`} style={styles.sectionCard}>
                {sec.title ? (
                  <Text style={[styles.sectionMainTitle, dirText]}>{sec.title}</Text>
                ) : null}

                {sec.blocks.map((b) => {
                  if (b.type === "h1") {
                    return (
                      <Text key={b.key} style={[styles.h1, dirText]}>
                        {b.text}
                      </Text>
                    );
                  }
                  if (b.type === "h3") {
                    return (
                      <Text key={b.key} style={[styles.h3, dirText]}>
                        {b.text}
                      </Text>
                    );
                  }
                  if (b.type === "bullet") {
                    return (
                      <View key={b.key} style={[styles.listRow, dirRow]}>
                        <Text style={[styles.bulletDot, dirText]}>•</Text>
                        <View style={{ flex: 1 }}>
                          {renderBlockText(b.text, [styles.paragraph, dirText])}
                        </View>
                      </View>
                    );
                  }
                  if (b.type === "number") {
                    return (
                      <View key={b.key} style={[styles.listRow, dirRow]}>
                        <Text style={[styles.numberDot, dirText]}>
                          {isRTL ? forceLtr(`${b.num}.`) : `${b.num}.`}
                        </Text>
                        <View style={{ flex: 1 }}>
                          {renderBlockText(b.text, [styles.paragraph, dirText])}
                        </View>
                      </View>
                    );
                  }
                  // paragraph
                  return (
                    <View key={b.key} style={{ marginTop: 6 }}>
                      {renderBlockText(b.text, [styles.paragraph, dirText])}
                    </View>
                  );
                })}
              </View>
            ))}
          </>
        )}
      </ScrollView>

      {/* Footer زر الموافقة */}
      <View style={styles.footer}>
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleAccept}
          disabled={accepted || saving}
          style={[styles.acceptBtnWrap, { opacity: accepted ? 0.7 : 1 }]}
        >
          <LinearGradient colors={[ORANGE, "#ff9800"]} style={styles.acceptBtnGrad}>
            <Text style={styles.acceptBtnText}>
              {accepted
                ? t("termSs.accept.accepted")
                : saving
                ? t("termSs.accept.saving")
                : t("termSs.accept.button")}
            </Text>
          </LinearGradient>
        </TouchableOpacity>

        {accepted ? (
          <Text style={[styles.acceptedNote, dirText]}>{t("termSs.accept.alreadyAccepted")}</Text>
        ) : null}

        {/* (اختياري) عرض نسخة الشروط الحالية */}
        {!!termsVersion ? (
          <Text style={[styles.versionNote, dirText]}>
            {isRTL ? `نسخة المستند: ${forceLtr(termsVersion)}` : `Document version: ${termsVersion}`}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F7F7F7" },

  headerContainer: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    paddingBottom: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
    justifyContent: "space-between",
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitleWrap: {
    alignItems: "center",
    gap: 8,
    flex: 1,
    justifyContent: "center",
  },
  headerTitle: { fontSize: 16, fontFamily: "Cairo-Bold", color: "#111111" },

  content: { flex: 1 },

  loadingBox: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(15,23,42,0.04)",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  loadingText: { fontSize: 12.5, color: "#4b5563", fontFamily: "Cairo-Bold" },

  sectionCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(15,23,42,0.04)",
  },

  sectionMainTitle: {
    fontSize: 15,
    fontFamily: "Cairo-Bold",
    color: "#111827",
    marginBottom: 10,
  },

  h1: {
    fontSize: 16,
    fontFamily: "Cairo-Bold",
    color: "#111827",
    marginBottom: 8,
  },
  h3: {
    fontSize: 13,
    fontFamily: "Cairo-Bold",
    color: "#111827",
    marginTop: 10,
    marginBottom: 4,
  },

  paragraph: { fontSize: 12.5, color: "#4b5563", lineHeight: 20, fontFamily: "Cairo-Regular" },

  listRow: {
    marginTop: 6,
    alignItems: "flex-start",
    gap: 8,
  },
  bulletDot: {
    fontSize: 14,
    fontFamily: "Cairo-Bold",
    color: "#111827",
    marginTop: 1,
    width: 18,
    textAlign: "center",
  },
  numberDot: {
    fontSize: 12.5,
    fontFamily: "Cairo-Bold",
    color: "#111827",
    marginTop: 1,
    width: 24,
    textAlign: "center",
  },

  // ✅ LTR values
  ltrValue: {
    writingDirection: "ltr",
    textAlign: "left",
    color: "#4b5563",
    fontSize: 12.5,
    lineHeight: 20,
    fontFamily: "Cairo-Bold",
  },

  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    paddingBottom: 18,
    backgroundColor: "#F7F7F7",
    borderTopWidth: 1,
    borderTopColor: "rgba(15,23,42,0.06)",
  },
  acceptBtnWrap: {
    borderRadius: 999,
    overflow: "hidden",
  },
  acceptBtnGrad: {
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  acceptBtnText: {
    color: "#fff",
    fontFamily: "Cairo-Bold",
    fontSize: 14,
  },
  acceptedNote: {
    marginTop: 10,
    color: "#16a34a",
    fontFamily: "Cairo-Bold",
    fontSize: 12.5,
  },
  versionNote: {
    marginTop: 6,
    color: "#6b7280",
    fontFamily: "Cairo-Regular",
    fontSize: 11.5,
  },
});

export {};

