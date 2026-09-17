import React, { createContext, useContext } from "react";

const WalkthroughContext = createContext<any>({});

export function WalkthroughProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function useWalkthrough() {
  return {
    startWalkthrough: () => {},
    clearWalkthroughCompletion: async () => {},
    setRootScrollRef: () => {},
    registerTarget: () => {},
    currentStep: null,
    rootScrollRef: null,
  };
}

export type WalkthroughKey = string;
export const WALKTHROUGH_STEPS: any[] = [];
