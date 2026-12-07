import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminPaymentDto, LedgerEntryDto, LedgerPageDto } from '@coastline/api-contracts';
import { AdminPaymentsClient, type AdminPaymentsProps } from './admin-payments-client';

const refreshMock = vi.fn();
const toastMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock, push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/admin/payments',
}));

vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ push: toastMock }),
}));

const KOL = { id: 'p1', publicId: 'PRV-KOL', name: 'Kolatoli Beds' };

function entry(id: string, ref: string): LedgerEntryDto {
  return {
    id,
    sourceType: 'PAYMENT_CHARGE',
    sourceId: `pay-${id}`,
    memo: `Charge ${ref} via SANDBOX`,
    postedAt: '2099-01-01T04:00:00.000Z',
    reversesEntryId: null,
    payment: {
      id: `pay-${id}`,
      type: 'CHARGE',
      purpose: 'FULL',
      provider: 'SANDBOX',
      method: 'BKASH',
      externalRef: ref,
      amountMinor: 24000,
      currency: 'BDT',
    },
    lines: [
      {
        account: 'GATEWAY_CLEARING',
        provider: null,
        debitMinor: 24000,
        creditMinor: 0,
        currency: 'BDT',
      },
      {
        account: 'PROVIDER_PAYABLE',
        provider: KOL,
        debitMinor: 0,
        creditMinor: 21600,
        currency: 'BDT',
      },
      {
        account: 'COMMISSION_REVENUE',
        provider: KOL,
        debitMinor: 0,
        creditMinor: 2400,
        currency: 'BDT',
      },
    ],
  };
}

const PROPS: AdminPaymentsProps = {
  balances: [
    { account: 'GATEWAY_CLEARING', provider: null, currency: 'BDT', balanceMinor: 24000 },
    { account: 'PROVIDER_PAYABLE', provider: KOL, currency: 'BDT', balanceMinor: -21600 },
    { account: 'COMMISSION_REVENUE', provider: KOL, currency: 'BDT', balanceMinor: -2400 },
  ],
  ledger: { items: [entry('e1', 'SBX-BK-20990101-AAAA-P1')], nextCursor: 'e1' },
  payments: { items: [], nextCursor: null },
  rules: [
    {
      id: 'r1',
      listingType: 'SUNBED',
      provider: null,
      rateBps: 1200,
      effectiveFrom: '2099-01-01T00:00:00.000Z',
      effectiveTo: null,
      createdByName: 'Coastline Admin',
      createdAt: '2099-01-01T00:00:00.000Z',
    },
  ],
  providers: [KOL],
  defaultBps: 1000,
};

const calls: Array<{ url: string; init: RequestInit }> = [];
let respond: (url: string, init: RequestInit) => { status?: number; body: unknown };

beforeEach(() => {
  calls.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({ url, init });
      const { status = 200, body } = respond(url, init);
      return new Response(JSON.stringify(body), { status });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  refreshMock.mockReset();
  toastMock.mockReset();
});

