import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { resolveServiceKey, serviceHref } from '@/lib/services';
import SpotPageContent from '@/components/landing/spot-page-content';

type Params = { destination: string; spot: string; service: string };

/** Spot sections (design.md §5.2, §6.1). Every tab stays at spot scope. */
const SECTIONS = {
  book: 'Book',
  nearby: 'Nearby',
  know: 'Know before you go',
  help: 'Help',
} as const;
type Section = keyof typeof SECTIONS;

const isSection = (value: string): value is Section => value in SECTIONS;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { service } = await params;
  return { title: isSection(service) ? SECTIONS[service] : 'Not found' };
}

export default async function SpotSectionPage({ params }: { params: Promise<Params> }) {
  const { destination, spot, service } = await params;
  if (isSection(service)) {
    return <SpotPageContent params={Promise.resolve({ destination, spot })} section={service} />;
  }
  // Service lists live at destination level with the spot preselected (design.md §6.2).
  const key = resolveServiceKey(service);
  if (key) permanentRedirect(serviceHref(key, destination, spot));
  notFound();
}
