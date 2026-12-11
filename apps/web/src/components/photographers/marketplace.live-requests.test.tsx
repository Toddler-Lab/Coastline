import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { BidDto, PhotoJobDto, QuoteRequestDto } from '@coastline/api-contracts';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
const push = router.push;
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const api = vi.hoisted(() => ({
  listPhotographers: vi.fn(),
  getPhotographer: vi.fn(),
  directBookPhotographer: vi.fn(),
  createQuoteRequest: vi.fn(),
  getQuoteRequest: vi.fn(),
  counterBid: vi.fn(),
  acceptBid: vi.fn(),
}));
vi.mock('@/lib/photographers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/photographers')>()),
  ...api,
}));

// Reviews need the app's toast provider; they are covered by their own tests.
vi.mock('@/components/reviews/provider-reviews', () => ({ ProviderReviews: () => null }));

import { ApiError } from '@/lib/api';
import { PhotographerMarketplace } from './marketplace';

const DESTINATION = { slug: 'coxs-bazar', name: "Cox's Bazar" };

function quoteRequest(
  publicRef: string,
  overrides: Partial<QuoteRequestDto> = {},
): QuoteRequestDto {
  return {
    id: `id-${publicRef}`,
    publicRef,
    destinationSlug: DESTINATION.slug,
    destinationName: DESTINATION.name,
    spotSlug: null,
    spotName: null,
    shootDate: '2027-01-10',
    timeWindow: '16:30–17:30',
    partySize: '2',
    style: 'Couple',
    expectedCount: 20,
    budgetMinor: 300_000,
    currency: 'BDT',
    notes: null,
    bidsCloseAt: '2027-01-09T10:00:00.000Z',
    status: 'OPEN',
    createdAt: '2027-01-08T10:00:00.000Z',
    bids: [],
    ...overrides,
  };
}

function bid(id: string, photographerName: string, unitPriceMinor: number): BidDto {
  return {
    id,
    requestId: 'id-REQ-NEW',
    providerId: `provider-${id}`,
    photographerPublicId: id,
    photographerName,
    photographerRating: 4.9,
    photographerReviewCount: 80,
    photographerResponseMinutes: 15,
    photographerCoverImage: null,
    packageId: null,
    priceUnit: 'PER_PACKAGE',
    unitPriceMinor,
    includedCount: 20,
    extraUnitPriceMinor: 10_000,
    estimatedTotalMinor: unitPriceMinor,
    deliveryHours: 24,
    message: null,
    status: 'ACTIVE',
    revision: 1,
    currency: 'BDT',
    counter: null,
    createdAt: '2027-01-08T11:00:00.000Z',
  };
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  api.listPhotographers.mockResolvedValue([]);
});
afterEach(cleanup);

function fillRequestForm() {
  fireEvent.change(screen.getByLabelText('Shoot date'), { target: { value: '2027-01-10' } });
  fireEvent.change(screen.getByLabelText(/Your idea/), {
    target: { value: 'Sunset by the water' },
  });
}

async function postRequest() {
  fillRequestForm();
  fireEvent.click(screen.getByRole('button', { name: 'Post request' }));
  await screen.findByText('Request REQ-NEW posted to listed photographers.');
}

const JOB_BASE = {
  photographerName: 'Rafi Hasan',
  depositMinor: 50_000,
  shootDate: '2027-01-10',
  timeSlot: '16:30–17:30',
};

