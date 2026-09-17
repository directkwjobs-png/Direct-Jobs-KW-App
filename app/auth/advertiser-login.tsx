// app/auth/advertiser-login.tsx

import React, { useMemo, useRef, useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
  ImageBackground,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather, FontAwesome } from "@expo/vector-icons";

import { useI18n } from "@/i18n/I18nProvider";
import { supabase } from "@/src/lib/supabase";
import { useAuth } from "../../contexts/AuthContext"; // ✅ عدّل المسار حسب مشروعك
import { Brand, Colors, Shadows } from "@/src/theme/designTokens";
import PremiumButton from "@/src/components/PremiumButton";

const ORANGE = Brand.primary;
const LOGIN_COOLDOWN_MS = 2500;

function isEmailValid(email: string) {
  const e = email.trim().toLowerCase();
  return e.includes("@") && e.includes(".") && e.length >= 6;
}

function useSinglePress(delay = 450) {
  const locked = useRef(false);
  return useCallback(
    (fn: () => void) => {
      if (locked.current) return;
      locked.current = true;
      try {
        fn();
      } finally {
        setTimeout(() => (locked.current = false), delay);
      }
    },
    [delay]
  );
}

function firstParam(v?: string | string[]) {
  if (!v) return "";
  return Array.isArray(v) ? String(v[0] || "") : String(v);
}

function safeDecode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

function sanitizeNext(nextRaw: string) {
  const n = safeDecode((nextRaw || "").trim());
  if (!n) return "";
  if (!n.startsWith("/")) return "";
  if (n.startsWith("//")) return "";
  return n;
}

// CANCELED OUT: Advertiser Auth Pages are disabled as if they do not exist.
import { Redirect } from "expo-router";

export default function AdvertiserLoginScreen() {
  // CANCELED OUT: Automatically redirecting any access to standard login
  return <Redirect href="/auth/login" />;
}

