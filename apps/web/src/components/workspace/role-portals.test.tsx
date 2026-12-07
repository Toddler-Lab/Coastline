import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DiningAdminVenueDto, SessionUser } from '@coastline/api-contracts';
import { canUseWorkspace, defaultLandingForRole } from '@/components/patterns/session';
import { ApprovalDiff } from './approval-diff';
import {
  enginesForServiceTypes,
  hasApprovedServiceType,
  providerVerticalSummary,
} from './provider-service-gate';
import { VenueSettingsForm } from './venue-editor';
import { ToastProvider } from '@/components/ui/toast';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/provider',
}));

const makeUser = (role: SessionUser['role']): SessionUser => ({
  id: '00000000-0000-4000-8000-000000000001',
  username: 'testuser',
  name: 'Test User',
  email: 'test@coastline.demo',
  role,
});

describe('Role-based workspace access helpers', () => {
  it('gates workspaces accurately per role', () => {
    const tourist = makeUser('TOURIST');
    const provider = makeUser('PROVIDER');
    const desk = makeUser('DESK');
    const admin = makeUser('ADMIN');

    expect(canUseWorkspace(tourist, 'visitor')).toBe(true);
    expect(canUseWorkspace(tourist, 'provider')).toBe(false);
    expect(canUseWorkspace(tourist, 'desk')).toBe(false);
    expect(canUseWorkspace(tourist, 'admin')).toBe(false);

    expect(canUseWorkspace(provider, 'provider')).toBe(true);
    expect(canUseWorkspace(provider, 'desk')).toBe(false);
    expect(canUseWorkspace(provider, 'admin')).toBe(false);

    expect(canUseWorkspace(desk, 'desk')).toBe(true);
    expect(canUseWorkspace(desk, 'provider')).toBe(false);
    expect(canUseWorkspace(desk, 'admin')).toBe(false);

    expect(canUseWorkspace(admin, 'visitor')).toBe(true);
    expect(canUseWorkspace(admin, 'provider')).toBe(true);
    expect(canUseWorkspace(admin, 'desk')).toBe(true);
    expect(canUseWorkspace(admin, 'admin')).toBe(true);
  });

  it('routes each role to its default portal landing path', () => {
    expect(defaultLandingForRole('TOURIST')).toBe('/');
    expect(defaultLandingForRole('PROVIDER')).toBe('/provider');
    expect(defaultLandingForRole('DESK')).toBe('/desk');
    expect(defaultLandingForRole('ADMIN')).toBe('/admin');
  });
});

describe('ApprovalDiff', () => {
  it('renders live vs proposed values and highlights changed fields', () => {
    render(
      <ApprovalDiff
        fields={[
          {
            field: 'title',
            label: 'Title',
            before: 'Old Venue Name',
            after: 'New Waterfront Grill',
            changed: true,
          },
          {
            field: 'summary',
            label: 'Summary',
            before: 'Same summary',
            after: 'Same summary',
            changed: false,
          },
        ]}
      />,
    );

    expect(screen.getByText('Old Venue Name')).toBeTruthy();
    expect(screen.getByText('New Waterfront Grill')).toBeTruthy();
    expect(screen.getAllByText('Changed')).toHaveLength(1);
  });
});

describe('VenueSettingsForm STAFF lock', () => {
  it('shows staff read-only notice and disables save button when canEdit is false', () => {
    const venue: DiningAdminVenueDto = {
      id: 'v-1',
      code: 'SUG-SEAFOOD',
      name: 'Sugandha Seafood',
      nameBn: null,
      kind: 'SEAFOOD_KITCHEN',
      description: 'Fresh grill',
      address: 'Sugandha Point',
      contactPhone: '+8801700000001',
      imageUrl: null,
      cuisineTags: ['Seafood'],
      beachPointCode: 'SUG',
      beachPointName: 'Sugandha Beach',
      openHour: 11,
      closeHour: 22,
      reservationsEnabled: true,
      deliveryEnabled: true,
      reservationDepositMinor: 10000,
      priceFromMinor: 22000,
      currency: 'BDT',
      destinationSlug: 'coxs-bazar',
      spotSlug: 'sugandha-beach',
      isActive: true,
      sortOrder: 1,
      menu: [],
    };

    render(
      <ToastProvider>
        <VenueSettingsForm venue={venue} canEdit={false} />
      </ToastProvider>,
    );

    expect(screen.getByText(/Signed in as STAFF/i)).toBeTruthy();
    const saveBtn = screen.getByRole('button', { name: /Save details/i }) as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(true);
  });
});

describe('Provider vertical service-type isolation helpers', () => {
  it('isolates vertical access and booking engines strictly by approved serviceTypes', () => {
    const diningUser: SessionUser = {
      ...makeUser('PROVIDER'),
      providers: [
        {
          providerId: 'p-din',
          name: 'Sea Breeze Dining',
          role: 'OWNER',
          status: 'APPROVED',
          serviceTypes: ['DINING'],
        },
      ],
    };
    const rideUser: SessionUser = {
      ...makeUser('PROVIDER'),
      providers: [
        {
          providerId: 'p-ride',
          name: 'Marine Drive Riders',
          role: 'OWNER',
          status: 'APPROVED',
          serviceTypes: ['RIDE'],
        },
      ],
    };
    const adminUser = makeUser('ADMIN');

    expect(hasApprovedServiceType(diningUser, ['DINING'])).toBe(true);
    expect(hasApprovedServiceType(diningUser, ['RIDE'])).toBe(false);
    expect(hasApprovedServiceType(diningUser, ['PHOTOGRAPHER'])).toBe(false);

    expect(hasApprovedServiceType(rideUser, ['RIDE'])).toBe(true);
    expect(hasApprovedServiceType(rideUser, ['DINING'])).toBe(false);
    expect(hasApprovedServiceType(adminUser, ['DINING'])).toBe(true);
    expect(hasApprovedServiceType(adminUser, ['RIDE'])).toBe(true);

    expect(enginesForServiceTypes(['DINING'])).toEqual(['TABLE', 'FOOD']);
    expect(enginesForServiceTypes(['STAY'])).toEqual(['STAY']);
    expect(enginesForServiceTypes(['SUNBED'])).toEqual(['SUNBED']);
    expect(enginesForServiceTypes(['RIDE'])).toEqual(['RIDE_JOB', 'OFFERING']);
    expect(enginesForServiceTypes(['PHOTOGRAPHER'])).toEqual(['PHOTO_JOB']);

    expect(providerVerticalSummary(diningUser.providers)).toBe('Dining');
    expect(providerVerticalSummary(rideUser.providers)).toBe('Rides');
  });
});
