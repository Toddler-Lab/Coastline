'use client';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';

import { useNavigate } from '@/components/ui/progress-line';
import { saveJobDraft } from '@/lib/checkout';
import { ApiError } from '@/lib/api';
import { useEffect, useState, type FormEvent } from 'react';
import type { BidDto, PhotoJobDto, QuoteRequestDto } from '@coastline/api-contracts';
import {
  acceptBid as apiAcceptBid,
  cancelQuoteRequest as apiCancelQuoteRequest,
  counterBid as apiCounterBid,
  createQuoteRequest as apiCreateQuoteRequest,
  directBookPhotographer as apiDirectBook,
  getPhotographer as apiGetPhotographer,
  getQuoteRequest as apiGetQuoteRequest,
  listPhotographers as apiListPhotographers,
} from '@/lib/photographers';
import {
  Camera,
  CheckCheck,
  Clock3,
  Heart,
  Images,
  LockKeyhole,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
} from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Chip } from '@/components/ui/chip';
import { Avatar, Card, DetailRows, Money, Rating } from '@/components/ui/display';
import { Field, Input, Select, TextArea } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { ProviderReviews } from '@/components/reviews/provider-reviews';
import { Tabs } from '@/components/ui/tabs';
import { EmptyState, Notice } from '@/components/ui/feedback-states';
import {
  estimatedTotal,
  packages,
  photographers,
  type Package,
  type Photographer,
} from './demo-data';

/** The two marketplace tabs, mirrored in `?tab=` (`discover` is the default). */
export type PhotographerTab = 'discover' | 'bids';
/** Loading state of the request named by `?request=<ref>`. */
type RequestLoad = 'idle' | 'loading' | 'not-found' | 'failed';
const photo = (name: string) => `/media/places/${name}.webp`;
const styles = ['All styles', 'Couple', 'Family', 'Solo', 'Drone'];
function localDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
function displayDate(date: string) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  }).format(new Date(`${date}T12:00:00+06:00`));
}

function SamplePhoto({ name, alt, className }: { name: string; alt: string; className?: string }) {
  // Existing destination images stand in for a private photographer portfolio.
  return (
    <img
      src={photo(name)}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={cn('h-full w-full object-cover', className)}
    />
  );
}

const BID_STATUS: Record<
  BidDto['status'],
  { label: string; tone: 'neutral' | 'info' | 'success' | 'warn' }
