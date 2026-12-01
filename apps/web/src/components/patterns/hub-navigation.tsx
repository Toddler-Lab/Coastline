'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

const HubNavigationContext = createContext<
  | {
      target: HTMLDivElement | null;
      setTarget: (target: HTMLDivElement | null) => void;
    }
  | undefined
>(undefined);

export function HubNavigationProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  return (
    <HubNavigationContext.Provider value={{ target, setTarget }}>
      {children}
    </HubNavigationContext.Provider>
  );
}

export function useHubNavigation() {
  return useContext(HubNavigationContext);
}
