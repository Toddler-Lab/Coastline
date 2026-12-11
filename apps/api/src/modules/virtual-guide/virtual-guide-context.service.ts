import { Injectable, Logger } from '@nestjs/common';
import type {
  VirtualGuideRouteContext,
  VirtualGuideRouteGeometry,
  VirtualGuideSuggestedLink,
} from '@coastline/api-contracts';
import { PrismaService } from '../../common/prisma/prisma.service';

export interface GuideDestinationItem {
  slug: string;
  name: string;
  nameBn: string | null;
  tagline: string;
}

export interface GuideSpotItem {
  slug: string;
  name: string;
  nameBn: string | null;
  kind: string;
  destinationSlug: string;
  destinationName: string;
}

export interface GuideListingItem {
  publicId: string;
  title: string;
  titleBn: string | null;
  type: string;
  destinationSlug: string;
  destinationName: string;
  fromPriceMinor: number;
  currency: string;
}

export interface GuideAlertItem {
  destinationSlug: string;
  destinationName: string;
  severity: string;
  title: string;
}

export interface VirtualGuideCatalogSnapshot {
  loadedAt: number;
  destinations: GuideDestinationItem[];
  spots: GuideSpotItem[];
  listings: GuideListingItem[];
  alerts: GuideAlertItem[];
}

export interface ResolvedGuideRouteStop {
  id: string;
  name: string;
  nameBn: string | null;
  slug: string;
  destinationSlug: string;
  destinationName: string;
}

export interface ResolvedGuideRoute {
  stops: ResolvedGuideRouteStop[];
  destinationSlugs: string[];
  unlistedCount: number;
  geometry: VirtualGuideRouteGeometry;
}

const SPOT_PREFIX = 'spot:';
const LISTING_CAP = 16;

const CACHE_TTL_MS = 5 * 60 * 1000;

const EMERGENCY_PATTERN =
  /\b(999|emergency|ambulance|police|hospital|coast\s*guard|rescue|help)\b|জরুরি|হাসপাতাল|পুলিশ|অ্যাম্বুলেন্স/i;
export const PLANNER_PATTERN =
  /\b(route|itinerary|map|drive|checkpoint|stop|stops|planner|plan\s+a\s+trip)\b|রুট|ম্যাপ|প্ল্যান|ভ্রমণ\s*পরিকল্পনা/i;

@Injectable()
export class VirtualGuideContextService {
  private readonly logger = new Logger(VirtualGuideContextService.name);
  private cache: VirtualGuideCatalogSnapshot | null = null;

  constructor(private readonly prisma: PrismaService) {}

  clearCache(): void {
    this.cache = null;
  }

