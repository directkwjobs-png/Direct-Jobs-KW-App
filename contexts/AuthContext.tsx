import createContextHook from "@nkzw/create-context-hook";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { User, UserRole, Sector } from "@/constants/types";
import { supabase } from "@/src/lib/supabase";

const STORAGE_KEY = "@auth_user";
const STORAGE_KEY_COMPAT = "@auth_user_compat";

const PROFILE_TABLE = "app_profiles";
const COL = {
  id: "id",
  role: "role",
  fullName: "full_name",
  phone: "phone",
  username: "username",
} as const;

type AuthResult =
  | { success: true; requiresTwoFactor: false; requiresVerification?: boolean; email?: string }
  | { success: false; requiresTwoFactor: false; requiresVerification?: boolean; email?: string; errorKey: string; error: string };

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

type DbProfile = {
  id: string;
  role: UserRole | null;
  full_name: string | null;
  username: string | null;
  phone: string | null;
  is_banned?: boolean | null;
  nationality?: string | null;
  country_of_residency?: string | null;
};

type UpdateProfilePayload = {
  user_id?: string;
  create_if_missing?: boolean;
  role?: UserRole;
  full_name?: string;
  phone?: string | null;
  username?: string | null;
  nationality?: string | null;
  country_of_residency?: string | null;
};

export function isGccNationality(nat?: string | null): boolean {
  if (!nat) return false;
  const n = nat.toUpperCase().trim();
  const gccCodes = [
    "KW", "KWT", 
    "SA", "SAU", "KSA", 
    "AE", "ARE", "UAE", 
    "QA", "QAT", 
    "BH", "BHR", 
    "OM", "OMN"
  ];
  if (gccCodes.includes(n)) return true;
  const gccKeywords = [
    "KUWAIT", "KUWAITI", "SAUDI", "EMIRATES", "UAE", "EMIRATI", "QATAR", "QATARI", "BAHRAIN", "BAHRAINI", "OMAN", "OMANI",
    "كويت", "كويتي", "كويتية", "الكويت",
    "سعودي", "سعودية", "السعودية", "المملكة العربية السعودية",
    "إمارات", "امارات", "إماراتي", "اماراتي", "إماراتية", "اماراتية", "الإمارات", "الامارات",
    "قطر", "قطري", "قطرية", "دولة قطر",
    "بحرين", "بحريني", "بحرينية", "مملكة البحرين",
    "عمان", "عُمان", "عماني", "عمانية", "سلطنة عمان", "سلطنة عُمان",
    "مجلس التعاون", "خليجي", "خليجية"
  ];
  return gccKeywords.some((k) => n.includes(k));
}

export function isSaudiNationality(nat?: string | null): boolean {
  if (!nat) return false;
  const n = nat.toUpperCase().trim();
  const saCodes = ["SA", "SAU", "KSA"];
  if (saCodes.includes(n)) return true;
  const saKeywords = ["SAUDI", "سعودي", "سعودية", "السعودية", "المملكة العربية السعودية"];
  return saKeywords.some((k) => n.includes(k));
}

export function isNoNationality(nat?: string | null): boolean {
  if (!nat) return false;
  const n = nat.toUpperCase().trim();
  const bnCodes = ["BN", "NON", "NONE", "BDN"];
  if (bnCodes.includes(n)) return true;
  const bnKeywords = [
    "NO-NATIONALITY",
    "NONATIONALITY",
    "NO_NATIONALITY",
    "NO NATIONALITY",
    "STATELESS",
    "BEDOON",
    "BIDOON",
    "غير محددي الجنسية",
    "غير محدد الجنسية",
    "غير محددي",
    "بدون"
  ];
  return bnKeywords.some((k) => n.includes(k.toUpperCase()));
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}
function normalizeName(name: string) {
  return name.replace(/\s+/g, " ").trim();
}

function isRateLimitedAuthError(error: any): boolean {
  const code = String(error?.code || "").toLowerCase();
  const message = String(error?.message || "").toLowerCase();
  return (
    error?.status === 429 ||
    code === "over_request_rate_limit" ||
    message.includes("rate limit")
  );
}

function isAccountExistsAuthError(error: any): boolean {
  const code = String(error?.code || "").toLowerCase();
  const message = String(error?.message || "").toLowerCase();
  return (
    code === "user_already_exists" ||
    code === "email_exists" ||
    code === "23505" ||
    message.includes("already registered") ||
    message.includes("already exists") ||
    message.includes("user already") ||
    message.includes("email already")
  );
}

