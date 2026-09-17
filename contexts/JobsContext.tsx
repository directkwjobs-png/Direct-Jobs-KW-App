// contexts/JobsContext.tsx

import createContextHook from "@nkzw/create-context-hook";
import { useState, useEffect, useCallback, useMemo } from "react";
import type { Job, Sector, Applicant } from "@/constants/types";
import { useAuth } from "./AuthContext";
import { useMarket } from "./MarketContext";
import { supabase } from "@/src/lib/supabase";

/* ================== Application Types ================== */

export type JobApplicationStatus =
  | "pending"
  | "reviewed"
  | "accepted"
  | "rejected"
  | "active"
  | "expired";

export type JobApplication = {
  id: string;
  jobId?: string | null;
  userId: string;
  status: JobApplicationStatus;
  appliedAt: string;

  // Payments
  paymentStatus?: "completed" | "pending" | "failed" | null;
  paymentId?: string | null;
  paymentAmount?: number | null;
  currency?: string | null;
  selectedPlan?: string | null;

  // Type
  mode?: "direct_ad" | "job_apply";

  // Classification
  sector?: Sector;
  sectorLabel?: string;
  sectionName?: string;
  professionName?: string;
  mainSector?: string | null; // for companies filtering
  applyCase?: "inside" | "outside" | "extra" | null;

  // Ad
  adTitle?: string | null;
  adDuration?: string | number | null;
  expiresAt?: string | null;

  // Applicant info
  fullName?: string;
  phone?: string;
  email?: string;
  age?: string;
  nationality?: string;
  experienceYears?: string;
  bio?: string;
  professionOtherTitle?: string | null;

  // Attachments (these are storage paths / signed urls depending on consumer)
  photoUri?: string;
  cvUri?: string;
  certificatesUri?: string;

  // Metrics (optional)
  viewsCount?: number | null;
  applicantsCount?: number | null;

  // housekeeping
  updatedAt?: string | null;
};

type ApplyResult =
  | { success: true }
  | { success: false; errorKey: string; error: string };

function computeActiveExpired(app: JobApplication): JobApplicationStatus {
  if (!app.expiresAt) return app.status || "pending";
  const exp = new Date(app.expiresAt).getTime();
  if (Number.isFinite(exp) && exp > 0) {
    return exp < Date.now() ? "expired" : "active";
  }
  return app.status || "pending";
}

function normalizeApplication(raw: any, fallbackUserId?: string): JobApplication {
  const base: JobApplication = {
    id: String(raw?.id || `app_${Date.now()}`),
    jobId: raw?.jobId ?? raw?.job_id ?? null,
    userId: String(raw?.userId || raw?.applicant_user_id || fallbackUserId || ""),
    status: (raw?.status as JobApplicationStatus) || "pending",
    appliedAt: raw?.appliedAt || raw?.created_at || new Date().toISOString(),

    paymentStatus: raw?.paymentStatus ?? raw?.payment_status ?? "pending",
    paymentId: raw?.paymentId ?? raw?.payment_id ?? null,
    paymentAmount:
      typeof raw?.paymentAmount === "number"
        ? raw.paymentAmount
        : raw?.payment_amount ?? null,
    currency: raw?.currency ?? null,
    selectedPlan: raw?.selectedPlan ?? raw?.selected_plan ?? null,

    mode: raw?.mode || (raw?.jobId || raw?.job_id ? "job_apply" : "direct_ad"),

    sector: raw?.sector || (raw?.sector_code as any),
    sectorLabel: raw?.sectorLabel,
    sectionName: raw?.sectionName,
    professionName: raw?.professionName,

    mainSector: raw?.mainSector ?? raw?.main_sector ?? null,
    applyCase: raw?.applyCase ?? raw?.apply_case ?? null,

    adTitle: raw?.adTitle ?? raw?.ad_title ?? null,
    adDuration: raw?.adDuration ?? raw?.ad_duration ?? null,
    expiresAt: raw?.expiresAt ?? raw?.expires_at ?? null,

    fullName: raw?.fullName ?? raw?.full_name,
    phone: raw?.phone,
    email: raw?.email,
    age: raw?.age != null ? String(raw.age) : undefined,
    nationality: raw?.nationality ?? raw?.nationality_code,
    experienceYears:
      raw?.experienceYears != null
        ? String(raw.experienceYears)
        : raw?.experience_years != null
          ? String(raw.experience_years)
          : undefined,
    bio: raw?.bio,
    professionOtherTitle: raw?.professionOtherTitle ?? raw?.profession_other_title ?? null,

    photoUri: raw?.photoUri,
    cvUri: raw?.cvUri,
    certificatesUri: raw?.certificatesUri,

    viewsCount: raw?.viewsCount ?? raw?.views_count ?? null,
    applicantsCount: raw?.applicantsCount ?? raw?.applicants_count ?? null,

    updatedAt: raw?.updatedAt ?? raw?.updated_at ?? null,
  };

  // For direct ads: auto-compute active/expired from expiresAt if present
  const computed = computeActiveExpired(base);
  if (
    base.mode === "direct_ad" &&
    (base.status === "pending" || base.status === "active" || base.status === "expired")
  ) {
    base.status = computed;
  }

  return base;
}

