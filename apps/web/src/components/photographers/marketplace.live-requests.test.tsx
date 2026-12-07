import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { BidDto, PhotoJobDto, QuoteRequestDto } from '@coastline/api-contracts';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const api = vi.hoisted(() => ({
  listPhotographers: vi.fn(),
  listMyQuoteRequests: vi.fn(),
  listMyPhotoJobs: vi.fn(),
  createQuoteRequest: vi.fn(),
  getQuoteRequest: vi.fn(),
  counterBid: vi.fn(),
  acceptBid: vi.fn(),
}));
vi.mock('@/lib/photographers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/photographers')>()),
  ...api,
}));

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
  api.listMyPhotoJobs.mockResolvedValue([]);
});
afterEach(cleanup);

async function postRequest() {
  fireEvent.click(screen.getAllByRole('button', { name: 'Post a shoot request' })[0]!);
  fireEvent.change(screen.getByLabelText('Shoot date'), { target: { value: '2027-01-10' } });
  fireEvent.click(screen.getByRole('button', { name: 'Post request' }));
  await screen.findByText('Request REQ-NEW posted to listed photographers.');
}

describe('Photographer requests with live sealed bids', () => {
  it('keeps a just-posted request on screen when the first load answers late', async () => {
    let answerFirstLoad: (requests: QuoteRequestDto[]) => void = () => {};
    api.listMyQuoteRequests.mockReturnValue(
      new Promise((resolve) => {
        answerFirstLoad = resolve;
      }),
    );
    api.createQuoteRequest.mockResolvedValue(quoteRequest('REQ-NEW'));
    render(<PhotographerMarketplace destination={DESTINATION} />);

    await postRequest();
    await act(async () => {
      answerFirstLoad([quoteRequest('REQ-OLD', { status: 'ACCEPTED' })]);
    });

    expect(screen.getByText('Request · REQ-NEW')).toBeTruthy();
    expect(screen.queryByText('Request · REQ-OLD')).toBeNull();
    expect(screen.queryByText('Accepted · other bids closed')).toBeNull();
  });

  it('shows real offers, sends one counter and accepts an offer into the deposit checkout', async () => {
    api.listMyQuoteRequests.mockResolvedValue([]);
    api.createQuoteRequest.mockResolvedValue(quoteRequest('REQ-NEW'));
    const offers = [
      bid('bid-rafi', 'Rafi Hasan', 250_000),
      bid('bid-nila', 'Nila Rahman', 280_000),
    ];
    api.getQuoteRequest.mockResolvedValue(quoteRequest('REQ-NEW', { bids: offers }));
    render(<PhotographerMarketplace destination={DESTINATION} />);
    await postRequest();
    expect(screen.getByText(/No offers yet/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh offers' }));
    const nila = await screen.findByRole('article', { name: 'Offer from Nila Rahman' });
    expect(screen.getByRole('article', { name: 'Offer from Rafi Hasan' })).toBeTruthy();
    // Sample offers are not mixed in with real ones.
    expect(screen.queryByText(/Sample sealed bids/)).toBeNull();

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
      publicRef: 'PJOB-1',
      photographerName: 'Rafi Hasan',
      depositMinor: 50_000,
      shootDate: '2027-01-10',
      timeSlot: '16:30–17:30',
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
});
