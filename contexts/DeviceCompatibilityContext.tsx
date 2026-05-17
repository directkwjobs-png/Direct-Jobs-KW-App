import { Fragment, type ReactNode } from "react";

/**
 * Placeholder root wrapper for future device / OS compatibility checks.
 * Keeps the provider tree stable when expanding constraints later.
 */
export function DeviceCompatibilityProvider({ children }: { children: ReactNode }) {
  return <Fragment>{children}</Fragment>;
}
