'use client';
import { useBookingCopy } from '@/components/patterns/use-booking-copy';

import { useRouter } from 'next/navigation';
import { saveJobDraft } from '@/lib/checkout';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { BidDto, PhotoJobDto, QuoteRequestDto } from '@coastline/api-contracts';
import {
  acceptBid as apiAcceptBid,
  counterBid as apiCounterBid,
  createQuoteRequest as apiCreateQuoteRequest,
  directBookPhotographer as apiDirectBook,
  disputeJob as apiDisputeJob,
  getPhotographer as apiGetPhotographer,
  getQuoteRequest as apiGetQuoteRequest,
  listMyPhotoJobs as apiListMyJobs,
  listMyQuoteRequests as apiListMyRequests,
  listPhotographers as apiListPhotographers,
  reviewJob as apiReviewJob,
  selectJobPhotos as apiSelectJobPhotos,
  sendJobMessage as apiSendJobMessage,
} from '@/lib/photographers';
import {
  Camera,
  Check,
  CheckCheck,
  Clock3,
  Heart,
  ImagePlus,
  Images,
  LockKeyhole,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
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
import { EmptyState } from '@/components/ui/feedback-states';
import {
  estimatedTotal,
  galleryImages,
  packages,
  photographers,
  type Package,
  type Photographer,
} from './demo-data';

type View = 'discover' | 'requests' | 'shoots' | 'studio';
type RequestPreview = {
  location: string;
  date: string;
  time: string;
  people: string;
  style: string;
  count: number;
  budget: number;
  notes: string;
};
type Booking = {
  photographer: Photographer;
  pack: Package;
  date: string;
  time: string;
  total: number;
  deposit: number;
  awaitingApproval: boolean;
};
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
}: {
  destination?: { slug: string; name: string };
  embeddedInShell?: boolean;
} = {}) {
  const bookingCopy = useBookingCopy();
  const checkoutRouter = useRouter();
  const [view, setView] = useState<View>('discover');
  const [livePhotographers, setLivePhotographers] = useState<Photographer[]>([...photographers]);
  const [livePackagesByPublicId, setLivePackagesByPublicId] = useState<Record<string, Package[]>>(
    {},
  );
  const [activeJob, setActiveJob] = useState<PhotoJobDto | null>(null);
  const [activeRequest, setActiveRequest] = useState<QuoteRequestDto | null>(null);
  const [acceptedBidId, setAcceptedBidId] = useState<string | null>(null);
  const [location, setLocation] = useState(destination?.name ?? 'All destinations');
  const [style, setStyle] = useState('All styles');
  const [search, setSearch] = useState('');
  const [budget, setBudget] = useState('all');
  const [sort, setSort] = useState('recommended');
  const [saved, setSaved] = useState<string[]>([]);
  const [profile, setProfile] = useState<Photographer | null>(null);
  const [pack, setPack] = useState(packages[0]);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('16:30');
  const [checkout, setCheckout] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [request, setRequest] = useState<RequestPreview | null>(null);
  const [requestClosed, setRequestClosed] = useState(false);
  const [acceptedRequest, setAcceptedRequest] = useState(false);
  const [fromBid, setFromBid] = useState(false);
  const [countered, setCountered] = useState<Record<string, number>>({});
  const [counterTarget, setCounterTarget] = useState<string | null>(null);
  /** A real sealed bid the tourist is countering (live requests only). */
  const [liveCounterBid, setLiveCounterBid] = useState<BidDto | null>(null);
  const [bidBusy, setBidBusy] = useState<string | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [message, setMessage] = useState('');
  const [selectedPhotos, setSelectedPhotos] = useState<number[]>(
    Array.from({ length: 20 }, (_, i) => i),
  );
  const [settled, setSettled] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const [studioSaved, setStudioSaved] = useState(false);
  const [notice, setNotice] = useState('');
  /**
   * Set once the visitor posts a request or books in this visit. The first load can answer after
   * that (a slow network), and must not replace the newer request or shoot with older ones.
   */
  const requestChangedHere = useRef(false);
  const jobChangedHere = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function hydrateFromApi() {
      try {
        const [items, reqs, jobs] = await Promise.all([
          apiListPhotographers(destination ? { destination: destination.slug } : undefined),
          apiListMyRequests().catch(() => []),
          apiListMyJobs().catch(() => []),
        ]);
        if (cancelled) return;
        if (items.length > 0 || destination) {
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
        }
        const scopedRequests = destination
          ? reqs.filter((item) => item.destinationSlug === destination.slug)
          : reqs;
        const scopedJobs = destination
          ? jobs.filter((item) => item.destinationName === destination.name)
          : jobs;
        if (scopedRequests.length > 0 && !requestChangedHere.current) {
          const latest = scopedRequests[0];
          setActiveRequest(latest);
          setRequest({
            location: latest.destinationName,
            date: latest.shootDate,
            time: latest.timeWindow,
            people: latest.partySize,
            style: latest.style,
            count: latest.expectedCount,
            budget: latest.budgetMinor ?? 0,
            notes: latest.notes ?? '',
          });
          setRequestClosed(latest.status === 'CANCELLED' || latest.status === 'EXPIRED');
          setAcceptedRequest(latest.status === 'ACCEPTED');
        }
        if (scopedJobs.length > 0 && !jobChangedHere.current) {
          const latestJob = scopedJobs[0];
          setActiveJob(latestJob);
          const matchedPhotographer =
            (items.length > 0
              ? (items.find((i) => i.publicId === latestJob.photographerPublicId) as
                  Photographer | undefined)
              : undefined) ??
            photographers.find((p) => p.id === latestJob.photographerPublicId) ??
            photographers[0];
          const jobPackage: Package = {
            id: latestJob.id,
            name: latestJob.packageName ?? 'Photography session',
            unit:
              latestJob.priceUnit === 'PER_PHOTO'
                ? 'photo'
                : latestJob.priceUnit === 'PER_HOUR'
                  ? 'hour'
                  : 'package',
            price: latestJob.unitPriceMinor,
            count: latestJob.includedCount,
            extra: latestJob.extraUnitPriceMinor,
            duration: '30 minutes',
            delivery: 'Within 24 hours',
            format: 'Edited JPEG',
          };
          setBooking({
            photographer: matchedPhotographer,
            pack: jobPackage,
            date: latestJob.shootDate,
            time: latestJob.timeSlot,
            total: latestJob.estimatedTotalMinor,
            deposit: latestJob.depositMinor,
            awaitingApproval: latestJob.status === 'AWAITING_APPROVAL',
          });
          setPreviewReady(latestJob.status === 'DELIVERED' || latestJob.status === 'SETTLED');
          setSettled(latestJob.status === 'SETTLED');
          setReviewed(Boolean(latestJob.reviewedAt));
        }
      } catch {
        // Keep demo-data fallback when API is unavailable (e.g. unit tests)
      }
    }
    void hydrateFromApi();
    return () => {
      cancelled = true;
    };
  }, [destination?.slug, destination?.name]);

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
  const jobPack = booking?.pack ?? packages[0];
  const selectedCount = selectedPhotos.length;
  const finalTotal = estimatedTotal(jobPack, selectedCount);
  const balance = finalTotal - (booking?.deposit ?? 2000);

  function openProfile(p: Photographer) {
    setProfile(p);
    const cached = livePackagesByPublicId[p.id];
    if (cached && cached.length > 0) {
      setPack(cached[0]);
    } else {
      setPack(p.id === 'sami' ? packages[2] : packages[0]);
    }
    setCheckout(false);
    setFromBid(false);
    void apiGetPhotographer(p.id)
      .then((detail) => {
        if (detail.packages.length > 0) {
          const uiPacks = detail.packages.map(toUiPackage);
          setLivePackagesByPublicId((prev) => ({ ...prev, [p.id]: uiPacks }));
          setPack(uiPacks[0]);
        }
      })
      .catch(() => {
        // Ignore in offline/test mode
      });
  }
  function confirmBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    jobChangedHere.current = true;
    const bookedProfile = profile;
    const bookedPack = pack;
    const bookedDate = bookingDate;
    const bookedTime = bookingTime;
    const isFromBid = fromBid;
    const bidIdToAccept = acceptedBidId;

    setBooking({
      photographer: bookedProfile,
      pack: bookedPack,
      date: bookedDate,
      time: bookedTime,
      total,
      deposit: Math.round(total / 5),
      awaitingApproval: bookedProfile.mode === 'Request only',
    });
    setProfile(null);
    if (isFromBid) setAcceptedRequest(true);
    setView('shoots');
    setPreviewReady(false);
    setSettled(false);
    setReviewed(false);
    setSelectedPhotos(Array.from({ length: 20 }, (_, i) => i));
    setNotice('Continue to checkout to confirm your deposit.');

    void (async () => {
      try {
        let createdJob: PhotoJobDto | null = null;
        if (isFromBid && bidIdToAccept) {
          createdJob = await apiAcceptBid(bidIdToAccept, {});
        } else if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(bookedPack.id)) {
          createdJob = await apiDirectBook(bookedProfile.id, {
            packageId: bookedPack.id,
            shootDate: bookedDate,
            timeSlot: bookedTime,
          });
        }
        if (createdJob) {
          checkoutRouter.push(
            `/checkout/${saveJobDraft('photo', createdJob.publicRef, `Photography with ${createdJob.photographerName}`, createdJob.depositMinor, `${createdJob.shootDate} · ${createdJob.timeSlot}`)}`,
          );
          setActiveJob(createdJob);
          setBooking({
            photographer: bookedProfile,
            pack: bookedPack,
            date: bookedDate,
            time: bookedTime,
            total: createdJob.estimatedTotalMinor,
            deposit: createdJob.depositMinor,
            awaitingApproval: createdJob.status === 'AWAITING_APPROVAL',
          });
          setNotice(`Booking ${createdJob.publicRef} awaits deposit payment.`);
        }
      } catch {
        setNotice('The booking could not be created. Check your connection and try again.');
      }
    })();
  }
  function postRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const end = event.currentTarget.elements.namedItem('end') as HTMLInputElement;
    if (String(data.get('end')) <= String(data.get('start'))) {
      end.setCustomValidity('End time must be after the start time.');
      end.reportValidity();
      return;
    }
    end.setCustomValidity('');
    requestChangedHere.current = true;
    const loc = String(data.get('location'));
    const date = String(data.get('date'));
    const time = `${data.get('start')}–${data.get('end')}`;
    const people = String(data.get('people'));
    const reqStyle = String(data.get('style'));
    const count = Number(data.get('count'));
    const budgetMinor = Math.round(Number(data.get('budget')) * 100);
    const notes = String(data.get('notes'));

    setRequest({
      location: loc,
      date,
      time,
      people,
      style: reqStyle,
      count,
      budget: budgetMinor,
      notes,
    });
    // The earlier request (and its offers) is no longer the one on screen.
    setActiveRequest(null);
    setRequestClosed(false);
    setAcceptedRequest(false);
    setCountered({});
    setRequestOpen(false);
    setView('requests');
    setNotice(
      'Request preview created. The offers below are samples, not responses from real photographers.',
    );

    void (async () => {
      try {
        const slug = destination?.slug ?? DESTINATION_SLUG_MAP[loc] ?? 'coxs-bazar';
        const createdReq = await apiCreateQuoteRequest({
          destinationSlug: slug,
          shootDate: date,
          timeWindow: time,
          partySize: people,
          style: reqStyle,
          expectedCount: count,
          budgetMinor: budgetMinor > 0 ? budgetMinor : undefined,
          notes: notes || undefined,
        });
        setActiveRequest(createdReq);
        setNotice(`Request ${createdReq.publicRef} posted to listed photographers.`);
      } catch {
        // Keep preview fallback
      }
    })();
  }
  function applyLiveRequest(latest: QuoteRequestDto) {
    setActiveRequest(latest);
    setRequestClosed(latest.status === 'CANCELLED' || latest.status === 'EXPIRED');
    setAcceptedRequest(latest.status === 'ACCEPTED');
  }
  async function refreshActiveRequest() {
    if (!activeRequest) return;
    setBidBusy('refresh');
    try {
      applyLiveRequest(await apiGetQuoteRequest(activeRequest.publicRef));
    } catch {
      setNotice('Offers could not be loaded. Check your connection and try again.');
    } finally {
      setBidBusy(null);
    }
  }
  /** Accepts a real sealed bid; the server prices the deposit and checkout collects it. */
  async function acceptLiveBid(bid: BidDto) {
    setBidBusy(bid.id);
    try {
      const job = await apiAcceptBid(bid.id, {});
      jobChangedHere.current = true;
      setActiveJob(job);
      checkoutRouter.push(
        `/checkout/${saveJobDraft('photo', job.publicRef, `Photography with ${job.photographerName}`, job.depositMinor, `${job.shootDate} · ${job.timeSlot}`)}`,
      );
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
      if (activeRequest) applyLiveRequest(await apiGetQuoteRequest(activeRequest.publicRef));
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : 'The counter-offer could not be sent.');
    } finally {
      setBidBusy(null);
    }
  }
  function acceptBid(p: Photographer, price: number) {
    if (!request) return;
    const bidPack: Package = {
      ...packages[0],
      name: `${request.style} shoot`,
      count: request.count,
      extra: p.id === 'nila' ? 600 : 500,
      price,
    };
    setProfile(p);
    setPack(bidPack);
    setBookingDate(request.date);
    setBookingTime(request.time.split('–')[0]);
    setCheckout(true);
    setFromBid(true);
  }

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
                <Button size="lg" variant="secondary" onClick={() => setRequestOpen(true)}>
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
        </>
      ) : (
        <div className="bg-surface-alt flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-body-sm text-muted">
            <span className="flex items-center gap-1.5">
              <ShieldCheck aria-hidden className="size-4 text-primary" /> Verified portfolios
            </span>
            <span className="flex items-center gap-1.5">
              <Heart aria-hidden className="size-4 text-primary" /> Sealed bids &amp; choose your
              keepers
            </span>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setRequestOpen(true)}>
            {bookingCopy('Post a shoot request')}
          </Button>
        </div>
      )}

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

      <div id="marketplace" className="scroll-mt-28">
        <div
          className="flex flex-wrap gap-2 border-b border-line pb-4"
          role="group"
          aria-label="Photography workspace"
        >
          <Tabs
            label={bookingCopy('Photographer views')}
            tone="soft"
            items={(
              [
                { id: 'discover', label: bookingCopy('Discover photographers'), icon: Camera },
                { id: 'requests', label: bookingCopy('My requests'), icon: MessageSquare },
                { id: 'shoots', label: bookingCopy('My shoots'), icon: Images },
                { id: 'studio', label: bookingCopy('For photographers'), icon: ImagePlus },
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
            onChange={(next) => {
              setView(next);
              setNotice('');
            }}
          />
        </div>
        <p className="mt-4 text-body-sm text-muted">
          Demo profiles, ratings, offers and photos. Changes last for this visit only; no bookings,
          messages or payments are sent.
        </p>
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
                {visible.length} {bookingCopy('demo photographers')}
              </span>
            </div>
            <div className="grid gap-6 md:grid-cols-2">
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
                    <div className="absolute left-4 top-4">
                      <Badge
                        tone="primary"
                        className="bg-glass-strong text-primary backdrop-blur-md shadow-sm"
                      >
                        <ShieldCheck aria-hidden className="size-3.5" />
                        {bookingCopy('Demo')}
                      </Badge>
                    </div>
                    <button
                      aria-label={`${saved.includes(p.id) ? bookingCopy('Unsave') : bookingCopy('Save')} ${p.name}`}
                      aria-pressed={saved.includes(p.id)}
                      onClick={() =>
                        setSaved(
                          saved.includes(p.id)
                            ? saved.filter((id) => id !== p.id)
                            : [...saved, p.id],
                        )
                      }
                      className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-glass-strong text-primary backdrop-blur-md hover:bg-surface"
                    >
                      <Heart
                        aria-hidden
                        className={cn('size-5', saved.includes(p.id) && 'fill-current')}
                      />
                    </button>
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
              <Button onClick={() => setRequestOpen(true)}>
                {bookingCopy('Create a shoot request')}
              </Button>
            </Card>
          </div>
        )}

        {view === 'requests' && (
          <section className="mt-6 space-y-5" aria-label={bookingCopy('My requests')}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-title-lg">A shoot, on your terms.</h2>
                <p className="mt-1 text-body-sm text-muted">
                  Only you can compare the offers on your request.
                </p>
              </div>
              <Button onClick={() => setRequestOpen(true)}>{bookingCopy('New request')}</Button>
            </div>
            {!request ? (
              <Card className="p-10 text-center">
                <MessageSquare aria-hidden className="mx-auto size-9 text-primary" />
                <h3 className="mt-4 text-title">Start with an idea</h3>
                <p className="mx-auto mt-2 max-w-md text-muted">
                  Tell photographers where you’re going, who’s coming and the photographs you’re
                  hoping for.
                </p>
                <Button className="mt-5" onClick={() => setRequestOpen(true)}>
                  {bookingCopy('Post your first request')}
                </Button>
              </Card>
            ) : (
              <>
                <Card className="p-5">
                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <Badge tone={activeRequest ? 'primary' : 'neutral'}>
                        {activeRequest
                          ? `Request · ${activeRequest.publicRef}`
                          : 'Sample request · PH-DEMO'}
                      </Badge>
                      <h3 className="mt-3 text-title">
                        {request.style} shoot at {request.location}
                      </h3>
                      <p className="mt-2 text-body-sm text-muted">
                        {displayDate(request.date)} · {request.time} Asia/Dhaka · {request.people}
                        {bookingCopy('people ·')} {request.count} {bookingCopy('photos')}
                      </p>
                      <p className="mt-1 text-body-sm text-muted">
                        {bookingCopy('Budget up to')}{' '}
                        <Money lang={bookingCopy.lang} minor={request.budget} /> ·{' '}
                        {activeRequest
                          ? `${bookingCopy('Offers close')} ${formatDateTime(activeRequest.bidsCloseAt)} Asia/Dhaka`
                          : bookingCopy('Bidding window: 1 hour (preview)')}
                      </p>
                      {request.notes && <p className="mt-3 text-body-sm">{request.notes}</p>}
                    </div>
                    <StatusBadge
                      tone={requestClosed || acceptedRequest ? 'neutral' : 'info'}
                      label={
                        requestClosed
                          ? bookingCopy('Closed')
                          : acceptedRequest
                            ? bookingCopy('Accepted · other bids closed')
                            : bookingCopy('Open for bids')
                      }
                    />
                  </div>
                  {!requestClosed && !acceptedRequest && (
                    <Button variant="text" className="mt-3" onClick={() => setRequestClosed(true)}>
                      {bookingCopy('Close request')}
                    </Button>
                  )}
                </Card>
                {activeRequest ? (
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
                ) : (
                  <>
                    <p className="flex items-center gap-2 text-body-sm text-muted">
                      <LockKeyhole aria-hidden className="size-4" /> Sample sealed bids ·
                      photographers would only see their own offer.
                    </p>
                    {!requestClosed &&
                      !acceptedRequest &&
                      photographers
                        .filter(
                          (p) =>
                            p.location.replace(/’/g, "'") ===
                            (
                              destination?.name ??
                              (request.location === 'Jaflong'
                                ? 'Sylhet'
                                : request.location === 'Kaptai Lake'
                                  ? 'Rangamati'
                                  : 'Cox’s Bazar')
                            ).replace(/’/g, "'"),
                        )
                        .map((p, index) => {
                          const price = request.count * (index === 0 ? 500 : 600);
                          return (
                            <Card key={p.id} className="p-5">
                              <div className="flex flex-wrap items-start justify-between gap-4">
                                <div className="flex gap-3">
                                  <Avatar name={p.name} />
                                  <div>
                                    <h3 className="text-title-sm">{p.name}</h3>
                                    <Rating value={p.rating} count={p.reviews} />
                                    <p className="mt-2 text-body-sm text-muted">
                                      {request.count} edited JPEGs · 24-hour delivery · Replies in{' '}
                                      {p.response}
                                    </p>
                                    <p className="text-body-sm text-muted">
                                      {bookingCopy('Extra photos')}{' '}
                                      <Money
                                        lang={bookingCopy.lang}
                                        minor={index === 0 ? 500 : 600}
                                      />{' '}
                                      {bookingCopy('each')}
                                    </p>
                                  </div>
                                </div>
                                <div>
                                  <p className="text-title">
                                    <Money lang={bookingCopy.lang} minor={price} />
                                  </p>
                                  <p className="text-body-sm text-muted">
                                    Comparable package total
                                  </p>
                                </div>
                              </div>
                              <div className="mt-4 flex flex-wrap gap-3">
                                <Button variant="secondary" onClick={() => openProfile(p)}>
                                  {bookingCopy('Portfolio & packages')}
                                </Button>
                                <Button
                                  variant="secondary"
                                  disabled={p.id in countered}
                                  onClick={() => setCounterTarget(p.id)}
                                >
                                  {p.id in countered
                                    ? bookingCopy('Counter sent · awaiting reply')
                                    : bookingCopy('Make one counter-offer')}
                                </Button>
                                <Button onClick={() => acceptBid(p, price)}>
                                  {bookingCopy('Accept & review deposit')}
                                </Button>
                              </div>
                              {p.id in countered && (
                                <p className="mt-3 text-body-sm text-muted">
                                  {bookingCopy('Your counter:')}{' '}
                                  <Money lang={bookingCopy.lang} minor={countered[p.id]} />. One
                                  round per bid. Acceptance still uses the original offer until the
                                  photographer agrees.
                                </p>
                              )}
                            </Card>
                          );
                        })}
                  </>
                )}
              </>
            )}
          </section>
        )}

        {view === 'shoots' && (
          <section className="mt-6 space-y-6" aria-label={bookingCopy('My shoots')}>
            <div>
              <h2 className="text-title-lg">From first hello to favourite photo.</h2>
              <p className="mt-1 text-body-sm text-muted">
                Follow your shoot, choose your keepers and see the price before settling.
              </p>
            </div>
            {!booking ? (
              <Card className="p-10 text-center">
                <Images aria-hidden className="mx-auto size-9 text-primary" />
                <h3 className="mt-4 text-title">Your next memory starts here</h3>
                <p className="mt-2 text-muted">
                  Book a demo package to explore the deposit, gallery and settlement screens.
                </p>
                <Button className="mt-5" onClick={() => setView('discover')}>
                  {bookingCopy('Explore packages')}
                </Button>
              </Card>
            ) : (
              <>
                <Card className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex gap-3">
                      <Avatar name={booking.photographer.name} />
                      <div>
                        <h3 className="text-title">{booking.pack.name}</h3>
                        <p className="mt-1 text-body-sm text-muted">
                          {bookingCopy('With')} {booking.photographer.name} ·{' '}
                          {booking.photographer.spot}
                        </p>
                        <p className="mt-1 text-body-sm text-muted">
                          {displayDate(booking.date)} · {booking.time} {bookingCopy('Asia/Dhaka')}
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      tone={settled ? 'success' : 'info'}
                      label={
                        reviewed
                          ? bookingCopy('Reviewed')
                          : settled
                            ? bookingCopy('Settled')
                            : previewReady
                              ? bookingCopy('Preview delivered')
                              : booking.awaitingApproval
                                ? bookingCopy('Awaiting photographer approval')
                                : bookingCopy('Confirmed')
                      }
                    />
                  </div>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {[
                      'Deposit paid',
                      'Confirmed',
                      'Shoot completed',
                      'Preview delivered',
                      'Settled',
                    ].map((s, i) => (
                      <Badge
                        key={s}
                        tone={
                          i === 0 ||
                          (i === 1 && !booking.awaitingApproval) ||
                          (previewReady && i < 4) ||
                          settled
                            ? 'primary'
                            : 'neutral'
                        }
                      >
                        {s}
                      </Badge>
                    ))}
                  </div>
                  <p className="mt-4 text-body-sm text-muted">
                    {bookingCopy('Deposit')}{' '}
                    <Money lang={bookingCopy.lang} minor={booking.deposit} /> ·{' '}
                    {settled ? bookingCopy('Applied to final total') : bookingCopy('Held (demo)')}{' '}
                    {bookingCopy('· Provider: SANDBOX')}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    {!previewReady && (
                      <Button onClick={() => setPreviewReady(true)}>Preview completed shoot</Button>
                    )}
                    <Button
                      variant="secondary"
                      onClick={() => document.getElementById('shoot-message')?.focus()}
                    >
                      Booking messages
                    </Button>
                  </div>
                  <form
                    className="mt-4 flex items-end gap-2"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const text = message;
                      setMessage('');
                      if (activeJob) {
                        try {
                          const updated = await apiSendJobMessage(activeJob.publicRef, {
                            body: text,
                          });
                          setActiveJob(updated);
                          setNotice(`Message sent on ${activeJob.publicRef}.`);
                          return;
                        } catch {
                          // fallback below
                        }
                      }
                      setNotice(`Demo message saved: “${text}”. No message was sent.`);
                    }}
                  >
                    <Field
                      label="Message your photographer (preview)"
                      htmlFor="shoot-message"
                      className="min-w-0 flex-1"
                    >
                      <Input
                        id="shoot-message"
                        required
                        maxLength={500}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Let’s meet by the beach entrance…"
                      />
                    </Field>
                    <Button type="submit" variant="secondary">
                      Preview send
                    </Button>
                  </form>
                </Card>
                {previewReady && (
                  <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
                    <div>
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-title">Your preview gallery</h3>
                        <span className="text-body-sm text-muted">
                          {selectedCount} selected · 24 sample previews
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {Array.from(
                          { length: 24 },
                          (_, i) => galleryImages[i % galleryImages.length],
                        ).map((image, i) => (
                          <button
                            key={`${image}-${i}`}
                            disabled={settled}
                            aria-label={`${selectedPhotos.includes(i) ? bookingCopy('Deselect') : bookingCopy('Select')} photo ${i + 1}`}
                            aria-pressed={selectedPhotos.includes(i)}
                            className={cn(
                              'relative aspect-[4/5] overflow-hidden rounded-md border-2 text-fg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary',
                              selectedPhotos.includes(i) ? 'border-primary' : 'border-transparent',
                            )}
                            onClick={() =>
                              setSelectedPhotos(
                                selectedPhotos.includes(i)
                                  ? selectedPhotos.filter((n) => n !== i)
                                  : [...selectedPhotos, i],
                              )
                            }
                          >
                            <SamplePhoto name={image} alt={`Destination gallery sample ${i + 1}`} />
                            {!settled && (
                              <span className="absolute inset-0 grid place-items-center bg-scrim/30 text-label text-on-primary">
                                <span className="-rotate-12 rounded-md bg-fg/70 px-2 py-1 text-center text-caption text-bg">
                                  COASTLINE · PREVIEW
                                </span>
                              </span>
                            )}
                            <span
                              className={cn(
                                'absolute right-2 top-2 grid size-7 place-items-center rounded-full',
                                selectedPhotos.includes(i)
                                  ? 'bg-action-bg text-action-fg'
                                  : 'border border-line bg-surface',
                              )}
                            >
                              {selectedPhotos.includes(i) && (
                                <Check aria-hidden className="size-4" />
                              )}
                            </span>
                          </button>
                        ))}
                      </div>
                      <p className="mt-3 text-body-sm text-muted">
                        Destination photos stand in for a private gallery. Watermark removal and
                        file delivery here are visual previews only.
                      </p>
                    </div>
                    <Card className="p-5 lg:sticky lg:top-28">
                      <h3 className="text-title">
                        {settled ? 'Your demo receipt' : bookingCopy('Your selection')}
                      </h3>
                      <p className="mt-1 text-body-sm text-muted">
                        {jobPack.unit === 'photo'
                          ? bookingCopy('Per-photo pricing')
                          : jobPack.unit === 'hour'
                            ? bookingCopy('One hour of coverage')
                            : `${jobPack.count} photos included`}
                      </p>
                      <DetailRows
                        className="mt-4"
                        rows={[
                          { label: bookingCopy('Selected photos'), value: selectedCount },
                          {
                            label: bookingCopy('Final total'),
                            value: <Money lang={bookingCopy.lang} minor={finalTotal} />,
                          },
                          {
                            label: bookingCopy('Deposit paid'),
                            value: <Money lang={bookingCopy.lang} minor={booking.deposit} />,
                          },
                          {
                            label:
                              balance < 0 ? bookingCopy('Demo refund') : bookingCopy('Balance'),
                            value: <Money lang={bookingCopy.lang} minor={Math.abs(balance)} />,
                            strong: true,
                          },
                        ]}
                      />
                      <p className="mt-3 text-body-sm text-muted">
                        Provider: SANDBOX · No money moves.
                      </p>
                      {settled ? (
                        <>
                          <StatusBadge
                            className="mt-4"
                            tone="success"
                            label="Demo files unlocked"
                          />
                          <Button
                            variant="secondary"
                            className="mt-4 w-full"
                            onClick={() => {
                              const a = document.createElement('a');
                              a.href = photo(
                                galleryImages[(selectedPhotos[0] ?? 0) % galleryImages.length],
                              );
                              a.download = 'coastline-destination-sample.webp';
                              a.click();
                            }}
                          >
                            {bookingCopy('Download a sample photo')}
                          </Button>
                          {!reviewed ? (
                            <form
                              className="mt-5 space-y-3"
                              onSubmit={async (e) => {
                                e.preventDefault();
                                const ratingEl = e.currentTarget.elements.namedItem(
                                  'shoot-rating',
                                ) as HTMLSelectElement | null;
                                const ratingVal = Number(ratingEl?.value ?? 5);
                                if (activeJob) {
                                  try {
                                    const updated = await apiReviewJob(activeJob.publicRef, {
                                      rating: ratingVal,
                                    });
                                    setActiveJob(updated);
                                    if (updated.status !== 'SETTLED') {
                                      checkoutRouter.push(
                                        `/checkout/${saveJobDraft('photo', updated.publicRef, 'Photography balance', Math.max(0, (updated.finalTotalMinor ?? updated.estimatedTotalMinor) - updated.depositMinor), updated.shootDate)}`,
                                      );
                                      return;
                                    }
                                  } catch {
                                    setNotice(
                                      'Your selection could not be saved. Nothing was charged. Try again.',
                                    );
                                    return;
                                  }
                                }
                                setReviewed(true);
                                setNotice('Demo review saved for this completed shoot.');
                              }}
                            >
                              <Field label={bookingCopy('Rate your shoot')} htmlFor="shoot-rating">
                                <Select id="shoot-rating" defaultValue="5">
                                  {[5, 4, 3, 2, 1].map((n) => (
                                    <option key={n} value={n}>
                                      {n} {bookingCopy('stars')}
                                    </option>
                                  ))}
                                </Select>
                              </Field>
                              <Button type="submit" block>
                                Save demo review
                              </Button>
                            </form>
                          ) : (
                            <p className="mt-4 text-body-sm text-success">
                              Thanks — demo review saved.
                            </p>
                          )}
                        </>
                      ) : (
                        <>
                          <Button
                            className="mt-4 w-full"
                            disabled={!selectedCount}
                            onClick={async () => {
                              if (activeJob?.status === 'PENDING_PAYMENT') {
                                checkoutRouter.push(
                                  `/checkout/${saveJobDraft('photo', activeJob.publicRef, 'Photography deposit', activeJob.depositMinor, activeJob.shootDate)}`,
                                );
                                return;
                              }
                              if (
                                activeJob &&
                                !['DELIVERED', 'SETTLED'].includes(activeJob.status)
                              ) {
                                setNotice(
                                  'Your shoot must be delivered before selection and balance payment.',
                                );
                                return;
                              }
                              if (activeJob && activeJob.status === 'DELIVERED') {
                                try {
                                  const updated = await apiSelectJobPhotos(activeJob.publicRef, {
                                    selectedCount,
                                  });
                                  setActiveJob(updated);
                                  if (updated.status !== 'SETTLED') {
                                    checkoutRouter.push(
                                      `/checkout/${saveJobDraft('photo', updated.publicRef, 'Photography balance', Math.max(0, (updated.finalTotalMinor ?? updated.estimatedTotalMinor) - updated.depositMinor), updated.shootDate)}`,
                                    );
                                    return;
                                  }
                                } catch {
                                  setNotice(
                                    'Your selection could not be saved. Nothing was charged. Try again.',
                                  );
                                  return;
                                }
                              }
                              setSettled(true);
                              setNotice(
                                'Selection settled in the preview. No payment or refund was processed.',
                              );
                            }}
                          >
                            {balance < 0
                              ? 'Preview refund & unlock'
                              : 'Settle demo balance & unlock'}
                          </Button>
                          <Button
                            variant="text"
                            className="mt-2 w-full"
                            onClick={() =>
                              setNotice(
                                'Dispute preview: in the full service, you can attach evidence and request an admin review before settlement. No dispute was submitted.',
                              )
                            }
                          >
                            {bookingCopy('Report a delivery problem')}
                          </Button>
                        </>
                      )}
                    </Card>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {view === 'studio' && (
          <section
            className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_340px]"
            aria-label="Photographer setup"
          >
            <Card className="p-6">
              <Badge tone="primary">Photographer studio · UI preview</Badge>
              <h2 className="mt-4 text-title-lg">Turn your perspective into someone’s memory.</h2>
              <p className="mt-2 text-muted">
                Build your profile and package. In the full service, an identity and portfolio
                review comes before publishing or bidding.
              </p>
              <form
                className="mt-6 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  setStudioSaved(true);
                }}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Display name" htmlFor="studio-name">
                    <Input id="studio-name" required placeholder="Your name or studio" />
                  </Field>
                  <Field label="Base destination" htmlFor="studio-location">
                    <Select id="studio-location">
                      <option>Cox’s Bazar</option>
                      <option>Sylhet</option>
                      <option>Rangamati</option>
                    </Select>
                  </Field>
                </div>
                <Field label="Your story" htmlFor="studio-bio">
                  <TextArea
                    id="studio-bio"
                    required
                    placeholder="Your approach, languages and favourite places to shoot…"
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={bookingCopy('Shooting style')} htmlFor="studio-style">
                    <Select id="studio-style">
                      {styles.slice(1).map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Booking mode" htmlFor="studio-mode">
                    <Select id="studio-mode">
                      <option>{bookingCopy('Instant Book')}</option>
                      <option>{bookingCopy('Request only')}</option>
                    </Select>
                  </Field>
                  <Field label="Package name" htmlFor="studio-package">
                    <Input id="studio-package" required placeholder="Golden-hour portraits" />
                  </Field>
                  <Field label="Pricing model" htmlFor="studio-unit">
                    <Select id="studio-unit">
                      <option>Per package</option>
                      <option>Per photo</option>
                      <option>Per hour</option>
                    </Select>
                  </Field>
                  {[
                    { id: 'price', label: bookingCopy('Price (Tk)'), value: 100 },
                    { id: 'count', label: bookingCopy('Included photos'), value: 20 },
                    { id: 'extra', label: bookingCopy('Extra photo (Tk)'), value: 5 },
                    { id: 'duration', label: bookingCopy('Duration (minutes)'), value: 30 },
                  ].map((f) => (
                    <Field key={f.id} label={f.label} htmlFor={`studio-${f.id}`}>
                      <Input
                        id={`studio-${f.id}`}
                        type="number"
                        min={f.id === 'extra' ? 0 : 1}
                        required
                        defaultValue={f.value}
                      />
                    </Field>
                  ))}
                  <Field label="Delivery time" htmlFor="studio-delivery">
                    <Select id="studio-delivery">
                      <option>Within 24 hours</option>
                      <option>Within 48 hours</option>
                    </Select>
                  </Field>
                  <Field label="File format" htmlFor="studio-format">
                    <Select id="studio-format">
                      <option>Edited JPEG</option>
                      <option>Edited JPEG + RAW</option>
                    </Select>
                  </Field>
                </div>
                <Button type="submit">Preview profile draft</Button>
                {studioSaved && (
                  <p role="status" className="text-body-sm text-primary">
                    Draft preview complete. Nothing was uploaded, saved to an account or submitted
                    for verification.
                  </p>
                )}
              </form>
            </Card>
            <div className="space-y-4">
              <Card className="p-5">
                <h3 className="text-title">Before you go live</h3>
                <ol className="mt-4 space-y-4">
                  {[
                    'Create your profile and choose your languages',
                    'Add a portfolio grouped by place or style',
                    'Complete Coastline identity and portfolio checks',
                    'Set packages, days and available time slots',
                    'Publish after approval',
                  ].map((item, i) => (
                    <li key={item} className="flex gap-3 text-body-sm">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                        {i + 1}
                      </span>
                      {item}
                    </li>
                  ))}
                </ol>
              </Card>
              <Card className="p-5">
                <Sun aria-hidden className="size-6 text-warn" />
                <h3 className="mt-3 text-title-sm">Make room for golden hour</h3>
                <p className="mt-2 text-body-sm text-muted">
                  Set your availability around the light you love. Schedule and upload tools will
                  connect when the photographer service is implemented.
                </p>
              </Card>
            </div>
          </section>
        )}
      </div>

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
              ? bookingCopy('Review your demo deposit')
              : profile.name
            : bookingCopy('Photographer profile')
        }
        description={
          checkout
            ? 'UI preview only. No reservation or payment will be submitted.'
            : bookingCopy('Sample profile and destination portfolio')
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
                  <Badge tone="primary">{bookingCopy('Demo')}</Badge>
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
                    {(profile.id === 'sami' ? [packages[2]] : packages).map((p) => (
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
            <form onSubmit={confirmBooking} className="space-y-4">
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
                    label: bookingCopy('Demo deposit (20%)'),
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
                  : bookingCopy('Instant confirmation in this preview.')}
              </p>
              {checkout ? (
                <Button type="submit" block>
                  {bookingCopy('Confirm demo deposit')}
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
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        title={bookingCopy('Tell us about your shoot')}
        description={bookingCopy(
          'Photographers here receive your brief and send sealed offers. Only you see every offer.',
        )}
      >
        <form onSubmit={postRequest} className="space-y-4 pt-4">
          <Field label={bookingCopy('Location')} htmlFor="request-location">
            <Select id="request-location" name="location">
              {(destination
                ? [destination.name]
                : ['Laboni Beach', 'Inani Beach', 'Jaflong', 'Kaptai Lake']
              ).map((l) => (
                <option key={l}>{l}</option>
              ))}
            </Select>
          </Field>
          <Field label={bookingCopy('Shoot date')} htmlFor="request-date">
            <Input id="request-date" name="date" type="date" required min={localDate()} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={bookingCopy('From · Asia/Dhaka')} htmlFor="request-start">
              <Input id="request-start" name="start" type="time" required defaultValue="16:30" />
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
          <Button type="submit" block>
            {bookingCopy('Post request')}
          </Button>
        </form>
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
      <Sheet
        open={counterTarget !== null}
        onClose={() => setCounterTarget(null)}
        title={bookingCopy('Make a counter-offer')}
        description="One counter per bid. This demo does not send an offer."
      >
        <form
          className="space-y-4 pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            if (counterTarget)
              setCountered({
                ...countered,
                [counterTarget]: Math.round(Number(data.get('amount')) * 100),
              });
            setCounterTarget(null);
          }}
        >
          <Field label={bookingCopy('Your proposed total (Tk)')} htmlFor="counter-amount">
            <Input
              id="counter-amount"
              name="amount"
              type="number"
              min={1}
              max={
                request ? Math.ceil(request.count * (counterTarget === 'nila' ? 6 : 5)) - 1 : 100000
              }
              required
            />
          </Field>
          <Button type="submit" block>
            {bookingCopy('Preview counter-offer')}
          </Button>
        </form>
      </Sheet>
    </div>
  );
}
