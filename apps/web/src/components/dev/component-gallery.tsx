'use client';

import { useState } from 'react';
import { Compass, Heart, Info, Plus, Sparkles } from '@/components/ui/icons';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button, IconButton } from '@/components/ui/button';
import { Chip, ChipLink, ChipRow } from '@/components/ui/chip';
import {
  Avatar,
  Card,
  ChoiceGroup,
  DetailRows,
  Money,
  PriceUnit,
  Rating,
  Section,
  Stepper,
} from '@/components/ui/display';
import { EmptyState, ErrorState, Notice, Skeleton, Spinner } from '@/components/ui/feedback-states';
import { Checkbox, Field, Input, Select, TextArea } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { SectionTabs } from '@/components/patterns/section-tabs';
import { ThemeChoice } from '@/components/patterns/theme-choice';
import type { ThemePreference } from '@/lib/theme';

const GALLERY_TABS = [
  { id: 'gallery-actions', label: 'Actions & Chips' },
  { id: 'gallery-inputs', label: 'Inputs & Choices' },
  { id: 'gallery-display', label: 'Display & Money' },
  { id: 'gallery-feedback', label: 'States & Overlays' },
];

export function ComponentGallery({ initialTheme }: { initialTheme: ThemePreference }) {
  const { push } = useToast();
  const [selectedChip, setSelectedChip] = useState<'all' | 'sunbeds' | 'stays' | 'dining'>('all');
  const [guests, setGuests] = useState(2);
  const [paymentMethod, setPaymentMethod] = useState<'BKASH' | 'NAGAD' | 'CARD'>('BKASH');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [agree, setAgree] = useState(true);

  return (
    <main className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:px-6 lg:py-12">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge tone="info">Local dev gallery</Badge>
            <h1 className="mt-2 text-display-sm">Coastline UI Components</h1>
            <p className="mt-1 text-body text-muted">
              Foundations and interactive patterns in light and dark role tokens.
            </p>
          </div>
          <div className="w-full sm:w-72">
            <ThemeChoice initial={initialTheme} />
          </div>
        </div>
        <SectionTabs tabs={GALLERY_TABS} label="Component sections" />
      </header>

      <Section
        id="gallery-actions"
        title="Actions & Chips"
        description="44 px minimum touch targets and accessible toggle states."
      >
        <div className="space-y-6">
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">Book sunbed</Button>
              <Button variant="secondary">Save</Button>
              <Button variant="text">See details</Button>
              <Button variant="ghost">Cancel</Button>
              <Button variant="danger">Delete</Button>
              <Button variant="primary" loading>
                Processing
              </Button>
              <Button variant="secondary" disabled>
                Unavailable
              </Button>
              <IconButton label="Favorite">
                <Heart aria-hidden className="size-5" />
              </IconButton>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" variant="secondary">
                Compact (sm)
              </Button>
              <Button size="md" variant="primary">
                Default (md)
              </Button>
              <Button size="lg" variant="primary">
                Large (lg)
              </Button>
            </div>
          </Card>

          <Card className="space-y-3 p-5">
            <p className="text-label text-muted">Filter & navigation chips</p>
            <ChipRow label="Service filter">
              {(['all', 'sunbeds', 'stays', 'dining'] as const).map((item) => (
                <Chip
                  key={item}
                  selected={selectedChip === item}
                  onClick={() => setSelectedChip(item)}
                >
                  {item === 'all' ? 'All services' : item}
                </Chip>
              ))}
              <ChipLink href="/destinations" selected>
                <Compass aria-hidden className="size-4" />
                Explore
              </ChipLink>
            </ChipRow>
          </Card>
        </div>
      </Section>

      <Section
        id="gallery-inputs"
        title="Inputs & Choices"
        description="Form fields, quantity steppers, and single-choice radio cards."
      >
        <Card className="grid gap-6 p-5 md:grid-cols-2">
          <div className="space-y-4">
            <Field label="Guest name" htmlFor="gal-name" hint="Shown on your ticket">
              <Input id="gal-name" placeholder="Rafiq Hasan" />
            </Field>
            <Field label="Destination" htmlFor="gal-dest">
              <Select id="gal-dest" defaultValue="coxs-bazar">
                <option value="coxs-bazar">Cox&apos;s Bazar</option>
                <option value="sylhet">Sylhet</option>
                <option value="rangamati">Rangamati</option>
              </Select>
            </Field>
            <Field
              label="Notes for provider"
              htmlFor="gal-notes"
              optional
              error="Keep notes under 200 characters."
            >
              <TextArea id="gal-notes" aria-invalid="true" defaultValue="Near lifeguard tower." />
            </Field>
            <Checkbox
              label="I accept the cancellation policy"
              description="Free cancellation up to 24 hours before check-in."
              checked={agree}
              onChange={(event) => setAgree(event.target.checked)}
            />
          </div>

          <div className="space-y-6">
            <div className="space-y-2">
              <p className="text-label">Guests</p>
              <Stepper label="guests" value={guests} min={1} max={8} onChange={setGuests} />
            </div>

            <ChoiceGroup
              name="gal-method"
              legend="Sandbox payment method"
              value={paymentMethod}
              columns={3}
              onChange={setPaymentMethod}
              options={[
                { value: 'BKASH', label: 'bKash', hint: 'Instant' },
                { value: 'NAGAD', label: 'Nagad', hint: 'Instant' },
                { value: 'CARD', label: 'Card', hint: 'Sandbox' },
              ]}
            />
          </div>
        </Card>
      </Section>

      <Section
        id="gallery-display"
        title="Display, Badges & Money"
        description="Tabular minor-unit currency, status badges, ratings, and detail rows."
      >
        <Card className="space-y-5 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">Neutral</Badge>
            <Badge tone="primary">Primary</Badge>
            <StatusBadge tone="info" label="Pending" />
            <StatusBadge tone="success" label="Confirmed" />
            <StatusBadge tone="warn" label="Action needed" />
            <StatusBadge tone="danger" label="Cancelled" />
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <Avatar name="Karim Uddin" />
            <Rating value={4.8} count={124} />
            <Money minor={125000} />
            <PriceUnit minor={350000} unit="night" from />
          </div>

          <DetailRows
            rows={[
              { label: '2 sunbeds · 2 hours', value: <Money minor={40000} /> },
              { label: 'Payment provider', value: 'SANDBOX' },
              { label: 'Total', value: <Money minor={40000} />, strong: true },
            ]}
          />
        </Card>
      </Section>

      <Section
        id="gallery-feedback"
        title="States, Toast & Native Dialog Sheet"
        description="Skeletons, empty/error states, notices, snackbar toasts, and modal sheets."
      >
        <div className="space-y-4">
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" onClick={() => setSheetOpen(true)}>
                <Plus aria-hidden className="size-4" />
                Open modal sheet
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  push('Saved to your list', 'success', {
                    label: 'Undo',
                    onClick: () => push('Removed from saved', 'info'),
                  })
                }
              >
                <Sparkles aria-hidden className="size-4" />
                Trigger snackbar
              </Button>
            </div>
            <Spinner label="Checking live availability..." />
            <div className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          </Card>

          <Notice tone="info" icon={Info} title="Sandbox payment mode">
            Payments are simulated without moving real money.
          </Notice>

          <EmptyState
            icon={Compass}
            title="No boats at this spot yet"
            body="See boats in Rangamati or check back later."
            action={{ label: 'Explore destinations', href: '/destinations' }}
          />

          <ErrorState
            message="Could not load live availability."
            reference="ORD-2026-0042"
            onRetry={() => push('Retrying request...', 'info')}
          />
        </div>
      </Section>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Confirm booking details"
        description="Native modal <dialog> traps focus and closes on Escape."
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setSheetOpen(false);
                push('Confirmed in sandbox', 'success');
              }}
            >
              Confirm
            </Button>
          </div>
        }
      >
        <p className="text-body-sm text-muted">
          Selected filter: <strong className="text-fg">{selectedChip}</strong> · Guests:{' '}
          <strong className="text-fg">{guests}</strong> · Method:{' '}
          <strong className="text-fg">{paymentMethod}</strong>
        </p>
      </Sheet>
    </main>
  );
}
