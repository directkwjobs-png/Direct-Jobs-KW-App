export type DerivedAdStatus = "active" | "expired" | "pending";

export function toEpochMs(iso?: string | null): number {
  if (!iso) return 0;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

export function isPendingPaymentStatus(paymentStatus?: string | null): boolean {
  const s = String(paymentStatus || "").trim().toLowerCase();
  return s === "pending" || s === "awaiting_payment" || s === "requires_payment";
}

export function deriveAdStatus(args: {
  expiresAt?: string | null;
  paymentStatus?: string | null;
  rawStatus?: string | null;
}): { status: DerivedAdStatus; expiresMs: number } {
  const { expiresAt, paymentStatus, rawStatus } = args;
  if (isPendingPaymentStatus(paymentStatus)) return { status: "pending", expiresMs: 0 };

  const expiresMs = toEpochMs(expiresAt);
  if (expiresMs > 0 && expiresMs < Date.now()) return { status: "expired", expiresMs };

  const normalizedRaw = String(rawStatus || "").trim().toLowerCase();
  if (normalizedRaw === "pending") return { status: "pending", expiresMs };
  if (normalizedRaw === "expired") return { status: "expired", expiresMs };

  return { status: "active", expiresMs };
}