  async getSnapshot(): Promise<VirtualGuideCatalogSnapshot> {
    if (this.cache && Date.now() - this.cache.loadedAt < CACHE_TTL_MS) {
      return this.cache;
    }

    const now = new Date();
    const [destinations, spots, listings, alerts] = await Promise.all([
      this.prisma.destination.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        select: { slug: true, name: true, nameBn: true, tagline: true },
        take: 20,
      }),
      this.prisma.spot.findMany({
        where: { isActive: true, destination: { isActive: true } },
        orderBy: { sortOrder: 'asc' },
        select: {
          slug: true,
          name: true,
          nameBn: true,
          kind: true,
          destination: { select: { slug: true, name: true } },
        },
        take: 60,
      }),
      this.prisma.listing.findMany({
        where: {
          status: 'ACTIVE',
          destination: { isActive: true },
          provider: { status: 'APPROVED' },
        },
        orderBy: [{ ratingAvg: 'desc' }, { createdAt: 'desc' }],
        select: {
          publicId: true,
          title: true,
          titleBn: true,
          type: true,
          fromPriceMinor: true,
          currency: true,
          destination: { select: { slug: true, name: true } },
        },
        take: 40,
      }),
      this.prisma.spotAlert.findMany({
        where: {
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          destination: { isActive: true },
        },
        orderBy: { startsAt: 'desc' },
        select: {
          severity: true,
          title: true,
          destination: { select: { slug: true, name: true } },
        },
        take: 15,
      }),
    ]);

    const snapshot: VirtualGuideCatalogSnapshot = {
      loadedAt: Date.now(),
      destinations,
      spots: spots.map((s) => ({
        slug: s.slug,
        name: s.name,
        nameBn: s.nameBn,
        kind: s.kind,
        destinationSlug: s.destination.slug,
        destinationName: s.destination.name,
      })),
      listings: listings.map((l) => ({
        publicId: l.publicId,
        title: l.title,
        titleBn: l.titleBn,
        type: l.type,
        fromPriceMinor: l.fromPriceMinor,
        currency: l.currency,
        destinationSlug: l.destination.slug,
        destinationName: l.destination.name,
      })),
      alerts: alerts.map((a) => ({
        destinationSlug: a.destination.slug,
        destinationName: a.destination.name,
        severity: a.severity,
        title: a.title,
      })),
    };

    this.cache = snapshot;
    return snapshot;
  }

  /**
   * Resolves the visitor's planner route from catalogue IDs only. Unknown, hidden or
   * inactive spots are dropped and counted as unlisted; request order is preserved.
   */
  async resolveRoute(route: VirtualGuideRouteContext): Promise<ResolvedGuideRoute> {
    const ids = route.placeIds.map((p) => p.slice(SPOT_PREFIX.length));
    let rows: Array<{
      id: string;
      slug: string;
      name: string;
      nameBn: string | null;
      destination: { slug: string; name: string };
    }> = [];
    if (ids.length > 0) {
      try {
        rows = await this.prisma.spot.findMany({
          where: { id: { in: ids }, isActive: true, destination: { isActive: true } },
          select: {
            id: true,
            slug: true,
            name: true,
            nameBn: true,
            destination: { select: { slug: true, name: true } },
          },
        });
      } catch (err) {
        // Log the error class only: no route ids or other client data.
        this.logger.warn(
          `Guide route lookup failed (${err instanceof Error ? err.name : 'unknown'}); answering without the route`,
        );
        rows = [];
      }
    }
    const byId = new Map(rows.map((r) => [r.id, r]));
    const stops: ResolvedGuideRouteStop[] = [];
    for (const id of ids) {
      const r = byId.get(id);
      if (!r) continue;
      stops.push({
        id: r.id,
        name: r.name,
        nameBn: r.nameBn,
        slug: r.slug,
        destinationSlug: r.destination.slug,
        destinationName: r.destination.name,
      });
    }
    return {
      stops,
      destinationSlugs: [...new Set(stops.map((s) => s.destinationSlug))],
      unlistedCount: route.unlistedPointCount + (ids.length - stops.length),
      geometry: route.geometry,
    };
  }

  buildCatalogPromptContext(
    snapshot: VirtualGuideCatalogSnapshot,
    destinationSlug?: string | null,
    route?: ResolvedGuideRoute | null,
  ): string {
    const slug = destinationSlug?.trim().toLowerCase() || null;
    const destList = snapshot.destinations;
    const spots = slug
      ? snapshot.spots.filter((s) => s.destinationSlug === slug)
      : snapshot.spots.slice(0, 24);
    const listings = slug
      ? snapshot.listings.filter((l) => l.destinationSlug === slug).slice(0, 16)
      : snapshot.listings.slice(0, 20);
    const alerts = slug
      ? snapshot.alerts.filter((a) => a.destinationSlug === slug)
      : snapshot.alerts.slice(0, 8);

    if (route && route.stops.length > 0) {
      return this.buildRoutePromptContext(snapshot, route);
    }

    const lines: string[] = [];
    // A route that resolved to no catalogue stops: ground normally, but still say so.
    if (route) {
      if (route.unlistedCount > 0) {
        lines.push(
          `The visitor's planner route includes ${route.unlistedCount} unlisted point(s) that are not in the Coastline catalogue; you have no information about them.`,
        );
      }
      if (route.geometry === 'PREVIEW') {
        lines.push(
          'The route line is only a straight-line preview, not a driven road route. Do not state any distance or travel time.',
        );
      }
    }
    lines.push(
      `Active Destinations (${destList.length}): ` +
        destList.map((d) => `${d.name} (/d/${d.slug}) — ${d.tagline}`).join('; '),
    );

    if (spots.length > 0) {
      lines.push(
        `Spots: ` +
          spots
            .slice(0, 20)
            .map((s) => `${s.name} [${s.kind}] (/d/${s.destinationSlug}/s/${s.slug})`)
            .join('; '),
      );
    }

    if (listings.length > 0) {
      lines.push(
        `Bookable Listings: ` +
          listings
            .map(
              (l) =>
                `${l.title} (${l.type}, from ${l.currency} ${Math.round(l.fromPriceMinor / 100)}, /l/${l.publicId})`,
            )
            .join('; '),
      );
    }

    if (alerts.length > 0) {
      lines.push(
        `Active Advisories: ` +
          alerts.map((a) => `[${a.severity}] ${a.destinationName}: ${a.title}`).join('; '),
      );
    }

    return lines.join('\n');
  }

  private buildRoutePromptContext(
    snapshot: VirtualGuideCatalogSnapshot,
    route: ResolvedGuideRoute,
  ): string {
    const dests = route.destinationSlugs;
    const destName = (slug: string) =>
      route.stops.find((s) => s.destinationSlug === slug)?.destinationName ?? slug;
    const lines: string[] = [];
    lines.push(
      'The visitor is looking at a planned route in the Coastline planner. Answer about this route.',
    );
    lines.push(
      `Route stops in order: ` +
        route.stops
          .map(
            (s, i) =>
              `${i + 1}. ${s.name} (${s.destinationName}, /d/${s.destinationSlug}/s/${s.slug})`,
          )
          .join('; '),
    );
    lines.push(`Route destinations: ${dests.map(destName).join(', ')}`);
    if (route.unlistedCount > 0) {
      lines.push(
        `The route also includes ${route.unlistedCount} unlisted point(s) that are not in the Coastline catalogue; you have no information about them.`,
      );
    }
    if (route.geometry === 'PREVIEW') {
      lines.push(
        'The route line is only a straight-line preview, not a driven road route. Do not state any distance or travel time.',
      );
    }

    // Listings: split the cap across route destinations, round-robin in route order.
    const perDest = dests.map((d) => snapshot.listings.filter((l) => l.destinationSlug === d));
    const listings: GuideListingItem[] = [];
    for (let i = 0; listings.length < LISTING_CAP; i++) {
      let added = false;
      for (const list of perDest) {
        const item = list[i];
        if (item && listings.length < LISTING_CAP) {
          listings.push(item);
          added = true;
        }
      }
      if (!added) break;
    }
    if (listings.length > 0) {
      lines.push(
        `Bookable Listings: ` +
          listings
            .map(
              (l) =>
                `${l.title} (${l.type}, ${l.destinationName}, from ${l.currency} ${Math.round(l.fromPriceMinor / 100)}, /l/${l.publicId})`,
            )
            .join('; '),
      );
    }

    const alerts = snapshot.alerts.filter((a) => dests.includes(a.destinationSlug));
    if (alerts.length > 0) {
      lines.push(
        `Active Advisories: ` +
          alerts.map((a) => `[${a.severity}] ${a.destinationName}: ${a.title}`).join('; '),
      );
    }
    return lines.join('\n');
  }

  matchSuggestedLinks(
    snapshot: VirtualGuideCatalogSnapshot,
    message: string,
    reply: string,
    destinationSlug?: string | null,
    route?: ResolvedGuideRoute | null,
  ): VirtualGuideSuggestedLink[] {
    const combined = `${message} ${reply}`.toLowerCase();
    const links: VirtualGuideSuggestedLink[] = [];
    const seen = new Set<string>();

    // With route stops, one slot stays free for the planner link.
    const hasRoute = (route?.stops.length ?? 0) > 0;
    const pushLink = (link: VirtualGuideSuggestedLink, cap = hasRoute ? 4 : 5) => {
      if (links.length >= cap || seen.has(link.href)) return;
      seen.add(link.href);
      links.push(link);
    };

    if (EMERGENCY_PATTERN.test(combined)) {
      pushLink({
        title: 'Emergency & Safety Contacts (999)',
        titleBn: 'জরুরি সাহায্য ও নিরাপত্তা (৯৯৯)',
        subtitle: 'Public emergency numbers & nearby hospitals',
        href: '/help/emergency',
        kind: 'EMERGENCY',
      });
    }

    for (const stop of route?.stops ?? []) {
      pushLink({
        title: stop.name,
        titleBn: stop.nameBn,
        subtitle: stop.destinationName,
        href: `/d/${stop.destinationSlug}/s/${stop.slug}`,
        kind: 'SPOT',
      });
    }

    const activeSlug = destinationSlug?.trim().toLowerCase() || null;

    for (const dest of snapshot.destinations) {
      const nameMatch =
        combined.includes(dest.name.toLowerCase()) ||
        combined.includes(dest.slug.toLowerCase()) ||
        (dest.nameBn ? combined.includes(dest.nameBn.toLowerCase()) : false) ||
        activeSlug === dest.slug;
      if (nameMatch) {
        pushLink({
          title: dest.name,
          titleBn: dest.nameBn,
          subtitle: dest.tagline,
          href: `/d/${dest.slug}`,
          kind: 'DESTINATION',
        });
      }
    }

    for (const spot of snapshot.spots) {
      const spotMatch =
        combined.includes(spot.name.toLowerCase()) ||
        (spot.nameBn ? combined.includes(spot.nameBn.toLowerCase()) : false);
      if (spotMatch) {
        pushLink({
          title: spot.name,
          titleBn: spot.nameBn,
          subtitle: spot.destinationName,
          href: `/d/${spot.destinationSlug}/s/${spot.slug}`,
          kind: 'SPOT',
        });
      }
    }

    for (const listing of snapshot.listings) {
      const listingMatch =
        combined.includes(listing.title.toLowerCase()) ||
        combined.includes(listing.publicId.toLowerCase()) ||
        (listing.titleBn ? combined.includes(listing.titleBn.toLowerCase()) : false);
      if (listingMatch) {
        pushLink({
          title: listing.title,
          titleBn: listing.titleBn,
          subtitle: `${listing.type} · ${listing.destinationName}`,
          href: `/l/${listing.publicId}`,
          kind: 'LISTING',
        });
      }
    }

    // If the visitor asked about a destination without matching specific listings, surface top 1-2 listings for it
    const targetDest =
      activeSlug ??
      snapshot.destinations.find((d) => combined.includes(d.name.toLowerCase()))?.slug ??
      null;
    if (targetDest && links.length < 4) {
      for (const listing of snapshot.listings) {
        if (listing.destinationSlug === targetDest) {
          pushLink({
            title: listing.title,
            titleBn: listing.titleBn,
            subtitle: `${listing.type} · ${listing.destinationName}`,
            href: `/l/${listing.publicId}`,
            kind: 'LISTING',
          });
          if (links.length >= 4) break;
        }
      }
    }

    if (hasRoute || PLANNER_PATTERN.test(combined) || links.length < 2) {
      pushLink(
        {
          title: 'Open Interactive Tour Route Planner',
          titleBn: 'ইন্টারেক্টিভ ট্যুর রুট প্ল্যানার খুলুন',
          subtitle: 'Map checkpoints & share with a hired ride',
          href: '/plan',
          kind: 'PLANNER',
        },
        5,
      );
    }

    return links;
  }
}
