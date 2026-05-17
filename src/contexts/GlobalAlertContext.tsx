import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Animated, Easing } from "react-native";
import * as Haptics from "expo-haptics";

import GlobalAlertBannerHost from "@/src/components/GlobalAlertBannerHost";
import {
  installGlobalAlertBridge,
  registerGlobalAlertListener,
} from "@/src/lib/alerts/alertBridge";
import type {
  AppAlertButton,
  AppAlertPayload,
} from "@/src/lib/alerts/types";
import { useI18n } from "@/i18n/I18nProvider";

type GlobalAlertContextValue = {
  pushAlert: (payload: AppAlertPayload) => void;
  dismissCurrent: () => void;
};

const GlobalAlertContext = createContext<GlobalAlertContextValue | undefined>(
  undefined
);

const AUTO_DISMISS_MS = 4300;

function shouldAutoDismiss(alert: AppAlertPayload | null) {
  if (!alert) return false;
  const buttons = alert.buttons || [];
  const hasInteractiveChoice = buttons.length > 1;
  const hasDestructive = buttons.some((b) => b.style === "destructive");
  return !hasInteractiveChoice && !hasDestructive;
}

export function GlobalAlertProvider({ children }: { children: ReactNode }) {
  const { dir } = useI18n();
  const isRTL = dir === "rtl";

  const [queue, setQueue] = useState<AppAlertPayload[]>([]);
  const [current, setCurrent] = useState<AppAlertPayload | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isClosingRef = useRef(false);
  const progressAnimRef = useRef(new Animated.Value(0));
  const [showAutoDismissProgress, setShowAutoDismissProgress] = useState(false);

  const translateY = useRef(new Animated.Value(-180)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  const clearHideTimer = useCallback(() => {
    if (!hideTimerRef.current) return;
    clearTimeout(hideTimerRef.current);
    hideTimerRef.current = null;
  }, []);

  const animateIn = useCallback(() => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, translateY]);

  const triggerHapticForVariant = useCallback((variant?: string) => {
    try {
      if (variant === "success") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return;
      }
      if (variant === "warning") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } catch {
      // noop
    }
  }, []);

  const animateOut = useCallback(
    (onDone?: () => void) => {
      if (isClosingRef.current) return;
      isClosingRef.current = true;
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -180,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 140,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        isClosingRef.current = false;
        setCurrent(null);
        onDone?.();
      });
    },
    [opacity, translateY]
  );

  const dismissCurrent = useCallback(() => {
    if (!current) return;
    clearHideTimer();
    setShowAutoDismissProgress(false);
    progressAnimRef.current.stopAnimation();
    animateOut(() => {
      current.options?.onDismiss?.();
    });
  }, [animateOut, clearHideTimer, current]);

  const pushAlert = useCallback((payload: AppAlertPayload) => {
    setQueue((prev) => [...prev, payload]);
  }, []);

  const onPressButton = useCallback(
    (button: AppAlertButton) => {
      if (!current) return;
      clearHideTimer();
      setShowAutoDismissProgress(false);
      progressAnimRef.current.stopAnimation();
      try {
        void Haptics.selectionAsync();
      } catch {
        // noop
      }
      animateOut(() => {
        try {
          button.onPress?.();
        } finally {
          current.options?.onDismiss?.();
        }
      });
    },
    [animateOut, clearHideTimer, current]
  );

  useEffect(() => {
    installGlobalAlertBridge();
    const unsubscribe = registerGlobalAlertListener((payload) => {
      pushAlert(payload);
    });
    return () => {
      unsubscribe();
    };
  }, [pushAlert]);

  useEffect(() => {
    if (current || queue.length === 0) return;
    const next = queue[0];
    setQueue((prev) => prev.slice(1));
    setCurrent(next);
  }, [current, queue]);

  useEffect(() => {
    if (!current) return;
    translateY.setValue(-180);
    opacity.setValue(0);
    triggerHapticForVariant(current.variant);
    animateIn();

    clearHideTimer();
    progressAnimRef.current.stopAnimation();
    progressAnimRef.current.setValue(0);
    if (shouldAutoDismiss(current)) {
      setShowAutoDismissProgress(true);
      Animated.timing(progressAnimRef.current, {
        toValue: 1,
        duration: AUTO_DISMISS_MS,
        easing: Easing.linear,
        useNativeDriver: false,
      }).start();
      hideTimerRef.current = setTimeout(() => {
        dismissCurrent();
      }, AUTO_DISMISS_MS);
    } else {
      setShowAutoDismissProgress(false);
    }

    return () => {
      clearHideTimer();
      progressAnimRef.current.stopAnimation();
    };
  }, [
    animateIn,
    clearHideTimer,
    current,
    dismissCurrent,
    opacity,
    triggerHapticForVariant,
    translateY,
  ]);

  const ctx = useMemo(
    () => ({
      pushAlert,
      dismissCurrent,
    }),
    [dismissCurrent, pushAlert]
  );

  return (
    <GlobalAlertContext.Provider value={ctx}>
      {children}
      <Animated.View
        pointerEvents={current ? "auto" : "none"}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          transform: [{ translateY }],
          opacity,
          zIndex: 9999,
          elevation: 20,
        }}
      >
        <GlobalAlertBannerHost
          current={current}
          isRTL={isRTL}
          onPressButton={(button) => onPressButton(button)}
          onDismiss={dismissCurrent}
          autoDismissProgress={progressAnimRef.current}
          showAutoDismissProgress={showAutoDismissProgress}
        />
      </Animated.View>
    </GlobalAlertContext.Provider>
  );
}

export function useGlobalAlert() {
  const ctx = useContext(GlobalAlertContext);
  if (!ctx) {
    throw new Error("useGlobalAlert must be used within GlobalAlertProvider");
  }
  return ctx;
}

