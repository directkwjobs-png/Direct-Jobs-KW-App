// app/edit.tsx
import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  StatusBar,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as FileSystem from "expo-file-system/legacy";

import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/src/lib/supabase";
import { useI18n, useT } from "@/i18n/I18nProvider";

const ORANGE = "#fd8d08";
const PROFILE_TABLE = "app_profiles";
const BUCKET = "applications";
const FN_MODERATE_IMAGE = "moderate_image";

const COLP = {
  id: "id",
  fullName: "full_name",
  phone: "phone",
} as const;

function normalizeSpaces(s: string) {
  return (s || "").replace(/\s+/g, " ").trim();
}
function isValidFullName(s: string) {
  const v = normalizeSpaces(s);
  return v.length >= 2;
}

// File name safety helper from my-ads edit
function safeFileName(name: string) {
  return name.replace(/[^\w.-]+/g, "").replace(/\+/g, "_").slice(0, 120);
}

async function ensureUploadsDir() {
  const base = FileSystem.documentDirectory;
  if (!base) throw new Error("No storage directory");
  const dir = `${base}uploads/`;
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  return dir;
}

async function persistPickedAsset(asset: any, fallbackName: string) {
  const from = asset?.fileCopyUri || asset?.uri;
  const name = safeFileName(asset?.name || fallbackName);
  if (!from) throw new Error("No file uri");
  if (Platform.OS === "web") return from;
  const dir = await ensureUploadsDir();
  const to = `${dir}${Date.now()}_${name}`;
  try {
    await FileSystem.copyAsync({ from, to });
    return to;
  } catch {
    const base64 = await FileSystem.readAsStringAsync(from, { encoding: "base64" as any });
    await FileSystem.writeAsStringAsync(to, base64, { encoding: "base64" as any });
    return to;
  }
}

