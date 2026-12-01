import SpotPageContent from '@/components/landing/spot-page-content';
export { generateMetadata } from '@/components/landing/spot-page-content';

export default async function SpotPage({
  params,
}: {
  params: Promise<{ destination: string; spot: string }>;
}) {
  return <SpotPageContent params={params} />;
}
