'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { getActivitiesForDestination } from '@/lib/activities-data';
import { DRONE_DESTINATIONS } from '@/lib/scenic-places-data';
import { ActivityCard } from './activity-card';
import {
  Anchor,
  ArrowRight,
  Bike,
  Clock3,
  CloudSun,
  Compass,
  LifeBuoy,
  MapPin,
  Mountain,
  ShieldCheck,
  Ship,
  SlidersHorizontal,
  Users,
  Waves,
} from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Card, DetailRows, Money, Rating } from '@/components/ui/display';
import { Chip } from '@/components/ui/chip';
import { Field, Input, Select, TextArea } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';

type Ride = {
  id: string;
  title: string;
  kind: string;
  place: string;
  operator: string;
  image: string;
  price: number;
  unit: string;
  duration: number;
  capacity: number;
  minAge: number;
  gear: string;
  extra: number;
  mode: 'Instant Book' | 'Request only';
  rating: number;
  reviews: number;
};
const rides: Ride[] = [
  {
    id: 'jet-ski',
    title: 'A rush along the shoreline',
    kind: 'Jet ski',
    place: 'Inani Beach',
    operator: 'Coastal Rides',
    image: 'coxs_inani',
    price: 120000,
    unit: 'ride',
    duration: 15,
    capacity: 2,
    minAge: 16,
    gear: 'Life jacket',
    extra: 8000,
    mode: 'Instant Book',
    rating: 4.8,
    reviews: 82,
  },
  {
    id: 'speedboat',
    title: 'Coast from the water',
    kind: 'Speedboat',
    place: 'Kolatoli',
    operator: 'Bay Boat Co.',
    image: 'bd_wooden_boats',
    price: 350000,
    unit: 'group',
    duration: 30,
    capacity: 6,
    minAge: 8,
    gear: 'Life jacket',
    extra: 10000,
    mode: 'Request only',
    rating: 4.9,
    reviews: 54,
  },
  {
    id: 'banana',
    title: 'Big laughs, bigger waves',
    kind: 'Banana boat',
    place: 'Sugandha Beach',
    operator: 'Wave Club',
    image: 'coxs_sugandha',
    price: 60000,
    unit: 'person',
    duration: 20,
    capacity: 5,
    minAge: 12,
    gear: 'Life jacket',
    extra: 5000,
    mode: 'Instant Book',
    rating: 4.7,
    reviews: 116,
  },
  {
    id: 'atv',
    title: 'Find the quieter trail',
    kind: 'ATV',
    place: 'Himchari',
    operator: 'Himchari Trails',
    image: 'coxs_himchari_coast',
    price: 180000,
    unit: 'ride',
    duration: 30,
    capacity: 1,
    minAge: 18,
    gear: 'Helmet',
    extra: 7000,
    mode: 'Request only',
    rating: 4.8,
    reviews: 39,
  },
  {
    id: 'buggy',
    title: 'A breezy coastal loop',
    kind: 'Buggy',
    place: 'Kolatoli',
    operator: 'Coastal Trails',
    image: 'coxs_kolatoli',
    price: 160000,
    unit: 'hour',
    duration: 60,
    capacity: 2,
    minAge: 18,
    gear: 'Helmet and seat belt',
    extra: 5000,
    mode: 'Request only',
    rating: 4.7,
    reviews: 28,
  },
  {
    id: 'horse',
    title: 'A gentle shoreline ride',
    kind: 'Horse ride',
    place: 'Laboni Beach',
    operator: 'Beach Trail Guides',
    image: 'coxs_laboni',
    price: 75000,
    unit: 'person',
    duration: 20,
    capacity: 2,
    minAge: 10,
    gear: 'Helmet',
    extra: 4000,
    mode: 'Request only',
    rating: 4.7,
    reviews: 37,
  },
  {
    id: 'boat',
    title: 'A slow afternoon on the lake',
    kind: 'Boat trip',
    place: 'Kaptai Lake',
    operator: 'Kaptai Boat House',
    image: 'rangamati_kaptai_lake',
    price: 250000,
    unit: 'group',
    duration: 60,
    capacity: 8,
    minAge: 6,
    gear: 'Life jacket',
    extra: 6000,
    mode: 'Request only',
    rating: 4.9,
    reviews: 43,
  },
  {
    id: 'jeep',
    title: 'Hills beyond the road',
    kind: 'Jeep tour',
    place: 'Sajek',
    operator: 'Hill Road Guides',
    image: 'rangamati_sajek',
    price: 450000,
    unit: 'group',
    duration: 120,
    capacity: 6,
    minAge: 8,
    gear: 'Seat belt',
    extra: 20000,
    mode: 'Request only',
    rating: 4.8,
    reviews: 61,
  },
];
const kinds = [
  'All rides',
  'Jet ski',
  'Speedboat',
  'Banana boat',
  'ATV',
  'Buggy',
  'Horse ride',
  'Boat trip',
  'Jeep tour',
];
const dateToday = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
const photo = (file: string) => `/media/places/${file}.webp`;
const formatDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  }).format(new Date(`${date}T12:00:00+06:00`));
type RideRequest = {
  place: string;
  kind: string;
  date: string;
  from: string;
  to: string;
  people: number;
  budget: number;
  notes: string;
};
type Booking = {
  ride: Ride;
  date: string;
  time: string;
  people: number;
  total: number;
  deposit: number;
};

