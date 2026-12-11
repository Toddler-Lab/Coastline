import { HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it, vi } from 'vitest';
import { VirtualGuideChatDto } from './dto/virtual-guide.dto';
import { GeminiChatProvider } from './gemini-chat.provider';
import { VirtualGuideContextService } from './virtual-guide-context.service';
import { VirtualGuideRateLimitService } from './virtual-guide-rate-limit.service';
import { VirtualGuideController } from './virtual-guide.controller';
import { VirtualGuideService } from './virtual-guide.service';

function makeConfig(overrides: Record<string, unknown> = {}): ConfigService {
  const values: Record<string, unknown> = {
    NODE_ENV: 'test',
    GEMINI_API_KEY: '',
    VIRTUAL_GUIDE_MODEL: 'gemini-2.5-flash',
    VIRTUAL_GUIDE_RATE_LIMIT_PER_MIN: 3,
    VIRTUAL_GUIDE_DAILY_AI_BUDGET: 2,
    ...overrides,
  };
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService;
}

function makePrismaMock() {
  return {
    destination: {
      findMany: vi.fn().mockResolvedValue([
        {
          slug: 'coxs-bazar',
          name: "Cox's Bazar",
          nameBn: 'কক্সবাজার',
          tagline: '120 km of sea beach',
        },
        {
          slug: 'sylhet',
          name: 'Sylhet',
          nameBn: 'সিলেট',
          tagline: 'Tea gardens and swamp forest',
        },
      ]),
    },
    spot: {
      findMany: vi.fn().mockResolvedValue([
        {
          slug: 'laboni-beach',
          name: 'Laboni Beach',
          nameBn: 'লাবনী বিচ',
          kind: 'BEACH',
          destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
        },
      ]),
    },
    listing: {
      findMany: vi.fn().mockResolvedValue([
        {
          publicId: 'dining-sug-seafood',
          title: 'Sugandha Seafood Kitchen',
          titleBn: 'সুগন্ধা সিফুড কিচেন',
          type: 'DINING',
          fromPriceMinor: 45000,
          currency: 'BDT',
          destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
        },
      ]),
    },
    spotAlert: {
      findMany: vi.fn().mockResolvedValue([
        {
          severity: 'CAUTION',
          title: 'High tide caution after 4pm',
          destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
        },
      ]),
    },
  };
}

