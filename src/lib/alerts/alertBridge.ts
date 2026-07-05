import { Alert } from "react-native";

import type {
  AppAlertButton,
  AppAlertOptions,
  AppAlertPayload,
  AppAlertVariant,
} from "@/src/lib/alerts/types";

type AlertListener = (payload: AppAlertPayload) => void;

const listeners = new Set<AlertListener>();
const originalAlert = Alert.alert.bind(Alert);
let bridgeInstalled = false;

function makeId() {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function asSafeText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  return String(value);
}

function inferVariant(
  title: string,
  message: string,
  buttons: AppAlertButton[]
): AppAlertVariant {
  if (buttons.some((b) => b.style === "destructive")) return "destructive";
  const sample = `${title} ${message}`.toLowerCase();
  if (
    sample.includes("error") ||
    sample.includes("failed") ||
    sample.includes("خطأ") ||
    sample.includes("فشل")
  ) {
    return "error";
  }
  if (
    sample.includes("warning") ||
    sample.includes("notice") ||
    sample.includes("تنبيه") ||
    sample.includes("تحذير")
  ) {
    return "warning";
  }
  if (
    sample.includes("success") ||
    sample.includes("done") ||
    sample.includes("تم")
  ) {
    return "success";
  }
  return "info";
}

function normalizeAlertCall(
  title?: string,
  message?: string,
  buttons?: AppAlertButton[],
  options?: AppAlertOptions
): AppAlertPayload {
  const normalizedTitle = asSafeText(title).trim();
  const normalizedMessage = asSafeText(message).trim();
  const normalizedButtons =
    buttons && buttons.length ? buttons : [{ text: "OK", style: "default" as const }] as AppAlertButton[];

  return {
    id: makeId(),
    title: normalizedTitle || "Notice",
    message: normalizedMessage || "",
    buttons: normalizedButtons,
    options,
    variant: inferVariant(normalizedTitle, normalizedMessage, normalizedButtons),
    timestamp: Date.now(),
  };
}

function emit(payload: AppAlertPayload): boolean {
  if (listeners.size === 0) return false;
  listeners.forEach((listener) => listener(payload));
  return true;
}

export function registerGlobalAlertListener(listener: AlertListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function pushGlobalAlert(payload: AppAlertPayload) {
  const handled = emit(payload);
  if (!handled) {
    originalAlert(
      payload.title,
      payload.message,
      payload.buttons as any,
      payload.options as any
    );
  }
}

export function installGlobalAlertBridge() {
  if (bridgeInstalled) return;
  bridgeInstalled = true;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (Alert as any).alert = (
    title?: string,
    message?: string,
    buttons?: AppAlertButton[],
    options?: AppAlertOptions
  ) => {
    const payload = normalizeAlertCall(title, message, buttons, options);
    const handled = emit(payload);
    if (!handled) {
      originalAlert(title as any, message as any, buttons as any, options as any);
    }
  };
}

