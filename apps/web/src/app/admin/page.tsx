import { NavLink } from '@/components/ui/progress-line';
import type { Metadata } from 'next';
import type { AdminPlatformOverviewDto } from '@coastline/api-contracts';
import { serverApi } from '@/lib/server-api';
import { getViewer } from '@/lib/session';
import { apiErrorMessage } from '@/lib/places-server';
import { dhakaDateKey, formatMoney, isDateKey } from '@/lib/format';
import { StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/display';
import { ErrorState } from '@/components/ui/feedback-states';
import { DateNav } from '@/components/workspace/date-nav';
import { MetricCard, StaffPage } from '@/components/workspace/staff-page-shell';

export const metadata: Metadata = { title: 'Overview' };

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const today = dhakaDateKey();
  const date = typeof query.date === 'string' && isDateKey(query.date) ? query.date : today;
  const viewer = await getViewer();

  let overview: AdminPlatformOverviewDto;
  try {
    overview = await serverApi<AdminPlatformOverviewDto>(
      `/admin/platform-overview?date=${date}`,
      viewer.userId,
    );
  } catch (error) {
    return (
      <StaffPage title="Overview">
        <ErrorState message={apiErrorMessage(error)} retryHref="/admin" />
      </StaffPage>
    );
  }

  return (
    <StaffPage
      title="Platform Overview"
      description={`All destinations and service engines. Recorded via ${overview.paymentProvider} gateway; no real money moved.`}
      actions={<DateNav base="/admin" date={date} today={today} />}
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard
          label="Bookings today"
          value={overview.totalBookingsToday}
          href={`/admin/bookings${date === today ? '' : `?date=${date}`}`}
        />
        <MetricCard
          label="Recorded volume"
          value={formatMoney(overview.grossRecordedMinor, overview.currency)}
          hint={`${overview.paymentProvider} · Refunds ${formatMoney(overview.refundedMinor, overview.currency)}`}
        />
        <MetricCard
          label="Pending approvals"
          value={
            overview.pendingProviderApprovals +
            overview.pendingListingReviews +
            overview.pendingRevisions
          }
          hint={`${overview.pendingProviderApprovals} providers · ${overview.pendingListingReviews} listings · ${overview.pendingRevisions} diffs`}
          href="/admin/listings"
        />
        <MetricCard
          label="Active providers"
          value={overview.activeProviders}
          hint={`${overview.activeAlerts} active alerts · ${overview.disputedJobs} disputes`}
          href="/admin/providers"
        />
      </div>

      <section aria-labelledby="engine-breakdown" className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="engine-breakdown" className="text-title">
            Bookings by service engine
          </h2>
          <NavLink href="/admin/bookings" className="text-label text-primary">
            Manage all bookings →
          </NavLink>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
          {overview.byEngine.map((row) => (
            <Card key={row.engine} className="p-3.5">
              <p className="text-caption font-semibold text-muted">
                {row.engine.replace(/_/g, ' ')}
              </p>
              <p className="tabular mt-1 text-title">{row.bookingsCount}</p>
              <p className="tabular text-caption text-muted">
                {formatMoney(row.grossMinor, overview.currency)}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="dest-breakdown" className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="dest-breakdown" className="text-title">
            Destinations
          </h2>
          <NavLink href="/admin/destinations" className="text-label text-primary">
            Edit destinations & spots →
          </NavLink>
        </div>
        <Card as="div" className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-body-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Destination
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Spots
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Active listings
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Providers
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Alerts
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {overview.byDestination.map((dest) => (
                <tr key={dest.id}>
                  <th scope="row" className="px-4 py-3 font-semibold">
                    <NavLink
                      href={`/admin/destinations/${dest.slug}`}
                      className="text-primary hover:underline"
                    >
                      {dest.name}
                    </NavLink>
                  </th>
                  <td className="px-4 py-3">
                    <StatusBadge
                      tone={dest.isActive ? 'success' : 'neutral'}
                      label={dest.isActive ? 'Visible' : 'Hidden'}
                    />
                  </td>
                  <td className="tabular px-4 py-3 text-right">{dest.spotCount}</td>
                  <td className="tabular px-4 py-3 text-right">{dest.activeListingsCount}</td>
                  <td className="tabular px-4 py-3 text-right">{dest.providersCount}</td>
                  <td className="tabular px-4 py-3 text-right">{dest.activeAlertsCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>
    </StaffPage>
  );
}
