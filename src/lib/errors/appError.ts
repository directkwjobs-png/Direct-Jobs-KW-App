type Dict = Record<string, unknown>;
type TranslateFn = (key: string, vars?: Record<string, string | number>) => string;

export type AppErrorInfo = {
  code: string;
  rawMessage: string;
};

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  return v ? v : null;
}

function tryParseJson(value: string): Dict | null {
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? (parsed as Dict) : null;
  } catch {
    return null;
  }
}

/**
 * Normalize Supabase invoke errors into a stable code + raw text.
 * Safe fallback: UNKNOWN_ERROR.
 */
export function normalizeInvokeError(error: any, data: any): AppErrorInfo {
  const dataError = asNonEmptyString(data?.error);
  const dataCode = asNonEmptyString(data?.code);

  const contextRaw = asNonEmptyString(error?.context);
  const parsedContext = contextRaw ? tryParseJson(contextRaw) : null;
  const contextError = asNonEmptyString(parsedContext?.error);
  const contextCode = asNonEmptyString(parsedContext?.code);
  const contextMessage = asNonEmptyString(parsedContext?.message);

  const errorMessage = asNonEmptyString(error?.message);

  const codeCandidate =
    dataCode ||
    dataError ||
    contextCode ||
    contextError ||
    (errorMessage && /^[A-Z0-9_]+$/.test(errorMessage) ? errorMessage : null) ||
    "UNKNOWN_ERROR";

  return {
    code: codeCandidate.toUpperCase(),
    rawMessage: dataError || contextMessage || errorMessage || "Unknown error",
  };
}

/**
 * Normalize a thrown error object/value from UI catches.
 */
export function normalizeThrownError(error: unknown): AppErrorInfo {
  const errMessage =
    (error as any)?.message && typeof (error as any).message === "string"
      ? (error as any).message.trim()
      : String(error ?? "").trim();
  const msg = errMessage.toLowerCase();

  const code =
    msg.includes("already registered") ||
    msg.includes("already exists") ||
    msg.includes("user already") ||
    msg.includes("email already")
      ? "ACCOUNT_EXISTS"
      : msg.includes("rate limit")
        ? "RATE_LIMITED"
        :
    errMessage && /^[A-Z0-9_]+$/.test(errMessage)
      ? errMessage
      : "UNKNOWN_ERROR";

  return {
    code,
    rawMessage: errMessage || "Unknown error",
  };
}

const ERROR_CODE_TO_I18N_KEY: Record<string, string> = {
  RATE_LIMITED: "common.errors.rate_limited",
  ACCOUNT_EXISTS: "common.errors.account_exists",
  USER_ALREADY_EXISTS: "common.errors.account_exists",
  EMAIL_EXISTS: "common.errors.account_exists",
  WRONG_PASSWORD: "common.errors.wrong_password",
  INVALID_PASSWORD_FORMAT: "common.errors.invalid_password_format",
  INVALID_TOKEN: "common.errors.invalid_token",
  MISSING_AUTH: "common.errors.missing_auth",
  VALIDATION_ERROR: "common.errors.validation_error",
  PAYLOAD_TOO_LARGE: "common.errors.payload_too_large",
  PAYMENT_GATEWAY_ERROR: "common.errors.payment_gateway_error",
  PROFILE_UPDATE_FAILED: "common.errors.profile_update_failed",
  INTERNAL_ERROR: "common.errors.internal_error",
  METHOD_NOT_ALLOWED: "common.errors.method_not_allowed",
  NO_ACTIVE_PLAN: "common.errors.no_active_plan",
};

/**
 * Resolve localized user-facing message with safe fallback.
 */
export function resolveUserErrorMessage(
  t: TranslateFn,
  info: AppErrorInfo,
  fallbackKey = "common.errors.generic",
  fallbackText = "Something went wrong. Please try again."
): string {
  const mappedKey = ERROR_CODE_TO_I18N_KEY[info.code];
  const candidate = mappedKey ? t(mappedKey) : "";
  if (candidate && candidate !== mappedKey) return candidate;

  const fallback = t(fallbackKey);
  if (fallback && fallback !== fallbackKey) return fallback;

  return info.rawMessage || fallbackText;
}

