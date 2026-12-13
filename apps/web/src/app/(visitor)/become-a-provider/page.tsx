import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import { ArrowLeft } from '@/components/ui/icons';
import { getViewer } from '@/lib/session';
import { loadDestinations } from '@/lib/places-server';
import { buttonClass } from '@/components/ui/button';
import { ProviderOnboardingForm } from '@/components/workspace/provider-onboarding-form';
import { SignInPrompt } from '@/components/auth/sign-in-prompt';
import { serverApi } from '@/lib/server-api';
import { Container } from '@/components/ui/container';
import { getLanguage } from '@/lib/i18n-server';
import { translateBookingText } from '@/lib/booking-copy';

export const metadata: Metadata = { title: 'Become a provider · Coastline' };

/** Photographers already listed manage their profile, packages and bids in the provider portal. */
function ExistingPhotographerLink({ label }: { label: string }) {
  return (
    <p className="mb-6 text-body-sm">
      <NavLink
        href="/provider/requests"
        className="text-label text-primary underline-offset-4 hover:underline"
      >
        {label}
      </NavLink>
    </p>
  );
}

export default async function BecomeAProviderPage() {
  const viewer = await getViewer();
  const existingPhotographer = (
    <ExistingPhotographerLink
      label={translateBookingText(
        'Already a photographer on Coastline? Manage your profile and bids',
        await getLanguage(),
      )}
    />
  );
  if (!viewer.user) {
    return (
      <Container className="max-w-3xl py-8">
        <NavLink pendingStyle="button" href="/" className={buttonClass('text', 'sm', 'mb-4')}>
          <ArrowLeft aria-hidden className="size-4" /> Back to Explore
        </NavLink>
        <h1 className="mb-6 text-title-lg">Become a Coastline service provider</h1>
        {existingPhotographer}
        <SignInPrompt
          title="Sign in to apply as a provider"
          body="Create or sign in to your Coastline account first so we can link your provider application."
          nextPath="/become-a-provider"
        />
      </Container>
    );
  }
  const { destinations } = await loadDestinations(viewer.userId);
  // Fetch destination IDs from public/admin places or map slugs via Prisma-backed list
  let destOptions: Array<{ id: string; name: string }> = [];
  try {
    const adminDests = await serverApi<Array<{ id: string; name: string }>>(
      '/admin/destinations',
      viewer.userId,
    );
    destOptions = adminDests.map((d) => ({ id: d.id, name: d.name }));
  } catch {
    // Public fallback: use well-known seeded destination IDs mapped by slug
    const KNOWN_IDS: Record<string, string> = {
      'coxs-bazar': '30000000-0000-4000-8000-000000000001',
      sylhet: '30000000-0000-4000-8000-000000000002',
      rangamati: '30000000-0000-4000-8000-000000000003',
      bandarban: '30000000-0000-4000-8000-000000000004',
      sundarbans: '30000000-0000-4000-8000-000000000005',
    };
    destOptions = destinations
      .map((d) => ({ id: KNOWN_IDS[d.slug] ?? '', name: d.name }))
      .filter((d) => Boolean(d.id));
  }

  return (
    <Container className="max-w-3xl py-8">
      <NavLink pendingStyle="button" href="/" className={buttonClass('text', 'sm', 'mb-4')}>
        <ArrowLeft aria-hidden className="size-4" /> Back to Explore
      </NavLink>
      <h1 className="text-title-lg">Become a Coastline service provider</h1>
      <p className="mb-6 mt-1 text-body text-muted">
        List stays, dining venues, sunbeds, boats, rides, tours, or photography packages. Coastline
        is an independent marketplace and reviews every application before publishing.
      </p>
      {existingPhotographer}
      <ProviderOnboardingForm destinations={destOptions} />
    </Container>
  );
}