> = {
  ACTIVE: { label: 'Open offer', tone: 'info' },
  COUNTERED: { label: 'Counter sent · awaiting reply', tone: 'warn' },
  ACCEPTED: { label: 'Accepted', tone: 'success' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'neutral' },
  DECLINED: { label: 'Declined', tone: 'neutral' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
};
const COUNTER_STATUS: Record<NonNullable<BidDto['counter']>['status'], string> = {
  PENDING: 'awaiting the photographer',
  ACCEPTED: 'accepted by the photographer',
  DECLINED: 'declined; the original offer stands',
};
const REQUEST_DESTINATIONS = ['Cox’s Bazar', 'Sylhet', 'Rangamati'];
const DESTINATION_SLUG_MAP: Record<string, string> = {
  'Cox’s Bazar': 'coxs-bazar',
  "Cox's Bazar": 'coxs-bazar',
  Sylhet: 'sylhet',
  Rangamati: 'rangamati',
};

function toUiPackage(p: {
  id: string;
  name: string;
  priceUnit: 'PER_PACKAGE' | 'PER_PHOTO' | 'PER_HOUR';
  unitPriceMinor: number;
  includedCount: number;
  extraUnitPriceMinor: number;
  durationMinutes: number;
  deliveryHours: number;
  format: string;
}): Package {
  return {
    id: p.id,
    name: p.name,
    unit: p.priceUnit === 'PER_PHOTO' ? 'photo' : p.priceUnit === 'PER_HOUR' ? 'hour' : 'package',
    price: p.unitPriceMinor,
    count: p.includedCount,
    extra: p.extraUnitPriceMinor,
    duration: `${p.durationMinutes} minutes`,
    delivery: `Within ${p.deliveryHours} hours`,
    format: p.format,
  };
}

export function PhotographerMarketplace({
  destination,
  embeddedInShell = false,
  initialTab = 'discover',
  initialRequestRef,
}: {
  destination?: { slug: string; name: string };
  embeddedInShell?: boolean;
  /** From `?tab=`. */
  initialTab?: PhotographerTab;
  /** From `?request=<ref>`: one of the visitor's own requests, opened on the Request bids tab. */
  initialRequestRef?: string;
} = {}) {
  const bookingCopy = useBookingCopy();
  const nav = useNavigate();
  const [view, setView] = useState<PhotographerTab>(initialRequestRef ? 'bids' : initialTab);
  const [livePhotographers, setLivePhotographers] = useState<Photographer[]>([...photographers]);
  /** False while the built-in demo profiles are shown (no API answer); those cannot be booked. */
  const [profilesLive, setProfilesLive] = useState(false);
  const [livePackagesByPublicId, setLivePackagesByPublicId] = useState<Record<string, Package[]>>(
    {},
  );
  const [activeRequest, setActiveRequest] = useState<QuoteRequestDto | null>(null);
  const [requestLoad, setRequestLoad] = useState<RequestLoad>(
    initialRequestRef ? 'loading' : 'idle',
  );
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');
  const [location, setLocation] = useState(destination?.name ?? 'All destinations');
  const [style, setStyle] = useState('All styles');
  const [search, setSearch] = useState('');
  const [budget, setBudget] = useState('all');
  const [sort, setSort] = useState('recommended');
  const [profile, setProfile] = useState<Photographer | null>(null);
  const [pack, setPack] = useState(packages[0]);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('16:30');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState('');
  /** A real sealed bid the tourist is countering. */
  const [liveCounterBid, setLiveCounterBid] = useState<BidDto | null>(null);
  const [bidBusy, setBidBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    void apiListPhotographers(destination ? { destination: destination.slug } : undefined)
      .then((items) => {
        if (cancelled || (items.length === 0 && !destination)) return;
        const mapped: Photographer[] = items.map((item) => ({
          id: item.publicId,
          providerId: item.providerId,
          name: item.name,
          location: item.destinationName,
          spot: item.spotName ?? item.destinationName,
          style: item.styles[0] ?? 'Couple',
          rating: item.rating,
          reviews: item.reviewCount,
          response: `${item.responseMinutes} min`,
          image: item.coverImage,
          second: item.secondaryImage ?? item.coverImage,
          bio: item.bio,
          specialty: item.specialty,
          languages: item.languages.join(' · '),
          mode: item.bookingMode === 'INSTANT_BOOK' ? 'Instant Book' : 'Request only',
        })) as unknown as Photographer[];
        setLivePhotographers(mapped);
        setProfilesLive(true);
      })
      .catch(() => {
        // Keep the demo profiles when the API is unavailable (e.g. unit tests).
      });
    return () => {
      cancelled = true;
    };
  }, [destination?.slug, destination?.name]);

  useEffect(() => {
    if (!initialRequestRef) return;
    let cancelled = false;
    apiGetQuoteRequest(initialRequestRef)
      .then((loaded) => {
        if (cancelled) return;
        setActiveRequest(loaded);
        setRequestLoad('idle');
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        const missing =
          caught instanceof ApiError && (caught.status === 404 || caught.status === 403);
        setRequestLoad(missing ? 'not-found' : 'failed');
      });
    return () => {
      cancelled = true;
    };
  }, [initialRequestRef]);

  const total = estimatedTotal(pack, pack.count);
  const visible = livePhotographers
    .filter(
      (p) =>
        (destination
          ? p.location.replace(/’/g, "'") === destination.name.replace(/’/g, "'")
          : location === 'All destinations' || p.location === location) &&
        (style === 'All styles' || p.style === style) &&
        `${p.name} ${p.spot} ${p.location}`.toLowerCase().includes(search.toLowerCase()) &&
        (budget !== 'under100' || p.id !== 'sami'),
    )
    .sort((a, b) =>
      sort === 'rating'
        ? b.rating - a.rating
        : sort === 'response'
          ? parseInt(a.response) - parseInt(b.response)
          : 0,
    );
  const profilePackages = profile
    ? (livePackagesByPublicId[profile.id] ?? (profile.id === 'sami' ? [packages[2]] : packages))
    : [];

  /** Mirrors the tab in the URL. Only Request bids can carry a request reference. */
  function syncUrl(tab: PhotographerTab, requestRef?: string | null) {
    const params = new URLSearchParams(window.location.search);
    params.set('tab', tab);
    if (tab === 'discover' || requestRef === null) params.delete('request');
    else if (requestRef) params.set('request', requestRef);
    nav.replace(`${window.location.pathname}?${params.toString()}`, { scroll: false });
  }
  function selectView(next: PhotographerTab, requestRef?: string | null) {
    setView(next);
    setNotice('');
    syncUrl(next, requestRef);
  }
  /** Opens an empty request form on the Request bids tab. */
  function startNewRequest() {
    setActiveRequest(null);
    setRequestLoad('idle');
    setPostError('');
    selectView('bids', null);
    const anchor = document.getElementById('marketplace');
    if (typeof anchor?.scrollIntoView === 'function')
      anchor.scrollIntoView({ behavior: 'instant' });
  }
  /** After accepting or booking: checkout when a deposit is due, otherwise the trip. */
  function goToJob(job: PhotoJobDto) {
    if (job.status === 'PENDING_PAYMENT') {
      nav.push(
        `/checkout/${saveJobDraft('photo', job.publicRef, `Photography with ${job.photographerName}`, job.depositMinor, `${job.shootDate} · ${job.timeSlot}`)}`,
      );
    } else {
      nav.push(`/trips/${encodeURIComponent(job.publicRef)}`);
    }
  }

  function openProfile(p: Photographer) {
    setProfile(p);
    const cached = livePackagesByPublicId[p.id];
    if (cached && cached.length > 0) {
      setPack(cached[0]);
    } else {
      setPack(p.id === 'sami' ? packages[2] : packages[0]);
    }
    setCheckout(false);
    setBookingError('');
    if (!profilesLive) return;
    void apiGetPhotographer(p.id)
      .then((detail) => {
        if (detail.packages.length > 0) {
          const uiPacks = detail.packages.map(toUiPackage);
          setLivePackagesByPublicId((prev) => ({ ...prev, [p.id]: uiPacks }));
          setPack(uiPacks[0]);
        }
      })
      .catch(() => {
        // The package list stays as shown; booking then reports the problem.
      });
  }
  async function confirmBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    if (!livePackagesByPublicId[profile.id]?.some((p) => p.id === pack.id)) {
      setBookingError(bookingCopy('This profile cannot be booked yet.'));
      return;
    }
    setBookingBusy(true);
    setBookingError('');
    try {
      goToJob(
        await apiDirectBook(profile.id, {
          packageId: pack.id,
          shootDate: bookingDate,
          timeSlot: bookingTime,
        }),
      );
    } catch (caught) {
      setBookingError(
        caught instanceof ApiError
          ? caught.message
          : bookingCopy('The booking could not be created. Check your connection and try again.'),
      );
    } finally {
      setBookingBusy(false);
    }
  }
  async function postRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const end = form.elements.namedItem('end') as HTMLInputElement;
    if (String(data.get('end')) <= String(data.get('start'))) {
      end.setCustomValidity(bookingCopy('End time must be after the start time.'));
      end.reportValidity();
      return;
    }
    end.setCustomValidity('');
    const loc = String(data.get('location'));
    const budgetMinor = Math.round(Number(data.get('budget')) * 100);
    const notes = String(data.get('notes') ?? '');
    setPosting(true);
    setPostError('');
    setNotice('');
    try {
      const created = await apiCreateQuoteRequest({
        destinationSlug: destination?.slug ?? DESTINATION_SLUG_MAP[loc] ?? 'coxs-bazar',
        shootDate: String(data.get('date')),
        timeWindow: `${data.get('start')}–${data.get('end')}`,
        partySize: String(data.get('people')),
        style: String(data.get('style')),
        expectedCount: Number(data.get('count')),
        budgetMinor: budgetMinor > 0 ? budgetMinor : undefined,
        notes: notes || undefined,
      });
      setActiveRequest(created);
      setRequestLoad('idle');
      setNotice(
        bookingCopy.lang === 'bn'
          ? `অনুরোধ ${created.publicRef} তালিকাভুক্ত ফটোগ্রাফারদের কাছে পাঠানো হয়েছে।`
          : `Request ${created.publicRef} posted to listed photographers.`,
      );
      syncUrl('bids', created.publicRef);
    } catch (caught) {
      // Nothing was posted: keep the form as filled and show no offers.
      setPostError(
        caught instanceof ApiError
          ? caught.message
          : bookingCopy('Your request could not be posted. Check your connection and try again.'),
      );
    } finally {
      setPosting(false);
    }
  }
  async function refreshActiveRequest() {
    if (!activeRequest) return;
    setBidBusy('refresh');
    try {
      setActiveRequest(await apiGetQuoteRequest(activeRequest.publicRef));
    } catch {
      setNotice(bookingCopy('Offers could not be loaded. Check your connection and try again.'));
    } finally {
      setBidBusy(null);
    }
  }
  async function closeActiveRequest() {
    if (!activeRequest) return;
    setBidBusy('close');
    try {
      setActiveRequest(await apiCancelQuoteRequest(activeRequest.publicRef));
    } catch (caught) {
      setNotice(
        caught instanceof ApiError
          ? caught.message
          : bookingCopy('The request could not be closed. Try again.'),
      );
    } finally {
      setBidBusy(null);
    }
  }
  /** Accepts a real sealed bid; the server prices the deposit and checkout collects it. */
  async function acceptLiveBid(bid: BidDto) {
    setBidBusy(bid.id);
    try {
      goToJob(await apiAcceptBid(bid.id, {}));
    } catch (caught) {
      setNotice(
        caught instanceof Error
          ? caught.message
          : 'The offer could not be accepted. Nothing was charged.',
      );
      setBidBusy(null);
    }
  }
  async function submitLiveCounter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!liveCounterBid) return;
    const bid = liveCounterBid;
    const proposed = Math.round(Number(new FormData(event.currentTarget).get('amount')) * 100);
    setBidBusy(bid.id);
    try {
      await apiCounterBid(bid.id, { proposedUnitPriceMinor: proposed });
      setLiveCounterBid(null);
      setNotice(`Counter-offer sent to ${bid.photographerName}.`);
      if (activeRequest) setActiveRequest(await apiGetQuoteRequest(activeRequest.publicRef));
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : 'The counter-offer could not be sent.');
    } finally {
      setBidBusy(null);
    }
  }

  const activeFilterCount = (search.trim() ? 1 : 0) + (budget !== 'all' ? 1 : 0) + (bookingDate ? 1 : 0);

  const howItWorks = (
    <div className="bg-surface shadow-1 ring-1 ring-line grid gap-5 rounded-2xl p-5 md:grid-cols-3 md:gap-8">
      {[
        {
          icon: Search,
          title: bookingCopy('Find your fit'),
          text: 'Explore portfolios or get offers for your idea.',
        },
        {
          icon: Camera,
          title: bookingCopy('Make the memories'),
          text: 'Choose a time, meet your photographer, relax.',
        },
        {
          icon: Images,
          title: bookingCopy('Keep what you love'),
          text: 'Pick your favourites, settle up, get the originals.',
        },
      ].map((item) => (
        <div key={item.title} className="flex gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
            <item.icon aria-hidden className="size-5" />
          </span>
          <div>
            <h2 className="text-title-sm">{item.title}</h2>
            <p className="mt-1 text-body-sm text-muted">{item.text}</p>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className={embeddedInShell ? 'space-y-6 text-fg' : 'page space-y-8 pb-12 text-fg'}>
      {!embeddedInShell ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 text-body-sm">
            <span className="flex flex-wrap items-center gap-2 text-muted">
              <Camera aria-hidden className="size-4 text-primary" /> Coastline experiences{' '}
              <span aria-hidden>/</span>{' '}
              <span className="text-fg">
                {destination ? `${destination.name} · Photographers` : bookingCopy('Photographers')}
              </span>
            </span>
            <Badge tone="success">{bookingCopy('Live booking')}</Badge>
          </div>

          <section
            className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12"
            aria-labelledby="photography-title"
          >
            <div className="py-2 lg:py-6">
              <span className="inline-flex items-center gap-2 text-label text-primary">
                <span className="h-px w-8 bg-primary" /> A place. A moment. Your story.
              </span>
              <h1
                id="photography-title"
                className="mt-5 max-w-xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl"
              >
                Be in the moment.
                <br />
                <span className="text-primary">Keep it forever.</span>
              </h1>
              <p className="mt-5 max-w-md text-body leading-relaxed text-muted">
                Find a local photographer who sees your kind of beautiful. Book a package, or tell
                us your idea and compare offers.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button
                  size="lg"
                  onClick={() =>
                    document.getElementById('marketplace')?.scrollIntoView({ behavior: 'instant' })
                  }
                >
                  <Search aria-hidden className="size-4" /> {bookingCopy('Find a photographer')}
                </Button>
                <Button size="lg" variant="secondary" onClick={startNewRequest}>
                  {bookingCopy('Post a shoot request')}
                </Button>
              </div>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-body-sm text-muted">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck aria-hidden className="size-4 text-primary" /> Identity &amp;
                  portfolio checks
                </span>
                <span className="flex items-center gap-1.5">
                  <Heart aria-hidden className="size-4 text-primary" /> Choose your keepers
                </span>
              </div>
            </div>
            <div
              className="relative grid h-72 grid-cols-[1.25fr_1fr] gap-3 sm:h-96 lg:h-[420px]"
              aria-label="Destination inspiration"
            >
              <div className="relative overflow-hidden rounded-2xl">
                <SamplePhoto
                  name="coxs_inani"
                  alt="Sunlight over the sandy shoreline at Inani Beach"
                />
                <span className="bg-surface shadow-1 ring-1 ring-line absolute bottom-4 left-4 rounded-full px-3 py-1.5 text-body-sm">
                  <MapPin aria-hidden className="mr-1 inline size-3.5 text-primary" /> Inani Beach
                </span>
              </div>
              <div className="grid min-h-0 grid-rows-2 gap-3">
                <div className="overflow-hidden rounded-2xl">
                  <SamplePhoto name="sylhet_tea" alt="Rolling green tea gardens in Sylhet" />
                </div>
                <div className="relative overflow-hidden rounded-2xl">
                  <SamplePhoto
                    name="coxs_beach_waves"
                    alt="Waves washing over the Cox’s Bazar shoreline"
                  />
                  <span className="bg-surface shadow-1 ring-1 ring-line absolute bottom-3 left-2 rounded-full px-2.5 py-1.5 text-caption sm:text-body-sm">
                    <Sun aria-hidden className="mr-1 inline size-4 text-warn" /> Golden hour
                  </span>
                </div>
              </div>
            </div>
          </section>
          {howItWorks}
        </>
      ) : null}

      <div id="marketplace" className="scroll-mt-28">
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4"
          role="group"
          aria-label="Photography workspace"
        >
          <Tabs
            label={bookingCopy('Photographer views')}
            tone="soft"
            items={(
              [
                { id: 'discover', label: bookingCopy('Discover'), icon: Camera },
                { id: 'bids', label: bookingCopy('Request bids'), icon: MessageSquare },
              ] as const
            ).map((tab) => ({
              id: tab.id,
              label: (
                <span className="inline-flex items-center gap-2">
                  <tab.icon aria-hidden className="size-4" />
                  {tab.label}
                </span>
              ),
            }))}
            value={view}
            onChange={(next) => selectView(next)}
          />
          {embeddedInShell ? (
            <Button size="sm" variant="secondary" onClick={startNewRequest}>
              {bookingCopy('Post a shoot request')}
            </Button>
          ) : null}
        </div>
        {view === 'discover' && !profilesLive ? (
          <p className="mt-4 text-body-sm text-muted">
            {bookingCopy('Demo profiles, ratings and photos. They cannot be booked.')}
          </p>
        ) : null}
        {notice && (
          <p
            role="status"
            className="mt-4 rounded-md border border-primary/25 bg-primary-soft p-4 text-body-sm text-primary"
          >
            {notice}
          </p>
        )}

        {view === 'discover' && (
          <div className="mt-6 space-y-6">
            {embeddedInShell ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    className="flex flex-wrap gap-2"
                    role="group"
                    aria-label={bookingCopy('Shooting style')}
                  >
                    {styles.map((s) => (
                      <Chip key={s} selected={style === s} onClick={() => setStyle(s)}>
                        {s}
                      </Chip>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={filtersOpen || activeFilterCount > 0 ? 'primary' : 'secondary'}
                      aria-expanded={filtersOpen}
                      onClick={() => setFiltersOpen((open) => !open)}
                    >
                      <SlidersHorizontal aria-hidden className="size-4" />
                      {bookingCopy('Filters')}
                      {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                    </Button>
                    <Select
                      id="photographer-sort"
                      aria-label={bookingCopy('Sort by')}
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                      className="h-10 w-auto"
                    >
                      <option value="recommended">{bookingCopy('Recommended')}</option>
                      <option value="rating">{bookingCopy('Highest rated')}</option>
                      <option value="response">{bookingCopy('Fastest response')}</option>
                    </Select>
                    <span aria-live="polite" className="text-body-sm text-muted">
                      {visible.length}{' '}
                      {profilesLive
                        ? bookingCopy('photographers')
                        : bookingCopy('demo photographers')}
                    </span>
                  </div>
                </div>
                {filtersOpen ? (
                  <div className="bg-surface shadow-1 ring-1 ring-line grid gap-4 rounded-2xl p-4 sm:grid-cols-3">
                    <Field
                      label={bookingCopy('Preferred date')}
                      htmlFor="photo-date"
                      hint="Carried into booking; not live availability."
                    >
                      <Input
                        id="photo-date"
                        type="date"
                        min={localDate()}
                        value={bookingDate}
                        onChange={(e) => setBookingDate(e.target.value)}
                        aria-describedby="photo-date-hint"
                      />
                    </Field>
                    <Field label={bookingCopy('Name or spot')} htmlFor="photo-search">
                      <Input
                        id="photo-search"
                        placeholder={bookingCopy('Try Laboni Beach…')}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </Field>
                    <Field label={bookingCopy('Starting budget')} htmlFor="photo-budget">
                      <Select
                        id="photo-budget"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value)}
                      >
                        <option value="all">{bookingCopy('Any budget')}</option>
                        <option value="under100">{bookingCopy('Up to Tk 100 / package')}</option>
                      </Select>
                    </Field>
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="text-title-lg">Your people. Your perspective.</h2>
                    <p className="mt-1 text-body-sm text-muted">
                      Local eyes for the places you’ll remember.
                    </p>
                  </div>
                  <Field label={bookingCopy('Sort by')} htmlFor="photographer-sort">
                    <Select
                      id="photographer-sort"
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option value="recommended">{bookingCopy('Recommended')}</option>
                      <option value="rating">{bookingCopy('Highest rated')}</option>
                      <option value="response">{bookingCopy('Fastest response')}</option>
                    </Select>
                  </Field>
                </div>
                <div className="bg-surface shadow-1 ring-1 ring-line grid gap-4 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label={bookingCopy('Destination')} htmlFor="photo-destination">
                    <Select
                      id="photo-destination"
                      value={location}
                      disabled={Boolean(destination)}
                      onChange={(e) => setLocation(e.target.value)}
                    >
                      {(destination
                        ? [destination.name]
                        : ['All destinations', 'Cox’s Bazar', 'Sylhet', 'Rangamati']
                      ).map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field
                    label={bookingCopy('Preferred date')}
                    htmlFor="photo-date"
                    hint="Carried into booking; not live availability."
                  >
                    <Input
                      id="photo-date"
                      type="date"
                      min={localDate()}
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      aria-describedby="photo-date-hint"
                    />
                  </Field>
                  <Field label={bookingCopy('Name or spot')} htmlFor="photo-search">
                    <Input
                      id="photo-search"
                      placeholder={bookingCopy('Try Laboni Beach…')}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </Field>
                  <Field label={bookingCopy('Starting budget')} htmlFor="photo-budget">
                    <Select
                      id="photo-budget"
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                    >
                      <option value="all">{bookingCopy('Any budget')}</option>
                      <option value="under100">{bookingCopy('Up to Tk 100 / package')}</option>
                    </Select>
                  </Field>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    className="flex flex-wrap gap-2"
                    role="group"
                    aria-label={bookingCopy('Shooting style')}
                  >
                    {styles.map((s) => (
                      <Chip key={s} selected={style === s} onClick={() => setStyle(s)}>
                        {s}
                      </Chip>
                    ))}
                  </div>
                  <span aria-live="polite" className="text-body-sm text-muted">
                    {visible.length}{' '}
                    {profilesLive ? bookingCopy('photographers') : bookingCopy('demo photographers')}
                  </span>
                </div>
              </>
            )}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {visible.map((p) => (
                <article
                  key={p.id}
                  className="bg-surface shadow-1 ring-1 ring-line overflow-hidden rounded-2xl transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40"
                >
                  <div className="relative h-56 overflow-hidden sm:h-64">
                    <SamplePhoto
                      name={p.image}
                      alt={`${p.spot} destination inspiration for ${p.style.toLowerCase()} photography`}
                    />
                    {!profilesLive ? (
                      <div className="absolute left-4 top-4">
                        <Badge
                          tone="primary"
                          className="bg-glass-strong text-primary backdrop-blur-md shadow-sm"
                        >
                          <ShieldCheck aria-hidden className="size-3.5" />
                          {bookingCopy('Demo')}
                        </Badge>
                      </div>
                    ) : null}
                    <span className="absolute bottom-4 left-4 rounded-full bg-glass-strong px-3 py-1.5 text-body-sm text-ink backdrop-blur-md">
                      {p.specialty}
                    </span>
                  </div>
                  <div className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={p.name} />
                        <div>
                          <h3 className="text-title-sm">{p.name}</h3>
                          <p className="text-body-sm text-muted">
                            {p.spot} · {p.location}
                          </p>
                        </div>
                      </div>
                      <Rating value={p.rating} count={p.reviews} />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Badge>{p.style}</Badge>
                      <Badge>{p.mode}</Badge>
                      <span className="ml-auto inline-flex items-center gap-1 text-body-sm text-muted">
                        <Clock3 aria-hidden className="size-3.5" /> {bookingCopy('Replies in')}{' '}
                        {p.response}
                      </span>
                    </div>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                      <p className="text-body-sm text-muted">
                        {bookingCopy('From')}
                        <Money
                          minor={p.id === 'sami' ? 150000 : 10000}
                          className="text-title-sm text-fg"
                        />{' '}
                        / {p.id === 'sami' ? bookingCopy('hour') : bookingCopy('20 photos')}
                      </p>
                      <Button variant="secondary" onClick={() => openProfile(p)}>
                        {bookingCopy('View')} {p.name.split(' ')[0]}
                        {bookingCopy('’s profile')}
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {visible.length === 0 &&
              (destination && livePhotographers.length === 0 ? (
                <EmptyState
                  icon={Camera}
                  title={
                    bookingCopy.lang === 'bn'
                      ? `${destination.name}-এ এখনও কোনো ফটোগ্রাফার নেই`
                      : `No photographers in ${destination.name} yet`
                  }
                  body={bookingCopy('New local photographers join every season.')}
                  action={{
                    label: bookingCopy('See photographers in other destinations'),
                    href: '/search?type=photographers',
                  }}
                />
              ) : (
                <EmptyState
                  icon={SlidersHorizontal}
                  title={bookingCopy('No matches this time')}
                  body={bookingCopy('Try another destination, style or budget.')}
                  action={
                    <Button
                      className="mt-4"
                      variant="secondary"
                      onClick={() => {
                        setLocation(destination?.name ?? 'All destinations');
                        setStyle('All styles');
                        setSearch('');
                        setBudget('all');
                      }}
                    >
                      {bookingCopy('Clear filters')}
                    </Button>
                  }
                />
              ))}
            <Card className="flex flex-wrap items-center justify-between gap-5 bg-primary-soft p-6">
              <div>
                <h3 className="text-title">Have something special in mind?</h3>
                <p className="mt-1 text-body-sm text-muted">
                  Share your plan. Compare sealed offers at your own pace.
                </p>
              </div>
              <Button onClick={startNewRequest}>{bookingCopy('Create a shoot request')}</Button>
            </Card>
          </div>
        )}

        {view === 'bids' && (
          <section className="mt-6 space-y-5" aria-label={bookingCopy('Request bids')}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-title-lg">{bookingCopy('A shoot, on your terms.')}</h2>
                <p className="mt-1 text-body-sm text-muted">
                  {bookingCopy('Only you can compare the offers on your request.')}
                </p>
              </div>
              {activeRequest ? (
                <Button onClick={startNewRequest}>{bookingCopy('New request')}</Button>
              ) : null}
            </div>
            {requestLoad === 'loading' ? (
              <p role="status" className="text-body-sm text-muted">
                {bookingCopy('Loading your request…')}
              </p>
            ) : activeRequest ? (
              <>
                <Card className="p-5">
                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <Badge tone="primary">
                        {bookingCopy('Request ·')} {activeRequest.publicRef}
                      </Badge>
                      <h3 className="mt-3 text-title">
                        {activeRequest.style} {bookingCopy('shoot at')}{' '}
                        {activeRequest.spotName ?? activeRequest.destinationName}
                      </h3>
                      <p className="mt-2 text-body-sm text-muted">
                        {displayDate(activeRequest.shootDate)} · {activeRequest.timeWindow}{' '}
                        {bookingCopy('Asia/Dhaka')} · {activeRequest.partySize}{' '}
                        {bookingCopy('people ·')} {activeRequest.expectedCount}{' '}
                        {bookingCopy('photos')}
                      </p>
                      <p className="mt-1 text-body-sm text-muted">
                        {activeRequest.budgetMinor !== null ? (
                          <>
                            {bookingCopy('Budget up to')}{' '}
                            <Money lang={bookingCopy.lang} minor={activeRequest.budgetMinor} />{' '}
                            ·{' '}
                          </>
                        ) : null}
                        {bookingCopy('Offers close')} {formatDateTime(activeRequest.bidsCloseAt)}{' '}
                        {bookingCopy('Asia/Dhaka')}
                      </p>
                      {activeRequest.notes ? (
                        <p className="mt-3 text-body-sm">{activeRequest.notes}</p>
                      ) : null}
                    </div>
                    <StatusBadge
                      tone={activeRequest.status === 'OPEN' ? 'info' : 'neutral'}
                      label={
                        activeRequest.status === 'ACCEPTED'
                          ? bookingCopy('Accepted · other bids closed')
                          : activeRequest.status === 'OPEN'
                            ? bookingCopy('Open for bids')
                            : bookingCopy('Closed')
                      }
                    />
                  </div>
                  {activeRequest.status === 'OPEN' ? (
                    <Button
                      variant="text"
                      className="mt-3"
                      loading={bidBusy === 'close'}
                      disabled={bidBusy !== null}
                      onClick={() => void closeActiveRequest()}
                    >
                      {bookingCopy('Close request')}
                    </Button>
                  ) : null}
                </Card>
                <section aria-label={bookingCopy('Offers on this request')} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="flex items-center gap-2 text-body-sm text-muted">
                      <LockKeyhole aria-hidden className="size-4" />{' '}
                      {bookingCopy('Sealed bids · each photographer sees only their own offer.')}
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={bidBusy === 'refresh'}
                      disabled={bidBusy !== null}
                      onClick={() => void refreshActiveRequest()}
                    >
                      {bookingCopy('Refresh offers')}
                    </Button>
                  </div>
                  {(activeRequest.bids ?? []).length === 0 ? (
                    <Card className="p-6 text-center text-body-sm text-muted">
                      {bookingCopy('No offers yet.')}{' '}
                      {bookingCopy(
                        'Photographers here can send sealed offers while the request is open.',
                      )}{' '}
                      ({bookingCopy(activeRequest.destinationName)})
                    </Card>
                  ) : (
                    (activeRequest.bids ?? []).map((bid) => {
                      const unit =
                        bid.priceUnit === 'PER_PHOTO'
                          ? 'photo'
                          : bid.priceUnit === 'PER_HOUR'
                            ? 'hour'
                            : 'package';
                      const actionable =
                        activeRequest.status === 'OPEN' &&
                        (bid.status === 'ACTIVE' || bid.status === 'COUNTERED');
                      return (
                        <Card
                          as="article"
                          key={bid.id}
                          className="p-5"
                          aria-label={`Offer from ${bid.photographerName}`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="flex gap-3">
                              <Avatar name={bid.photographerName} />
                              <div>
                                <h3 className="text-title-sm">{bid.photographerName}</h3>
                                <Rating
                                  value={bid.photographerRating}
                                  count={bid.photographerReviewCount}
                                />
                                <p className="mt-2 text-body-sm text-muted">
                                  <Money lang={bookingCopy.lang} minor={bid.unitPriceMinor} />{' '}
                                  {bookingCopy(`per ${unit}`)} · {bid.includedCount}{' '}
                                  {bookingCopy('photos included')} · {bid.deliveryHours}
                                  {bookingCopy('-hour delivery')}
                                </p>
                                {bid.extraUnitPriceMinor > 0 ? (
                                  <p className="text-body-sm text-muted">
                                    {bookingCopy('Extra photos')}{' '}
                                    <Money
                                      lang={bookingCopy.lang}
                                      minor={bid.extraUnitPriceMinor}
                                    />{' '}
                                    {bookingCopy('each')}
                                  </p>
                                ) : null}
                                {bid.message ? (
                                  <p className="mt-2 text-body-sm">{bid.message}</p>
                                ) : null}
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-title">
                                <Money lang={bookingCopy.lang} minor={bid.estimatedTotalMinor} />
                              </p>
                              <p className="text-body-sm text-muted">
                                {bookingCopy('Estimated total')}
                              </p>
                              <StatusBadge
                                className="mt-2"
                                tone={BID_STATUS[bid.status].tone}
                                label={bookingCopy(BID_STATUS[bid.status].label)}
                              />
                            </div>
                          </div>
                          {bid.counter ? (
                            <p className="mt-3 text-body-sm text-muted">
                              {bookingCopy('Your counter:')}{' '}
                              <Money
                                lang={bookingCopy.lang}
                                minor={bid.counter.proposedTotalMinor}
                              />{' '}
                              · {bookingCopy(COUNTER_STATUS[bid.counter.status])}.{' '}
                              {bookingCopy('One counter per offer.')}
                            </p>
                          ) : null}
                          {actionable ? (
                            <div className="mt-4 flex flex-wrap gap-3">
                              <Button
                                variant="secondary"
                                disabled={
                                  bid.status !== 'ACTIVE' ||
                                  bid.counter !== null ||
                                  bidBusy !== null
                                }
                                onClick={() => setLiveCounterBid(bid)}
                              >
                                {bid.counter
                                  ? bookingCopy('Counter-offer used')
                                  : bookingCopy('Make one counter-offer')}
                              </Button>
                              <Button
                                loading={bidBusy === bid.id}
                                disabled={bidBusy !== null}
                                onClick={() => void acceptLiveBid(bid)}
                              >
                                {bookingCopy('Accept & pay deposit')}
                              </Button>
                            </div>
                          ) : null}
                        </Card>
                      );
                    })
                  )}
                </section>
              </>
            ) : (
              <>
                {requestLoad === 'not-found' ? (
                  <Notice tone="warn" title={bookingCopy('Request not found')}>
                    {bookingCopy(
                      'It may have been posted from another account. Post a new request below.',
                    )}
                  </Notice>
                ) : requestLoad === 'failed' ? (
                  <Notice tone="warn" title={bookingCopy('Your request could not be loaded')}>
                    {bookingCopy('Check your connection and reload, or post a new request below.')}
                  </Notice>
                ) : null}
                <Card className="p-5">
                  <h3 className="text-title">{bookingCopy('Tell us about your shoot')}</h3>
                  <p className="mt-1 text-body-sm text-muted">
                    {bookingCopy(
                      'Photographers here receive your brief and send sealed offers. Only you see every offer.',
                    )}
                  </p>
                  <form onSubmit={(e) => void postRequest(e)} className="mt-4 space-y-4">
                    <Field label={bookingCopy('Location')} htmlFor="request-location">
                      <Select id="request-location" name="location">
                        {(destination ? [destination.name] : REQUEST_DESTINATIONS).map((l) => (
                          <option key={l}>{l}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label={bookingCopy('Shoot date')} htmlFor="request-date">
                      <Input id="request-date" name="date" type="date" required min={localDate()} />
                    </Field>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label={bookingCopy('From · Asia/Dhaka')} htmlFor="request-start">
                        <Input
                          id="request-start"
                          name="start"
                          type="time"
                          required
                          defaultValue="16:30"
                        />
                      </Field>
                      <Field label={bookingCopy('Until · Asia/Dhaka')} htmlFor="request-end">
                        <Input
                          id="request-end"
                          name="end"
                          type="time"
                          required
                          defaultValue="17:30"
                          onChange={(e) => {
                            const start = e.currentTarget.form?.elements.namedItem(
                              'start',
                            ) as HTMLInputElement;
                            e.currentTarget.setCustomValidity(
                              e.currentTarget.value <= start.value
                                ? bookingCopy('End time must be after the start time.')
                                : '',
                            );
                          }}
                        />
                      </Field>
                      <Field label={bookingCopy('People')} htmlFor="request-people">
                        <Input
                          id="request-people"
                          name="people"
                          type="number"
                          min={1}
                          max={30}
                          required
                          defaultValue={2}
                        />
                      </Field>
                      <Field label={bookingCopy('Shooting style')} htmlFor="request-style">
                        <Select id="request-style" name="style">
                          {styles.slice(1).map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </Select>
                      </Field>
                      <Field label={bookingCopy('Expected photos')} htmlFor="request-count">
                        <Input
                          id="request-count"
                          name="count"
                          type="number"
                          min={1}
                          max={200}
                          required
                          defaultValue={20}
                        />
                      </Field>
                      <Field label={bookingCopy('Total budget (Tk)')} htmlFor="request-budget">
                        <Input
                          id="request-budget"
                          name="budget"
                          type="number"
                          min={1}
                          max={100000}
                          required
                          defaultValue={150}
                        />
                      </Field>
                    </div>
                    <Field label={bookingCopy('Your idea')} htmlFor="request-notes" optional>
                      <TextArea
                        id="request-notes"
                        name="notes"
                        maxLength={500}
                        placeholder={bookingCopy(
                          'A relaxed couple shoot, a family reunion, a solo adventure…',
                        )}
                      />
                    </Field>
                    <p className="flex gap-2 rounded-md bg-surface-alt p-3 text-body-sm text-muted">
                      <LockKeyhole aria-hidden className="size-5 shrink-0" />{' '}
                      {bookingCopy(
                        'Bids are sealed. You see your offers; photographers see only their own. One counter-offer is allowed per bid.',
                      )}
                    </p>
                    {postError ? (
                      <Notice tone="danger" title={bookingCopy('Your request was not posted')}>
                        {postError}
                      </Notice>
                    ) : null}
                    <Button type="submit" block loading={posting}>
                      {bookingCopy('Post request')}
                    </Button>
                  </form>
                </Card>
              </>
            )}
          </section>
        )}
      </div>

      {embeddedInShell ? howItWorks : null}

      <section
        className="grid gap-6 border-t border-line pt-8 md:grid-cols-3"
        aria-label={bookingCopy('Booking information')}
      >
        {[
          {
            icon: ShieldCheck,
            title: 'Independent, local talent',
            text: 'Coastline checks identity and portfolios. A platform badge does not imply government or police endorsement.',
          },
          {
            icon: LockKeyhole,
            title: 'A clear price at every step',
            text: 'See included photos, extra-photo prices and your deposit before confirming. This preview uses SANDBOX only.',
          },
          {
            icon: CheckCheck,
            title: 'Your plans can change',
            text: 'Cancellation preview: full deposit refund before 12 hours; later, the deposit is kept. Provider cancellations receive a full refund.',
          },
        ].map((item) => (
          <div key={item.title}>
            <item.icon aria-hidden className="size-5 text-primary" />
            <h2 className="mt-3 text-title-sm">{item.title}</h2>
            <p className="mt-2 text-body-sm leading-relaxed text-muted">{item.text}</p>
          </div>
        ))}
      </section>

      <Sheet
        open={profile !== null}
        onClose={() => setProfile(null)}
        title={
          profile
            ? checkout
              ? bookingCopy('Review your deposit')
              : profile.name
            : bookingCopy('Photographer profile')
        }
        description={
          checkout
            ? bookingCopy('You pay the deposit at checkout.')
            : bookingCopy('Profile, reviews and packages')
        }
      >
        {profile && (
          <div className="space-y-5 pt-3">
            {!checkout && (
              <>
                <div className="grid h-40 grid-cols-2 gap-2 overflow-hidden rounded-md">
                  <SamplePhoto name={profile.image} alt={`${profile.spot} sample portfolio`} />
                  <SamplePhoto
                    name={profile.second}
                    alt={`${profile.location} destination inspiration`}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Rating value={profile.rating} count={profile.reviews} />
                  {!profilesLive ? <Badge tone="primary">{bookingCopy('Demo')}</Badge> : null}
                </div>
                <p className="text-body-sm text-muted">{profile.bio}</p>
                <p className="text-body-sm">
                  {profile.languages} · {profile.mode}
                </p>
                {(profile as { providerId?: string }).providerId ? (
                  <ProviderReviews providerKey={(profile as { providerId?: string }).providerId!} />
                ) : null}
                <fieldset>
                  <legend className="mb-3 text-title-sm">
                    {bookingCopy('Choose your package')}
                  </legend>
                  <div className="space-y-2">
                    {profilePackages.map((p) => (
                      <label
                        key={p.id}
                        className={cn(
                          'flex cursor-pointer items-start gap-3 rounded-md border p-4',
                          pack.id === p.id ? 'border-primary bg-primary-soft' : 'border-line',
                        )}
                      >
                        <input
                          type="radio"
                          name="package"
                          checked={pack.id === p.id}
                          onChange={() => setPack(p)}
                          className="mt-1 size-4 accent-primary"
                        />
                        <span className="flex-1">
                          <span className="block text-label">{p.name}</span>
                          <span className="mt-1 block text-body-sm text-muted">
                            {p.count}{' '}
                            {p.unit === 'photo'
                              ? bookingCopy('estimated')
                              : bookingCopy('included')}{' '}
                            {bookingCopy('photos ·')} {p.duration}
                          </span>
                          <span className="mt-1 block text-label">
                            <Money lang={bookingCopy.lang} minor={p.price} /> / {p.unit}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </>
            )}
            <div>
              <h3 className="text-title-sm">{pack.name}</h3>
              <p className="mt-1 text-body-sm text-muted">
                {pack.count} {bookingCopy('photos ·')} {pack.duration} · {pack.delivery} ·{' '}
                {pack.format}
              </p>
              <p className="mt-1 text-body-sm text-muted">
                {pack.unit === 'hour' ? (
                  'One hour booked; extra time requires agreement.'
                ) : (
                  <>
                    {bookingCopy('Extra photos:')}{' '}
                    <Money lang={bookingCopy.lang} minor={pack.extra} />{' '}
                    {bookingCopy('each. Final price follows your selection.')}
                  </>
                )}
              </p>
            </div>
            <form onSubmit={(e) => void confirmBooking(e)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label={bookingCopy('Shoot date')} htmlFor="booking-date">
                  <Input
                    id="booking-date"
                    type="date"
                    required
                    min={localDate()}
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                  />
                </Field>
                <Field label={bookingCopy('Time · Asia/Dhaka')} htmlFor="booking-time">
                  <Select
                    id="booking-time"
                    value={bookingTime}
                    onChange={(e) => setBookingTime(e.target.value)}
                  >
                    <option value="09:00">09:00</option>
                    <option value="15:00">15:00</option>
                    <option value="16:30">{bookingCopy('16:30 · Golden hour')}</option>
                    <option value="17:00">{bookingCopy('17:00 · Golden hour')}</option>
                    {!['09:00', '15:00', '16:30', '17:00'].includes(bookingTime) && (
                      <option value={bookingTime}>{bookingTime}</option>
                    )}
                  </Select>
                </Field>
              </div>
              <p className="flex gap-2 text-body-sm text-muted">
                <Sun aria-hidden className="size-4 shrink-0 text-warn" />{' '}
                {bookingCopy(
                  'Suggested light, not live availability. Timing varies by location and season.',
                )}
              </p>
              <DetailRows
                rows={[
                  {
                    label: bookingCopy('Estimated total'),
                    value: <Money lang={bookingCopy.lang} minor={total} />,
                  },
                  {
                    label: bookingCopy('Estimated deposit (20%)'),
                    value: <Money lang={bookingCopy.lang} minor={Math.round(total / 5)} />,
                    strong: true,
                  },
                  {
                    label: bookingCopy('Estimated remaining'),
                    value: <Money lang={bookingCopy.lang} minor={total - Math.round(total / 5)} />,
                  },
                ]}
              />
              <p className="text-body-sm text-muted">
                {bookingCopy('Provider: SANDBOX ·')}
                {profile.mode === 'Request only'
                  ? bookingCopy('Photographer approval is needed after the deposit.')
                  : bookingCopy('Confirmed once the deposit is paid.')}
              </p>
              {bookingError ? (
                <Notice tone="danger" title={bookingCopy('Not booked')}>
                  {bookingError}
                </Notice>
              ) : null}
              {checkout ? (
                <Button type="submit" block pending={bookingBusy || nav.pending}>
                  {bookingCopy('Book this package')}
                </Button>
              ) : (
                <Button
                  block
                  onClick={(event) => {
                    const form = event.currentTarget.closest('form');
                    if (form?.reportValidity()) setCheckout(true);
                  }}
                >
                  {bookingCopy('Review deposit')}
                </Button>
              )}
            </form>
          </div>
        )}
      </Sheet>
      <Sheet
        open={liveCounterBid !== null}
        onClose={() => setLiveCounterBid(null)}
        title="Make a counter-offer"
        description={
          liveCounterBid
            ? `${liveCounterBid.photographerName} can accept or decline. One counter per offer.`
            : undefined
        }
      >
        {liveCounterBid ? (
          <form className="space-y-4 pt-4" onSubmit={(e) => void submitLiveCounter(e)}>
            <Field
              label={`Your proposed price per ${liveCounterBid.priceUnit === 'PER_PHOTO' ? 'photo' : liveCounterBid.priceUnit === 'PER_HOUR' ? 'hour' : 'package'} (Tk)`}
              htmlFor="live-counter-amount"
              hint="Below the photographer's current price."
            >
              <Input
                id="live-counter-amount"
                name="amount"
                type="number"
                min={1}
                max={Math.max(1, Math.ceil(liveCounterBid.unitPriceMinor / 100) - 1)}
                required
              />
            </Field>
            <Button type="submit" block loading={bidBusy === liveCounterBid.id}>
              Send counter-offer
            </Button>
          </form>
        ) : null}
      </Sheet>
    </div>
  );
}
