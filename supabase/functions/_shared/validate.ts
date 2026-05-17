/**
 * Reusable input-validation utilities for Supabase Edge Functions.
 *
 * Usage pattern in each function:
 *   const [body, errRes] = await safeJson(req);
 *   if (errRes) return errRes;
 *   try {
 *     const id = vUuid(body!, "id");
 *     const name = vStr(body!, "name", { required: true, maxLen: 80 });
 *   } catch (e) {
 *     if (e instanceof ValidationError) return validationErrResponse(e.message);
 *     throw e;
 *   }
 */

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

/** v1, v1.0, v2.3.1 … */
export const TERMS_VERSION_RE = /^v\d+(\.\d+)*$/i;

/** 32 KB – default max body for text-only functions. */
export const DEFAULT_MAX_BODY = 32_768;

/** 2 MB – for functions that receive base64 image data. */
export const IMAGE_MAX_BODY = 2_097_152;

// ─────────────────────────────────────────────────────────────────────────────
// Errors
// ─────────────────────────────────────────────────────────────────────────────

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export function validationErrResponse(
  detail: string,
  corsHeaders: Record<string, string> = {}
): Response {
  return new Response(
    JSON.stringify({ ok: false, error: "VALIDATION_ERROR", detail }),
    { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Body parsing with size guard
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Parse the request body as JSON, enforcing a maximum byte size.
 * Returns [parsedObject, null] on success, or [null, errorResponse] on failure.
 */
export async function safeJson(
  req: Request,
  maxBytes = DEFAULT_MAX_BODY,
  corsHeaders: Record<string, string> = {}
): Promise<[Record<string, unknown> | null, Response | null]> {
  // Fast-path reject via Content-Length if present
  const cl = Number(req.headers.get("content-length") ?? "0");
  if (cl > maxBytes) {
    return [null, _payloadTooLarge(corsHeaders)];
  }

  let text: string;
  try {
    text = await req.text();
  } catch {
    return [null, _err(400, "INVALID_BODY", corsHeaders)];
  }

  if (text.length === 0) {
    return [{}, null]; // empty body treated as {}
  }

  if (text.length > maxBytes) {
    return [null, _payloadTooLarge(corsHeaders)];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [null, _err(400, "INVALID_JSON", corsHeaders)];
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return [null, _err(400, "INVALID_BODY", corsHeaders)];
  }

  return [parsed as Record<string, unknown>, null];
}

function _payloadTooLarge(corsHeaders: Record<string, string>): Response {
  return new Response(
    JSON.stringify({ ok: false, error: "PAYLOAD_TOO_LARGE" }),
    { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

function _err(
  status: number,
  code: string,
  corsHeaders: Record<string, string>
): Response {
  return new Response(
    JSON.stringify({ ok: false, error: code }),
    { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Field validators  (all throw ValidationError on failure)
// ─────────────────────────────────────────────────────────────────────────────

export interface StrOpts {
  required?: boolean;
  minLen?: number;
  maxLen?: number;
  /** Regex the trimmed value must match */
  pattern?: RegExp;
}

export function vStr(
  body: Record<string, unknown>,
  key: string,
  opts: StrOpts = {}
): string | undefined {
  const raw = body[key];

  if (raw === undefined || raw === null || raw === "") {
    if (opts.required) throw new ValidationError(`${key} is required`);
    return undefined;
  }

  if (typeof raw !== "string") {
    throw new ValidationError(`${key} must be a string`);
  }

  const v = raw.trim();

  if (opts.required && v.length === 0) {
    throw new ValidationError(`${key} is required`);
  }
  if (opts.minLen !== undefined && v.length < opts.minLen) {
    throw new ValidationError(`${key} is too short (min ${opts.minLen})`);
  }
  if (opts.maxLen !== undefined && v.length > opts.maxLen) {
    throw new ValidationError(`${key} is too long (max ${opts.maxLen} chars)`);
  }
  if (opts.pattern && !opts.pattern.test(v)) {
    throw new ValidationError(`${key} has invalid format`);
  }

  return v;
}

export function vUuid(
  body: Record<string, unknown>,
  key: string,
  required = true
): string | undefined {
  const v = vStr(body, key, { required, maxLen: 36 });
  if (v === undefined) return undefined;
  if (!UUID_RE.test(v)) throw new ValidationError(`${key} must be a valid UUID`);
  return v;
}

export function vEmail(
  body: Record<string, unknown>,
  key: string,
  required = true
): string | undefined {
  const v = vStr(body, key, { required, maxLen: 254 });
  if (v === undefined) return undefined;
  if (!EMAIL_RE.test(v)) throw new ValidationError(`${key} must be a valid email`);
  return v.toLowerCase();
}

export interface NumOpts {
  required?: boolean;
  min?: number;
  max?: number;
  integer?: boolean;
}

export function vNum(
  body: Record<string, unknown>,
  key: string,
  opts: NumOpts = {}
): number | undefined {
  const raw = body[key];

  if (raw === undefined || raw === null) {
    if (opts.required) throw new ValidationError(`${key} is required`);
    return undefined;
  }

  const n = Number(raw);
  if (Number.isNaN(n)) throw new ValidationError(`${key} must be a number`);
  if (opts.integer && !Number.isInteger(n)) {
    throw new ValidationError(`${key} must be an integer`);
  }
  if (opts.min !== undefined && n < opts.min) {
    throw new ValidationError(`${key} must be ≥ ${opts.min}`);
  }
  if (opts.max !== undefined && n > opts.max) {
    throw new ValidationError(`${key} must be ≤ ${opts.max}`);
  }

  return n;
}

export function vEnum<T extends string>(
  body: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
  required = true
): T | undefined {
  const v = vStr(body, key, { required, maxLen: 64 });
  if (v === undefined) return undefined;
  if (!(allowed as readonly string[]).includes(v)) {
    throw new ValidationError(`${key} must be one of: ${allowed.join(", ")}`);
  }
  return v as T;
}

/**
 * Validate a plain-object field (e.g. `meta`, `notifications`).
 * Returns the object or null/undefined.
 * Throws if `maxJsonBytes` is exceeded.
 */
export function vObject(
  body: Record<string, unknown>,
  key: string,
  opts: { required?: boolean; maxJsonBytes?: number } = {}
): Record<string, unknown> | null | undefined {
  const raw = body[key];

  if (raw === undefined) {
    if (opts.required) throw new ValidationError(`${key} is required`);
    return undefined;
  }
  if (raw === null) return null;

  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new ValidationError(`${key} must be a plain object`);
  }

  if (opts.maxJsonBytes !== undefined) {
    const serialized = JSON.stringify(raw);
    if (serialized.length > opts.maxJsonBytes) {
      throw new ValidationError(
        `${key} is too large (max ${opts.maxJsonBytes} bytes)`
      );
    }
  }

  return raw as Record<string, unknown>;
}

/**
 * Validate an array field.
 * Returns the array or undefined.
 */
export function vArray(
  body: Record<string, unknown>,
  key: string,
  opts: { required?: boolean; maxItems?: number } = {}
): unknown[] | undefined {
  const raw = body[key];

  if (raw === undefined || raw === null) {
    if (opts.required) throw new ValidationError(`${key} is required`);
    return undefined;
  }

  if (!Array.isArray(raw)) {
    throw new ValidationError(`${key} must be an array`);
  }

  if (opts.maxItems !== undefined && raw.length > opts.maxItems) {
    throw new ValidationError(`${key} exceeds maximum of ${opts.maxItems} items`);
  }

  return raw;
}

/**
 * Strip ASCII control characters (except tab/newline) from a user-supplied string.
 * Keeps Arabic/Unicode text intact.
 */
export function sanitizeText(s: string): string {
  return s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").trim();
}
