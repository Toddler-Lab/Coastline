import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/components/patterns/language';
import { PlannerGuidePanel } from './planner-guide-panel';

const api = vi.hoisted(() => ({ status: vi.fn(), send: vi.fn() }));

vi.mock('@/lib/virtual-guide-api', () => ({
  getVirtualGuideStatus: (...a: unknown[]) => api.status(...a),
  sendVirtualGuideMessage: (...a: unknown[]) => api.send(...a),
}));

function setDesktop(matches: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('min-width') ? matches : false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

const route = { placeIds: [], unlistedPointCount: 1, geometry: 'NONE' as const };

describe('PlannerGuidePanel', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
    api.status.mockReset().mockResolvedValue({
      available: true,
      mode: 'FALLBACK',
      model: null,
      starterPrompts: [],
    });
    api.send.mockReset();
    setDesktop(true);
  });

  it('is a named complementary region when open and sends the route', async () => {
    api.send.mockResolvedValue({
      reply: 'ok',
      mode: 'FALLBACK',
      model: null,
      suggestedLinks: [],
      disclaimer: 'd',
      notice: null,
    });
    render(
      <LanguageProvider initial="en">
        <PlannerGuidePanel open onClose={vi.fn()} route={route} />
      </LanguageProvider>,
    );
    expect(screen.getByRole('complementary', { name: 'Nautix guide' })).toBeTruthy();
    fireEvent.click(
      await screen.findByRole('button', { name: 'What should I stop for along this route?' }),
    );
    await waitFor(() => expect(api.send).toHaveBeenCalled());
    expect(api.send.mock.calls[0]?.[0]).toMatchObject({ route });
  });

  it('hides the region when closed and calls onClose from the close button', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <LanguageProvider initial="en">
        <PlannerGuidePanel open={false} onClose={onClose} route={null} />
      </LanguageProvider>,
    );
    expect(screen.queryByRole('complementary', { name: 'Nautix guide' })).toBeNull();
    rerender(
      <LanguageProvider initial="en">
        <PlannerGuidePanel open onClose={onClose} route={null} />
      </LanguageProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close Nautix guide' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not load the guide until it is first opened, then keeps it mounted', async () => {
    const { rerender } = render(
      <LanguageProvider initial="en">
        <PlannerGuidePanel open={false} onClose={vi.fn()} route={null} />
      </LanguageProvider>,
    );
    expect(api.status).not.toHaveBeenCalled();
    rerender(
      <LanguageProvider initial="en">
        <PlannerGuidePanel open onClose={vi.fn()} route={null} />
      </LanguageProvider>,
    );
    await waitFor(() => expect(api.status).toHaveBeenCalledTimes(1));
    rerender(
      <LanguageProvider initial="en">
        <PlannerGuidePanel open={false} onClose={vi.fn()} route={null} />
      </LanguageProvider>,
    );
    expect(screen.queryByRole('complementary', { name: 'Nautix guide' })).toBeNull();
    rerender(
      <LanguageProvider initial="en">
        <PlannerGuidePanel open onClose={vi.fn()} route={null} />
      </LanguageProvider>,
    );
    expect(api.status).toHaveBeenCalledTimes(1);
  });
});