describe('Photographer requests with live sealed bids', () => {
  it('opens ?request=<ref> and shows the real offers on it', async () => {
    api.getQuoteRequest.mockResolvedValue(
      quoteRequest('REQ-OPEN', { bids: [bid('bid-rafi', 'Rafi Hasan', 250_000)] }),
    );
    render(
      <PhotographerMarketplace
        destination={DESTINATION}
        initialTab="bids"
        initialRequestRef="REQ-OPEN"
      />,
    );
    expect(await screen.findByRole('article', { name: 'Offer from Rafi Hasan' })).toBeTruthy();
    expect(api.getQuoteRequest).toHaveBeenCalledWith('REQ-OPEN');
    expect(screen.getByText('Request · REQ-OPEN')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Post request' })).toBeNull();
  });

  it('says the request was not found and offers the form when ?request= is unknown', async () => {
    api.getQuoteRequest.mockRejectedValue(
      new ApiError(404, { code: 'NOT_FOUND', message: 'Quote request not found.' }),
    );
    render(
      <PhotographerMarketplace
        destination={DESTINATION}
        initialTab="bids"
        initialRequestRef="REQ-GONE"
      />,
    );
    expect(await screen.findByText('Request not found')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Post request' })).toBeTruthy();
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('writes a reloadable Discover URL when leaving a linked request', async () => {
    const originalUrl = window.location.href;
    const path = '/d/coxs-bazar/photographers';
    window.history.replaceState(null, '', `${path}?tab=bids&request=REQ-OPEN&lang=bn`);
    api.getQuoteRequest.mockResolvedValue(quoteRequest('REQ-OPEN'));
    try {
      render(
        <PhotographerMarketplace
          destination={DESTINATION}
          initialTab="bids"
          initialRequestRef="REQ-OPEN"
        />,
      );
      await screen.findByText('Request · REQ-OPEN');
      fireEvent.click(screen.getByRole('tab', { name: 'Discover' }));

      expect(router.replace).toHaveBeenLastCalledWith(`${path}?tab=discover&lang=bn`, {
        scroll: false,
      });
    } finally {
      window.history.replaceState(null, '', originalUrl);
    }
  });

  it('keeps the form filled and shows no offers when posting fails', async () => {
    api.createQuoteRequest.mockRejectedValue(
      new ApiError(400, { code: 'VALIDATION_FAILED', message: 'Shoot date is too far ahead.' }),
    );
    render(<PhotographerMarketplace destination={DESTINATION} initialTab="bids" />);
    fillRequestForm();
    fireEvent.click(screen.getByRole('button', { name: 'Post request' }));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Shoot date is too far ahead.',
    );
    expect((screen.getByLabelText('Shoot date') as HTMLInputElement).value).toBe('2027-01-10');
    expect((screen.getByLabelText(/Your idea/) as HTMLTextAreaElement).value).toBe(
      'Sunset by the water',
    );
    expect(screen.queryAllByRole('article')).toHaveLength(0);
    expect(screen.queryByText(/sample/i)).toBeNull();
    expect(router.replace).not.toHaveBeenCalledWith(expect.stringContaining('request='), {
      scroll: false,
    });
  });

  it('shows real offers, sends one counter and accepts an offer into the deposit checkout', async () => {
    api.createQuoteRequest.mockResolvedValue(quoteRequest('REQ-NEW'));
    const offers = [
      bid('bid-rafi', 'Rafi Hasan', 250_000),
      bid('bid-nila', 'Nila Rahman', 280_000),
    ];
    api.getQuoteRequest.mockResolvedValue(quoteRequest('REQ-NEW', { bids: offers }));
    render(<PhotographerMarketplace destination={DESTINATION} initialTab="bids" />);
    await postRequest();
    expect(screen.getByText(/No offers yet/)).toBeTruthy();
    expect(router.replace).toHaveBeenLastCalledWith(
      expect.stringMatching(/tab=bids&request=REQ-NEW$/),
      { scroll: false },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Refresh offers' }));
    const nila = await screen.findByRole('article', { name: 'Offer from Nila Rahman' });
    expect(screen.getByRole('article', { name: 'Offer from Rafi Hasan' })).toBeTruthy();

    api.counterBid.mockResolvedValue({ ...offers[1], status: 'COUNTERED' });
    api.getQuoteRequest.mockResolvedValue(
      quoteRequest('REQ-NEW', {
        bids: [
          offers[0]!,
          {
            ...offers[1]!,
            status: 'COUNTERED',
            counter: {
              id: 'counter-1',
              proposedUnitPriceMinor: 240_000,
              proposedTotalMinor: 240_000,
              message: null,
              status: 'PENDING',
              createdAt: '2027-01-08T12:00:00.000Z',
            },
          },
        ],
      }),
    );
    fireEvent.click(within(nila).getByRole('button', { name: 'Make one counter-offer' }));
    fireEvent.change(screen.getByLabelText(/Your proposed price per package/), {
      target: { value: '2400' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send counter-offer' }));
    expect(
      await within(screen.getByRole('article', { name: 'Offer from Nila Rahman' })).findByText(
        /Your counter: .* awaiting the photographer/,
      ),
    ).toBeTruthy();
    expect(api.counterBid).toHaveBeenCalledWith('bid-nila', { proposedUnitPriceMinor: 240_000 });

    api.acceptBid.mockResolvedValue({
      ...JOB_BASE,
      publicRef: 'PJOB-1',
      status: 'PENDING_PAYMENT',
    } as PhotoJobDto);
    fireEvent.click(
      within(screen.getByRole('article', { name: 'Offer from Rafi Hasan' })).getByRole('button', {
        name: 'Accept & pay deposit',
      }),
    );
    await vi.waitFor(() =>
      expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/checkout\//)),
    );
    expect(api.acceptBid).toHaveBeenCalledWith('bid-rafi', {});
  });

  it('sends a request-only booking that needs no payment now to its trip', async () => {
    const PACKAGE_ID = '9b2c1d34-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
    const summary = {
      id: 'ph-1',
      publicId: 'rafi-live',
      providerId: 'provider-1',
      name: 'Rafi Hasan',
      destinationSlug: DESTINATION.slug,
      destinationName: DESTINATION.name,
      spotSlug: null,
      spotName: 'Laboni Beach',
      specialty: 'Sunset storyteller',
      bio: 'Beach walks.',
      languages: ['Bangla'],
      styles: ['Couple'],
      bookingMode: 'REQUEST_ONLY' as const,
      responseMinutes: 10,
      rating: 4.9,
      reviewCount: 12,
      coverImage: 'coxs_laboni',
      secondaryImage: null,
      startingPriceMinor: 10_000,
      currency: 'BDT',
    };
    api.listPhotographers.mockResolvedValue([summary]);
    api.getPhotographer.mockResolvedValue({
      ...summary,
      portfolioKeys: [],
      packages: [
        {
          id: PACKAGE_ID,
          code: 'golden',
          name: 'Golden hour',
          priceUnit: 'PER_PACKAGE',
          unitPriceMinor: 10_000,
          includedCount: 20,
          extraUnitPriceMinor: 500,
          durationMinutes: 30,
          deliveryHours: 24,
          format: 'Edited JPEG',
          currency: 'BDT',
        },
      ],
    });
    api.directBookPhotographer.mockResolvedValue({
      ...JOB_BASE,
      publicRef: 'PJOB-2',
      status: 'AWAITING_APPROVAL',
    } as PhotoJobDto);
    render(<PhotographerMarketplace destination={DESTINATION} />);

    // The live profile (straight apostrophe) replaces the built-in demo one.
    await screen.findByText("Laboni Beach · Cox's Bazar");
    fireEvent.click(screen.getByRole('button', { name: 'View Rafi’s profile' }));
    await screen.findByRole('radio', { name: /Golden hour/ });
    fireEvent.change(screen.getByLabelText('Shoot date'), { target: { value: '2027-01-10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review deposit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Book this package' }));

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith('/trips/PJOB-2'));
    expect(api.directBookPhotographer).toHaveBeenCalledWith('rafi-live', {
      packageId: PACKAGE_ID,
      shootDate: '2027-01-10',
      timeSlot: '16:30',
    });
  });
});
