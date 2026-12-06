import { redirect } from 'next/navigation';

type Query = Record<string, string | string[] | undefined>;

/** Older "Report a problem" links (Trips, booking pages) now open the complaint form. */
export default async function ReportPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const params = new URLSearchParams();
  if (typeof query.ref === 'string') params.set('ref', query.ref);
  if (typeof query.destination === 'string') params.set('destination', query.destination);
  const text = params.toString();
  redirect(`/help/complaints/new${text ? `?${text}` : ''}`);
}