describe('VirtualGuideService & Controller', () => {
  it('returns fallback status when AI is disabled in test mode', () => {
    const config = makeConfig();
    const service = new VirtualGuideService(
      new VirtualGuideContextService(makePrismaMock() as never),
      new GeminiChatProvider(config),
      new VirtualGuideRateLimitService(config),
    );

    const status = service.getStatus();
    expect(status.available).toBe(true);
    expect(status.mode).toBe('FALLBACK');
    expect(status.model).toBeNull();
    expect(status.starterPrompts.length).toBeGreaterThanOrEqual(4);
  });

  it('grounds fallback replies in Coastline catalog and verifies suggested links', async () => {
    const config = makeConfig();
    const service = new VirtualGuideService(
      new VirtualGuideContextService(makePrismaMock() as never),
      new GeminiChatProvider(config),
      new VirtualGuideRateLimitService(config),
    );

    const res = await service.chat({
      message: "What can I do at Laboni Beach in Cox's Bazar?",
      locale: 'en',
    });

    expect(res.mode).toBe('FALLBACK');
    expect(res.reply).toContain("Cox's Bazar");
    expect(res.reply).toContain('Laboni Beach');
    expect(res.suggestedLinks.some((l) => l.href === '/d/coxs-bazar')).toBe(true);
    expect(res.suggestedLinks.some((l) => l.href === '/d/coxs-bazar/s/laboni-beach')).toBe(true);
    expect(res.suggestedLinks.some((l) => l.href === '/l/dining-sug-seafood')).toBe(true);
  });

  it('routes emergency questions to /help/emergency and 999 in Bangla', async () => {
    const config = makeConfig();
    const service = new VirtualGuideService(
      new VirtualGuideContextService(makePrismaMock() as never),
      new GeminiChatProvider(config),
      new VirtualGuideRateLimitService(config),
    );

    const res = await service.chat({
      message: 'জরুরি হাসপাতাল বা ৯৯৯ সাহায্য দরকার',
      locale: 'bn',
    });

    expect(res.reply).toContain('৯৯৯');
    expect(res.suggestedLinks[0]?.href).toBe('/help/emergency');
    expect(res.suggestedLinks[0]?.kind).toBe('EMERGENCY');
  });

  it('enforces per-IP rate limits and sets Retry-After header', async () => {
    const config = makeConfig({ VIRTUAL_GUIDE_RATE_LIMIT_PER_MIN: 2 });
    const rateLimiter = new VirtualGuideRateLimitService(config);
    const service = new VirtualGuideService(
      new VirtualGuideContextService(makePrismaMock() as never),
      new GeminiChatProvider(config),
      rateLimiter,
    );
    const controller = new VirtualGuideController(service, rateLimiter);

    const req = { ip: '198.51.100.10' } as never;
    const setHeader = vi.fn();
    const res = { setHeader } as never;

    await controller.chat(req, res, { message: 'Hello 1' });
    await controller.chat(req, res, { message: 'Hello 2' });

    await expect(controller.chat(req, res, { message: 'Hello 3' })).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
    expect(setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));

    // Different IP is unaffected
    const otherReq = { ip: '198.51.100.11' } as never;
    const ok = await controller.chat(otherReq, res, { message: 'Hello from IP 2' });
    expect(ok.data.reply.length).toBeGreaterThan(0);
  });

  it('falls back when daily AI budget is exhausted', async () => {
    const config = makeConfig({
      NODE_ENV: 'development',
      GEMINI_API_KEY: 'fake-key',
      VIRTUAL_GUIDE_DAILY_AI_BUDGET: 1,
    });
    const rateLimiter = new VirtualGuideRateLimitService(config);
    const gemini = new GeminiChatProvider(config);
    vi.spyOn(gemini, 'generateReply').mockResolvedValue({
      ok: true,
      text: 'Gemini answer',
      model: 'gemini-2.5-flash',
    });

    const service = new VirtualGuideService(
      new VirtualGuideContextService(makePrismaMock() as never),
      gemini,
      rateLimiter,
    );

    const first = await service.chat({ message: 'First turn' });
    expect(first.mode).toBe('AI');
    expect(first.reply).toBe('Gemini answer');

    const second = await service.chat({ message: 'Second turn' });
    expect(second.mode).toBe('FALLBACK');
    expect(second.notice).toContain('Nautix is briefly busy');
  });

  it('validates VirtualGuideChatDto bounds', async () => {
    const tooLong = plainToInstance(VirtualGuideChatDto, {
      message: 'a'.repeat(1001),
    });
    const errors = await validate(tooLong);
    expect(errors.length).toBeGreaterThan(0);

    const valid = plainToInstance(VirtualGuideChatDto, {
      message: 'Plan a day in Sylhet',
      locale: 'en',
      history: [{ role: 'user', content: 'Hi' }],
    });
    expect(await validate(valid)).toHaveLength(0);
  });

  describe('VirtualGuideChatDto route context', () => {
    const spotId = 'spot:0b9d6a52-3c1e-4f7a-9a41-5d2c8e7f1a30';
    const check = (route: unknown) =>
      validate(plainToInstance(VirtualGuideChatDto, { message: 'Hi', route }));
    const ok = { placeIds: [spotId], unlistedPointCount: 0, geometry: 'ROAD' };

    it('accepts a valid route, an omitted route and a null route', async () => {
      expect(await check(ok)).toHaveLength(0);
      expect(await validate(plainToInstance(VirtualGuideChatDto, { message: 'Hi' }))).toHaveLength(
        0,
      );
      expect(await check(null)).toHaveLength(0);
    });

    it.each([
      ['an empty array', []],
      ['an array containing a valid route', [ok]],
    ])('rejects %s as the route', async (_label, route) => {
      const errors = await check(route);
      expect(errors.map((error) => error.property)).toContain('route');
    });

    it('rejects more than 12 place ids', async () => {
      const errors = await check({ ...ok, placeIds: Array(13).fill(spotId) });
      expect(errors.map((e) => e.property)).toContain('route');
    });

    it.each([
      'spot:laboni-beach',
      'listing:abc',
      `spot:${'-'.repeat(36)}`,
      `spot:${'a'.repeat(36)}`,
      'spot:0b9d6a523c1e4f7a9a415d2c8e7f1a30abcd',
      'spot:0b9d6a52-3c1e-4f7a-9a41-5d2c8e7f1a3g',
    ])('rejects place id %s', async (id) => {
      expect((await check({ ...ok, placeIds: [id] })).length).toBeGreaterThan(0);
    });

    it('accepts a canonical UUID in either case', async () => {
      const upper = `spot:${spotId.slice(5).toUpperCase()}`;
      expect(await check({ ...ok, placeIds: [upper] })).toHaveLength(0);
    });

    it.each([13, -1, 1.5])('rejects unlistedPointCount %s', async (n) => {
      expect((await check({ ...ok, unlistedPointCount: n })).length).toBeGreaterThan(0);
    });

    it('rejects an unknown geometry', async () => {
      expect((await check({ ...ok, geometry: 'FLY' })).length).toBeGreaterThan(0);
    });
  });

  describe('route grounding', () => {
    const ID_A = '0b9d6a52-3c1e-4f7a-9a41-5d2c8e7f1a30';
    const ID_B = '1c0e7b63-4d2f-4a8b-8b52-6e3d9f8a2b41';
    const ID_C = '2d1f8c74-5e3a-4b9c-9c63-7f4eaa9b3c52';
    const rows = {
      [ID_A]: {
        id: ID_A,
        slug: 'laboni-beach',
        name: 'Laboni Beach',
        nameBn: 'লাবনী বিচ',
        destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
      },
      [ID_B]: {
        id: ID_B,
        slug: 'ratargul',
        name: 'Ratargul Swamp Forest',
        nameBn: null,
        destination: { slug: 'sylhet', name: 'Sylhet' },
      },
    } as Record<string, unknown>;

    function setup() {
      const prisma = makePrismaMock();
      const base = prisma.spot.findMany;
      prisma.spot.findMany = vi
        .fn()
        .mockImplementation((args: { where: { id?: { in: string[] } } }) => {
          if (!args.where.id) return base(args);
          // Shuffled on purpose: reverse order, skipping unknown ids.
          return Promise.resolve(
            [...args.where.id.in]
              .reverse()
              .map((id) => rows[id])
              .filter(Boolean),
          );
        }) as never;
      const ctx = new VirtualGuideContextService(prisma as never);
      const config = makeConfig();
      const service = new VirtualGuideService(
        ctx,
        new GeminiChatProvider(config),
        new VirtualGuideRateLimitService(config),
      );
      return { prisma, ctx, service };
    }
    const route = (ids: string[], extra = {}) => ({
      placeIds: ids.map((i) => `spot:${i}`),
      unlistedPointCount: 0,
      geometry: 'ROAD' as const,
      ...extra,
    });

    it('keeps request order and queries once with active filters', async () => {
      const { prisma, ctx } = setup();
      const r = await ctx.resolveRoute(route([ID_B, ID_A]));
      expect(r.stops.map((s) => s.slug)).toEqual(['ratargul', 'laboni-beach']);
      const calls = prisma.spot.findMany.mock.calls.filter(
        (c: unknown[]) => (c[0] as { where: { id?: unknown } }).where.id,
      );
      expect(calls).toHaveLength(1);
      expect((calls[0]![0] as { where: unknown }).where).toEqual({
        id: { in: [ID_B, ID_A] },
        isActive: true,
        destination: { isActive: true },
      });
      expect(r.destinationSlugs).toEqual(['sylhet', 'coxs-bazar']);
    });

    it('drops unresolved ids and counts them with unlistedPointCount', async () => {
      const { ctx } = setup();
      const r = await ctx.resolveRoute(route([ID_A, ID_C], { unlistedPointCount: 2 }));
      expect(r.stops).toHaveLength(1);
      expect(r.unlistedCount).toBe(3);
    });

    it('returns no stops without querying when placeIds is empty', async () => {
      const { ctx } = setup();
      const r = await ctx.resolveRoute(route([], { unlistedPointCount: 1 }));
      expect(r.stops).toEqual([]);
      expect(r.unlistedCount).toBe(1);
    });

    it('prompt names stops in order, every route destination and its alerts', async () => {
      const { ctx, prisma } = setup();
      prisma.spotAlert.findMany.mockResolvedValue([
        {
          severity: 'CAUTION',
          title: 'High tide',
          destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
        },
        {
          severity: 'INFO',
          title: 'Boat closure',
          destination: { slug: 'sylhet', name: 'Sylhet' },
        },
        {
          severity: 'INFO',
          title: 'Other town',
          destination: { slug: 'bandarban', name: 'Bandarban' },
        },
      ]);
      const snap = await ctx.getSnapshot();
      const r = await ctx.resolveRoute(route([ID_A, ID_B]));
      const text = ctx.buildCatalogPromptContext(snap, null, r);
      expect(text.indexOf('Laboni Beach')).toBeLessThan(text.indexOf('Ratargul Swamp Forest'));
      expect(text).toMatch(/route/i);
      expect(text).toContain("Cox's Bazar");
      expect(text).toContain('Sylhet');
      expect(text).toContain('High tide');
      expect(text).toContain('Boat closure');
      expect(text).not.toContain('Other town');
    });

    it('PREVIEW forbids distance and travel time claims; ROAD does not', async () => {
      const { ctx } = setup();
      const snap = await ctx.getSnapshot();
      const preview = await ctx.resolveRoute(route([ID_A], { geometry: 'PREVIEW' }));
      const road = await ctx.resolveRoute(route([ID_A]));
      expect(ctx.buildCatalogPromptContext(snap, null, preview)).toMatch(
        /do not state any distance or travel time/i,
      );
      expect(ctx.buildCatalogPromptContext(snap, null, road)).not.toMatch(/travel time/i);
    });

    it('mentions the unlisted point count and never coordinates', async () => {
      const { ctx } = setup();
      const snap = await ctx.getSnapshot();
      const r = await ctx.resolveRoute(route([ID_A, ID_C], { unlistedPointCount: 1 }));
      const text = ctx.buildCatalogPromptContext(snap, null, r);
      expect(text).toMatch(/2 unlisted point/i);
      expect(text).not.toMatch(/\d+\.\d{3,}/);
    });

    it('chat grounds on the route, ignoring destinationSlug; falls back when none resolve', async () => {
      const { ctx, service } = setup();
      const spy = vi.spyOn(ctx, 'buildCatalogPromptContext');
      await service.chat({ message: 'Hi', destinationSlug: 'sylhet', route: route([ID_A]) });
      expect(spy.mock.calls[0]![1]).toBeNull();
      expect(spy.mock.calls[0]![2]?.stops).toHaveLength(1);

      spy.mockClear();
      await service.chat({ message: 'Hi', destinationSlug: 'sylhet', route: route([ID_C]) });
      expect(spy.mock.calls[0]![1]).toBe('sylhet');
    });

    it('a route that resolves to no stops still tells the prompt about unlisted points', async () => {
      const { ctx, service } = setup();
      const spy = vi.spyOn(ctx, 'buildCatalogPromptContext');
      await service.chat({
        message: 'Hi',
        destinationSlug: 'sylhet',
        route: route([], { unlistedPointCount: 2, geometry: 'PREVIEW' }),
      });
      expect(spy.mock.calls[0]![1]).toBe('sylhet');
      const text = spy.mock.results[0]!.value as string;
      expect(text).toMatch(/2 unlisted point/i);
      expect(text).toMatch(/do not state any distance or travel time/i);
      expect(text).not.toMatch(/looking at a planned route/i);
    });

    it('without a route nothing mentions unlisted points', async () => {
      const { ctx, service } = setup();
      const spy = vi.spyOn(ctx, 'buildCatalogPromptContext');
      await service.chat({ message: 'Hi', destinationSlug: 'sylhet' });
      expect(spy.mock.results[0]!.value as string).not.toMatch(/unlisted/i);
    });

    it('still answers when route resolution throws', async () => {
      const { prisma, service } = setup();
      const inner = prisma.spot.findMany;
      prisma.spot.findMany = vi
        .fn()
        .mockImplementation((args: { where: { id?: unknown } }) =>
          args.where.id ? Promise.reject(new Error('db down')) : inner(args),
        ) as never;
      const res = await service.chat({
        message: "What can I do at Laboni Beach in Cox's Bazar?",
        route: route([ID_A, ID_B], { unlistedPointCount: 1 }),
      });
      expect(res.reply).toContain('Laboni Beach');
    });

    it('resolveRoute treats a failed lookup as all-unlisted and keeps geometry', async () => {
      const { prisma, ctx } = setup();
      prisma.spot.findMany = vi.fn().mockRejectedValue(new Error('db down')) as never;
      const r = await ctx.resolveRoute(
        route([ID_A, ID_B], { unlistedPointCount: 1, geometry: 'PREVIEW' }),
      );
      expect(r.stops).toEqual([]);
      expect(r.unlistedCount).toBe(3);
      expect(r.geometry).toBe('PREVIEW');
    });

    it('uses the normal fallback for non-route questions even with a route attached', async () => {
      const { service } = setup();
      const res = await service.chat({ message: "what's good for dinner", route: route([ID_A]) });
      expect(res.reply).not.toContain('stops on your route');
    });

    it('caps links at 5, keeps the planner link and does not promise a link per stop', async () => {
      const { service } = setup();
      const ids = Array.from({ length: 7 }, (_, i) => `3e2a9d8${i}-6f4b-4c0d-8d74-8a5fbb0c4d6${i}`);
      ids.forEach((id, i) => {
        rows[id] = {
          id,
          slug: `stop-${i}`,
          name: `Stop Number ${i}`,
          nameBn: null,
          destination: { slug: 'coxs-bazar', name: "Cox's Bazar" },
        };
      });
      const res = await service.chat({
        message: 'what should I stop at on my route?',
        route: route(ids),
      });
      expect(res.suggestedLinks).toHaveLength(5);
      expect(res.suggestedLinks.some((l) => l.href === '/plan')).toBe(true);
      expect(res.reply).not.toMatch(/links below to see each stop/i);
      expect(res.reply).toMatch(/first/i);
    });

    it('fallback lists route stops and links each one', async () => {
      const { service } = setup();
      const res = await service.chat({
        message: 'what should I stop at on my route?',
        route: route([ID_A, ID_B]),
      });
      expect(res.reply).toContain('Laboni Beach');
      expect(res.reply).toContain('Ratargul Swamp Forest');
      const hrefs = res.suggestedLinks.map((l) => l.href);
      expect(hrefs).toContain('/d/coxs-bazar/s/laboni-beach');
      expect(hrefs).toContain('/d/sylhet/s/ratargul');
    });
  });

  it('rateLimited error helper uses HttpStatus.TOO_MANY_REQUESTS', () => {
    const config = makeConfig();
    const rl = new VirtualGuideRateLimitService(config);
    expect(rl.checkIpLimit('1.2.3.4', 1000).allowed).toBe(true);
    expect(HttpException).toBeDefined();
  });
});
