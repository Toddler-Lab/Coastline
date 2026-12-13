import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import { ChevronRight } from '@/components/ui/icons';
import type { ProviderDashboardDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { dhakaDateKey, formatLongDateKey, formatMoney } from '@/lib/format';
import { StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/display';
import { EmptyState, ErrorState, Notice } from '@/components/ui/feedback-states';
import { SERVICE_TYPE_LABEL } from '@/components/workspace/provider-service-gate';
import { MetricCard, StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Today' };

export default async function ProviderTodayPage() {
  const viewer = await getViewer();
  const today = dhakaDateKey();
  let dashboard: ProviderDashboardDto;
  try {
    dashboard = await serverApi<ProviderDashboardDto>(
      `/provider/dashboard?date=${today}`,
      viewer.userId,
    );
  } catch (error) {
    return (
      <StaffPage title="Today">
        <ErrorState message={apiErrorMessage(error)} retryHref="/provider" />
      </StaffPage>
    );
  }

  const unapproved = dashboard.providers.filter((p) => p.status !== 'APPROVED');
  const approvedTypes = new Set(
    dashboard.providers.filter((p) => p.status === 'APPROVED').flatMap((p) => p.serviceTypes),
  );
  const isAdmin = dashboard.providers.some((p) => p.memberRole === 'ADMIN');
  const hasDining = isAdmin || approvedTypes.has('DINING');
  const hasRide = isAdmin || approvedTypes.has('RIDE');
  const hasPhoto = isAdmin || approvedTypes.has('PHOTOGRAPHER');

  const businessLabel =
    !isAdmin && dashboard.providers.length === 1
      ? `${dashboard.providers[0].name} (${dashboard.providers[0].serviceTypes.map((t) => SERVICE_TYPE_LABEL[t] ?? t).join(', ') || 'Pending'})`
      : null;

  return (
    <StaffPage
      title={businessLabel ? `Today · ${dashboard.providers[0].name}` : 'Today'}
      description={`${businessLabel ? `${businessLabel} · ` : ''}${formatLongDateKey(today)} · Recorded via ${dashboard.paymentProvider} gateway (no real money moved).`}
    >
      {unapproved.map((p) => (
        <Notice
          key={p.id}
          tone={p.status === 'REJECTED' || p.status === 'SUSPENDED' ? 'danger' : 'warn'}
          title={`${p.name} — ${p.status.replace(/_/g, ' ')}`}
          className="mb-4"
        >
          {p.reviewNote ??
            'Your provider account is currently under Coastline review. Public listings activate once approved.'}
        </Notice>
      ))}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard
          label="Arrivals today"
          value={dashboard.metrics.arrivalsToday}
          href="/provider/bookings"
        />
        {hasDining ? (
          <MetricCard
            label="Open kitchen orders"
            value={dashboard.metrics.openKitchenOrders}
            href="/provider/orders"
          />
        ) : null}
        {hasRide ? (
          <MetricCard
            label="Open ride requests"
            value={dashboard.metrics.openQuoteRequests}
            href="/provider/rides"
          />
        ) : null}
        {hasPhoto && !hasRide ? (
          <MetricCard
            label="Open photo requests"
            value={dashboard.metrics.openQuoteRequests}
            href="/provider/requests"
          />
        ) : null}
        <MetricCard
          label="Recorded today"
          value={formatMoney(dashboard.metrics.recordedGrossTodayMinor, dashboard.currency)}
          hint={`${dashboard.paymentProvider} gateway`}
        />
        <MetricCard
          label="Active listings"
          value={dashboard.metrics.activeListings}
          hint={
            dashboard.metrics.pendingReviews > 0
              ? `${dashboard.metrics.pendingReviews} awaiting review`
              : 'All reviewed'
          }
          href="/provider/listings"
        />
      </div>

      <section aria-labelledby="arrivals-title" className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="arrivals-title" className="text-title">
            Today’s bookings across your services
          </h2>
          <NavLink
            href="/provider/bookings"
            className="inline-flex h-11 items-center text-label text-primary"
          >
            All bookings <ChevronRight aria-hidden className="size-5" />
          </NavLink>
        </div>
        {dashboard.todayArrivals.length === 0 ? (
          <EmptyState
            title="No arrivals scheduled today"
            body="New bookings across your stays, tables, sunbeds, and offerings will appear here automatically."
          />
        ) : (
          <Card as="div" className="divide-y divide-line">
            {dashboard.todayArrivals.map((item) => (
              <div key={`${item.engine}-${item.id}`} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-label">
                    <span className="rounded-sm bg-surface-alt px-1.5 py-0.5 text-caption text-primary">
                      {item.engine}
                    </span>
                    <span>{item.title}</span>
                    <span className="font-mono text-caption text-muted">{item.publicRef}</span>
                  </p>
                  <p className="truncate text-body-sm text-muted">
                    {item.tourist.name} · {item.subtitle}
                  </p>
                </div>
                <div className="text-right">
                  <p className="tabular text-label">
                    {formatMoney(item.totalMinor, item.currency)}
                  </p>
                  <StatusBadge
                    tone={item.status === 'CHECKED_IN' ? 'success' : 'info'}
                    label={item.status.replace(/_/g, ' ')}
                  />
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>
    </StaffPage>
  );
}
