// supabase/functions/_shared/rateLimit.ts
//
// Server-side rate limiting backed by the app_rate_limit_attempts table.
// Use this for edge functions that call Supabase Auth server-to-server,
// where the IP seen by Auth is the Supabase infra IP, not the end-user's.
// In those cases a per-user (or per-email) key is the correct unit.
//
// Usage:
//   const rl = await checkRateLimit(adminClient, `delete_account:${userId}`);
//   if (!rl.allowed) return json(429, { ok: false, error: "RATE_LIMITED" });

// Minimal subset of the Supabase client type needed here.
interface SupabaseLike {
  from(table: string): {
    select(cols: string, opts?: Record<string, unknown>): {
      eq(col: string, val: string): {
        gte(col: string, val: string): Promise<{ count: number | null; error: unknown }>;
      };
    };
    insert(row: Record<string, unknown>): Promise<{ error: unknown }>;
  };
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
}

/**
 * Check whether `key` is under the limit and record a new attempt if so.
 *
 * @param adminClient   A Supabase client initialised with the SERVICE_ROLE key
 *                      (bypasses RLS on app_rate_limit_attempts).
 * @param key           Opaque string identifying the subject, e.g.
 *                      "delete_account:<user_id>".
 * @param maxAttempts   Maximum allowed attempts in the window (default 5).
 * @param windowSeconds Rolling window in seconds (default 900 = 15 min).
 * @param failClosed    When true, a DB error blocks the request instead of
 *                      allowing it through.  Use for high-sensitivity ops
 *                      (account deletion, payment init).  Default: false.
 */
export async function checkRateLimit(
  adminClient: SupabaseLike,
  key: string,
  maxAttempts = 5,
  windowSeconds = 900,
  failClosed = false
): Promise<RateLimitResult> {
  const since = new Date(Date.now() - windowSeconds * 1000).toISOString();

  const { count, error: countErr } = await adminClient
    .from("app_rate_limit_attempts")
    .select("*", { count: "exact", head: true })
    .eq("key", key)
    .gte("created_at", since);

  if (countErr) {
    console.error("[rateLimit] count error:", countErr);
    // failClosed=true → block on DB errors (prevents bypass during outages).
    return failClosed
      ? { allowed: false, remaining: 0 }
      : { allowed: true, remaining: maxAttempts };
  }

  const current = count ?? 0;

  if (current >= maxAttempts) {
    return { allowed: false, remaining: 0 };
  }

  // Record this attempt.
  const { error: insertErr } = await adminClient
    .from("app_rate_limit_attempts")
    .insert({ key });

  if (insertErr) {
    console.error("[rateLimit] insert error:", insertErr);
  }

  return { allowed: true, remaining: maxAttempts - current - 1 };
}