describe('AdminPaymentsClient', () => {
  it('shows balances, the provider of each payment, and balanced ledger lines', () => {
    respond = () => ({ body: {} });
    render(<AdminPaymentsClient {...PROPS} />);

    expect(screen.getByText(/recorded through the SANDBOX payment provider/)).toBeTruthy();
    const balances = screen.getByRole('region', { name: 'Balances' });
    // The metric card holds the label and its amount.
    const commission = within(balances).getByText('Commission earned').parentElement!;
    expect(commission.textContent).toMatch(/Tk 24(?!\d)/);
    expect(within(balances).getByText('Owed to providers').parentElement!.textContent).toMatch(
      /Tk 216(?!\d)/,
    );
    expect(screen.getByText('Owed per provider')).toBeTruthy();

    const card = screen.getByRole('article');
    expect(within(card).getByText('SANDBOX')).toBeTruthy();
    expect(within(card).getByText('SBX-BK-20990101-AAAA-P1')).toBeTruthy();
    expect(within(card).getAllByRole('row')).toHaveLength(4);

    expect(screen.getByText('12%')).toBeTruthy();
    expect(screen.getByText(/then the default \(10%\)/)).toBeTruthy();
  });

  it('adds a commission rule as basis points and refreshes', async () => {
    respond = (url) =>
      url.endsWith('/admin/commission-rules') ? { status: 201, body: { data: {} } } : { body: {} };
    render(<AdminPaymentsClient {...PROPS} />);

    fireEvent.change(screen.getByLabelText('Service type'), { target: { value: 'DINING' } });
    fireEvent.change(screen.getByLabelText('Provider'), { target: { value: KOL.id } });
    fireEvent.change(screen.getByLabelText('Rate (%)'), { target: { value: '12.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add rule' }));

    await waitFor(() => expect(refreshMock).toHaveBeenCalled());
    const post = calls.find((c) => c.url.endsWith('/admin/commission-rules'))!;
    expect(post.init.method).toBe('POST');
    expect(JSON.parse(String(post.init.body))).toEqual({
      listingType: 'DINING',
      providerId: KOL.id,
      rateBps: 1250,
    });
    expect(toastMock).toHaveBeenCalledWith('Commission rule added.', 'success');
  });

  it('refuses a rate outside 0-100 without calling the API', () => {
    respond = () => ({ body: {} });
    render(<AdminPaymentsClient {...PROPS} />);
    fireEvent.change(screen.getByLabelText('Rate (%)'), { target: { value: '150' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add rule' }));
    expect(screen.getByText(/Enter a rate from 0 to 100/)).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it('shows the new refund ledger entry and balances after the route refresh', async () => {
    const charge: AdminPaymentDto = {
      id: 'charge-1',
      type: 'CHARGE',
      purpose: 'FULL',
      provider: 'SANDBOX',
      method: 'BKASH',
      status: 'SUCCEEDED',
      amountMinor: 24000,
      commissionMinor: 2400,
      providerNetMinor: 21600,
      refundableMinor: 24000,
      currency: 'BDT',
      externalRef: 'SBX-CHARGE-FOR-REFUND',
      createdAt: '2099-01-01T04:00:00Z',
      allocations: [],
    };
    const refund: AdminPaymentDto = {
      ...charge,
      id: 'refund-1',
      type: 'REFUND',
      refundableMinor: 0,
      externalRef: 'SBX-REFUND-NEW',
    };
    respond = (url) => ({
      body: {
        data: url.endsWith('/refund')
          ? refund
          : { items: [refund, { ...charge, refundableMinor: 0 }], nextCursor: null },
      },
    });
    const props = { ...PROPS, payments: { items: [charge], nextCursor: null } };
    const view = render(<AdminPaymentsClient {...props} />);
    fireEvent.click(screen.getByRole('button', { name: /^Refund$/ }));
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Visitor requested refund' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm refund' }));
    await waitFor(() => expect(refreshMock).toHaveBeenCalledOnce());
    const refundEntry: LedgerEntryDto = {
      ...entry('refund-entry', 'SBX-REFUND-LEDGER'),
      sourceType: 'PAYMENT_REFUND',
      sourceId: refund.id,
      payment: { ...entry('refund-entry', 'SBX-REFUND-LEDGER').payment!, type: 'REFUND' },
    };
    view.rerender(
      <AdminPaymentsClient
        {...props}
        balances={PROPS.balances.map((b) => ({ ...b, balanceMinor: 0 }))}
        ledger={{ items: [refundEntry, ...PROPS.ledger.items], nextCursor: null }}
        payments={{ items: [refund, { ...charge, refundableMinor: 0 }], nextCursor: null }}
      />,
    );
    expect(await screen.findByText('SBX-REFUND-LEDGER')).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    const balances = screen.getByRole('region', { name: 'Balances' });
    expect(within(balances).getByText('Commission earned').parentElement!.textContent).toContain(
      'Tk 0',
    );
    expect(screen.queryByRole('button', { name: /^Refund$/ })).toBeNull();
  });

  it('loads older entries and filters by provider', async () => {
    const page2: LedgerPageDto = {
      items: [entry('e2', 'SBX-BK-20990101-BBBB-P1')],
      nextCursor: null,
    };
    respond = () => ({ body: { data: page2 } });
    render(<AdminPaymentsClient {...PROPS} />);

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('SBX-BK-20990101-BBBB-P1')).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(calls[0]!.url).toContain('cursor=e1');
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();

    fireEvent.change(screen.getByLabelText('Filter by provider'), { target: { value: KOL.id } });
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]!.url).toContain(`providerId=${KOL.id}`);
    expect(calls[1]!.url).not.toContain('cursor=');
  });
});