export function ActivitiesMarketplace({
  destination,
  spotSlug,
  embeddedInShell = false,
}: {
  destination?: { slug: string; name: string };
  spotSlug?: string;
  embeddedInShell?: boolean;
} = {}) {
  const visual = DRONE_DESTINATIONS.find((item) => item.id === destination?.slug);
  const catalog = destination
    ? getActivitiesForDestination(destination.slug).filter(
        (item) => !spotSlug || item.spotSlug === spotSlug,
      )
    : [];
  const scopedRides = destination
    ? rides.filter((item) => {
        if (spotSlug) return false;
        const lake = ['Kaptai Lake', 'Sajek'].includes(item.place);
        return destination.slug === 'coxs-bazar'
          ? !lake
          : destination.slug === 'rangamati'
            ? lake
            : false;
      })
    : rides;
  const rideKinds = destination
    ? [
        'All rides',
        ...new Set([
          ...scopedRides.map((item) => item.kind),
          ...catalog.map((item) => item.category),
        ]),
      ]
    : kinds;
  const [tab, setTab] = useState<'discover' | 'requests' | 'trips' | 'operators'>('discover');
  const [kind, setKind] = useState('All rides');
  const [place, setPlace] = useState(destination?.name ?? 'All places');
  const [group, setGroup] = useState(2);
  const [maxBudget, setMaxBudget] = useState('');
  const [ride, setRide] = useState<Ride | null>(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('15:00');
  const [people, setPeople] = useState(2);
  const [reviewDeposit, setReviewDeposit] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [request, setRequest] = useState<RideRequest | null>(null);
  const [requestClosed, setRequestClosed] = useState(false);
  const [acceptedRequest, setAcceptedRequest] = useState(false);
  const [fromBid, setFromBid] = useState(false);
  const [counterOpen, setCounterOpen] = useState(false);
  const [counter, setCounter] = useState<number | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [rideDone, setRideDone] = useState(false);
  const [actualExtra, setActualExtra] = useState(0);
  const [settled, setSettled] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const filtered = scopedRides.filter(
    (item) =>
      (kind === 'All rides' || item.kind === kind) &&
      (Boolean(destination) ||
        place === 'All places' ||
        (place === 'Cox’s Bazar'
          ? !['Kaptai Lake', 'Sajek'].includes(item.place)
          : ['Kaptai Lake', 'Sajek'].includes(item.place))) &&
      item.capacity >= group &&
      (!maxBudget || item.price * (item.unit === 'person' ? group : 1) <= Number(maxBudget) * 100),
  );
  const filteredCatalog = catalog.filter(
    (item) =>
      (kind === 'All rides' || item.category === kind) &&
      (!maxBudget || item.priceMinor <= Number(maxBudget) * 100),
  );
  const sampleRide = request
    ? scopedRides.find((item) => item.kind === request.kind && item.place === request.place)
    : null;
  const base = ride ? ride.price * (ride.unit === 'person' ? people : 1) : 0;
  const final = booking ? booking.total + actualExtra * booking.ride.extra : 0;

  function book(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ride || !event.currentTarget.reportValidity()) return;
    if (!reviewDeposit) {
      setReviewDeposit(true);
      return;
    }
    const total = ride.price * (ride.unit === 'person' ? people : 1);
    setBooking({ ride, date, time, people, total, deposit: Math.round(total / 5) });
    if (fromBid) setAcceptedRequest(true);
    setRide(null);
    setReviewDeposit(false);
    setTab('trips');
    setRideDone(false);
    setSettled(false);
    setActualExtra(0);
    setReviewed(false);
    setNotice('Demo deposit recorded with SANDBOX. No money moved or reservation was sent.');
  }
  function postRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const from = String(data.get('from'));
    const to = String(data.get('to'));
    if (to <= from) {
      (event.currentTarget.elements.namedItem('to') as HTMLInputElement).setCustomValidity(
        'End time must be after start time.',
      );
      (event.currentTarget.elements.namedItem('to') as HTMLInputElement).reportValidity();
      return;
    }
    setRequest({
      place: String(data.get('place')),
      kind: String(data.get('kind')),
      date: String(data.get('date')),
      from,
      to,
      people: Number(data.get('people')),
      budget: Math.round(Number(data.get('budget')) * 100),
      notes: String(data.get('notes')),
    });
    setRequestClosed(false);
    setAcceptedRequest(false);
    setCounter(null);
    setRequestOpen(false);
    setTab('requests');
    setNotice(
      'Request preview created. The offer below is illustrative; no operator was contacted.',
    );
  }
  function openRide(item: Ride) {
    setRide(item);
    setDate('');
    setTime('15:00');
    setPeople(Math.min(group, item.capacity));
    setReviewDeposit(false);
    setFromBid(false);
  }
  function acceptSampleBid() {
    if (!request) return;
    const item = sampleRide;
    if (!item || request.people > item.capacity) return;
    setRide({
      ...item,
      unit: 'group',
      price: Math.min(request.budget, 250000),
      mode: 'Request only',
    });
    setDate(request.date);
    setTime(request.from);
    setPeople(Math.min(request.people, item.capacity));
    setReviewDeposit(true);
    setFromBid(true);
  }

  return (
    <div className={embeddedInShell ? 'space-y-6 text-fg' : 'page space-y-8 pb-16 text-fg'}>
      {!embeddedInShell ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4 text-body-sm text-muted">
            <span className="flex items-center gap-2">
              <Compass aria-hidden className="size-4 text-primary" /> Coastline experiences /{' '}
              {destination ? `${destination.name} / Activities` : 'Activities'}
            </span>
            <Badge tone="success">Live booking</Badge>
          </div>
          <section
            className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12"
            aria-labelledby="activities-title"
          >
            <div className="py-3 lg:py-8">
              <p className="text-label text-primary">The day is yours to make</p>
              <h1
                id="activities-title"
                className="mt-4 max-w-xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl"
              >
                A little more <span className="text-primary">adventure.</span>
              </h1>
              <p className="mt-5 max-w-lg text-body leading-relaxed text-muted">
                From a quick jet ski ride to a quiet boat trip, discover ways to see a place
                differently. Browse packages or share a plan and compare offers.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button
                  size="lg"
                  onClick={() => document.getElementById('activities-market')?.scrollIntoView()}
                >
                  Explore activities <ArrowRight aria-hidden className="size-4" />
                </Button>
                <Button size="lg" variant="secondary" onClick={() => setRequestOpen(true)}>
                  Plan a custom ride
                </Button>
              </div>
              <p className="mt-6 flex items-center gap-2 text-body-sm text-muted">
                <CloudSun aria-hidden className="size-5 text-primary" /> Sea, weather and operator
                availability must be checked before any real ride.
              </p>
            </div>
            <div className="overflow-hidden rounded-lg border border-line">
              <div className="relative h-72 sm:h-96 lg:h-[420px]">
                <Image
                  fill
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  src={photo(visual?.hero ?? 'coxs_inani')}
                  alt={
                    destination
                      ? `${destination.name} activity inspiration`
                      : 'Coastline at Inani Beach, an illustrative activity destination'
                  }
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="bg-surface p-6 text-fg">
                <span className="text-body-sm">
                  {destination?.name ?? 'Inani Beach · Cox’s Bazar'}
                </span>
                <p className="mt-1 text-title-lg">Go where the water takes you.</p>
              </div>
            </div>
          </section>
        </>
      ) : (
        <div className="glass-tile flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--glass-edge)] px-4 py-3">
          <p className="flex items-center gap-2 text-body-sm text-muted">
            <CloudSun aria-hidden className="size-4 shrink-0 text-primary" />
            <span>
              Browse fixed-slot activities below or post a custom ride/experience plan for offers.
            </span>
          </p>
          <Button size="sm" variant="secondary" onClick={() => setRequestOpen(true)}>
            Plan a custom ride
          </Button>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            icon: SlidersHorizontal,
            title: 'Pick your pace',
            text: 'Browse by ride, place, group size and budget.',
          },
          {
            icon: ShieldCheck,
            title: 'Know before you go',
            text: 'Review gear, age limits and meeting details.',
          },
          {
            icon: Waves,
            title: 'Ride when it’s safe',
            text: 'Weather and sea conditions can pause a booking.',
          },
        ].map((v) => (
          <Card key={v.title} className="flex gap-3 p-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary">
              <v.icon aria-hidden className="size-5" />
            </span>
            <div>
              <h2 className="text-title-sm">{v.title}</h2>
              <p className="mt-1 text-body-sm text-muted">{v.text}</p>
            </div>
          </Card>
        ))}
      </div>
      <div id="activities-market" className="scroll-mt-28">
        <div
          className="flex flex-wrap gap-2 border-b border-line pb-4"
          role="group"
          aria-label="Activities workspace"
        >
          {(
            [
              { id: 'discover', label: 'Discover rides', icon: Compass },
              { id: 'requests', label: 'My requests', icon: Anchor },
              { id: 'trips', label: 'My rides', icon: Ship },
              { id: 'operators', label: 'For operators', icon: Bike },
            ] as const
          ).map((item) => (
            <Chip
              key={item.id}
              selected={tab === item.id}
              onClick={() => {
                setTab(item.id);
                setNotice('');
              }}
            >
              <item.icon aria-hidden className="size-4" />
              {item.label}
            </Chip>
          ))}
        </div>
        <p className="mt-4 text-body-sm text-muted">
          Demo packages, operators and offers. Changes last only for this visit; no booking, message
          or payment is sent.
        </p>
        {notice && (
          <p
            role="status"
            className="mt-4 rounded-md bg-primary-soft p-4 text-body-sm text-primary"
          >
            {notice}
          </p>
        )}
        {tab === 'discover' && (
          <section className="mt-7 space-y-5">
            <div>
              <h2 className="text-title-lg">Find your kind of ride</h2>
              <p className="text-body-sm text-muted">Choose the details that fit your day.</p>
            </div>
            <Card className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Destination" htmlFor="activity-place">
                <Select
                  id="activity-place"
                  value={place}
                  disabled={Boolean(destination)}
                  onChange={(e) => setPlace(e.target.value)}
                >
                  {destination && <option>{destination.name}</option>}
                  {!destination && (
                    <>
                      <option>All places</option>
                      <option>Cox’s Bazar</option>
                      <option>Rangamati</option>
                    </>
                  )}
                </Select>
              </Field>
              <Field label="Group size" htmlFor="activity-group">
                <Input
                  id="activity-group"
                  type="number"
                  min={1}
                  max={8}
                  value={group}
                  onChange={(e) => setGroup(Math.min(8, Math.max(1, Number(e.target.value) || 1)))}
                />
              </Field>
              <Field label="Maximum budget (Tk)" htmlFor="activity-budget" optional>
                <Input
                  id="activity-budget"
                  type="number"
                  min={1}
                  placeholder="Any budget"
                  value={maxBudget}
                  onChange={(e) => setMaxBudget(e.target.value)}
                />
              </Field>
            </Card>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Ride type">
              {rideKinds.map((value) => (
                <Chip key={value} selected={kind === value} onClick={() => setKind(value)}>
                  {value}
                </Chip>
              ))}
            </div>
            <p aria-live="polite" className="text-body-sm text-muted">
              {filtered.length + filteredCatalog.length} sample activities
            </p>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredCatalog.map((activity) => (
                <ActivityCard key={activity.slug} activity={activity} />
              ))}
              {filtered.map((item) => (
                <Card key={item.id} as="article" className="overflow-hidden">
                  <div className="relative h-52">
                    <Image
                      fill
                      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                      src={photo(item.image)}
                      alt={`${item.place} destination inspiration for ${item.kind.toLowerCase()}`}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-surface px-3 py-1 text-body-sm text-fg">
                      {item.kind}
                    </span>
                  </div>
                  <div className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-title-sm">{item.title}</h3>
                        <p className="mt-1 text-body-sm text-muted">
                          <MapPin aria-hidden className="mr-1 inline size-4" />
                          {item.place} · {item.operator}
                        </p>
                      </div>
                      <Rating value={item.rating} count={item.reviews} />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Badge>{item.duration} min included</Badge>
                      <Badge>{item.capacity} people max</Badge>
                      <Badge>{item.mode}</Badge>
                    </div>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                      <p>
                        From <Money minor={item.price} className="font-semibold" />
                        <span className="text-body-sm text-muted"> / {item.unit}</span>
                      </p>
                      <Button variant="secondary" onClick={() => openRide(item)}>
                        View ride
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
            {filtered.length === 0 && filteredCatalog.length === 0 && (
              <Card className="p-8 text-center">
                <h3 className="text-title">No rides match those filters</h3>
                <Button
                  className="mt-4"
                  variant="secondary"
                  onClick={() => {
                    setKind('All rides');
                    setPlace(destination?.name ?? 'All places');
                    setGroup(2);
                    setMaxBudget('');
                  }}
                >
                  Clear filters
                </Button>
              </Card>
            )}
            <Card className="flex flex-wrap items-center justify-between gap-4 bg-primary-soft p-6">
              <div>
                <h3 className="text-title">Have a route in mind?</h3>
                <p className="mt-1 text-body-sm text-muted">
                  Share your group, schedule and budget, then compare sample sealed offers.
                </p>
              </div>
              <Button onClick={() => setRequestOpen(true)}>Plan a custom ride</Button>
            </Card>
          </section>
        )}
        {tab === 'requests' && (
          <section className="mt-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-title-lg">Your ride requests</h2>
                <p className="text-body-sm text-muted">Only the requester can compare all bids.</p>
              </div>
              <Button onClick={() => setRequestOpen(true)}>New request</Button>
            </div>
            {!request ? (
              <Card className="p-10 text-center">
                <Anchor aria-hidden className="mx-auto size-9 text-primary" />
                <h3 className="mt-3 text-title">Start with your plan</h3>
                <p className="mt-2 text-muted">Tell operators where and when you want to go.</p>
                <Button className="mt-5" onClick={() => setRequestOpen(true)}>
                  Create request preview
                </Button>
              </Card>
            ) : (
              <>
                <Card className="p-5">
                  <div className="flex flex-wrap justify-between gap-3">
                    <div>
                      <h3 className="text-title">
                        {request.kind} · {request.place}
                      </h3>
                      <p className="mt-2 text-body-sm text-muted">
                        {formatDate(request.date)} · {request.from}–{request.to} Asia/Dhaka ·{' '}
                        {request.people} people
                      </p>
                      <p className="mt-1 text-body-sm text-muted">
                        Budget up to <Money minor={request.budget} /> · Bidding window: 1 hour
                        (preview)
                      </p>
                      {request.notes && <p className="mt-2 text-body-sm">{request.notes}</p>}
                    </div>
                    <StatusBadge
                      tone={requestClosed || acceptedRequest ? 'neutral' : 'info'}
                      label={
                        requestClosed ? 'Closed' : acceptedRequest ? 'Accepted' : 'Open for bids'
                      }
                    />
                  </div>
                  {!requestClosed && !acceptedRequest && (
                    <Button variant="text" className="mt-3" onClick={() => setRequestClosed(true)}>
                      Close request
                    </Button>
                  )}
                </Card>
                {!requestClosed &&
                  !acceptedRequest &&
                  (!sampleRide || request.people > sampleRide.capacity) && (
                    <Card className="p-5 text-body-sm text-muted">
                      No sample offer fits this place, ride type and group. Try another place, ride
                      type or group size.
                    </Card>
                  )}
                {!requestClosed &&
                  !acceptedRequest &&
                  sampleRide &&
                  request.people <= sampleRide.capacity && (
                    <Card className="p-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <Badge tone="info">Sample sealed offer</Badge>
                          <h3 className="mt-3 text-title-sm">{sampleRide.operator}</h3>
                          <p className="mt-1 text-body-sm text-muted">
                            {request.kind} · {request.people} people · pickup at {request.place}
                          </p>
                          <p className="mt-1 text-body-sm text-muted">
                            Includes {sampleRide?.duration} minutes. Extra time priced separately.
                          </p>
                        </div>
                        <div>
                          <Money minor={Math.min(request.budget, 250000)} className="text-title" />
                          <p className="text-body-sm text-muted">Comparable total</p>
                        </div>
                      </div>
                      <p className="mt-4 flex items-center gap-2 text-body-sm text-muted">
                        <ShieldCheck aria-hidden className="size-4" /> Sealed: operators see only
                        their own bid. One counter per bid.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          disabled={counter !== null}
                          onClick={() => setCounterOpen(true)}
                        >
                          {counter === null
                            ? 'Make one counter-offer'
                            : 'Counter sent · awaiting reply'}
                        </Button>
                        <Button onClick={acceptSampleBid}>Accept & review deposit</Button>
                      </div>
                      {counter !== null && (
                        <p className="mt-2 text-body-sm text-muted">
                          Your sample counter: <Money minor={counter} />. The original offer applies
                          until the operator agrees.
                        </p>
                      )}
                    </Card>
                  )}
              </>
            )}
          </section>
        )}
        {tab === 'trips' && (
          <section className="mt-7 space-y-5">
            <h2 className="text-title-lg">My rides</h2>
            {!booking ? (
              <Card className="p-10 text-center">
                <Ship aria-hidden className="mx-auto size-9 text-primary" />
                <h3 className="mt-3 text-title">Your next ride starts here</h3>
                <Button className="mt-5" onClick={() => setTab('discover')}>
                  Explore rides
                </Button>
              </Card>
            ) : (
              <>
                <Card className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h3 className="text-title">{booking.ride.title}</h3>
                      <p className="mt-1 text-body-sm text-muted">
                        {booking.ride.operator} · {booking.ride.place}
                      </p>
                      <p className="mt-1 text-body-sm text-muted">
                        {formatDate(booking.date)} · {booking.time} Asia/Dhaka · {booking.people}{' '}
                        people
                      </p>
                    </div>
                    <StatusBadge
                      tone={settled ? 'success' : rideDone ? 'info' : 'warn'}
                      label={
                        reviewed
                          ? 'Reviewed'
                          : settled
                            ? 'Settled'
                            : rideDone
                              ? 'Ride completed'
                              : booking.ride.mode === 'Request only'
                                ? 'Awaiting operator approval'
                                : 'Confirmed'
                      }
                    />
                  </div>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {['Deposit paid', 'Confirmed', 'In progress', 'Ride completed', 'Settled'].map(
                      (state, i) => (
                        <Badge
                          key={state}
                          tone={
                            i === 0 ||
                            (i === 1 && booking.ride.mode === 'Instant Book') ||
                            (rideDone && i < 4) ||
                            settled
                              ? 'primary'
                              : 'neutral'
                          }
                        >
                          {state}
                        </Badge>
                      ),
                    )}
                  </div>
                  <p className="mt-4 text-body-sm text-muted">
                    Deposit: <Money minor={booking.deposit} /> · held (demo) · Provider: SANDBOX
                  </p>
                  <p className="mt-2 text-body-sm text-muted">
                    Before boarding: confirm meeting point, age and weight requirements, safety
                    gear, and current conditions with the operator.
                  </p>
                  <form
                    className="mt-4 flex flex-wrap items-end gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      setNotice('Message preview saved locally. Nothing was sent.');
                      setMessage('');
                    }}
                  >
                    <Field
                      className="min-w-0 flex-1"
                      label="Booking message (preview)"
                      htmlFor="activity-message"
                    >
                      <Input
                        id="activity-message"
                        required
                        maxLength={300}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Where should we meet?"
                      />
                    </Field>
                    <Button variant="secondary" type="submit">
                      Preview send
                    </Button>
                  </form>
                  {!rideDone && (
                    <Button className="mt-4" onClick={() => setRideDone(true)}>
                      Preview completed ride
                    </Button>
                  )}
                </Card>
                {rideDone && (
                  <Card className="p-5">
                    <h3 className="text-title">Confirm your ride</h3>
                    <p className="mt-1 text-body-sm text-muted">
                      Extra usage is recorded only after both sides agree. Enter extra minutes for
                      this demo.
                    </p>
                    <div className="mt-4 max-w-xs">
                      <Field label="Extra minutes" htmlFor="activity-extra">
                        <Input
                          id="activity-extra"
                          type="number"
                          min={0}
                          max={120}
                          value={actualExtra}
                          disabled={settled}
                          onChange={(e) =>
                            setActualExtra(
                              Math.min(120, Math.max(0, Math.trunc(Number(e.target.value)) || 0)),
                            )
                          }
                        />
                      </Field>
                    </div>
                    <DetailRows
                      className="mt-4 max-w-md"
                      rows={[
                        { label: 'Package price', value: <Money minor={booking.total} /> },
                        {
                          label: 'Extra time',
                          value: <Money minor={actualExtra * booking.ride.extra} />,
                        },
                        { label: 'Final total', value: <Money minor={final} /> },
                        { label: 'Demo deposit', value: <Money minor={booking.deposit} /> },
                        {
                          label: 'Balance',
                          value: <Money minor={final - booking.deposit} />,
                          strong: true,
                        },
                      ]}
                    />
                    <p className="mt-2 text-body-sm text-muted">
                      Provider: SANDBOX. No money moves.
                    </p>
                    {!settled ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button
                          onClick={() => {
                            setSettled(true);
                            setNotice('Demo balance settled. No real payment was made.');
                          }}
                        >
                          Confirm demo completion
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() =>
                            setNotice(
                              'Dispute preview: the full service will allow evidence and admin review before settlement. Nothing was submitted.',
                            )
                          }
                        >
                          Report a problem
                        </Button>
                      </div>
                    ) : (
                      <>
                        <StatusBadge className="mt-4" tone="success" label="Demo settled" />
                        {!reviewed ? (
                          <form
                            className="mt-4 flex flex-wrap items-end gap-2"
                            onSubmit={(e) => {
                              e.preventDefault();
                              setReviewed(true);
                            }}
                          >
                            <Field label="Rate this ride" htmlFor="activity-rating">
                              <Select id="activity-rating">
                                {[5, 4, 3, 2, 1].map((n) => (
                                  <option key={n}>{n} stars</option>
                                ))}
                              </Select>
                            </Field>
                            <Button type="submit">Save demo review</Button>
                          </form>
                        ) : (
                          <p className="mt-3 text-body-sm text-success">Demo review saved.</p>
                        )}
                      </>
                    )}
                  </Card>
                )}
              </>
            )}
          </section>
        )}
        {tab === 'operators' && (
          <section className="mt-7 grid gap-5 lg:grid-cols-[1fr_340px]">
            <Card className="p-6">
              <Badge tone="primary">Operator studio · UI preview</Badge>
              <h2 className="mt-3 text-title-lg">Bring your best rides to the coast.</h2>
              <p className="mt-2 text-body-sm text-muted">
                Build a profile, add vehicle photos and safety details, then create packages. In the
                full service, identity, applicable permits and equipment must be reviewed before an
                operator can receive bookings or bid.
              </p>
              <form
                className="mt-5 grid gap-4 sm:grid-cols-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  setNotice('Operator draft preview complete. Nothing was uploaded or submitted.');
                }}
              >
                <Field label="Operator or business name" htmlFor="operator-name">
                  <Input id="operator-name" required placeholder="Your team" />
                </Field>
                <Field label="Base location" htmlFor="operator-place">
                  <Select id="operator-place">
                    {['Laboni', 'Kolatoli', 'Sugandha', 'Inani', 'Kaptai Lake'].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Ride type" htmlFor="operator-kind">
                  <Select id="operator-kind">
                    {kinds.slice(1).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Pricing model" htmlFor="operator-unit">
                  <Select id="operator-unit">
                    {['Per ride', 'Per person', 'Per hour', 'Per group'].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Price (Tk)" htmlFor="operator-price">
                  <Input id="operator-price" required type="number" min={1} defaultValue={1200} />
                </Field>
                <Field label="Included minutes" htmlFor="operator-minutes">
                  <Input id="operator-minutes" required type="number" min={1} defaultValue={15} />
                </Field>
                <Field label="Maximum group size" htmlFor="operator-capacity">
                  <Input id="operator-capacity" required type="number" min={1} defaultValue={2} />
                </Field>
                <Field label="Minimum age" htmlFor="operator-age">
                  <Input id="operator-age" required type="number" min={0} defaultValue={16} />
                </Field>
                <Field label="Extra minute (Tk)" htmlFor="operator-extra">
                  <Input id="operator-extra" required type="number" min={0} defaultValue={80} />
                </Field>
                <Field label="Safety gear" htmlFor="operator-gear">
                  <Select id="operator-gear">
                    <option>Life jacket</option>
                    <option>Helmet</option>
                    <option>Life jacket and helmet</option>
                    <option>Seat belt</option>
                  </Select>
                </Field>
                <div className="sm:col-span-2">
                  <Field label="About your rides" htmlFor="operator-bio">
                    <TextArea
                      id="operator-bio"
                      required
                      placeholder="Vehicles, meeting points, safety practices and availability…"
                    />
                  </Field>
                </div>
                <Button type="submit">Preview operator draft</Button>
              </form>
            </Card>
            <Card className="p-5">
              <h3 className="text-title">Before publishing</h3>
              <ol className="mt-4 space-y-4 text-body-sm text-muted">
                {[
                  'Create a profile and add ride photos',
                  'Add packages, age and weight limits and required gear',
                  'Submit identity and applicable permit details',
                  'Complete Coastline safety equipment review',
                  'Set slots and pause rides when weather is unsafe',
                ].map((v, i) => (
                  <li key={v} className="flex gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                      {i + 1}
                    </span>
                    {v}
                  </li>
                ))}
              </ol>
            </Card>
          </section>
        )}
      </div>
      <section
        className="grid gap-5 border-t border-line pt-8 md:grid-cols-3"
        aria-label="Ride information"
      >
        <div>
          <LifeBuoy aria-hidden className="size-5 text-primary" />
          <h2 className="mt-3 text-title-sm">Safety before speed</h2>
          <p className="mt-2 text-body-sm text-muted">
            Gear, age and weight limits must be reviewed before payment and checked at the meeting
            point.
          </p>
        </div>
        <div>
          <CloudSun aria-hidden className="size-5 text-primary" />
          <h2 className="mt-3 text-title-sm">Weather changes plans</h2>
          <p className="mt-2 text-body-sm text-muted">
            An unsafe ride may be paused, rescheduled or refunded under the agreed policy.
          </p>
        </div>
        <div>
          <ShieldCheck aria-hidden className="size-5 text-primary" />
          <h2 className="mt-3 text-title-sm">An independent marketplace</h2>
          <p className="mt-2 text-body-sm text-muted">
            Coastline reviews operators and charges commission. No government or regulator
            endorsement is implied.
          </p>
        </div>
      </section>
      <Sheet
        open={ride !== null}
        onClose={() => setRide(null)}
        title={ride ? (reviewDeposit ? 'Review demo deposit' : ride.title) : 'Ride'}
        description="Illustrative package and availability. No real reservation is made."
      >
        {ride && (
          <div className="space-y-4 pt-3">
            <Image
              width={520}
              height={176}
              sizes="(min-width: 600px) 520px, 100vw"
              src={photo(ride.image)}
              alt={`${ride.place} destination inspiration`}
              className="h-44 w-full rounded-md object-cover"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone="primary">{ride.kind}</Badge>
              <Rating value={ride.rating} count={ride.reviews} />
            </div>
            <p className="text-body-sm text-muted">
              {ride.operator} · {ride.place} · {ride.mode}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <p className="flex items-center gap-2 text-body-sm">
                <Clock3 aria-hidden className="size-4 text-primary" /> {ride.duration} minutes
                included
              </p>
              <p className="flex items-center gap-2 text-body-sm">
                <Users aria-hidden className="size-4 text-primary" /> Up to {ride.capacity} people
              </p>
              <p className="flex items-center gap-2 text-body-sm">
                <ShieldCheck aria-hidden className="size-4 text-primary" /> {ride.gear} required
              </p>
              <p className="flex items-center gap-2 text-body-sm">
                <Mountain aria-hidden className="size-4 text-primary" /> Minimum age {ride.minAge}
              </p>
            </div>
            <p className="text-body-sm text-muted">
              Weight and any ride-specific restrictions must be confirmed with the operator before
              payment. Extra time: <Money minor={ride.extra} /> per minute, subject to agreement.
            </p>
            <form className="space-y-4 border-t border-line pt-4" onSubmit={book}>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date" htmlFor="ride-date">
                  <Input
                    id="ride-date"
                    required
                    type="date"
                    min={dateToday()}
                    value={date}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setReviewDeposit(false);
                    }}
                  />
                </Field>
                <Field label="Time · Asia/Dhaka" htmlFor="ride-time">
                  <Select
                    id="ride-time"
                    value={time}
                    onChange={(e) => {
                      setTime(e.target.value);
                      setReviewDeposit(false);
                    }}
                  >
                    {['09:00', '11:00', '15:00', '16:30'].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                    {!['09:00', '11:00', '15:00', '16:30'].includes(time) && (
                      <option>{time}</option>
                    )}
                  </Select>
                </Field>
              </div>
              <Field label="People" htmlFor="ride-people">
                <Input
                  id="ride-people"
                  type="number"
                  min={1}
                  max={ride.capacity}
                  value={people}
                  onChange={(e) => {
                    setPeople(
                      Math.min(ride.capacity, Math.max(1, Math.trunc(Number(e.target.value)) || 1)),
                    );
                    setReviewDeposit(false);
                  }}
                />
              </Field>
              <div className="rounded-md border border-line bg-surface-alt p-4">
                <h3 className="text-title-sm">Before you ride</h3>
                <p className="mt-1 text-body-sm text-muted">
                  Wear {ride.gear.toLowerCase()}. Riders must be at least {ride.minAge}. The
                  operator checks conditions and may pause the ride for safety.
                </p>
              </div>
              <DetailRows
                rows={[
                  { label: `Base price / ${ride.unit}`, value: <Money minor={ride.price} /> },
                  { label: 'Estimated total', value: <Money minor={base} /> },
                  {
                    label: 'Demo deposit (20%)',
                    value: <Money minor={Math.round(base / 5)} />,
                    strong: true,
                  },
                  {
                    label: 'Estimated balance',
                    value: <Money minor={base - Math.round(base / 5)} />,
                  },
                ]}
              />
              <p className="text-body-sm text-muted">
                Provider: SANDBOX ·{' '}
                {ride.mode === 'Request only'
                  ? 'Operator approval would be needed.'
                  : 'Instant Book preview.'}{' '}
                No payment credentials are collected.
              </p>
              {reviewDeposit ? (
                <Button type="submit" block>
                  Confirm demo deposit
                </Button>
              ) : (
                <Button
                  block
                  onClick={(e) => {
                    if (e.currentTarget.closest('form')?.reportValidity()) setReviewDeposit(true);
                  }}
                >
                  Review deposit
                </Button>
              )}
            </form>
          </div>
        )}
      </Sheet>
      <Sheet
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        title="Plan a custom ride"
        description="Preview a request. No operator is contacted."
      >
        <form className="space-y-4 pt-3" onSubmit={postRequest}>
          <Field label="Place" htmlFor="request-place">
            <Select id="request-place" name="place">
              {(destination
                ? [
                    ...new Set([
                      ...scopedRides.map((item) => item.place),
                      ...catalog.map((item) => item.spotName),
                      ...(visual?.spots.map((item) => item.name) ?? []),
                    ]),
                  ]
                : [
                    'Inani Beach',
                    'Laboni Beach',
                    'Kolatoli',
                    'Sugandha Beach',
                    'Himchari',
                    'Kaptai Lake',
                    'Sajek',
                  ]
              ).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </Select>
          </Field>
          <Field label="Ride type" htmlFor="request-kind">
            <Select id="request-kind" name="kind">
              {rideKinds.slice(1).map((v) => (
                <option key={v}>{v}</option>
              ))}
            </Select>
          </Field>
          <Field label="Date" htmlFor="request-date">
            <Input id="request-date" name="date" type="date" required min={dateToday()} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="From · Asia/Dhaka" htmlFor="request-from">
              <Input
                id="request-from"
                name="from"
                type="time"
                required
                defaultValue="15:00"
                onChange={(e) =>
                  (
                    e.currentTarget.form?.elements.namedItem('to') as HTMLInputElement
                  )?.setCustomValidity('')
                }
              />
            </Field>
            <Field label="To · Asia/Dhaka" htmlFor="request-to">
              <Input
                id="request-to"
                name="to"
                type="time"
                required
                defaultValue="16:00"
                onChange={(e) => e.currentTarget.setCustomValidity('')}
              />
            </Field>
            <Field label="People" htmlFor="request-people">
              <Input
                id="request-people"
                name="people"
                type="number"
                min={1}
                max={8}
                required
                defaultValue={2}
              />
            </Field>
            <Field label="Total budget (Tk)" htmlFor="request-budget">
              <Input
                id="request-budget"
                name="budget"
                type="number"
                min={1}
                max={100000}
                required
                defaultValue={2500}
              />
            </Field>
          </div>
          <Field label="Pickup or route notes" htmlFor="request-notes" optional>
            <TextArea
              id="request-notes"
              name="notes"
              maxLength={400}
              placeholder="Preferred pickup, route or access needs…"
            />
          </Field>
          <p className="text-body-sm text-muted">
            Offers are sealed. Only you can compare all bids; operators see only their own.
          </p>
          <Button type="submit" block>
            Create request preview
          </Button>
        </form>
      </Sheet>
      <Sheet
        open={counterOpen}
        onClose={() => setCounterOpen(false)}
        title="Make a counter-offer"
        description="One counter per sample bid; nothing will be sent."
      >
        <form
          className="space-y-4 pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            const amount = Number(new FormData(e.currentTarget).get('amount'));
            setCounter(Math.round(amount * 100));
            setCounterOpen(false);
          }}
        >
          <Field label="Proposed total (Tk)" htmlFor="counter-amount">
            <Input
              id="counter-amount"
              name="amount"
              type="number"
              min={1}
              max={request ? Math.max(1, Math.min(request.budget / 100, 2500) - 1) : 2499}
              required
            />
          </Field>
          <Button block type="submit">
            Preview counter-offer
          </Button>
        </form>
      </Sheet>
    </div>
  );
}
