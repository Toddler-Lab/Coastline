import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CheckoutDto } from '@coastline/api-contracts';
import type { CheckoutDraft } from '@/lib/checkout';
import { CheckoutFlow } from './checkout-flow';

vi.mock('next/navigation', () => ({
  usePathname: () => '/checkout/d1',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock('@/components/patterns/session', () => ({
  useSession: () => ({ user: { id: 'u1', username: 'rafiq', role: 'TOURIST', name: 'Rafiq' } }),
  useAuthPrompt: () => ({
    requireAuth: (cb?: () => void) => {
      cb?.();
      return true;
    },
  }),
}));

const DRAFT: CheckoutDraft = {
  id: 'd1',
  createdAt: '2099-01-01T00:00:00.000Z',
  service: 'sunbeds',
  title: 'Sunbed KOL-001',
  subtitle: 'Kolatoli Beach',
  when: 'Tomorrow, 10:00-12:00',
  lines: [{ label: 'Sunbed KOL-001', amountMinor: 40000 }],
  totalMinor: 40000,
  currency: 'BDT',
  cancellation: 'Free until the start',
  backHref: '/sunbeds',
  request: {
    kind: 'sunbed',
    body: {
      items: [{ sunbedId: 'bed-1', startsAt: '2099-01-02T04:00:00.000Z', hours: 2 }],
      // Drafts saved before checkout held bookings still carry this.
      paymentMethod: 'MOCK',
    } as Extract<CheckoutDraft['request'], { kind: 'sunbed' }>['body'],
  },
};

const HOLD_ENDS = '2099-01-01T04:10:00.000Z';

function checkout(overrides: Partial<CheckoutDto> = {}): CheckoutDto {
  return {
    ref: 'BK-20990102-AAAA',
    kind: 'sunbed',
    status: 'PENDING_PAYMENT',
    title: '1 sunbed at Kolatoli Beach',
    lines: [{ label: 'Sunbed KOL-001', detail: null, amountMinor: 40000 }],
    totalMinor: 40000,
    currency: 'BDT',
    holdExpiresAt: HOLD_ENDS,
    methods: [],
    payments: [],
    gateway: null,
    ...overrides,
  };
}

const GATEWAY = {
  provider: 'SANDBOX',
  externalRef: 'SBX-BK-20990102-AAAA-P1',
  method: 'BKASH' as const,
  amountMinor: 40000,
  currency: 'BDT',
};

type Route = (url: string, init: RequestInit) => { status?: number; body: unknown };
let route: Route;
const calls: Array<{ url: string; init: RequestInit }> = [];

beforeEach(() => {
  calls.length = 0;
  sessionStorage.setItem('coastline_checkout_d1', JSON.stringify(DRAFT));
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({ url, init });
      const { status = 200, body } = route(url, init);
      return new Response(JSON.stringify(body), { status });
    }),
  );
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

async function goToPay() {
  render(<CheckoutFlow draftId="d1" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  fireEvent.click(screen.getByRole('button', { name: 'Continue to payment' }));
}

describe('CheckoutFlow, held sunbed checkout', () => {
  it('holds, opens the gateway and confirms on approval', async () => {
    route = (url) => {
      if (url.endsWith('/checkout')) return { status: 201, body: { data: checkout() } };
      if (url.endsWith('/pay')) return { body: { data: checkout({ gateway: GATEWAY }) } };
      if (url.endsWith('/approve')) {
        return {
          body: {
            data: checkout({
              status: 'CONFIRMED',
              holdExpiresAt: null,
              payments: [
                {
                  id: 'p1',
                  type: 'CHARGE',
                  purpose: 'FULL',
                  provider: 'SANDBOX',
                  method: 'BKASH',
                  status: 'SUCCEEDED',
                  amountMinor: 40000,
                  currency: 'BDT',
                  externalRef: GATEWAY.externalRef,
                  createdAt: '2099-01-01T04:01:00.000Z',
                },
              ],
            }),
          },
        };
      }
      throw new Error(`unexpected ${url}`);
    };

    await goToPay();
    fireEvent.click(screen.getByRole('button', { name: /^Pay/ }));

    expect(await screen.findByText(GATEWAY.externalRef)).toBeTruthy();
    expect(screen.getByText('Provider: SANDBOX')).toBeTruthy();

    const hold = calls.find((c) => c.url.endsWith('/checkout'))!;
    expect(JSON.parse(String(hold.init.body))).toEqual({
      kind: 'sunbed',
      request: { items: [{ sunbedId: 'bed-1', startsAt: '2099-01-02T04:00:00.000Z', hours: 2 }] },
    });
    expect((hold.init.headers as Record<string, string>)['Idempotency-Key']).toBe('checkout-d1');
    const pay = calls.find((c) => c.url.endsWith('/pay'))!;
    expect(JSON.parse(String(pay.init.body))).toEqual({ method: 'BKASH' });
    expect((pay.init.headers as Record<string, string>)['Idempotency-Key']).toMatch(/^pay-BK-/);

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByText('Booking Confirmed!')).toBeTruthy();
    expect(screen.getByText('BK-20990102-AAAA')).toBeTruthy();
    expect(sessionStorage.getItem('coastline_checkout_d1')).toBeNull();
  });

  it('keeps the hold after a decline and pays again on the same hold', async () => {
    let pays = 0;
    route = (url) => {
      if (url.endsWith('/checkout')) return { status: 201, body: { data: checkout() } };
      if (url.endsWith('/pay')) {
        pays += 1;
        return {
          body: {
            data: checkout({
              gateway: { ...GATEWAY, externalRef: `${GATEWAY.externalRef}${pays}` },
            }),
          },
        };
      }
      if (url.endsWith('/decline')) return { body: { data: checkout() } };
      throw new Error(`unexpected ${url}`);
    };

    await goToPay();
    fireEvent.click(screen.getByRole('button', { name: /^Pay/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }));

    expect(await screen.findByText('Payment declined')).toBeTruthy();
    expect(screen.getByText(/Your booking is held until/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Pay/ }));
    await screen.findByRole('button', { name: 'Approve' });
    expect(calls.filter((c) => c.url.endsWith('/checkout'))).toHaveLength(1);
    expect(pays).toBe(2);
  });

  it('stops before charging when the server price differs', async () => {
    route = (url) => {
      if (url.endsWith('/checkout')) {
        return { status: 201, body: { data: checkout({ totalMinor: 45000 }) } };
      }
      if (url.endsWith('/pay'))
        return { body: { data: checkout({ totalMinor: 45000, gateway: GATEWAY }) } };
      throw new Error(`unexpected ${url}`);
    };

    await goToPay();
    fireEvent.click(screen.getByRole('button', { name: /^Pay/ }));

    expect(await screen.findByText('The price has changed')).toBeTruthy();
    expect(calls.some((c) => c.url.endsWith('/pay'))).toBe(false);
    const payButton = screen.getByRole('button', { name: /^Pay/ });
    expect(payButton.textContent).toContain('450');

    fireEvent.click(payButton);
    await waitFor(() => expect(calls.some((c) => c.url.endsWith('/pay'))).toBe(true));
  });

  it('explains a hold that ended', async () => {
    route = (url) => {
      if (url.endsWith('/checkout')) return { status: 201, body: { data: checkout() } };
      if (url.endsWith('/pay')) {
        return {
          status: 409,
          body: {
            error: { code: 'CONFLICT', message: 'Your hold ended. Choose your booking again.' },
          },
        };
      }
      throw new Error(`unexpected ${url}`);
    };

    await goToPay();
    fireEvent.click(screen.getByRole('button', { name: /^Pay/ }));
    expect(await screen.findByText('Booking not completed')).toBeTruthy();
    expect(screen.getByText(/Your hold ended/)).toBeTruthy();
  });

  it('confirms a table without a deposit through checkout, with nothing to pay', async () => {
    const table: CheckoutDraft = {
      ...DRAFT,
      service: 'food',
      title: 'Table for 2',
      lines: [{ label: 'Table T1', amountMinor: 0 }],
      totalMinor: 0,
      request: {
        kind: 'table',
        body: { tableId: 't1', startsAt: '2099-01-02T12:00:00.000Z', hours: 2, partySize: 2 },
      },
    };
    sessionStorage.setItem('coastline_checkout_d1', JSON.stringify(table));
    route = (url) => {
      if (url.endsWith('/checkout')) {
        return {
          status: 201,
          body: {
            data: checkout({
              ref: 'RS-20990102-BBBB',
              kind: 'table',
              status: 'CONFIRMED',
              totalMinor: 0,
              holdExpiresAt: null,
            }),
          },
        };
      }
      throw new Error(`unexpected ${url}`);
    };

    render(<CheckoutFlow draftId="d1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(await screen.findByText('Booking Confirmed!')).toBeTruthy();
    expect(screen.getByText('RS-20990102-BBBB')).toBeTruthy();
    expect(calls.map((c) => c.url)).toEqual(['/api/v1/checkout']);
    expect(JSON.parse(String(calls[0]!.init.body)).kind).toBe('table');
  });
});
