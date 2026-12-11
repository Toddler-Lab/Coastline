import { Injectable } from '@nestjs/common';
import type {
  VirtualGuideChatResponse,
  VirtualGuideStarterPrompt,
  VirtualGuideStatusResponse,
} from '@coastline/api-contracts';
import type { VirtualGuideChatDto } from './dto/virtual-guide.dto';
import { GeminiChatProvider } from './gemini-chat.provider';
import {
  PLANNER_PATTERN,
  type ResolvedGuideRoute,
  type VirtualGuideCatalogSnapshot,
  VirtualGuideContextService,
} from './virtual-guide-context.service';
import { VirtualGuideRateLimitService } from './virtual-guide-rate-limit.service';

export const VIRTUAL_GUIDE_STARTER_PROMPTS: VirtualGuideStarterPrompt[] = [
  {
    id: 'coxs-bazar-day',
    labelEn: "1-day Cox's Bazar plan",
    labelBn: 'কক্সবাজার ১ দিনের পরিকল্পনা',
    promptEn: "Plan a 1-day Cox's Bazar trip with beaches, sunset viewpoints, and seafood.",
    promptBn: 'কক্সবাজারে ১ দিনের ভ্রমণ পরিকল্পনা দিন — সৈকত, সূর্যাস্ত এবং সামুদ্রিক খাবারসহ।',
  },
  {
    id: 'sylhet-nature',
    labelEn: 'Ratargul & Jaflong tips',
    labelBn: 'রাতারগুল ও জাফলং টিপস',
    promptEn: 'What spots and boats can I explore in Sylhet around Ratargul and Jaflong?',
    promptBn: 'সিলেটে রাতারগুল ও জাফলং এলাকায় কী কী দেখা ও বুক করা যায়?',
  },
  {
    id: 'rangamati-lake',
    labelEn: 'Kaptai Lake cruise',
    labelBn: 'কাপ্তাই লেক ভ্রমণ',
    promptEn: 'Suggest a Kaptai Lake boat trip and scenic spots in Rangamati.',
    promptBn: 'রাঙামাটিতে কাপ্তাই লেক বোট ট্রিপ ও দর্শনীয় স্থান সম্পর্কে বলুন।',
  },
  {
    id: 'how-to-book',
    labelEn: 'What can I book here?',
    labelBn: 'এখানে কী কী বুক করা যায়?',
    promptEn: 'What services can I book on Coastline and how does the route planner work?',
    promptBn: 'কোস্টলাইনে কী কী সেবা বুক করা যায় এবং রুট প্ল্যানার কীভাবে কাজ করে?',
  },
];

// Stop links the guide returns (the 5-link cap keeps one slot for the planner link).
const LINKED_STOP_LIMIT = 4;

const DISCLAIMER_EN =
  'AI & guide suggestions are informational only. Verify live prices on listing pages; do not share personal contact or payment details.';
const DISCLAIMER_BN =
  'গাইডের পরামর্শ কেবল তথ্যের জন্য। বুকিং পৃষ্ঠায় বর্তমান মূল্য যাচাই করুন; ব্যক্তিগত যোগাযোগ বা পেমেন্টের তথ্য শেয়ার করবেন না।';

@Injectable()
export class VirtualGuideService {
  constructor(
    private readonly contextService: VirtualGuideContextService,
    private readonly gemini: GeminiChatProvider,
    private readonly rateLimiter: VirtualGuideRateLimitService,
  ) {}

  getStatus(): VirtualGuideStatusResponse {
    const aiReady = this.gemini.isConfigured();
    return {
      available: true,
      mode: aiReady ? 'AI' : 'FALLBACK',
      model: null,
      starterPrompts: VIRTUAL_GUIDE_STARTER_PROMPTS,
    };
  }