function isEmailUnconfirmedAuthError(error: any): boolean {
  const code = String(error?.code || "").toLowerCase();
  const message = String(error?.message || "").toLowerCase();
  return (
    code === "email_not_confirmed" ||
    message.includes("confirm") ||
    message.includes("verify") ||
    message.includes("not confirmed")
  );
}

export function normalizeRole(r: any): UserRole {
  if (r === "employer" || r === "company") return "company" as UserRole;
  if (r === "advertiser") return "advertiser" as UserRole;
  if (r === "job_seeker" || r === "admin") return r as UserRole;
  return "job_seeker";
}

export function getUserRole(user: any): UserRole | null {
  if (!user) return null;
  if (user.role) return normalizeRole(user.role);
  if (user.user_metadata?.role) return normalizeRole(user.user_metadata.role);
  return "job_seeker";
}

export const [AuthProvider, useAuth] = createContextHook(() => {
  const [state, setState] = useState<AuthState>({
    user: null,
    isLoading: true,
    isAuthenticated: false,
  });

  const bootedRef = useRef(false);

  // ✅ قفل لمنع تشغيل loadUser أكثر من مرة بنفس الوقت
  const loadUserLockRef = useRef(false);
  // ✅ لتتبع إذا login عمل setState فعلياً
  const loginJustSetRef = useRef(false);

  const saveUserLocal = useCallback(async (user: User | null) => {
    try {
      if (!user) {
        await AsyncStorage.removeItem(STORAGE_KEY);
        return;
      }
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    } catch (e) {
      console.warn("[auth] saveUserLocal failed", e);
    }
  }, []);

  const restoreLocalUser = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (!raw) {
        setState((p) => ({ ...p, isLoading: false, user: null, isAuthenticated: false }));
        return false;
      }

      const parsed = JSON.parse(raw) as User;

      setState((p) => ({
        ...p,
        user: parsed,
        isLoading: false,
        isAuthenticated: true, // ✅ إذا عندنا بيانات محلية يعني مسجّل دخول
      }));

      return true;
    } catch {
      setState((p) => ({ ...p, isLoading: false }));
      return false;
    }
  }, []);

  const clearLogoutStorage = useCallback(async () => {
    try {
      const keysToRemove = [
        STORAGE_KEY,
        STORAGE_KEY_COMPAT,
        "@settings_general",
      ];
      await AsyncStorage.multiRemove(keysToRemove);
    } catch (e) {
      console.warn("[logout] clearLogoutStorage error:", e);
    }
  }, []);

  const setLoggedOut = useCallback(() => {
    loginJustSetRef.current = false;
    setState({ user: null, isLoading: false, isAuthenticated: false });
    clearLogoutStorage().catch((e) => console.warn("[logout] clearLogoutStorage error:", e));
  }, [clearLogoutStorage]);

  const updateProfileViaEdge = useCallback(async (payload: UpdateProfilePayload) => {
    try {
      const { data, error } = await supabase.functions.invoke("update_profile", {
        body: payload,
      });

      if (error) {
        console.warn("[edge:update_profile] error:", error.message);
        return { ok: false, data: null as any };
      }

      return { ok: true, data };
    } catch (e: any) {
      console.warn("[edge:update_profile] exception:", e?.message || e);
      return { ok: false, data: null as any };
    }
  }, []);

  const fetchProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from(PROFILE_TABLE)
      .select(`${COL.id},${COL.role},${COL.fullName},${COL.phone},${COL.username},is_banned,nationality,country_of_residency`)
      .eq(COL.id, userId)
      .maybeSingle();

    if (error) {
      console.warn("[auth] fetchProfile error:", error.message);
      return null;
    }
    return (data as any) as DbProfile | null;
  }, []);

  const ensureProfileRow = useCallback(
    async (userId: string, role: UserRole, fullName: string, nationality?: string, countryOfResidency?: string, phone?: string) => {
      const payload: UpdateProfilePayload = {
        user_id: userId,
        create_if_missing: true,
        role,
        full_name: normalizeName(fullName),
        nationality: nationality || null,
        country_of_residency: countryOfResidency || null,
        phone: phone || null,
      };

      const res = await updateProfileViaEdge(payload);
      if (!res.ok) {
        console.warn("[auth] ensureProfileRow via edge failed (no fallback).");
      }
    },
    [updateProfileViaEdge]
  );

  const buildUserFromDb = useCallback(
    (authUser: { id: string; email?: string | null; user_metadata?: any }, profile: DbProfile | null): User => {
      const email = normalizeEmail(authUser.email || "");
      // ✅ Read role dynamically from DB profile; fallback to metadata or 'job_seeker'
      const role: UserRole = normalizeRole(
        profile?.role ||
        authUser.user_metadata?.role ||
        "job_seeker"
      );

      const fullName = normalizeName(
        profile?.full_name || authUser.user_metadata?.display_name || email.split("@")[0] || "User"
      );

      const baseUser: any = {
        id: authUser.id,
        email,
        name: fullName,
        fullName,
        role,
        twoFactorEnabled: false,
        createdAt: new Date().toISOString(),
        phone: profile?.phone || authUser.user_metadata?.phone || undefined,
        username: profile?.username || authUser.user_metadata?.username || undefined,
        avatar: authUser.user_metadata?.avatar_url || authUser.user_metadata?.avatar || undefined,
        bio: authUser.user_metadata?.bio || undefined,
        job_title: authUser.user_metadata?.job_title || undefined,
        experience_years: authUser.user_metadata?.experience_years || undefined,
        skills: authUser.user_metadata?.skills || undefined,
        linkedin: authUser.user_metadata?.linkedin || undefined,
        github: authUser.user_metadata?.github || undefined,
        country_of_residency: profile?.country_of_residency || authUser.user_metadata?.country_of_residency || undefined,
        nationality: (profile as any)?.nationality || authUser.user_metadata?.nationality || undefined,
        appliedJobs: [],
      };

      return baseUser as User;
    },
    []
  );

  // ✅ بناء user مبدئي بدون ما نستنى الـ profile من الداتابيز
  const buildQuickUser = useCallback(
    (authUser: { id: string; email?: string | null; user_metadata?: any }): User => {
      const email = normalizeEmail(authUser.email || "");
      const meta = authUser.user_metadata || {};
      const fullName = normalizeName(
        meta.display_name || meta.full_name || email.split("@")[0] || "User"
      );
      // ✅ Read role from metadata (set at registration); real role loaded via loadUser in background
      const role: UserRole = normalizeRole(meta.role || "job_seeker");

      const baseUser: any = {
        id: authUser.id,
        email,
        name: fullName,
        fullName,
        role,
        twoFactorEnabled: false,
        createdAt: new Date().toISOString(),
        phone: meta.phone || undefined,
        username: meta.username || undefined,
        avatar: meta.avatar_url || meta.avatar || undefined,
        bio: meta.bio || undefined,
        job_title: meta.job_title || undefined,
        experience_years: meta.experience_years || undefined,
        skills: meta.skills || undefined,
        linkedin: meta.linkedin || undefined,
        github: meta.github || undefined,
        country_of_residency: meta.country_of_residency || undefined,
        nationality: meta.nationality || undefined,
        appliedJobs: [],
      };

      return baseUser as User;
    },
    []
  );

  const loadUser = useCallback(
    async (opts?: { silent?: boolean }) => {
      // ✅ قفل لمنع التشغيل المتزامن
      if (loadUserLockRef.current) {
        console.log("[auth] loadUser skipped - already running");
        return;
      }
      loadUserLockRef.current = true;

      try {
        if (!opts?.silent) setState((p) => ({ ...p, isLoading: true }));

        const { data, error } = await supabase.auth.getSession();

        if (error) {
          console.warn("[auth] getSession error:", error.message);
          // ✅ If the refresh token is invalid or missing, clear the invalid local session to prevent repeating error loops
          if (!loginJustSetRef.current) {
            await supabase.auth.signOut({ scope: "local" }).catch(() => {});
            setLoggedOut();
          }
          return;
        }

        const session = data.session;
        if (!session?.user?.id) {
          if (!loginJustSetRef.current) {
            setState({ user: null, isLoading: false, isAuthenticated: false });
          }
          return;
        }

        const authUser = session.user;

        let profile = await fetchProfile(authUser.id);

        if (!profile) {
          const email = authUser.email || "";
          const metaName = authUser.user_metadata?.display_name || authUser.user_metadata?.full_name || email.split("@")[0] || "User";
          const nationality = authUser.user_metadata?.nationality;
          const countryOfResidency = authUser.user_metadata?.country_of_residency;
          const expectedRole = normalizeRole(authUser.user_metadata?.role);
          const phone = authUser.user_metadata?.phone;
          await ensureProfileRow(authUser.id, expectedRole, metaName, nationality, countryOfResidency, phone);
          profile = await fetchProfile(authUser.id);
        } else {
          // ✅ Auto-heal: If DB profile is stuck on job_seeker but metadata says employer/company
          const expectedRole = normalizeRole(authUser.user_metadata?.role);
          if (profile.role !== "company" && expectedRole === "company") {
            const email = authUser.email || "";
            const metaName = profile.full_name || authUser.user_metadata?.display_name || authUser.user_metadata?.full_name || email.split("@")[0] || "User";
            await ensureProfileRow(authUser.id, expectedRole, metaName, authUser.user_metadata?.nationality, authUser.user_metadata?.country_of_residency);
            profile = await fetchProfile(authUser.id);
          }
        }

        if (profile?.is_banned) {
          await supabase.auth.signOut({ scope: "local" });
          setLoggedOut();
          return;
        }

        const userObj = buildUserFromDb(
          { id: authUser.id, email: authUser.email, user_metadata: authUser.user_metadata },
          profile
        );

        await saveUserLocal(userObj);

        setState({
          user: userObj,
          isLoading: false,
          isAuthenticated: true,
        });

        loginJustSetRef.current = false;
      } catch (e: any) {
        console.warn("[auth] loadUser failed", e?.message || e);
        if (!loginJustSetRef.current) {
          await supabase.auth.signOut({ scope: "local" }).catch(() => {});
          setLoggedOut();
        } else {
          setState((p) => ({ ...p, isLoading: false }));
        }
      } finally {
        // ✅ فتح القفل
        loadUserLockRef.current = false;
      }
    },
    [buildUserFromDb, ensureProfileRow, fetchProfile, saveUserLocal, setLoggedOut]
  );

  useEffect(() => {
    restoreLocalUser()
      .finally(() => {
        loadUser({ silent: true }).finally(() => {
          bootedRef.current = true;
        });
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      // ✅ إذا login لسا حاطط الـ state، ما نعمل loadUser فوراً
      if (loginJustSetRef.current) {
        // ✅ نستنى شوي وبعدين نحمّل بالخلفية
        setTimeout(() => {
          loadUser({ silent: true }).catch(console.warn);
        }, 500);
        return;
      }
      // ✅ تشغيل غير متزامن لتفادي قفل الـ Client (Deadlock) في Supabase
      setTimeout(() => {
        loadUser({ silent: true }).catch(console.warn);
      }, 0);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadUser, restoreLocalUser]);

  const register = useCallback(
    async (email: string, password: string, name: string, nationality?: string, countryOfResidency?: string, phone?: string, role: UserRole = "job_seeker"): Promise<AuthResult> => {
      try {
        const normalizedEmail = normalizeEmail(email);
        const fullName = normalizeName(name);

        const signupMetadata = {
          role: role || "job_seeker",
          display_name: fullName,
          company_name: null,
          nationality: nationality || null,
          country_of_residency: countryOfResidency || null,
          phone: phone || null,
        };



        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: signupMetadata,
          },
        });



        // Supabase may return a user with empty identities when email already exists.
        const identities = Array.isArray((data?.user as any)?.identities)
          ? (data?.user as any).identities
          : null;
        const looksLikeExistingAccount = !error && !!data?.user?.id && identities?.length === 0;

        if (looksLikeExistingAccount) {

          const errorKey = "auth.errors.account_exists";
          return { success: false, requiresTwoFactor: false, errorKey, error: errorKey };
        }

        if (error || !data.user?.id) {
          const errorKey = isRateLimitedAuthError(error)
            ? "auth.errors.rate_limited"
            : isAccountExistsAuthError(error)
              ? "auth.errors.account_exists"
              : "auth.errors.register_failed";
          return { success: false, requiresTwoFactor: false, errorKey, error: errorKey };
        }

        // Direct upsert to ensure app_profiles table receives full name, phone, nationality, and residency
        if (data.user?.id) {
          const { error: upsertError } = await supabase
            .from("app_profiles")
            .upsert(
              {
                id: data.user.id,
                full_name: fullName,
                phone: phone || null,
                nationality: nationality || null,
                country_of_residency: countryOfResidency || null,
                role: role || "job_seeker",
                updated_at: new Date().toISOString(),
              },
              { onConflict: "id" }
            );



          if (upsertError) console.warn("Failed to upsert profile during signup:", upsertError);
        }

        // If email confirmation is enabled, session will be null!
        if (!data.session) {
          return { success: true, requiresTwoFactor: false, requiresVerification: true, email: normalizedEmail };
        }

        // ✅ حطّ الـ state فوراً
        const quickUser = buildQuickUser(data.user);
        loginJustSetRef.current = true;
        setState({ user: quickUser, isLoading: false, isAuthenticated: true });
        await saveUserLocal(quickUser);

        // ✅ حمّل البروفايل الكامل بالخلفية
        loadUser({ silent: true }).catch(console.warn);

        return { success: true, requiresTwoFactor: false };
      } catch (err: any) {
        console.warn("[auth] register exception:", err);
        const errorKey = "auth.errors.register_failed";
        return { success: false, requiresTwoFactor: false, errorKey, error: errorKey };
      }
    },
    [buildQuickUser, loadUser, saveUserLocal]
  );

  // ✅ login محسّن - يحطّ الـ state فوراً بدون ما يستنى loadUser
  const login = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      try {
        const normalizedEmail = normalizeEmail(email);

        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (error || !data.user?.id) {
          if (error && isEmailUnconfirmedAuthError(error)) {
            return {
              success: false,
              requiresTwoFactor: false,
              requiresVerification: true,
              email: normalizedEmail,
              errorKey: "auth.errors.email_unconfirmed",
              error: "Email not confirmed",
            };
          }
          const errorKey = isRateLimitedAuthError(error)
            ? "auth.errors.rate_limited"
            : "auth.errors.invalid_credentials";
          return { success: false, requiresTwoFactor: false, errorKey, error: errorKey };
        }

        // ✅✅✅ الحل الأساسي: نحطّ authenticated = true فوراً بـ user مبدئي
        const quickUser = buildQuickUser(data.user);
        loginJustSetRef.current = true;

        setState({
          user: quickUser,
          isLoading: false,
          isAuthenticated: true,
        });

        await saveUserLocal(quickUser);

        // ✅ نحمّل البروفايل الكامل بالخلفية (بدون await!)
        loadUser({ silent: true }).catch(console.warn);

        return { success: true, requiresTwoFactor: false };
      } catch {
        const errorKey = "auth.errors.login_failed";
        return { success: false, requiresTwoFactor: false, errorKey, error: errorKey };
      }
    },
    [buildQuickUser, loadUser, saveUserLocal]
  );

  const verifyOtp = useCallback(
    async (email: string, token: string): Promise<AuthResult> => {
      try {
        const normalizedEmail = normalizeEmail(email);
        const { data, error } = await supabase.auth.verifyOtp({
          email: normalizedEmail,
          token: token.trim(),
          type: "signup",
        });

        if (error || !data.user?.id) {
          const errorKey = isRateLimitedAuthError(error)
            ? "auth.errors.rate_limited"
            : "verify.alertInvalidOtp";
          return {
            success: false,
            requiresTwoFactor: false,
            errorKey,
            error: error?.message || "Verification failed",
          };
        }

        const quickUser = buildQuickUser(data.user);
        loginJustSetRef.current = true;

        setState({
          user: quickUser,
          isLoading: false,
          isAuthenticated: true,
        });

        await saveUserLocal(quickUser);

        loadUser({ silent: true }).catch(console.warn);

        return { success: true, requiresTwoFactor: false };
      } catch (e: any) {
        return {
          success: false,
          requiresTwoFactor: false,
          errorKey: "auth.errors.verify_failed",
          error: e?.message || "Verification failed",
        };
      }
    },
    [buildQuickUser, loadUser, saveUserLocal]
  );

  const resendOtp = useCallback(
    async (email: string): Promise<{ success: boolean; errorKey?: string; error?: string }> => {
      try {
        const { error } = await supabase.auth.resend({
          type: "signup",
          email: normalizeEmail(email),
        });

        if (error) {
          const errorKey = isRateLimitedAuthError(error)
            ? "auth.errors.rate_limited"
            : "verify.alertResendError";
          return { success: false, errorKey, error: error.message };
        }

        return { success: true };
      } catch (e: any) {
        return { success: false, errorKey: "verify.alertResendError", error: e?.message };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      setLoggedOut();
      await supabase.auth.signOut({ scope: "local" });
    } catch (e) {
      console.error("Error logging out:", e);
    }
  }, [setLoggedOut]);

  return useMemo(
    () => ({
      ...state,
      register,
      login,
      logout,
      verifyOtp,
      resendOtp,
      refreshSession: () => loadUser({ silent: true }),
      loadUser: (opts?: { silent?: boolean }) => loadUser(opts),
    }),
    [state, register, login, logout, verifyOtp, resendOtp, loadUser]
  );
});