function normalizeJobType(v: any): Job["type"] {
  const s = String(v || "").trim();
  if (s === "full_time" || s === "part_time" || s === "contract") return s as any;
  // بعض المشاريع تستخدم قيم ثانية
  if (s === "full" || s === "fulltime") return "full_time";
  if (s === "part" || s === "parttime") return "part_time";
  return "full_time";
}

function normalizeRequirements(req: any): string[] {
  if (!req) return [];
  if (Array.isArray(req)) return req.map((x) => String(x)).filter(Boolean);
  // لو كانت requirements محفوظة كنص
  if (typeof req === "string") {
    try {
      const parsed = JSON.parse(req);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x)).filter(Boolean);
    } catch {
      /* ignore */
    }
    return req
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

function mapDbJobToJob(row: any): Job {
  const companyName =
    row?.company?.display_name || row?.company?.name || row?.company_name || "";
  const salaryText =
    row?.salary_text ??
    (row?.salary_min != null || row?.salary_max != null
      ? `${row?.salary_min ?? ""}${row?.salary_min != null && row?.salary_max != null ? " - " : ""}${row?.salary_max ?? ""}`
      : undefined);

  return {
    id: String(row?.id || ""),
    title: String(row?.title || ""),
    companyId: String(row?.company_id || ""),
    companyName: String(companyName || ""),
    sector: (row?.sector_code as any) as Sector,
    description: String(row?.description || ""),
    requirements: normalizeRequirements(row?.requirements),
    salary: salaryText ? String(salaryText) : undefined,
    location: String(row?.location_text || row?.location || ""),
    type: normalizeJobType(row?.job_type),
    postedAt: String(row?.posted_at || row?.created_at || new Date().toISOString()),
    applications: Number(row?.applications ?? row?.applications_count ?? 0),
  };
}

function mapAttachmentsToUris(attachments: any[] | null | undefined) {
  const out: { photoUri?: string; cvUri?: string; certificatesUri?: string } = {};
  const list = Array.isArray(attachments) ? attachments : [];
  for (const a of list) {
    const kind = String(a?.kind || "").toLowerCase();
    const path = String(a?.storage_path || "");
    if (!path) continue;
    if (kind === "photo") out.photoUri = path;
    else if (kind === "cv") out.cvUri = path;
    else if (kind === "certificate" || kind === "certificates") {
      // لو في عدة شهادات: خزّن أول واحدة هنا (الشاشة الحالية بتتعامل مع string واحد)
      if (!out.certificatesUri) out.certificatesUri = path;
    }
  }
  return out;
}