  async chat(dto: VirtualGuideChatDto): Promise<VirtualGuideChatResponse> {
    const locale: 'en' | 'bn' = dto.locale === 'bn' ? 'bn' : 'en';
    const message = dto.message.trim();
    const history = dto.history ?? [];

    // resolveRoute handles its own lookup failures (all points counted as unlisted).
    const resolved = dto.route ? await this.contextService.resolveRoute(dto.route) : null;
    const route = resolved && resolved.stops.length > 0 ? resolved : null;
    // A resolved route replaces the destination hint for grounding.
    const destinationSlug = route ? null : dto.destinationSlug?.trim().toLowerCase() || null;

    const snapshot = await this.contextService.getSnapshot();
    const catalogContext = this.contextService.buildCatalogPromptContext(
      snapshot,
      destinationSlug,
      // A route with no catalogue stops still passes its unlisted count and geometry so the
      // prompt says so; grounding stays on the destination hint (see buildCatalogPromptContext).
      route ?? resolved,
    );

    let replyText = '';
    let mode: 'AI' | 'FALLBACK' = 'FALLBACK';
    let model: string | null = null;
    let notice: string | null = null;

    if (this.gemini.isConfigured()) {
      if (this.rateLimiter.tryConsumeDailyAiBudget()) {
        const aiResult = await this.gemini.generateReply({
          message,
          history,
          catalogContext,
          locale,
          destinationSlug,
        });
        if (aiResult.ok) {
          replyText = aiResult.text;
          mode = 'AI';
          model = null;
        } else {
          notice =
            locale === 'bn'
              ? 'নটিক্স এখন ব্যস্ত আছে; কোস্টলাইন ক্যাটালগ থেকে উত্তর দেওয়া হয়েছে।'
              : 'Nautix is briefly busy; showing verified Coastline catalog suggestions.';
        }
      } else {
        notice =
          locale === 'bn'
            ? 'নটিক্স এখন ব্যস্ত আছে; কোস্টলাইন ক্যাটালগ থেকে উত্তর দেওয়া হয়েছে।'
            : 'Nautix is briefly busy; showing verified Coastline catalog suggestions.';
      }
    }

    if (!replyText) {
      replyText = this.buildFallbackReply(snapshot, message, destinationSlug, locale, route);
    }

    const suggestedLinks = this.contextService.matchSuggestedLinks(
      snapshot,
      message,
      replyText,
      destinationSlug,
      route,
    );

    return {
      reply: replyText,
      mode,
      model,
      suggestedLinks,
      disclaimer: locale === 'bn' ? DISCLAIMER_BN : DISCLAIMER_EN,
      ...(notice ? { notice } : {}),
    };
  }

  private buildRouteFallbackReply(route: ResolvedGuideRoute, locale: 'en' | 'bn'): string {
    const names = route.stops
      .map((s) => (locale === 'bn' && s.nameBn ? s.nameBn : s.name))
      .join(' → ');
    const preview = route.geometry === 'PREVIEW';
    if (locale === 'bn') {
      const parts = [`আপনার রুটের তালিকাভুক্ত স্টপ: ${names}`];
      if (route.unlistedCount > 0) {
        parts.push(
          `• রুটে কোস্টলাইন ক্যাটালগের বাইরে আরও ${route.unlistedCount}টি পয়েন্ট আছে; সেগুলো সম্পর্কে তথ্য নেই।`,
        );
      }
      if (preview) parts.push('• রুট রেখাটি কেবল সরলরেখার প্রিভিউ; দূরত্ব বা সময় বলা যাচ্ছে না।');
      parts.push(
        route.stops.length > LINKED_STOP_LIMIT
          ? 'প্রথম কয়েকটি স্টপের লিংক নিচে দেওয়া হলো।'
          : 'প্রতিটি স্টপের পাতা খুলতে নিচের লিংক ব্যবহার করুন।',
      );
      return parts.join('\n');
    }
    const parts = [`Here are the catalogue stops on your route, in order: ${names}`];
    if (route.unlistedCount > 0) {
      parts.push(
        `• Your route also has ${route.unlistedCount} unlisted point(s) outside the Coastline catalogue, so I have no details on them.`,
      );
    }
    if (preview) {
      parts.push(
        '• The route line is a straight-line preview, so I cannot give a distance or travel time.',
      );
    }
    parts.push(
      route.stops.length > LINKED_STOP_LIMIT
        ? 'Links below are given for the first stops on your route.'
        : 'Open the links below to see each stop.',
    );
    return parts.join('\n');
  }

