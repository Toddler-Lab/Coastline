vi.mock(
  '@/lib/rides-api',
  async () => (await import('@/lib/rides-api.test-fixture')).rideApiFixture,
);
import { beforeAll, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LanguageProvider } from '@/components/patterns/language';
import { FlowShell } from '@/components/patterns/booking-flow-shell';
import { PhotographerMarketplace } from '@/components/photographers/marketplace';
import { RidesDirectory } from '@/components/rides/rides-directory';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
});
describe('Bangla pre-checkout journeys', () => {
  it('translates shared stay/food/table steps while preserving operator names', () => {
    render(
      <LanguageProvider initial="bn">
        <FlowShell
          title="Operator Hotel"
          step={0}
          steps={['Dates and guests', 'Choose a room']}
          exitHref="/"
          footer={null}
        >
          <span>Operator content</span>
        </FlowShell>
      </LanguageProvider>,
    );
    expect(screen.getByRole('heading', { name: 'তারিখ ও অতিথি' })).toBeTruthy();
    expect(screen.getByText('Operator Hotel')).toBeTruthy();
  });
  it('translates photographer package and request form controls', () => {
    render(
      <LanguageProvider initial="bn">
        <PhotographerMarketplace />
      </LanguageProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'ফটোশুটের অনুরোধ দিন' }));
    expect(screen.getByLabelText('ফটোশুটের তারিখ')).toBeTruthy();
    expect(screen.getByLabelText('মোট বাজেট (টাকা)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'অনুরোধ পোস্ট করুন' })).toBeTruthy();
  });
  it('translates ride sheet fields and fare actions without changing selection behaviour', async () => {
    render(
      <LanguageProvider initial="bn">
        <RidesDirectory />
      </LanguageProvider>,
    );
    fireEvent.click((await screen.findAllByRole('button', { name: 'গাড়ি ভাড়া নিন' }))[0]);
    expect(screen.getByLabelText('যাত্রার তারিখ')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'আপনার ভাড়া প্রস্তাব করুন' }));
    expect(screen.getByLabelText('প্রস্তাবিত ভাড়া (টাকা)')).toBeTruthy();
  });
});
