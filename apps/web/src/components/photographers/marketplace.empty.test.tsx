import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/photographers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/photographers')>();
  return {
    ...actual,
    listPhotographers: vi.fn().mockResolvedValue([]),
    listMyQuoteRequests: vi.fn().mockResolvedValue([]),
    listMyPhotoJobs: vi.fn().mockResolvedValue([]),
  };
});

import { PhotographerMarketplace } from './marketplace';

afterEach(cleanup);

describe('Photographers empty state (build checklist 43.5)', () => {
  it('explains a destination with no photographers and links to the others', async () => {
    render(<PhotographerMarketplace destination={{ slug: 'rangamati', name: 'Rangamati' }} />);
    expect(await screen.findByText(/No photographers in Rangamati yet/)).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: /photographers in other destinations/i })
        .getAttribute('href'),
    ).toBe('/search?type=photographers');
  });
});