  private buildFallbackReply(
    snapshot: VirtualGuideCatalogSnapshot,
    message: string,
    destinationSlug: string | null,
    locale: 'en' | 'bn',
    route: ResolvedGuideRoute | null = null,
  ): string {
    const q = message.toLowerCase();

    if (/\b(999|emergency|ambulance|police|hospital)\b|জরুরি|হাসপাতাল|পুলিশ/.test(q)) {
      return locale === 'bn'
        ? 'জরুরি সহায়তার জন্য অনুগ্রহ করে জাতীয় জরুরি নম্বর ৯৯৯-এ কল করুন। কোস্টলাইন কোনো জরুরি ডিসপ্যাচ সেবা দেয় না, তবে আপনার গন্তব্যের সরকারি জরুরি নম্বরগুলো /help/emergency পাতায় দেখতে পারেন।'
        : 'For any emergency, please call the national emergency number 999 directly. Coastline does not dispatch emergency help, and you can view destination public emergency contacts on /help/emergency.';
    }

    if (route && route.stops.length > 0 && PLANNER_PATTERN.test(q)) {
      return this.buildRouteFallbackReply(route, locale);
    }

    const matchedDest =
      (destinationSlug
        ? snapshot.destinations.find((d) => d.slug === destinationSlug)
        : undefined) ??
      snapshot.destinations.find(
        (d) =>
          q.includes(d.name.toLowerCase()) ||
          q.includes(d.slug.toLowerCase()) ||
          (d.nameBn ? q.includes(d.nameBn.toLowerCase()) : false),
      );

    if (matchedDest) {
      const spots = snapshot.spots
        .filter((s) => s.destinationSlug === matchedDest.slug)
        .slice(0, 4);
      const listings = snapshot.listings
        .filter((l) => l.destinationSlug === matchedDest.slug)
        .slice(0, 4);
      const alerts = snapshot.alerts.filter((a) => a.destinationSlug === matchedDest.slug);

      if (locale === 'bn') {
        const parts = [
          `${matchedDest.nameBn ?? matchedDest.name} (${matchedDest.tagline}) সম্পর্কে কোস্টলাইনের তালিকাভুক্ত তথ্য:`,
        ];
        if (spots.length > 0) {
          parts.push(`• জনপ্রিয় স্থান: ${spots.map((s) => s.nameBn ?? s.name).join(', ')}`);
        }
        if (listings.length > 0) {
          parts.push(
            `• বুকযোগ্য সেবা: ${listings.map((l) => `${l.titleBn ?? l.title} (${l.type})`).join(', ')}`,
          );
        }
        if (alerts.length > 0) {
          parts.push(`• সতর্কবার্তা: ${alerts[0]!.title}`);
        }
        parts.push('রুট ম্যাপ তৈরি করতে ও ড্রাইভারের সাথে শেয়ার করতে /plan ব্যবহার করুন।');
        return parts.join('\n');
      }

      const parts = [
        `Here is what Coastline has for ${matchedDest.name} (${matchedDest.tagline}):`,
      ];
      if (spots.length > 0) {
        parts.push(`• Key spots: ${spots.map((s) => s.name).join(', ')}`);
      }
      if (listings.length > 0) {
        parts.push(
          `• Bookable options: ${listings.map((l) => `${l.title} (${l.type})`).join(', ')}`,
        );
      }
      if (alerts.length > 0) {
        parts.push(`• Active advisory: ${alerts[0]!.title}`);
      }
      parts.push('Open the links below to view live availability, or use /plan to map your route.');
      return parts.join('\n');
    }

    const destNames = snapshot.destinations
      .map((d) => (locale === 'bn' && d.nameBn ? d.nameBn : d.name))
      .join(', ');

    if (locale === 'bn') {
      return (
        `কোস্টলাইনে বর্তমানে ${destNames || 'বাংলাদেশের প্রধান পর্যটন গন্তব্যগুলো'} নিয়ে তথ্য ও বুকিং সেবা রয়েছে।\n` +
        `• থাকা, খাবার, সানবেড, বোট ট্রিপ, ট্যুর ও ফটোগ্রাফার বুক করতে পছন্দের গন্তব্য বেছে নিন।\n` +
        `• একাধিক জায়গা জুড়ে রুট সাজাতে /plan ব্যবহার করুন।`
      );
    }

    return (
      `Coastline currently covers ${destNames || 'top destinations across Bangladesh'}.\n` +
      `• Pick a destination above or ask about a specific spot to see stays, dining, sunbeds, boats, tours, rides, and photographers.\n` +
      `• Use /plan to build a multi-stop road route and share it with a hired ride.`
    );
  }
}
