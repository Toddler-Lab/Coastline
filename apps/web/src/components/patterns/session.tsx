'use client';

import { createContext, useCallback, useContext, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { SessionUser } from '@coastline/api-contracts';
import { clearTickets, readTickets } from '@/lib/offline-tickets';
import { setDemoUser } from '@/lib/api';

interface SessionValue {
  user: SessionUser | null;
  userId: string;
  /** Seeded accounts; empty when demo sign-in is off or the API is down. */
  accounts: SessionUser[];
}

const SessionContext = createContext<SessionValue>({ user: null, userId: '', accounts: [] });

export function SessionProvider({
  value,
  children,
}: {
  value: SessionValue;
  children: React.ReactNode;
}) {
  useEffect(() => {
    readTickets(value.userId);
  }, [value.userId]);
  useEffect(() => {
    if ('serviceWorker' in navigator)
      void navigator.serviceWorker
        .register('/ticket-worker.js', { scope: '/', updateViaCache: 'none' })
        .catch(() => {});
  }, []);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  return useContext(SessionContext);
}

/** Role-based workspace visibility. Backend guards still enforce every route independently. */
export function canUseWorkspace(user: SessionUser | null, workspace: Workspace): boolean {
  if (workspace === 'visitor') return true;
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  if (workspace === 'provider') return user.role === 'PROVIDER';
  if (workspace === 'desk') return user.role === 'DESK';
  return false;
}

export type Workspace = 'visitor' | 'provider' | 'desk' | 'admin';

export const WORKSPACE_HOME: Record<Workspace, string> = {
  visitor: '/',
  provider: '/provider',
  desk: '/desk',
  admin: '/admin',
};

export const WORKSPACE_LABEL: Record<Workspace, string> = {
  visitor: 'Visitor',
  provider: 'Provider',
  desk: 'Desk',
  admin: 'Admin',
};

export function defaultLandingForRole(role: SessionUser['role']): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'PROVIDER':
      return '/provider';
    case 'DESK':
      return '/desk';
    default:
      return '/';
  }
}

/** Switch the seeded account (demo sign-in) and land on a workspace that account can use. */
export function useSwitchAccount() {
  const router = useRouter();
  return useCallback(
    (account: SessionUser, target?: string) => {
      clearTickets();
      setDemoUser(account.id);
      const destination = target ?? defaultLandingForRole(account.role);
      router.push(destination);
      router.refresh();
    },
    [router],
  );
}
