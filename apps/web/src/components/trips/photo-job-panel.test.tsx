import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { PhotoJobDto } from '@coastline/api-contracts';

const push = vi.fn();
const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
const api = vi.hoisted(() => ({
  selectJobPhotos: vi.fn(),
  disputeJob: vi.fn(),
  reviewJob: vi.fn(),
  sendJobMessage: vi.fn(),
}));
vi.mock('@/lib/photographers', () => api);

import { LanguageProvider } from '@/components/patterns/language';
import { PhotoJobPanel } from './photo-job-panel';

function job(over: Partial<PhotoJobDto> = {}): PhotoJobDto {
  return {
    id: 'j1',
    publicRef: 'PJ-100',
    status: 'DELIVERED',
    photographerPublicId: 'nila',
    photographerName: 'Nila Rahman',
    photographerCoverImage: '',
    touristName: 'Tourist',
    destinationName: 'Cox’s Bazar',
    spotName: null,
    packageName: 'Sunset set',
    requestRef: null,
    shootDate: '2027-12-20',
    timeSlot: '16:30',
    priceUnit: 'PER_PACKAGE',
    unitPriceMinor: 240_000,
    includedCount: 20,
    extraUnitPriceMinor: 10_000,
    depositMinor: 50_000,
    estimatedTotalMinor: 240_000,
    deliveredCount: 24,
    selectedCount: null,
    finalTotalMinor: null,
    deliveryLink: null,
    deliveredAt: null,
    settledAt: null,
    disputeReason: null,
    disputeResolution: null,
    rating: null,
    reviewComment: null,
    reviewedAt: null,
    currency: 'BDT',
    previews: [],
    messages: [],
    payments: [],
    createdAt: '2027-12-01T00:00:00.000Z',
    ...over,
  } as PhotoJobDto;
}

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
});
afterEach(cleanup);

describe('PhotoJobPanel', () => {
  it('shows the preview gallery, selection count and unlock for a delivered job', () => {
    render(<PhotoJobPanel job={job()} />);
    expect(screen.getByRole('heading', { name: 'Your preview gallery' })).toBeTruthy();
    expect(screen.getByText(/20 selected/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Deselect photo 20$/ }));
    fireEvent.click(screen.getByRole('button', { name: /Select photo 21$/ }));
    fireEvent.click(screen.getByRole('button', { name: /Select photo 22$/ }));
    expect(screen.getByText(/21 selected/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /unlock$/ })).toBeTruthy();
  });

  it('saves the selection and continues to checkout for the balance', async () => {
    api.selectJobPhotos.mockResolvedValue(job({ selectedCount: 21, finalTotalMinor: 250_000 }));
    render(<PhotoJobPanel job={job()} />);
    fireEvent.click(screen.getByRole('button', { name: /Select photo 21$/ }));
    fireEvent.click(screen.getByRole('button', { name: /unlock$/ }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(api.selectJobPhotos).toHaveBeenCalledWith('PJ-100', { selectedCount: 21 });
    expect(String(push.mock.calls[0][0])).toMatch(/^\/checkout\//);
  });

  it('shows messages but no gallery for a scheduled job, and sends with the ref', async () => {
    api.sendJobMessage.mockResolvedValue(
      job({
        status: 'SCHEDULED',
        messages: [
          {
            id: 'm1',
            senderUserId: 'u',
            senderName: 'Me',
            senderRole: 'TOURIST',
            body: 'See you at the pier',
            createdAt: '2027-12-02T04:00:00.000Z',
          },
        ],
      }),
    );
    render(<PhotoJobPanel job={job({ status: 'SCHEDULED', deliveredCount: null })} />);
    expect(screen.queryByRole('heading', { name: 'Your preview gallery' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Message your photographer'), {
      target: { value: 'See you at the pier' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    await waitFor(() =>
      expect(api.sendJobMessage).toHaveBeenCalledWith('PJ-100', { body: 'See you at the pier' }),
    );
    await waitFor(() => expect(screen.getByText('See you at the pier')).toBeTruthy());
  });

  it('files a dispute with a reason', async () => {
    api.disputeJob.mockResolvedValue(job({ status: 'DISPUTED', disputeReason: 'Blurry' }));
    render(<PhotoJobPanel job={job()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Report a delivery problem' }));
    fireEvent.change(screen.getByLabelText('What went wrong?'), { target: { value: 'Blurry' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }));
    await waitFor(() =>
      expect(api.disputeJob).toHaveBeenCalledWith('PJ-100', { reason: 'Blurry' }),
    );
    await waitFor(() => expect(screen.getAllByText(/Report received/).length).toBeGreaterThan(0));
  });

  it('lets the tourist review a settled job', async () => {
    api.reviewJob.mockResolvedValue(
      job({ status: 'SETTLED', rating: 4, reviewedAt: '2027-12-21' }),
    );
    render(
      <PhotoJobPanel
        job={job({ status: 'SETTLED', selectedCount: 20, finalTotalMinor: 240_000 })}
      />,
    );
    fireEvent.change(screen.getByLabelText('Rate your shoot'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save review' }));
    await waitFor(() => expect(api.reviewJob).toHaveBeenCalledWith('PJ-100', { rating: 4 }));
    await waitFor(() => expect(screen.getByText(/review saved/i)).toBeTruthy());
  });

  it('renders the panel strings in Bangla', () => {
    render(
      <LanguageProvider initial="bn">
        <PhotoJobPanel job={job()} />
      </LanguageProvider>,
    );
    expect(screen.getByRole('heading', { name: 'আপনার প্রিভিউ গ্যালারি' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'বার্তা পাঠান' })).toBeTruthy();
    expect(screen.getByLabelText('আপনার ফটোগ্রাফারকে বার্তা পাঠান')).toBeTruthy();
    expect(screen.queryByText('Send message')).toBeNull();
  });

  it('refreshes the server-rendered trip once after a successful dispute', async () => {
    api.disputeJob.mockResolvedValue(job({ status: 'DISPUTED', disputeReason: 'Blurry' }));
    render(<PhotoJobPanel job={job()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Report a delivery problem' }));
    fireEvent.change(screen.getByLabelText('What went wrong?'), { target: { value: 'Blurry' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it('refreshes once after a successful message and a successful review', async () => {
    api.sendJobMessage.mockResolvedValue(job({ status: 'SCHEDULED' }));
    const { unmount } = render(<PhotoJobPanel job={job({ status: 'SCHEDULED' })} />);
    fireEvent.change(screen.getByLabelText('Message your photographer'), {
      target: { value: 'Hi' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    unmount();
    refresh.mockClear();
    api.reviewJob.mockResolvedValue(job({ status: 'SETTLED', reviewedAt: '2027-12-21' }));
    render(
      <PhotoJobPanel
        job={job({ status: 'SETTLED', selectedCount: 20, finalTotalMinor: 240_000 })}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save review' }));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it('does not refresh after a failed call', async () => {
    api.disputeJob.mockRejectedValue(new Error('conflict'));
    render(<PhotoJobPanel job={job()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Report a delivery problem' }));
    fireEvent.change(screen.getByLabelText('What went wrong?'), { target: { value: 'Blurry' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }));
    await waitFor(() => expect(screen.getByText(/could not be sent/)).toBeTruthy());
    expect(refresh).not.toHaveBeenCalled();
  });
});
