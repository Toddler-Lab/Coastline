'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  Check,
  Compass,
  LayoutDashboard,
  ScanLine,
  Store,
  type LucideIcon,
} from '@/components/ui/icons';
import { cn } from '@/lib/cn';
import { Avatar } from '@/components/ui/display';
import { Sheet } from '@/components/ui/sheet';
import {
  WORKSPACE_HOME,
  WORKSPACE_LABEL,
  canUseWorkspace,
  useSession,
  useSwitchAccount,
  type Workspace,
} from './session';
import { providerVerticalSummary } from '@/components/workspace/provider-service-gate';

const WORKSPACE_ICON: Record<Workspace, LucideIcon> = {
  visitor: Compass,
  provider: Briefcase,
  desk: ScanLine,
  admin: LayoutDashboard,
};

const WORKSPACE_HINT: Record<Workspace, string> = {
  visitor: 'Explore and book',
  provider: 'Listings, bookings & your service operations',
  desk: 'Scan tickets, arrivals, spot alerts',
  admin: 'Places, approvals, bookings, users, audit',
};

const ROLE_LABEL: Record<string, string> = {
  TOURIST: 'Visitor',
  PROVIDER: 'Service Provider',
  DESK: 'Spot Desk Staff',
  ADMIN: 'Platform Operator',
};

export function WorkspaceSwitcher({
  current,
  onNavigate,
}: {
  current: Workspace;
  onNavigate?: () => void;
}) {
  const { user, accounts } = useSession();
  const switchAccount = useSwitchAccount();
  const workspaces = (Object.keys(WORKSPACE_HOME) as Workspace[]).filter((workspace) =>
    canUseWorkspace(user, workspace),
  );

  return (
    <div className="space-y-6">
      <section aria-labelledby="ws-title">
        <h3 id="ws-title" className="mb-2 text-label text-muted">
          Workspace
        </h3>
        {user?.providers && user.providers.length > 0 ? (
          <div className="mb-3 rounded-sm border border-line bg-surface-alt px-3 py-2 text-caption text-muted">
            {user.providers.map((p) => (
              <p key={p.providerId}>
                <span className="font-semibold text-fg">{p.name}</span> · {p.role}
                {p.status && p.status !== 'APPROVED' ? ` · ${p.status}` : ''}
              </p>
            ))}
          </div>
        ) : null}
        {user?.deskDestinations && user.deskDestinations.length > 0 ? (
          <div className="mb-3 rounded-sm border border-line bg-surface-alt px-3 py-2 text-caption text-muted">
            Desk scope:{' '}
            <span className="font-semibold text-fg">{user.deskDestinations.join(', ')}</span>
          </div>
        ) : null}
        <ul className="grid gap-2">
          {workspaces.map((workspace) => {
            const Icon = WORKSPACE_ICON[workspace];
            const active = workspace === current;
            return (
              <li key={workspace}>
                <Link
                  href={WORKSPACE_HOME[workspace]}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-14 items-center gap-3 rounded-md border px-3',
                    active ? 'border-primary bg-primary-soft' : 'border-line hover:bg-surface-alt',
                  )}
                >
                  <Icon
                    aria-hidden
                    className={cn('size-6', active ? 'text-primary' : 'text-muted')}
                  />
                  <span className="flex-1">
                    <span className="block text-label">{WORKSPACE_LABEL[workspace]}</span>
                    <span className="block text-caption text-muted">
                      {WORKSPACE_HINT[workspace]}
                    </span>
                  </span>
                  {active ? <Check aria-hidden className="size-5 text-primary" /> : null}
                </Link>
              </li>
            );
          })}
        </ul>
        {user?.role === 'TOURIST' ? (
          <Link
            href="/become-a-provider"
            onClick={onNavigate}
            className="mt-3 flex min-h-12 items-center gap-3 rounded-md border border-dashed border-line px-3 text-body-sm text-primary hover:bg-surface-alt"
          >
            <Store aria-hidden className="size-5" />
            <span>Apply as a service provider</span>
          </Link>
        ) : null}
      </section>

      {accounts.length > 0 ? (
        <section aria-labelledby="acct-title">
          <h3 id="acct-title" className="mb-1 text-label text-muted">
            Seeded accounts
          </h3>
          <p className="mb-2 text-body-sm text-muted">
            Local demo sign-in. Switch personas to inspect role-scoped portals.
          </p>
          <ul className="grid gap-2">
            {accounts.map((account) => {
              const active = account.id === user?.id;
              return (
                <li key={account.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate?.();
                      if (!active) switchAccount(account);
                    }}
                    aria-pressed={active}
                    className={cn(
                      'flex min-h-14 w-full items-center gap-3 rounded-md border px-3 text-left',
                      active
                        ? 'border-primary bg-primary-soft'
                        : 'border-line hover:bg-surface-alt',
                    )}
                  >
                    <Avatar name={account.name} className="size-9" />
                    <span className="flex-1 min-w-0">
                      <span className="block truncate text-label">{account.name}</span>
                      <span className="block truncate text-caption text-muted">
                        {account.role === 'PROVIDER' && account.providers?.length
                          ? `${providerVerticalSummary(account.providers) ?? 'Pending Provider'} · ${account.providers[0].role} · ${account.providers[0].name}`
                          : account.role === 'DESK' && account.deskDestinations?.length
                            ? `Spot Desk · ${account.deskDestinations.join(', ')}`
                            : `${ROLE_LABEL[account.role] ?? account.role}${account.email ? ` · ${account.email}` : ''}`}
                      </span>
                    </span>
                    {active ? <Check aria-hidden className="size-5 text-primary" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** Avatar button that opens the account and workspace menu. */
export function AccountMenuButton({ current }: { current: Workspace }) {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`Account and workspaces${user ? `, signed in as ${user.name}` : ''}`}
        className="inline-flex size-11 items-center justify-center rounded-full hover:bg-surface-alt"
      >
        <Avatar name={user?.name ?? 'Guest'} className="size-9" />
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={user ? user.name : 'Account'}
        description={user?.email ?? undefined}
      >
        <WorkspaceSwitcher current={current} onNavigate={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
