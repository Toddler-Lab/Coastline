import { describe, expect, it, vi } from 'vitest';
import { ListingsService } from './listings.service';

describe('ListingsService (WP-06)', () => {
  it('excludes listings whose provider lacks an APPROVED providerServiceType for that type', async () => {
    const mockPrisma = {
      listing: {
        findMany: vi.fn(async () => [
          {
            id: '11111111-1111-4111-8111-000000000001',
            publicId: 'LST-OK',
            slug: 'ok-boat',
            type: 'BOAT',
            bookingMode: 'DEPARTURE',
            title: 'Approved Boat',
            titleBn: null,
            summary: 'Lake boat',
            destination: { slug: 'rangamati', name: 'Rangamati' },
            spot: { slug: 'kaptai-lake', name: 'Kaptai Lake' },
            provider: {
              name: 'Lake Boats',
              serviceTypes: [{ listingType: 'BOAT' }],
            },
            media: [],
            fromPriceMinor: 50000,
            currency: 'BDT',
            ratingAvg: 4.9,
            ratingCount: 12,
            attributes: {},
          },
          {
            id: '11111111-1111-4111-8111-000000000002',
            publicId: 'LST-UNAPPROVED',
            slug: 'unapproved-tour',
            type: 'TOUR',
            bookingMode: 'DEPARTURE',
            title: 'Unapproved Tour',
            titleBn: null,
            summary: 'Should be hidden',
            destination: { slug: 'rangamati', name: 'Rangamati' },
            spot: null,
            provider: {
              name: 'Lake Boats',
              serviceTypes: [{ listingType: 'BOAT' }],
            },
            media: [],
            fromPriceMinor: 90000,
            currency: 'BDT',
            ratingAvg: 4.5,
            ratingCount: 1,
            attributes: {},
          },
        ]),
      },
    } as any;

    const service = new ListingsService(mockPrisma);
    const result = await service.listPublic({});
    expect(result).toHaveLength(1);
    expect(result[0]?.slug).toBe('ok-boat');
  });

  it('throws 404 on findPublicProvider when provider is missing or not approved', async () => {
    const mockPrisma = {
      provider: {
        findFirst: vi.fn(async () => null),
      },
    } as any;

    const service = new ListingsService(mockPrisma);
    await expect(service.findPublicProvider('PRV-MISSING')).rejects.toMatchObject({
      status: 404,
    });
  });
});
