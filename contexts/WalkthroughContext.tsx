// contexts/WalkthroughContext.tsx
// ═══════════════════════════════════════════════════════════════
// The "Brain" — manages walkthrough state, step sequencing,
// target coordinates, and one-time persistence.
// ═══════════════════════════════════════════════════════════════

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  useMemo,
  type ReactNode,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

// ── Storage ────────────────────────────────────────────────────
const WALKTHROUGH_DONE_KEY = "@walkthrough_completed_v1";

// ── Types ──────────────────────────────────────────────────────
export type WalkthroughKey =
  | "jobs_local"
  | "jobs_intl"
  | "jobs_part"
  | "companies"
  | "services_card"
  | "nav_commercial"
  | "nav_create"
  | "nav_search"
  | "nav_profile";

export interface TargetRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WalkthroughStepDef {
  key: WalkthroughKey;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
}

// ── Step Definitions ───────────────────────────────────────────
export const WALKTHROUGH_STEPS: WalkthroughStepDef[] = [
  {
    key: "jobs_local",
    titleEn: "Inside KW",
    titleAr: "داخل الكويت",
    descEn:
      "If you are currently in Kuwait and looking for a full-time job here, use this section to add your CV and details.",
    descAr:
      "إذا كنت موجوداً في الكويت حالياً وتبحث عن وظيفة بدوام كامل هنا، فاستخدم هذا القسم لإضافة سيرتك الذاتية وبياناتك.",
  },
  {
    key: "jobs_intl",
    titleEn: "Outside KW",
    titleAr: "من الخارج",
    descEn:
      "Searching for a job in Kuwait while you are in another country? Add your CV here to be seen by employers.",
    descAr:
      "هل تبحث عن عمل في الكويت وأنت خارج البلاد؟ أضف سيرتك الذاتية هنا لتراك الشركات.",
  },
  {
    key: "jobs_part",
    titleEn: "Part-time",
    titleAr: "وظائف إضافية",
    descEn:
      "If you are in Kuwait and looking for extra work for a few hours or a side job, upload your profile here.",
    descAr:
      "إذا كنت في الكويت وتبحث عن عمل إضافي لساعات قليلة أو وظيفة جانبية، فارفع ملفك الشخصي هنا.",
  },
  {
    key: "companies",
    titleEn: "Employers",
    titleAr: "أصحاب الأعمال",
    descEn:
      "For business owners only: Browse through the thousands of people looking for jobs in Kuwait.",
    descAr:
      "لأصحاب الأعمال فقط: تصفح آلاف الأشخاص الذين يبحثون عن عمل في الكويت.",
  },
  {
    key: "services_card",
    titleEn: "Services Marketplace",
    titleAr: "سوق الخدمات",
    descEn:
      "Need a service or want to offer your skills? Post and find professional help here.",
    descAr:
      "هل تحتاج لخدمة أو تريد تقديم مهاراتك؟ أضف طلبك واعثر على مساعدة مهنية هنا.",
  },
  {
    key: "nav_commercial",
    titleEn: "Commercial",
    titleAr: "الإعلانات التجارية",
    descEn:
      "Discover local business ads, companies, and special trade offers in Kuwait.",
    descAr:
      "اكتشف الإعلانات التجارية للشركات وعروض التجارة المميزة في الكويت.",
  },
  {
    key: "nav_create",
    titleEn: "Add Post",
    titleAr: "إضافة إعلان",
    descEn:
      "Use this button ONLY to add a new service to the marketplace or a commercial business ad.",
    descAr:
      "استخدم هذا الزر فقط لإضافة خدمة جديدة في السوق أو إعلان تجاري للأعمال.",
  },
  {
    key: "nav_search",
    titleEn: "Smart Search",
    titleAr: "البحث الذكي",
    descEn:
      "Use the search to find exactly what you need by choosing locations, jobs, or categories.",
    descAr:
      "استخدم البحث للعثور على ما تحتاجه بالضبط من خلال اختيار المناطق أو الوظائف أو التخصصات.",
  },
  {
    key: "nav_profile",
    titleEn: "Your Profile",
    titleAr: "حسابك",
    descEn:
      "Change your personal info, update your CV, and see the items you have posted.",
    descAr:
      "قم بتغيير معلوماتك الشخصية، تحديث سيرتك الذاتية، ومشاهدة العناصر التي قمت بنشرها.",
  },
];

