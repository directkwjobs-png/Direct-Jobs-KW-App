// app/auth/advertiser-register.tsx

import React, { useCallback, useMemo, useRef, useState, useEffect } from "react";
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
  Modal,
  FlatList,
  ImageBackground,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { ALL_COUNTRIES, getCountryDisplayName, CountryItem } from "@/src/constants/countries";
import { supabase } from "@/src/lib/supabase";

import { useI18n } from "@/i18n/I18nProvider";
import { useAuth } from "@/contexts/AuthContext";
import { Brand, Colors, Shadows } from "@/src/theme/designTokens";
import PremiumButton from "@/src/components/PremiumButton";

const ORANGE = Brand.primary;

type UserRole = "advertiser";
const REGISTER_COOLDOWN_MS = 2500;

function isEmailValid(email: string) {
  const e = email.trim().toLowerCase();
  return e.includes("@") && e.includes(".") && e.length >= 6;
}

function useSinglePress(delay = 450) {
  const locked = useRef(false);
  return useCallback(
    async (fn: () => Promise<void> | void) => {
      if (locked.current) return;
      locked.current = true;
      try {
        await fn();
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

export default function AdvertiserRegisterScreen() {
  // CANCELED OUT: Automatically redirecting any access to standard register
  return <Redirect href="/auth/register" />;
}

