'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { SessionUser } from '@coastline/api-contracts';
import { clearTickets, readTickets } from '@/lib/offline-tickets';
import { setDemoUser } from '@/lib/api';
import { logoutAccount } from '@/lib/auth';
import { AuthSheet } from '@/components/auth/auth-sheet';

interface SessionValue {
  user: SessionUser | null;
  userId: string;
  /** Seeded accounts; empty when demo sign-in is off or the API is down. */
  accounts: SessionUser[];
}

interface AuthPromptValue {
  /** Returns true if already signed in (and runs onAuthenticated immediately); otherwise opens AuthSheet. */
  requireAuth: (onAuthenticated?: () => void, reason?: string) => boolean;
}

const SessionContext = createContext<SessionValue>({ user: null, userId: '', accounts: [] });
const AuthPromptContext = createContext<AuthPromptValue>({
  requireAuth: (onAuthenticated) => {
    onAuthenticated?.();
    return true;
  },
});

export function SessionProvider({
  value,
  children,
}: {
  value: SessionValue;
  children: React.ReactNode;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetReason, setSheetReason] = useState<string | undefined>(undefined);
  const pendingActionRef = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    readTickets(value.userId);
  }, [value.userId]);
  useEffect(() => {
    if ('serviceWorker' in navigator)
      void navigator.serviceWorker
        .register('/ticket-worker.js', { scope: '/', updateViaCache: 'none' })
        .catch(() => {});
  }, []);

  const requireAuth = useCallback(
    (onAuthenticated?: () => void, reason?: string): boolean => {
      if (value.user) {
        onAuthenticated?.();
        return true;
      }
      pendingActionRef.current = onAuthenticated;
      setSheetReason(reason);
      setSheetOpen(true);
      return false;
    },
    [value.user],
  );

  const handleSuccess = useCallback((_user: SessionUser) => {
    setSheetOpen(false);
    setSheetReason(undefined);
    const cb = pendingActionRef.current;
    pendingActionRef.current = undefined;
    cb?.();
  }, []);

  const handleClose = useCallback(() => {
    setSheetOpen(false);
    setSheetReason(undefined);
    pendingActionRef.current = undefined;
  }, []);

  return (
    <SessionContext.Provider value={value}>
      <AuthPromptContext.Provider value={{ requireAuth }}>
        {children}
        <AuthSheet
          open={sheetOpen}
          reason={sheetReason}
          onClose={handleClose}
          onSuccess={handleSuccess}
        />
      </AuthPromptContext.Provider>
    </SessionContext.Provider>
  );
}

export function useSession(): SessionValue {
  return useContext(SessionContext);
}

export function useAuthPrompt(): AuthPromptValue {
  return useContext(AuthPromptContext);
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
      void logoutAccount().finally(() => {
        clearTickets();
        setDemoUser(account.id);
        const destination = target ?? defaultLandingForRole(account.role);
        router.push(destination);
        router.refresh();
      });
    },
    [router],
  );
}

export function useSignOut() {
  const router = useRouter();
  return useCallback(async () => {
    await logoutAccount();
    clearTickets();
    router.push('/');
    router.refresh();
  }, [router]);
}
