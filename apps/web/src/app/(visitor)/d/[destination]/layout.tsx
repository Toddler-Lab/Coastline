import { loadDestination } from '@/lib/places-server';
import { getViewer } from '@/lib/session';
import { PlaceBar } from '@/components/shell/place-bar';

export default async function DestinationLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ destination: string }>;
}) {
  const { destination: slug } = await params;
  const viewer = await getViewer();
  const destination = await loadDestination(
    slug === 'coxs' ? 'coxs-bazar' : slug,
    viewer.userId,
  ).catch(() => null);
  return (
    <>
      {destination && <PlaceBar destination={destination} />}
      {children}
    </>
  );
}
