import { describe, expect, it, vi, beforeEach } from 'vitest';
import type { Actor } from '../../common/auth/actor';
import { OrdersService } from './orders.service';
import { TicketService } from './ticket.service';
import type { PrismaService } from '../../common/prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';
import type { CatalogueService } from '../catalogue/catalogue.service';
import type { PaymentAccountingService } from '../payments/payment-accounting.service';
import { PaymentsService } from '../payments/payments.service';
import { SandboxPaymentProvider } from '../payments/sandbox-payment.provider';
import { addHours, dhakaDateKey, dhakaHourToUtc } from '../../common/time/dhaka';

describe('OrdersService (unit)', () => {
  let service: OrdersService;
  let prisma: any;
  let audit: any;
  let ticketService: TicketService;
  let catalogue: any;

  const touristActor: Actor = {
    id: '10000000-0000-4000-8000-000000000001',
    username: 'test_tourist_unit',
    name: 'Test Tourist',
    email: 'tourist@test.example',
    role: 'TOURIST',
  };

  const adminActor: Actor = {
    id: '10000000-0000-4000-8000-000000000002',
    username: 'test_admin_unit',
    name: 'Test Admin',
    email: 'admin@test.example',
    role: 'ADMIN',
  };

  beforeEach(() => {
    prisma = {
      sunbed: {
        findMany: vi.fn(),
      },
      order: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
      },
      $transaction: vi.fn((callback) => callback(prisma)),
      bookingSlot: {
        findMany: vi.fn(),
        updateMany: vi.fn(),
        count: vi.fn(),
      },
      orderItem: {
        updateMany: vi.fn(),
      },
      payment: {
        create: vi.fn(async ({ data }) => ({ id: 'pay-1', createdAt: new Date(), ...data })),
        findMany: vi.fn(),
        findFirst: vi.fn(),
      },
    };

    audit = {
      record: vi.fn().mockResolvedValue(undefined),
    };

    catalogue = {
      list: vi.fn().mockResolvedValue({ data: [] }),
    };

    ticketService = new TicketService();
    service = new OrdersService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      ticketService,
      catalogue as unknown as CatalogueService,
      new PaymentsService(new SandboxPaymentProvider(), {
        planCharge: vi.fn(async () => ({ allocations: null })),
        planRefund: vi.fn(async () => ({ allocations: null })),
        post: vi.fn(async () => undefined),
      } as unknown as PaymentAccountingService),
    );
  });

  describe('TicketService', () => {
    it('signs and verifies valid tickets', () => {
      const payload = ticketService.buildPayload('BK-20261111-ABCD');
      expect(payload).toMatch(/^COASTLINE:BK-20261111-ABCD:[A-F0-9]{16}$/);

      const check = ticketService.verify(payload);
      expect(check.valid).toBe(true);
      expect(check.publicRef).toBe('BK-20261111-ABCD');
    });

    it('rejects tampered ticket payload', () => {
      const check = ticketService.verify('COASTLINE:BK-20261111-ABCD:BADSIG0000000000');
      expect(check.valid).toBe(false);
    });
  });

  describe('createOrder', () => {
    it('rejects booking if actor is admin', async () => {
      await expect(
        service.createOrder(
          adminActor,
          {
            items: [{ sunbedId: 'bed-1', startsAt: '2026-11-11T10:00:00.000Z', hours: 1 }],
          },
          { expiresAt: new Date(Date.now() + 10 * 60_000) },
        ),
      ).rejects.toThrow(
        /^Admins cannot place tourist bookings. Switch to a visitor account to book.$/,
      );
    });

    it('rejects booking if more than 6 beds are requested', async () => {
      const items = Array.from({ length: 7 }, (_, i) => ({
        sunbedId: `bed-${i}`,
        startsAt: '2026-11-11T10:00:00.000Z',
        hours: 1,
      }));

      await expect(
        service.createOrder(
          touristActor,
          { items },
          { expiresAt: new Date(Date.now() + 10 * 60_000) },
        ),
      ).rejects.toThrow(/at most 6 sunbeds/);
    });

    it('holds a priced order for checkout without charging or issuing a ticket', async () => {
      const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
      const tomorrowKey = dhakaDateKey(tomorrow);
      const startsAt = dhakaHourToUtc(tomorrowKey, 10).toISOString();

      const mockBed = {
        id: 'bed-1',
        code: 'KOL-01',
        hourlyPriceMinor: 10000,
        currency: 'BDT',
        status: 'AVAILABLE',
        beachPoint: {
          code: 'KOL',
          name: 'Kolatoli',
          openHour: 8,
          closeHour: 18,
        },
      };

      prisma.sunbed.findMany.mockResolvedValue([mockBed]);
      prisma.bookingSlot.findMany.mockResolvedValue([]); // No conflicts

      const mockCreatedOrder = {
        id: 'order-1',
        publicRef: 'BK-20261111-A1B2',
        touristId: touristActor.id,
        status: 'PENDING_PAYMENT',
        holdExpiresAt: new Date(Date.now() + 10 * 60_000),
        subtotalMinor: 20000,
        totalMinor: 20000,
        currency: 'BDT',
        placedAt: new Date(),
        cancelledAt: null,
        cancelReason: null,
        items: [
          {
            id: 'item-1',
            orderId: 'order-1',
            sunbedId: 'bed-1',
            sunbedCode: 'KOL-01',
            beachPointCode: 'KOL',
            beachPointName: 'Kolatoli',
            startAt: new Date(startsAt),
            endAt: addHours(new Date(startsAt), 2),
            unitPriceMinor: 10000,
            totalMinor: 20000,
            status: 'RESERVED',
            checkedInAt: null,
          },
        ],
        tourist: {
          id: touristActor.id,
          name: touristActor.name,
          email: touristActor.email,
        },
      };

      prisma.order.create = vi.fn().mockResolvedValue(mockCreatedOrder);

      const hold = { expiresAt: new Date(Date.now() + 10 * 60_000) };
      const result = await service.createOrder(
        touristActor,
        { items: [{ sunbedId: 'bed-1', startsAt, hours: 2 }] },
        hold,
      );

      expect(prisma.order.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'PENDING_PAYMENT',
            holdExpiresAt: hold.expiresAt,
            totalMinor: 20000,
          }),
        }),
      );
      expect(result.status).toBe('PENDING_PAYMENT');
      expect(result.totalMinor).toBe(20000);
      // No ticket and no charge until checkout is paid.
      expect(result.ticket).toBeNull();
      expect(prisma.payment.create).not.toHaveBeenCalled();
      expect(result.payments).toEqual([]);
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'order.held' }),
        expect.anything(),
      );
    });
  });

  describe('getOrder', () => {
    it('returns order for owner', async () => {
      const mockOrder = {
        id: 'order-1',
        publicRef: 'BK-20261111-XYZ',
        touristId: touristActor.id,
        status: 'CONFIRMED',
        subtotalMinor: 10000,
        totalMinor: 10000,
        currency: 'BDT',
        placedAt: new Date(),
        cancelledAt: null,
        cancelReason: null,
        items: [],
        payments: [],
      };

      prisma.order.findUnique.mockResolvedValue(mockOrder);

      const result = await service.getOrder(touristActor, 'BK-20261111-XYZ');
      expect(result.publicRef).toBe('BK-20261111-XYZ');
    });

    it('rejects another tourist from viewing private order with 404', async () => {
      const mockOrder = {
        id: 'order-1',
        publicRef: 'BK-20261111-XYZ',
        touristId: 'different-tourist-id',
        status: 'CONFIRMED',
        subtotalMinor: 10000,
        totalMinor: 10000,
        currency: 'BDT',
        placedAt: new Date(),
        cancelledAt: null,
        cancelReason: null,
        items: [],
        payments: [],
      };

      prisma.order.findUnique.mockResolvedValue(mockOrder);

      await expect(service.getOrder(touristActor, 'BK-20261111-XYZ')).rejects.toThrow(/not found/);
    });

    it('allows admin to view any order', async () => {
      const mockOrder = {
        id: 'order-1',
        publicRef: 'BK-20261111-XYZ',
        touristId: 'any-tourist-id',
        status: 'CONFIRMED',
        subtotalMinor: 10000,
        totalMinor: 10000,
        currency: 'BDT',
        placedAt: new Date(),
        cancelledAt: null,
        cancelReason: null,
        items: [],
        payments: [],
      };

      prisma.order.findUnique.mockResolvedValue(mockOrder);

      const result = await service.getOrder(adminActor, 'BK-20261111-XYZ');
      expect(result.publicRef).toBe('BK-20261111-XYZ');
    });
  });
});
