import type { VirtualGuideRouteContext } from '@coastline/api-contracts';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/components/patterns/language';
import { VirtualGuideChat } from './virtual-guide-chat';

const mockGetStatus = vi.fn();
const mockSendMessage = vi.fn();

vi.mock('@/lib/virtual-guide-api', () => ({
  getVirtualGuideStatus: (...args: unknown[]) => mockGetStatus(...args),
  sendVirtualGuideMessage: (...args: unknown[]) => mockSendMessage(...args),
}));

describe('VirtualGuideChat', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
    mockGetStatus.mockResolvedValue({
      available: true,
      mode: 'FALLBACK',
      model: null,
      starterPrompts: [
        {
          id: 'coxs-bazar-day',
          labelEn: "1-day Cox's Bazar plan",
          labelBn: 'কক্সবাজার ১ দিনের পরিকল্পনা',
          promptEn: "Plan a 1-day Cox's Bazar trip.",
          promptBn: 'কক্সবাজারে ১ দিনের ভ্রমণ পরিকল্পনা দিন।',
        },
      ],
    });
    mockSendMessage.mockReset();
  });

  it('sends a starter prompt and renders assistant reply with verified Coastline links', async () => {
    mockSendMessage.mockResolvedValueOnce({
      reply: "Start at Laboni Beach and try seafood along Cox's Bazar.",
      mode: 'FALLBACK',
      model: null,
      suggestedLinks: [
        {
          title: "Cox's Bazar",
          titleBn: 'কক্সবাজার',
          href: '/d/coxs-bazar',
          kind: 'DESTINATION',
        },
      ],
      disclaimer: 'Suggestions are informational only.',
      notice: 'Catalog fallback active.',
    });

    render(
      <LanguageProvider initial="en">
        <VirtualGuideChat />
      </LanguageProvider>,
    );

    const starterBtn = await screen.findByRole('button', { name: "1-day Cox's Bazar plan" });
    fireEvent.click(starterBtn);

    await waitFor(() => {
      expect(
        screen.getByText("Start at Laboni Beach and try seafood along Cox's Bazar."),
      ).toBeTruthy();
      expect(screen.getByText('Catalog fallback active.')).toBeTruthy();
      expect(screen.getByRole('link', { name: /Cox's Bazar/i }).getAttribute('href')).toBe(
        '/d/coxs-bazar',
      );
    });
  });

  it('shows error alert with retry button when request fails and supports Bangla', async () => {
    mockSendMessage.mockRejectedValueOnce(new Error('Rate limit hit'));

    render(
      <LanguageProvider initial="bn">
        <VirtualGuideChat />
      </LanguageProvider>,
    );

    const input = screen.getByLabelText('ভার্চুয়াল গাইডকে প্রশ্ন করুন');
    fireEvent.change(input, { target: { value: 'সিলেট সম্পর্কে বলুন' } });
    fireEvent.click(screen.getByRole('button', { name: 'পাঠান' }));

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Rate limit hit');
      expect(screen.getByRole('button', { name: 'আবার চেষ্টা করুন' })).toBeTruthy();
    });
  });

  describe('route context', () => {
    const route = { placeIds: [], unlistedPointCount: 2, geometry: 'ROAD' as const };
    const reply = {
      reply: 'Stop at the cafe.',
      mode: 'FALLBACK',
      model: null,
      suggestedLinks: [],
      disclaimer: 'Informational only.',
      notice: null,
    };

    it('sends the route with the message when one is on screen', async () => {
      mockSendMessage.mockResolvedValueOnce(reply);
      render(
        <LanguageProvider initial="en">
          <VirtualGuideChat variant="panel" route={route} />
        </LanguageProvider>,
      );
      fireEvent.change(screen.getByLabelText('Ask Virtual Guide'), { target: { value: 'Hi' } });
      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
      await waitFor(() => expect(mockSendMessage).toHaveBeenCalledTimes(1));
      expect(mockSendMessage.mock.calls[0]?.[0]).toMatchObject({ message: 'Hi', route });
    });

    it('sends the route that is current at send time', async () => {
      mockSendMessage.mockResolvedValue(reply);
      const first = { placeIds: [], unlistedPointCount: 1, geometry: 'NONE' as const };
      const second = { placeIds: [], unlistedPointCount: 3, geometry: 'ROAD' as const };
      const ui = (r: VirtualGuideRouteContext) => (
        <LanguageProvider initial="en">
          <VirtualGuideChat variant="panel" route={r} />
        </LanguageProvider>
      );
      const { rerender } = render(ui(first));
      const box = screen.getByLabelText('Ask Virtual Guide');
      fireEvent.change(box, { target: { value: 'one' } });
      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
      await waitFor(() => expect(mockSendMessage).toHaveBeenCalledTimes(1));
      rerender(ui(second));
      fireEvent.change(screen.getByLabelText('Ask Virtual Guide'), { target: { value: 'two' } });
      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
      await waitFor(() => expect(mockSendMessage).toHaveBeenCalledTimes(2));
      expect(mockSendMessage.mock.calls[0]?.[0]).toMatchObject({ route: first });
      expect(mockSendMessage.mock.calls[1]?.[0]).toMatchObject({ route: second });
    });

    it('omits the route key when there is no route', async () => {
      mockSendMessage.mockResolvedValueOnce(reply);
      render(
        <LanguageProvider initial="en">
          <VirtualGuideChat route={null} />
        </LanguageProvider>,
      );
      fireEvent.change(screen.getByLabelText('Ask Virtual Guide'), { target: { value: 'Hi' } });
      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
      await waitFor(() => expect(mockSendMessage).toHaveBeenCalledTimes(1));
      expect('route' in (mockSendMessage.mock.calls[0]?.[0] as object)).toBe(false);
    });

    it('offers the route starter prompt only with a route', async () => {
      const { unmount } = render(
        <LanguageProvider initial="en">
          <VirtualGuideChat route={route} />
        </LanguageProvider>,
      );
      expect(
        await screen.findByRole('button', { name: 'What should I stop for along this route?' }),
      ).toBeTruthy();
      expect(screen.getByRole('button', { name: "1-day Cox's Bazar plan" })).toBeTruthy();
      unmount();
      render(
        <LanguageProvider initial="en">
          <VirtualGuideChat />
        </LanguageProvider>,
      );
      await screen.findByRole('button', { name: "1-day Cox's Bazar plan" });
      expect(
        screen.queryByRole('button', { name: 'What should I stop for along this route?' }),
      ).toBeNull();
    });
  });
});
