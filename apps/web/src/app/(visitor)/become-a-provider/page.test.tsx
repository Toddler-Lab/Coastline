import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const viewer = vi.hoisted(() => ({ current: { user: null, userId: null } as unknown }));
vi.mock('@/lib/session', () => ({ getViewer: async () => viewer.current }));
vi.mock('@/lib/i18n-server', () => ({ getLanguage: async () => 'en' }));
vi.mock('@/lib/places-server', () => ({ loadDestinations: async () => ({ destinations: [] }) }));
vi.mock('@/lib/server-api', () => ({ serverApi: async () => [] }));
vi.mock('@/components/workspace/provider-onboarding-form', () => ({
  ProviderOnboardingForm: () => <form aria-label="Provider application" />,
}));
vi.mock('@/components/auth/sign-in-prompt', () => ({
  SignInPrompt: ({ title }: { title: string }) => <p>{title}</p>,
}));

import BecomeAProviderPage from './page';

const LINK = 'Already a photographer on Coastline? Manage your profile and bids';

beforeEach(() => {
  viewer.current = { user: null, userId: null };
});
afterEach(cleanup);

describe('/become-a-provider', () => {
  it('points photographers already on Coastline to their provider requests', async () => {
    viewer.current = { user: { id: 'u-1' }, userId: 'u-1' };
    render(await BecomeAProviderPage());
    expect(screen.getByRole('link', { name: LINK }).getAttribute('href')).toBe(
      '/provider/requests',
    );
  });

  it('shows the same link before sign-in', async () => {
    render(await BecomeAProviderPage());
    expect(screen.getByRole('link', { name: LINK }).getAttribute('href')).toBe(
      '/provider/requests',
    );
  });
});
