import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

type SmartFilterOverlayContextValue = {
  applyHandler: (() => void) | null;
  setApplyHandler: (handler: (() => void) | null) => void;
  isOpen: boolean;
  open: () => void;
  close: () => void;
};

const SmartFilterOverlayContext = createContext<SmartFilterOverlayContextValue | null>(null);

export function SmartFilterOverlayProvider({ children }: { children: React.ReactNode }) {
  const [applyHandler, setApplyHandlerState] = useState<(() => void) | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const setApplyHandler = useCallback((handler: (() => void) | null) => {
    if (handler === null) setIsOpen(false);
    setApplyHandlerState(() => handler);
  }, []);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const value = useMemo(
    () => ({
      applyHandler,
      setApplyHandler,
      isOpen,
      open,
      close,
    }),
    [applyHandler, setApplyHandler, isOpen, open, close]
  );

  return <SmartFilterOverlayContext.Provider value={value}>{children}</SmartFilterOverlayContext.Provider>;
}

export function useSmartFilterOverlay() {
  const ctx = useContext(SmartFilterOverlayContext);
  if (!ctx) {
    throw new Error("useSmartFilterOverlay must be used inside SmartFilterOverlayProvider");
  }
  return ctx;
}