export const [JobsProvider, useJobs] = createContextHook(() => {
  const { user } = useAuth();
  const { activeCountry } = useMarket();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  /* ============= Load Data From Supabase ============= */

  const fetchJobs = useCallback(async () => {
    // jobs public
    let query = supabase
      .from("app_jobs")
      .select(
        `
          id,
          title,
          description,
          requirements,
          salary_text,
          salary_min,
          salary_max,
          location_text,
          job_type,
          status,
          posted_at,
          created_at,
          company_id,
          sector_code,
          company:app_companies(name,display_name)
        `
      )
      .order("created_at", { ascending: false })
      .limit(300);

    if (activeCountry?.market_code) {
      query = query.eq("market_code", activeCountry.market_code);
    }

    const { data, error } = await query;

    if (error) {
      console.warn("[jobs] fetchJobs error:", error.message);
      return [] as Job[];
    }
    const rows = Array.isArray(data) ? data : [];
    return rows
      .filter((r) => {
        // لو بدك تعرض فقط المنشور: غيّر الشرط هنا
        // حالياً نعرض كل شيء ما عدا المحذوف (إذا موجود)
        const st = String((r as any)?.status || "").toLowerCase();
        return st !== "deleted";
      })
      .map(mapDbJobToJob);
  }, [activeCountry?.market_code]);

  const fetchMyApplications = useCallback(async (userId: string) => {
    let query = supabase
      .from("app_applications")
      .select(
        `
          id,
          job_id,
          applicant_user_id,
          status,
          created_at,
          updated_at,
          mode,
          sector_code,
          group_id,
          profession_id,
          apply_case,
          part_time_type,
          ad_title,
          ad_duration,
          expires_at,
          full_name,
          phone,
          email,
          age,
          nationality_code,
          experience_years,
          bio,
          views_count,
          applicants_count,
          profession_other_title,
          payment_status,
          payment_id,
          payment_amount,
          currency,
          attachments:app_application_attachments(kind,storage_bucket,storage_path,original_name,mime_type,size_bytes,created_at)
        `
      )
      .eq("applicant_user_id", userId)
      .order("created_at", { ascending: false })
      .limit(300);

    if (activeCountry?.market_code) {
      query = query.eq("market_code", activeCountry.market_code);
    }

    const { data, error } = await query;

    if (error) {
      console.warn("[jobs] fetchMyApplications error:", error.message);
      return [] as JobApplication[];
    }

    const rows = Array.isArray(data) ? data : [];
    return rows.map((r: any) => {
      const base = normalizeApplication(r, userId);
      const uris = mapAttachmentsToUris(r?.attachments);
      return { ...base, ...uris };
    });
  }, [activeCountry?.market_code]);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [nextJobs, nextApps] = await Promise.all([
        fetchJobs(),
        user?.id ? fetchMyApplications(user.id) : Promise.resolve([] as JobApplication[]),
      ]);
      setJobs(nextJobs);
      setApplications(nextApps);
    } catch (e: any) {
      console.warn("[jobs] loadData error:", e?.message || e);
      setJobs([]);
      setApplications([]);
    } finally {
      setIsLoading(false);
    }
  }, [fetchJobs, fetchMyApplications, user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  /* ============= Read Helpers ============= */

  const getJobsBySector = useCallback(
    (sector: Sector): Job[] => jobs.filter((job) => job.sector === sector),
    [jobs]
  );

  const getJobById = useCallback(
    (jobId: string): Job | undefined => jobs.find((job) => job.id === jobId),
    [jobs]
  );

  const getUserApplications = useCallback((): JobApplication[] => {
    if (!user) return [];
    return applications.filter((app) => app.userId === user.id);
  }, [applications, user]);

  const getApplicationById = useCallback(
    (id: string) => applications.find((a) => a.id === id),
    [applications]
  );

  const hasApplied = useCallback(
    (jobId: string): boolean => {
      if (!user) return false;
      return applications.some((app) => app.jobId === jobId && app.userId === user.id);
    },
    [applications, user]
  );

  /* ============= Apply With Payment (DB) ============= */

  const applyForJob = useCallback(
    async (jobId: string, paymentId: string): Promise<ApplyResult> => {
      if (!user) {
        const errorKey = "jobss.errors.login_required";
        return { success: false, errorKey, error: errorKey };
      }

      if (hasApplied(jobId)) {
        const errorKey = "jobss.errors.already_applied";
        return { success: false, errorKey, error: errorKey };
      }

      try {
        const { data, error } = await supabase
          .from("app_applications")
          .insert({
            mode: "job_apply",
            status: "pending",
            job_id: jobId,
            applicant_user_id: user.id,
            payment_status: "completed",
            payment_id: paymentId,
          })
          .select(
            `
              id,
              job_id,
              applicant_user_id,
              status,
              created_at,
              updated_at,
              mode,
              payment_status,
              payment_id,
              payment_amount,
              currency
            `
          )
          .single();

        if (error) {
          console.warn("[jobs] applyForJob insert error:", error.message);
          const errorKey = "jobss.errors.apply_failed";
          return { success: false, errorKey, error: errorKey };
        }

        const created = normalizeApplication(data, user.id);
        setApplications((prev) => [created, ...prev]);

        return { success: true };
      } catch (e: any) {
        console.warn("[jobs] applyForJob error:", e?.message || e);
        const errorKey = "jobss.errors.apply_failed";
        return { success: false, errorKey, error: errorKey };
      }
    },
    [user, hasApplied]
  );

  /* ============= Add Direct Application (DB) ============= */

  const addApplication = useCallback(
    async (rawApp: Partial<JobApplication>) => {
      if (!user) return;

      const payload: Record<string, any> = {
        mode: rawApp.mode || "direct_ad",
        status: rawApp.status || "pending",
        job_id: rawApp.jobId ?? null,
        applicant_user_id: rawApp.userId || user.id,

        // Classification
        sector_code: (rawApp.sector as any) ?? rawApp.mainSector ?? null,
        apply_case: rawApp.applyCase ?? null,

        // Ad
        ad_title: rawApp.adTitle ?? null,
        ad_duration: rawApp.adDuration ?? null,
        expires_at: rawApp.expiresAt ?? null,

        // Applicant info
        full_name: rawApp.fullName ?? null,
        phone: rawApp.phone ?? null,
        email: rawApp.email ?? null,
        age: rawApp.age != null ? Number(rawApp.age) : null,
        nationality_code: rawApp.nationality ?? null,
        experience_years:
          rawApp.experienceYears != null ? Number(rawApp.experienceYears) : null,
        bio: rawApp.bio ?? null,
        profession_other_title: rawApp.professionOtherTitle ?? null,

        // Payments (اختياري)
        payment_status: rawApp.paymentStatus ?? "pending",
        payment_id: rawApp.paymentId ?? null,
        payment_amount: rawApp.paymentAmount ?? null,
        currency: rawApp.currency ?? "KWD",
      };

      const { data, error } = await supabase
        .from("app_applications")
        .insert(payload)
        .select(
          `
            id,
            job_id,
            applicant_user_id,
            status,
            created_at,
            updated_at,
            mode,
            sector_code,
            apply_case,
            ad_title,
            ad_duration,
            expires_at,
            full_name,
            phone,
            email,
            age,
            nationality_code,
            experience_years,
            bio,
            views_count,
            applicants_count,
            profession_other_title,
            payment_status,
            payment_id,
            payment_amount,
            currency
          `
        )
        .single();

      if (error) {
        console.warn("[jobs] addApplication insert error:", error.message);
        return;
      }

      const created = normalizeApplication(data, user.id);
      setApplications((prev) => [created, ...prev]);
    },
    [user]
  );

  /* ============= Update / Remove (DB) ============= */

  const updateApplication = useCallback(
    async (id: string, patch: Partial<JobApplication>) => {
      if (!user) return;

      // تحديث DB أولاً
      const payload: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };

      if (patch.status) payload.status = patch.status;
      if (patch.adTitle !== undefined) payload.ad_title = patch.adTitle;
      if (patch.adDuration !== undefined) payload.ad_duration = patch.adDuration;
      if (patch.expiresAt !== undefined) payload.expires_at = patch.expiresAt;
      if (patch.fullName !== undefined) payload.full_name = patch.fullName;
      if (patch.phone !== undefined) payload.phone = patch.phone;
      if (patch.email !== undefined) payload.email = patch.email;
      if (patch.age !== undefined) payload.age = patch.age != null ? Number(patch.age) : null;
      if (patch.nationality !== undefined) payload.nationality_code = patch.nationality;
      if (patch.experienceYears !== undefined)
        payload.experience_years =
          patch.experienceYears != null ? Number(patch.experienceYears) : null;
      if (patch.bio !== undefined) payload.bio = patch.bio;
      if (patch.applyCase !== undefined) payload.apply_case = patch.applyCase;
      if (patch.paymentStatus !== undefined) payload.payment_status = patch.paymentStatus;
      if (patch.paymentId !== undefined) payload.payment_id = patch.paymentId;
      if (patch.paymentAmount !== undefined) payload.payment_amount = patch.paymentAmount;
      if (patch.currency !== undefined) payload.currency = patch.currency;
      if (patch.professionOtherTitle !== undefined)
        payload.profession_other_title = patch.professionOtherTitle;

      const { error } = await supabase
        .from("app_applications")
        .update(payload)
        .eq("id", id)
        .eq("applicant_user_id", user.id);

      if (error) {
        console.warn("[jobs] updateApplication error:", error.message);
        return;
      }

      // تحديث الذاكرة بعد نجاح DB
      setApplications((prev) =>
        prev.map((a) => {
          if (a.id !== id) return a;
          return normalizeApplication({ ...a, ...patch, updatedAt: payload.updated_at }, a.userId);
        })
      );
    },
    [user]
  );

  const removeApplication = useCallback(
    async (id: string) => {
      if (!user) return;

      const { error } = await supabase
        .from("app_applications")
        .delete()
        .eq("id", id)
        .eq("applicant_user_id", user.id);

      if (error) {
        console.warn("[jobs] removeApplication error:", error.message);
        return;
      }
      setApplications((prev) => prev.filter((a) => a.id !== id));
    },
    [user]
  );

  /* ============= Search Jobs (local filter) ============= */

  const searchJobs = useCallback(
    (query: string, sector?: Sector): Job[] => {
      let filtered = jobs;
      if (sector) filtered = filtered.filter((job) => job.sector === sector);

      const q = query.trim().toLowerCase();
      if (!q) return filtered;

      return filtered.filter((job) => {
        return (
          job.title.toLowerCase().includes(q) ||
          job.description.toLowerCase().includes(q) ||
          job.companyName.toLowerCase().includes(q)
        );
      });
    },
    [jobs]
  );

  // غير مستخدم حالياً — نخليه متوافق
  const getJobApplicants = useCallback((_jobId: string): Applicant[] => {
    return [];
  }, []);

  /* ============= Export ============= */

  return useMemo(
    () => ({
      jobs,
      applications,
      isLoading,
      getJobsBySector,
      getJobById,
      getUserApplications,
      getApplicationById,
      hasApplied,
      applyForJob,
      addApplication,
      updateApplication,
      removeApplication,
      searchJobs,
      getJobApplicants,
      reload: loadData,
    }),
    [
      jobs,
      applications,
      isLoading,
      getJobsBySector,
      getJobById,
      getUserApplications,
      getApplicationById,
      hasApplied,
      applyForJob,
      addApplication,
      updateApplication,
      removeApplication,
      searchJobs,
      getJobApplicants,
      loadData,
    ]
  );
});