async function fileUriToUint8Array(uri: string): Promise<Uint8Array> {
  try {
    const res = await fetch(uri);
    if (res.ok) return new Uint8Array(await res.arrayBuffer());
  } catch {}
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: "base64" as any });
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function imageUriToModerationDataUrl(uri: string) {
  if (Platform.OS === "web") {
    if (uri.startsWith("data:")) return uri;
    if (uri.startsWith("http")) return uri;
    const res = await fetch(uri);
    const blob = await res.blob();
    const b64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read image"));
      reader.onloadend = () => {
        const out = String(reader.result || "");
        const part = out.includes(",") ? out.split(",")[1] : "";
        resolve(part);
      };
      reader.readAsDataURL(blob);
    });
    return `data:${blob.type || "image/jpeg"};base64,${b64}`;
  }

  const manipulated = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 512 } }],
    { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true }
  );

  if (!manipulated.base64) throw new Error("No base64 produced for moderation");
  return `data:image/jpeg;base64,${manipulated.base64}`;
}

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, refreshSession } = useAuth();
  const t = useT();
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const [initialLoading, setInitialLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form states
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cityCountry, setCityCountry] = useState("");
  const [bio, setBio] = useState("");
  const [experience, setExperience] = useState("");
  const [skills, setSkills] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [github, setGithub] = useState("");

  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [pickedAvatar, setPickedAvatar] = useState<{ uri: string; name: string; mime?: string } | null>(null);
  const [isCheckingImage, setIsCheckingImage] = useState(false);

  const dirText = useMemo(
    () =>
      ({
        textAlign: isRTL ? "right" : "left",
        writingDirection: isRTL ? "rtl" : "ltr",
      }) as const,
    [isRTL]
  );

  const dirRow = useMemo(
    () => ({ flexDirection: isRTL ? "row-reverse" : "row" } as const),
    [isRTL]
  );

  useEffect(() => {
    if (!user) {
      router.replace({ pathname: "/auth/login", params: { next: "/edit" } } as any);
    }
  }, [user, router]);

  const loadProfile = useCallback(async () => {
    if (!user?.id) return;

    setInitialLoading(true);
    try {
      const { data: authUserRes } = await supabase.auth.getUser();
      const authUser = authUserRes.user;
      const metadata = authUser?.user_metadata || {};

      const authEmail = (authUser?.email || (user.email as string) || "").trim();
      setEmail(authEmail);

      const { data: dbData, error } = await supabase
        .from(PROFILE_TABLE)
        .select(`${COLP.fullName}, ${COLP.phone}, country_of_residency`)
        .eq(COLP.id, user.id)
        .maybeSingle();

      const dbName = dbData?.[COLP.fullName] || metadata.full_name || metadata.display_name || "";
      const dbPhone = dbData?.[COLP.phone] || metadata.phone || "";
      const dbCountry = dbData?.country_of_residency || metadata.country_of_residency || "";

      // Split Name into First & Last visually
      const nameParts = normalizeSpaces(dbName).split(" ");
      const fName = nameParts[0] || "";
      const lName = nameParts.slice(1).join(" ") || "";
      setFirstName(fName);
      setLastName(lName);

      setPhone(dbPhone);
      setCityCountry(dbCountry);

      // Load additional fields from user metadata
      setJobTitle(metadata.job_title || "");
      setBio(metadata.bio || "");
      setExperience(metadata.experience_years !== undefined && metadata.experience_years !== null ? String(metadata.experience_years) : "");
      setSkills(metadata.skills || "");
      setLinkedin(metadata.linkedin || "");
      setGithub(metadata.github || "");

      const loadedAvatar = metadata.avatar_url || metadata.avatar || null;
      setAvatarUri(loadedAvatar);

    } catch (e: any) {
      console.warn("[edit-profile] loadProfile exception:", e?.message || e);
    } finally {
      setInitialLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    loadProfile();
  }, [user?.id, loadProfile]);

  const mediaTypes = (ImagePicker as any).MediaType?.Images ?? ImagePicker.MediaTypeOptions.Images;

  const pickAvatar = useCallback(async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
      mediaTypes,
    });

    if (!r.canceled && r.assets?.[0]) {
      const a = r.assets[0];
      const uri = await persistPickedAsset({ uri: a.uri, name: (a as any).fileName || "photo.jpg" }, "photo.jpg");
      
      const bad = ["nude", "naked", "sex", "boobs", "xxx"];
      const n = ((a as any).fileName || "photo.jpg").toLowerCase();
      if (bad.some((w) => n.includes(w))) {
        Alert.alert(
          t("jobs.application.alerts.imageRejectedTitle", { defaultValue: "الصورة مرفوضة" }),
          t("jobs.application.alerts.imageRejectedBody", { defaultValue: "رجاءً اختر صورة محترمة." })
        );
        return;
      }

      setIsCheckingImage(true);
      try {
        const dataUrlOrUrl = await imageUriToModerationDataUrl(uri);
        const { data: modRes, error: modErr } = await supabase.functions.invoke(FN_MODERATE_IMAGE, {
          body: { image: dataUrlOrUrl }
        });

        if (modErr || modRes?.flagged) {
          Alert.alert(
            t("jobs.application.alerts.imageRejectedTitle", { defaultValue: "الصورة مرفوضة" }),
            t("jobs.application.alerts.imageRejectedBody", { defaultValue: "رجاءً اختر صورة محترمة." })
          );
          return;
        }
      } catch (e) {
        console.warn("[edit-profile] Image moderation failed (non-critical, continuing):", e);
      } finally {
        setIsCheckingImage(false);
      }

      setPickedAvatar({
        uri,
        name: safeFileName((a as any).fileName || "photo.jpg"),
        mime: (a as any).mimeType || "image/jpeg"
      });
      setAvatarUri(uri);
    }
  }, [mediaTypes, t]);

  const handleSave = useCallback(async () => {
    if (!user?.id) return;

    const fName = firstName.trim();
    const lName = lastName.trim();
    const combinedName = `${fName} ${lName}`.trim();

    if (!fName || !lName) {
      Alert.alert(t("common.alert.warningTitle"), t("editProfile.alerts.enterFullName"));
      return;
    }

    setIsSaving(true);
    try {
      let finalAvatarUrl = avatarUri;

      // 1. Upload picked avatar if any
      if (pickedAvatar) {
        const ext = pickedAvatar.name.split(".").pop() || "jpg";
        const safeName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const storagePath = `avatars/${user.id}/${safeName}`;
        const contentType = pickedAvatar.mime || "image/jpeg";

        const bytes = await fileUriToUint8Array(pickedAvatar.uri);
        const { error: upErr } = await supabase.storage
          .from(BUCKET)
          .upload(storagePath, bytes, { contentType, upsert: true });

        if (upErr) {
          console.warn("[edit-profile] Storage upload error:", upErr.message);
        } else {
          const { data: pubData } = supabase.storage
            .from(BUCKET)
            .getPublicUrl(storagePath);
          finalAvatarUrl = pubData?.publicUrl || null;
        }
      }

      // 2. Update Direct DB Fields
      const updateFields: Record<string, any> = {
        [COLP.fullName]: combinedName,
        [COLP.phone]: phone.trim(),
        country_of_residency: cityCountry.trim(),
        updated_at: new Date().toISOString(),
      };

      const { error: dbErr } = await supabase
        .from(PROFILE_TABLE)
        .update(updateFields)
        .eq(COLP.id, user.id);

      if (dbErr) {
        console.warn("[edit-profile] DB update error:", dbErr.message, "— attempting upsert...");
        await supabase
          .from(PROFILE_TABLE)
          .upsert({ [COLP.id]: user.id, ...updateFields }, { onConflict: "id" });
      }

      // 3. Update Supabase Auth User Metadata (schema-less custom fields)
      const metadataPatch: Record<string, any> = {
        display_name: combinedName,
        full_name: combinedName,
        phone: phone.trim(),
        country_of_residency: cityCountry.trim(),
        job_title: jobTitle.trim(),
        bio: bio.trim(),
        experience_years: experience.trim() ? Number(experience.trim()) : null,
        skills: skills.trim(),
        linkedin: linkedin.trim(),
        github: github.trim(),
        avatar_url: finalAvatarUrl,
      };

      const { error: authErr } = await supabase.auth.updateUser({
        data: metadataPatch,
      });

      if (authErr) {
        console.warn("[edit-profile] Auth metadata update error:", authErr.message);
      }

      setIsSaving(false);
      Alert.alert(t("editProfile.alerts.savedTitle"), t("editProfile.alerts.savedMsg"), [
        { text: t("common.actions.ok"), onPress: () => router.back() },
      ]);

      refreshSession?.().catch(() => {});

    } catch (e: any) {
      console.warn("[edit-profile] Save exception:", e?.message || e);
      setIsSaving(false);
      Alert.alert(t("common.alert.errorTitle"), t("editProfile.alerts.saveError"));
    }
  }, [
    user?.id, firstName, lastName, phone, cityCountry, jobTitle, bio,
    experience, skills, linkedin, github, avatarUri, pickedAvatar, t,
    router, refreshSession
  ]);

  if (!user) return <View style={styles.container} />;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" translucent={Platform.OS === "android"} backgroundColor="transparent" />

      {/* Modern Figma Plain White Header */}
      <SafeAreaView edges={["top"]} style={styles.headerSafeArea}>
        <View style={[styles.header, dirRow]}>
          {/* Right Chevron Back Button (RTL-oriented chevron-right) */}
          <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn} activeOpacity={0.8}>
            <Feather
              name="chevron-left"
              size={20}
              color="#27292B"
              style={{ transform: [{ scaleX: isRTL ? -1 : 1 }] }}
            />
          </TouchableOpacity>

          {/* Centered Arabic Screen Title */}
          <Text style={[styles.headerTitle, dirText]}>{t("editProfile.headerTitle")}</Text>

          {/* Left Bold Orange Save Button */}
          <TouchableOpacity onPress={handleSave} style={styles.saveHeaderBtn} activeOpacity={0.8} disabled={isSaving}>
            {isSaving ? (
              <ActivityIndicator size="small" color={ORANGE} />
            ) : (
              <Text style={styles.saveHeaderText}>{t("editProfile.actions.save") || "حفظ"}</Text>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      {initialLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={ORANGE} />
          <Text style={[styles.loadingText, dirText]}>
            {t("common.loading") || "Loading..."}
          </Text>
        </View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView
            style={styles.content}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Centered Circular Profile Photo Upload Section */}
            <View style={styles.avatarSection}>
              <TouchableOpacity onPress={pickAvatar} activeOpacity={0.9} style={styles.avatarWrapper}>
                {avatarUri ? (
                  <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Feather name="user" size={48} color="#A0A0A0" />
                  </View>
                )}
                {isCheckingImage && (
                  <View style={styles.avatarLoadingOverlay}>
                    <ActivityIndicator size="small" color="#fff" />
                  </View>
                )}
                {/* Camera Overlay Icon at bottom-right */}
                <View style={styles.cameraIconBadge}>
                  <Feather name="camera" size={14} color="#FFF" />
                </View>
              </TouchableOpacity>
              <TouchableOpacity onPress={pickAvatar} activeOpacity={0.8} style={styles.avatarTextBtn}>
                <Text style={styles.avatarText}>{t("jobs.application.attachments.avatarLabel") || "تغيير الصورة الشخصية"}</Text>
              </TouchableOpacity>
            </View>

            {/* Inputs Form */}
            <View style={styles.form}>
              
              {/* Row 1: side-by-side Name Inputs */}
              <View style={[styles.row, dirRow]}>
                <View style={styles.rowField}>
                  <Text style={[styles.label, dirText]}>{t("editProfile.fields.firstNameLabel") || "الاسم الأول"}</Text>
                  <TextInput
                    style={[styles.inputCapsule, dirText]}
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder={t("editProfile.fields.firstNamePlaceholder") || "الاسم الأول"}
                    placeholderTextColor="#A1A1A5"
                    editable={!isSaving}
                  />
                </View>
                <View style={styles.rowSpacing} />
                <View style={styles.rowField}>
                  <Text style={[styles.label, dirText]}>{t("editProfile.fields.lastNameLabel") || "اسم العائلة"}</Text>
                  <TextInput
                    style={[styles.inputCapsule, dirText]}
                    value={lastName}
                    onChangeText={setLastName}
                    placeholder={t("editProfile.fields.lastNamePlaceholder") || "اسم العائلة"}
                    placeholderTextColor="#A1A1A5"
                    editable={!isSaving}
                  />
                </View>
              </View>

              {/* Row 2: Job Title */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.label, dirText]}>{t("editProfile.fields.jobTitleLabel") || "المسمى الوظيفي"}</Text>
                <TextInput
                  style={[styles.inputCapsule, dirText]}
                  value={jobTitle}
                  onChangeText={setJobTitle}
                  placeholder={t("editProfile.fields.jobTitlePlaceholder") || "المسمى الوظيفي"}
                  placeholderTextColor="#A1A1A5"
                  editable={!isSaving}
                />
              </View>

              {/* Row 3: Email (Read-Only by policy) */}
              <View style={styles.fieldBlock}>
                <View style={[styles.labelRow, dirRow]}>
                  <Text style={[styles.label, dirText]}>{t("editProfile.fields.emailLabel") || "البريد الإلكتروني"}</Text>
                  <View style={[styles.lockBadge, dirRow]}>
                    <Feather name="lock" size={11} color="#8E8E93" style={{ marginRight: 3 }} />
                    <Text style={styles.lockText}>{t("editProfile.fields.cantEditEmail") || "لا يمكن تعديل البريد"}</Text>
                  </View>
                </View>
                <TextInput
                  style={[styles.inputCapsule, styles.disabledCapsule, dirText]}
                  value={email}
                  editable={false}
                  placeholderTextColor="#8E8E93"
                />
              </View>

              {/* Row 4: Phone */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.label, dirText]}>{t("editProfile.fields.phoneLabel") || "رقم الجوال"}</Text>
                <TextInput
                  style={[styles.inputCapsule, dirText]}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder={t("editProfile.fields.phonePlaceholder") || "رقم الجوال"}
                  placeholderTextColor="#A1A1A5"
                  keyboardType="phone-pad"
                  editable={!isSaving}
                />
              </View>

              {/* Row 5: City/Country */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.label, dirText]}>{t("editProfile.fields.cityCountryLabel") || "المدينة/ الدولة"}</Text>
                <TextInput
                  style={[styles.inputCapsule, dirText]}
                  value={cityCountry}
                  onChangeText={setCityCountry}
                  placeholder={t("editProfile.fields.cityCountryPlaceholder") || "المدينة/ الدولة"}
                  placeholderTextColor="#A1A1A5"
                  editable={!isSaving}
                />
              </View>

              {/* Row 6: About You / Bio (Multiline) */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.label, dirText]}>{t("editProfile.fields.bioLabel") || "نبذة عنك"}</Text>
                <TextInput
                  style={[styles.inputBio, dirText]}
                  value={bio}
                  onChangeText={setBio}
                  placeholder={t("editProfile.fields.bioPlaceholder") || "اكتب نبذة قصيرة عنك..."}
                  placeholderTextColor="#A1A1A5"
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  editable={!isSaving}
                />
              </View>

              {/* Row 7: Years of Experience */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.label, dirText]}>{t("editProfile.fields.experienceLabel") || "الخبرات( السنوات)"}</Text>
                <TextInput
                  style={[styles.inputCapsule, dirText]}
                  value={experience}
                  onChangeText={setExperience}
                  placeholder={t("editProfile.fields.experiencePlaceholder") || "الخبرات( السنوات)"}
                  placeholderTextColor="#A1A1A5"
                  keyboardType="number-pad"
                  editable={!isSaving}
                />
              </View>

              {/* Row 8: Skills */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.label, dirText]}>{t("editProfile.fields.skillsLabel") || "المهارات"}</Text>
                <TextInput
                  style={[styles.inputCapsule, dirText]}
                  value={skills}
                  onChangeText={setSkills}
                  placeholder={t("editProfile.fields.skillsPlaceholder") || "المهارات"}
                  placeholderTextColor="#A1A1A5"
                  editable={!isSaving}
                />
              </View>

              {/* Row 9: LinkedIn */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.label, dirText]}>{t("editProfile.fields.linkedinLabel") || "LinkedIn"}</Text>
                <TextInput
                  style={[styles.inputCapsule, dirText]}
                  value={linkedin}
                  onChangeText={setLinkedin}
                  placeholder={t("editProfile.fields.linkedinPlaceholder") || "LinkedIn URL"}
                  placeholderTextColor="#A1A1A5"
                  keyboardType="url"
                  autoCapitalize="none"
                  editable={!isSaving}
                />
              </View>

              {/* Row 10: GitHub */}
              <View style={styles.fieldBlock}>
                <Text style={[styles.label, dirText]}>{t("editProfile.fields.githubLabel") || "GitHub"}</Text>
                <TextInput
                  style={[styles.inputCapsule, dirText]}
                  value={github}
                  onChangeText={setGithub}
                  placeholder={t("editProfile.fields.githubPlaceholder") || "GitHub URL"}
                  placeholderTextColor="#A1A1A5"
                  keyboardType="url"
                  autoCapitalize="none"
                  editable={!isSaving}
                />
              </View>

            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  headerSafeArea: { backgroundColor: "#FFFFFF" },
  header: {
    height: 56,
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F2F2F7",
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E5E5EA",
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1.5 },
    elevation: 2,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontFamily: "Cairo-Bold",
    color: "#27292B",
    textAlign: "center",
    marginHorizontal: 12,
  },
  saveHeaderBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    justifyContent: "center",
    alignItems: "center",
  },
  saveHeaderText: {
    fontSize: 16,
    fontFamily: "Cairo-Bold",
    color: ORANGE,
  },
  content: { flex: 1 },
  scrollContent: {
    paddingTop: 16,
    paddingBottom: 40,
  },
  loadingBox: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { marginTop: 10, fontSize: 14, fontFamily: "Cairo-Bold", color: "#374151" },
  
  avatarSection: {
    alignItems: "center",
    marginVertical: 20,
  },
  avatarWrapper: {
    position: "relative",
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarImg: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#F2F2F7",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  avatarLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 50,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  cameraIconBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: ORANGE,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  avatarTextBtn: {
    marginTop: 10,
  },
  avatarText: {
    fontSize: 14,
    fontFamily: "Cairo-SemiBold",
    color: "#6F747A",
  },
  form: {
    paddingHorizontal: 20,
  },
  row: {
    marginBottom: 16,
  },
  rowField: {
    flex: 1,
  },
  rowSpacing: {
    width: 12,
  },
  fieldBlock: {
    marginBottom: 16,
  },
  labelRow: {
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    fontSize: 14,
    fontFamily: "Cairo-SemiBold",
    color: "#27292B",
    marginBottom: 8,
  },
  lockBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F2F2F7",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginBottom: 8,
  },
  lockText: {
    fontSize: 11,
    fontFamily: "Cairo-Bold",
    color: "#8E8E93",
  },
  inputCapsule: {
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F5F5F7",
    paddingHorizontal: 16,
    color: "#27292B",
    fontSize: 14.5,
    fontFamily: "Cairo-Regular",
  },
  disabledCapsule: {
    backgroundColor: "#F2F2F7",
    color: "#8E8E93",
  },
  inputBio: {
    height: 120,
    borderRadius: 16,
    backgroundColor: "#F5F5F7",
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: "#27292B",
    fontSize: 14.5,
    fontFamily: "Cairo-Regular",
  },
});