// ── Context Interface ──────────────────────────────────────────
interface WalkthroughContextValue {
  /** Whether the walkthrough overlay is currently visible */
  isActive: boolean;
  /** Index into WALKTHROUGH_STEPS, or -1 if inactive */
  activeStepIndex: number;
  /** Current step definition (or null) */
  currentStep: WalkthroughStepDef | null;
  /** Registered target rectangles (absolute screen coordinates) */
  targets: Record<string, TargetRect>;
  /** Register/update a target's rectangle */
  registerTarget: (key: WalkthroughKey, rect: TargetRect) => void;
  /** Move to the next step (or finish if at end) */
  nextStep: () => void;
  /** Skip/dismiss the entire walkthrough */
  skip: () => void;
  /** Start the walkthrough (called after splash finishes). Use `{ force: true }` after clearing completion (e.g. Settings replay). */
  startWalkthrough: (opts?: { force?: boolean }) => void;
  /** Clear the one-time "tour completed" flag locally (for replay from Settings). */
  clearWalkthroughCompletion: () => Promise<void>;
  /** Global reference to the home screen FlatList for auto-scrolling */
  rootScrollRef?: any;
  /** Set the global scroll reference */
  setRootScrollRef: (ref: any) => void;
}

const WalkthroughContext = createContext<WalkthroughContextValue | undefined>(
  undefined
);

// ── Provider ───────────────────────────────────────────────────
export function WalkthroughProvider({ children }: { children: ReactNode }) {
  const [isActive, setIsActive] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState(-1);
  const [targets, setTargets] = useState<Record<string, TargetRect>>({});
  const [alreadyCompleted, setAlreadyCompleted] = useState<boolean | null>(null);
  const [rootScrollRef, setRootScrollRef] = useState<any>(null);
  const startRequestedRef = useRef(false);

  // ── Check persistence on mount ──────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const done = await AsyncStorage.getItem(WALKTHROUGH_DONE_KEY);
        if (!cancelled) {
          setAlreadyCompleted(done === "1");
        }
      } catch {
        if (!cancelled) setAlreadyCompleted(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ── Register a target coordinate ────────────────────────────
  const registerTarget = useCallback(
    (key: WalkthroughKey, rect: TargetRect) => {
      setTargets((prev) => {
        const existing = prev[key];
        // Only update if values actually changed (avoid re-render loops)
        if (
          existing &&
          existing.x === rect.x &&
          existing.y === rect.y &&
          existing.width === rect.width &&
          existing.height === rect.height
        ) {
          return prev;
        }
        return { ...prev, [key]: rect };
      });
    },
    []
  );

  // ── Mark walkthrough as complete ────────────────────────────
  const markComplete = useCallback(async () => {
    setIsActive(false);
    setActiveStepIndex(-1);
    setAlreadyCompleted(true);
    try {
      await AsyncStorage.setItem(WALKTHROUGH_DONE_KEY, "1");
    } catch {
      // Silently fail
    }
  }, []);

  // ── Next step ───────────────────────────────────────────────
  const nextStep = useCallback(() => {
    setActiveStepIndex((prev) => {
      const next = prev + 1;
      if (next >= WALKTHROUGH_STEPS.length) {
        // Finished — mark complete
        markComplete();
        return -1;
      }
      return next;
    });
  }, [markComplete]);

  // ── Skip ────────────────────────────────────────────────────
  const skip = useCallback(() => {
    markComplete();
  }, [markComplete]);

  // ── Clear completion (replay from Settings) ─────────────────
  const clearWalkthroughCompletion = useCallback(async () => {
    setIsActive(false);
    setActiveStepIndex(-1);
    try {
      await AsyncStorage.removeItem(WALKTHROUGH_DONE_KEY);
    } catch {
      // ignore
    }
    setAlreadyCompleted(false);
  }, []);

  // ── Start ───────────────────────────────────────────────────
  const startWalkthrough = useCallback((opts?: { force?: boolean }) => {
    const force = !!opts?.force;
    if (!force && alreadyCompleted) return;
    startRequestedRef.current = true;
    // Small delay to let targets register on first render
    setTimeout(() => {
      setActiveStepIndex(0);
      setIsActive(true);
    }, 800);
  }, [alreadyCompleted]);

  // ── Current step ────────────────────────────────────────────
  const currentStep =
    activeStepIndex >= 0 && activeStepIndex < WALKTHROUGH_STEPS.length
      ? WALKTHROUGH_STEPS[activeStepIndex]
      : null;

  const value = useMemo(
    () => ({
      isActive,
      activeStepIndex,
      currentStep,
      targets,
      registerTarget,
      nextStep,
      skip,
      startWalkthrough,
      clearWalkthroughCompletion,
      rootScrollRef,
      setRootScrollRef,
    }),
    [
      isActive,
      activeStepIndex,
      currentStep,
      targets,
      registerTarget,
      nextStep,
      skip,
      startWalkthrough,
      clearWalkthroughCompletion,
      rootScrollRef,
    ]
  );

  return (
    <WalkthroughContext.Provider value={value}>
      {children}
    </WalkthroughContext.Provider>
  );
}

// ── Hook ───────────────────────────────────────────────────────
export function useWalkthrough(): WalkthroughContextValue {
  const ctx = useContext(WalkthroughContext);
  if (!ctx)
    throw new Error("useWalkthrough must be used inside WalkthroughProvider");
  return ctx;
}
